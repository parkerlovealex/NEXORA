#!/usr/bin/env python3
"""NEXORA catalog publisher (Phase 5.4.8.6).

Builds a signed catalog release from the data repository's authoritative
web/ artifacts, under the exact contract the app verifies (Phase
5.4.8.1-5.4.8.3):

  - manifest with an artifact table (SHA-256 + byte size per artifact),
    releaseSequence, releaseType and, for removal-bearing releases, a
    breakingChanges section naming the real removed entries;
  - the signing block in its five-key shape (status, algorithm, keyId,
    signature: null, note) — the signature travels in the envelope;
  - RFC 8785 (JCS) canonical manifest bytes, signed with Ed25519 over
    b"nexora-catalog-manifest-v1" + 0x00 + canonical bytes;
  - a detached envelope {"key_id", "algorithm", "signature"}.

Sequence rules (5.4.8.3): ordinary = predecessor + 1 and the diff must
remove nothing; removal-bearing = the smallest multiple of 100 above
the predecessor and requires the computed breaking-change report.

The release-identity rewrite is surgical: each artifact carries exactly
one "catalogReleaseId" value; only that string is replaced in the raw
bytes, so a re-issued release differs from its predecessor's artifacts
in the identity field alone.

Usage:
    publish_catalog.py build --web DIR --predecessor DIR|none \
        --release-id YYYY.MM.DD.N --out DIR [--key-id nexora-catalog-1]
    publish_catalog.py sign --manifest FILE --key PEMFILE --out FILE
    (build never signs; sign never builds. The workflow composes them.)

Exit code 0 means success; refusals exit 2 with the reason on stderr.
"""
import argparse
import hashlib
import json
import re
import sys

DOMAIN_SEPARATOR = b"nexora-catalog-manifest-v1"
ARTIFACTS = {
    "desktop": "desktop-catalog.json",
    "devices": "devices.json",
    "uaTemplates": "ua_templates.json",
}


class Refusal(Exception):
    pass


# ---------------------------------------------------------------- JCS

def _es_number(x: float) -> str:
    """ECMAScript Number::toString for a finite double (JCS uses it)."""
    if x == 0:
        return "0"
    if x != x or x in (float("inf"), float("-inf")):
        raise Refusal("non-finite number cannot be canonicalized")
    sign = "-" if x < 0 else ""
    r = repr(abs(x))
    # Parse Python's shortest repr into digit string + decimal exponent:
    # value = digits * 10^(n - k), digits has k digits (ES formulation).
    if "e" in r or "E" in r:
        mant, exp = r.lower().split("e")
        exp = int(exp)
    else:
        mant, exp = r, 0
    if "." in mant:
        ip, fp = mant.split(".")
        digits = ip + fp
        exp -= len(fp)
    else:
        digits = mant
    digits = digits.lstrip("0") or "0"
    # Trailing zeros are not part of the shortest digits.
    trimmed = digits.rstrip("0")
    exp += len(digits) - len(trimmed)
    digits = trimmed or "0"
    k = len(digits)
    n = exp + k  # value = digits * 10^(n-k), decimal point after n digits
    if k <= n <= 21:
        return sign + digits + "0" * (n - k)
    if 0 < n <= 21:
        return sign + digits[:n] + "." + digits[n:]
    if -6 < n <= 0:
        return sign + "0." + "0" * (-n) + digits
    if k == 1:
        return f"{sign}{digits}e{'+' if n - 1 >= 0 else '-'}{abs(n - 1)}"
    return f"{sign}{digits[0]}.{digits[1:]}e{'+' if n - 1 >= 0 else '-'}{abs(n - 1)}"


def _jcs_string(s: str) -> str:
    out = ['"']
    for ch in s:
        o = ord(ch)
        if ch == '"':
            out.append('\\"')
        elif ch == "\\":
            out.append("\\\\")
        elif ch == "\b":
            out.append("\\b")
        elif ch == "\t":
            out.append("\\t")
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\f":
            out.append("\\f")
        elif ch == "\r":
            out.append("\\r")
        elif o < 0x20 or 0xD800 <= o <= 0xDFFF:
            out.append(f"\\u{o:04x}")
        else:
            out.append(ch)
    out.append('"')
    return "".join(out)


def canonicalize(value) -> str:
    """RFC 8785 (JCS) canonical JSON, matching the app's verifier."""
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        return _es_number(value)
    if isinstance(value, str):
        return _jcs_string(value)
    if isinstance(value, list):
        return "[" + ",".join(canonicalize(v) for v in value) + "]"
    if isinstance(value, dict):
        items = sorted(
            value.items(),
            key=lambda kv: kv[0].encode("utf-16-be", "surrogatepass"),
        )
        return "{" + ",".join(
            _jcs_string(k) + ":" + canonicalize(v) for k, v in items
        ) + "}"
    raise Refusal(f"cannot canonicalize {type(value).__name__}")


# ------------------------------------------------------------- artifacts

def _reject_duplicates(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise Refusal(f"duplicate key {key!r} in JSON input")
        obj[key] = value
    return obj


def strict_loads(text: str):
    """JSON parsing with the app verifier's strictness: duplicate keys
    are rejected at any depth (the TS parseStrictJson rule)."""
    return json.loads(text, object_pairs_hook=_reject_duplicates)


def load_artifact(raw: bytes):
    return strict_loads(raw.decode("utf-8"))


def artifact_release_id(key: str, parsed) -> str:
    if key == "devices":
        return parsed["meta"]["catalogReleaseId"]
    return parsed["catalogReleaseId"]


def rewrite_release_id(raw: bytes, old_id: str, new_id: str) -> bytes:
    """Replace the single embedded catalogReleaseId value, byte-surgical."""
    needle = f'"catalogReleaseId": "{old_id}"'.encode()
    if raw.count(needle) != 1:
        raise Refusal(
            f"expected exactly one embedded catalogReleaseId {old_id!r}, "
            f"found {raw.count(needle)}"
        )
    return raw.replace(needle, f'"catalogReleaseId": "{new_id}"'.encode())


# ----------------------------------------------------------------- diff

def _browser_versions(desktop) -> dict:
    out = {}
    for platform, pdata in desktop["platforms"].items():
        for browser, bdata in pdata["browsers"].items():
            majors = set()
            for v in bdata["versions"]:
                majors.add(str(v["uaVersion"]).split(".")[0])
            out[(platform, browser)] = majors
    return out


def diff_catalogs(prev: dict, nxt: dict) -> dict:
    """Removals (and additions, for the report) between two parsed
    catalog snapshots {"desktop": ..., "devices": ..., "uaTemplates": ...}.
    Removal identities match the manifest's breakingChanges format."""
    removed_devices = sorted(
        {d["id"] for d in prev["devices"]["android"]}
        - {d["id"] for d in nxt["devices"]["android"]}
    )
    added_devices = sorted(
        {d["id"] for d in nxt["devices"]["android"]}
        - {d["id"] for d in prev["devices"]["android"]}
    )
    prev_b = _browser_versions(prev["desktop"])
    next_b = _browser_versions(nxt["desktop"])
    removed_versions = set()
    for key, majors in prev_b.items():
        for major in majors - next_b.get(key, set()):
            removed_versions.add(f"{key[1]}-{major}")
    removed_templates = sorted(
        {r["id"] for r in prev["uaTemplates"]["records"]}
        - {r["id"] for r in nxt["uaTemplates"]["records"]}
    )
    added_templates = sorted(
        {r["id"] for r in nxt["uaTemplates"]["records"]}
        - {r["id"] for r in prev["uaTemplates"]["records"]}
    )
    return {
        "removedDevices": removed_devices,
        "removedBrowserVersions": sorted(removed_versions),
        "removedTemplates": removed_templates,
        "addedDevices": added_devices,
        "addedTemplates": added_templates,
    }


def breaking_changes(diff: dict) -> dict:
    return {
        "removedDevices": diff["removedDevices"],
        "removedBrowserVersions": diff["removedBrowserVersions"],
        "removedTemplates": diff["removedTemplates"],
    }


def has_removals(diff: dict) -> bool:
    bc = breaking_changes(diff)
    return any(bc[k] for k in bc)


def decide_sequence(prev_sequence: int, diff: dict, requested: str):
    """(sequence, releaseType) under the 5.4.8.3 rules, or Refusal."""
    removals = has_removals(diff)
    if requested == "ordinary":
        if removals:
            raise Refusal(
                "ordinary release refused: the diff removes entries "
                f"({breaking_changes(diff)}); use removal-bearing"
            )
        return prev_sequence + 1, "ordinary"
    if requested == "removal-bearing":
        if not removals:
            raise Refusal(
                "removal-bearing refused: the diff removes nothing; "
                "use ordinary"
            )
        seq = (prev_sequence // 100 + 1) * 100
        return seq, "removal-bearing"
    raise Refusal(f"unknown release type {requested!r}")


# -------------------------------------------------------------- manifest

def build_release(web: dict, predecessor, release_id: str, key_id: str,
                  requested: str, note: str):
    """web / predecessor: {artifactKey: raw bytes}. Returns
    (files {name: bytes}, report dict). The manifest is unsigned here;
    its canonical bytes are what `sign` consumes."""
    parsed_web = {k: load_artifact(v) for k, v in web.items()}
    old_id = artifact_release_id("desktop", parsed_web["desktop"])
    for key in ARTIFACTS:
        rid = artifact_release_id(key, parsed_web[key])
        if rid != old_id:
            raise Refusal(f"artifacts disagree on release id: {rid} != {old_id}")
    rewritten = {
        k: rewrite_release_id(v, old_id, release_id) for k, v in web.items()
    }
    parsed_new = {k: load_artifact(v) for k, v in rewritten.items()}

    if predecessor is None:
        # No published predecessor: the bundled baseline is the
        # predecessor (pre-flight finding, 5.4.8.6). Its sequence is
        # read from the bundled manifest the caller supplies as the
        # predecessor snapshot's manifest — handled by the caller
        # passing predecessor files. This branch is a hard stop.
        raise Refusal(
            "a predecessor snapshot is required (for the first release, "
            "pass the bundled baseline artifacts + manifest)"
        )
    prev_parsed = predecessor["parsed"]
    prev_sequence = predecessor["sequence"]
    diff = diff_catalogs(prev_parsed, parsed_new)
    sequence, release_type = decide_sequence(prev_sequence, diff, requested)

    prev_manifest = predecessor["manifest"]
    artifacts = {}
    for key, name in ARTIFACTS.items():
        data = rewritten[key]
        from_entry = prev_manifest["artifacts"][key]
        artifacts[key] = {
            "file": name,
            "dataVersion": from_entry["dataVersion"],
            "schemaVersion": from_entry["schemaVersion"],
            "sha256": hashlib.sha256(data).hexdigest(),
            "sizeBytes": len(data),
        }
        # dataVersion follows the artifact itself when it declares one.
        declared = parsed_new[key].get("dataVersion") or (
            parsed_new[key].get("meta", {}).get("dataVersion")
        )
        if declared:
            artifacts[key]["dataVersion"] = declared
    manifest = {
        "schemaVersion": 1,
        "catalogReleaseId": release_id,
        "releaseSequence": sequence,
        "releaseType": release_type,
        "signing": {
            "status": "signed",
            "algorithm": "ed25519",
            "keyId": key_id,
            "signature": None,
            "note": note,
        },
        "artifacts": artifacts,
    }
    if release_type == "removal-bearing":
        manifest["breakingChanges"] = breaking_changes(diff)
    files = {name: rewritten[key] for key, name in ARTIFACTS.items()}
    files["catalog-manifest.json"] = canonicalize(manifest).encode("utf-8")
    report = {
        "releaseId": release_id,
        "releaseSequence": sequence,
        "releaseType": release_type,
        "predecessorReleaseId": predecessor["releaseId"],
        "predecessorSequence": prev_sequence,
        "diff": diff,
        "breakingChanges": breaking_changes(diff) if release_type == "removal-bearing" else None,
    }
    return files, report


def sign_manifest(manifest_bytes: bytes, key_pem: bytes, key_id: str) -> bytes:
    """Detached envelope for the canonical manifest bytes. The caller
    owns key custody; this function never prints key material."""
    from cryptography.hazmat.primitives.asymmetric.ed25519 import (
        Ed25519PrivateKey,
    )
    from cryptography.hazmat.primitives.serialization import (
        load_pem_private_key,
    )

    key = load_pem_private_key(key_pem, password=None)
    if not isinstance(key, Ed25519PrivateKey):
        raise Refusal("the signing key is not an Ed25519 private key")
    message = DOMAIN_SEPARATOR + b"\x00" + manifest_bytes
    signature = key.sign(message)
    envelope = {
        "key_id": key_id,
        "algorithm": "ed25519",
        "signature": __import__("base64").b64encode(signature).decode(),
    }
    return json.dumps(envelope, separators=(",", ":")).encode()


# ------------------------------------------------------------------ CLI

def _read_dir_web(path):
    import os

    out = {}
    for key, name in ARTIFACTS.items():
        with open(os.path.join(path, name), "rb") as f:
            out[key] = f.read()
    return out


def _read_predecessor(path):
    import os

    web = _read_dir_web(path)
    with open(os.path.join(path, "catalog-manifest.json"), "rb") as f:
        manifest = strict_loads(f.read().decode("utf-8"))
    return {
        "parsed": {k: load_artifact(v) for k, v in web.items()},
        "manifest": manifest,
        "sequence": manifest["releaseSequence"],
        "releaseId": manifest["catalogReleaseId"],
    }


def main(argv=None):
    ap = argparse.ArgumentParser(prog="publish_catalog")
    sub = ap.add_subparsers(dest="cmd", required=True)
    b = sub.add_parser("build")
    b.add_argument("--web", required=True)
    b.add_argument("--predecessor", required=True)
    b.add_argument("--release-id", required=True)
    b.add_argument("--out", required=True)
    b.add_argument("--key-id", default="nexora-catalog-1")
    b.add_argument("--type", dest="rtype", default="ordinary",
                   choices=["ordinary", "removal-bearing"])
    b.add_argument("--note", default="Signed catalog release.")
    s = sub.add_parser("sign")
    s.add_argument("--manifest", required=True)
    s.add_argument("--key", required=True)
    s.add_argument("--key-id", default="nexora-catalog-1")
    s.add_argument("--out", required=True)
    args = ap.parse_args(argv)

    try:
        if args.cmd == "build":
            import os

            web = _read_dir_web(args.web)
            predecessor = _read_predecessor(args.predecessor)
            files, report = build_release(
                web, predecessor, args.release_id, args.key_id,
                args.rtype, args.note,
            )
            os.makedirs(args.out, exist_ok=True)
            for name, data in files.items():
                with open(os.path.join(args.out, name), "wb") as f:
                    f.write(data)
            with open(os.path.join(args.out, "release-report.json"), "w") as f:
                json.dump(report, f, indent=2, sort_keys=True)
            print(json.dumps(report, indent=2, sort_keys=True))
            return 0
        if args.cmd == "sign":
            with open(args.manifest, "rb") as f:
                manifest_bytes = f.read()
            with open(args.key, "rb") as f:
                key_pem = f.read()
            envelope = sign_manifest(manifest_bytes, key_pem, args.key_id)
            with open(args.out, "wb") as f:
                f.write(envelope)
            print("signed")
            return 0
    except Refusal as e:
        print(f"REFUSED: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
