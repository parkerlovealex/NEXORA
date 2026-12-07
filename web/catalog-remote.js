/* NEXORA website catalog consumer (v2.3.0 Stage 2D.2).
 *
 * The website-side equivalent of the Windows catalog pipeline
 * (Stage 1/2A–2C, accepted): pointer discovery, signed-manifest
 * verification, manifest-driven artifact download, whole-snapshot
 * validation, durable storage, explicit activation and rollback.
 *
 * Discovery (discovery only — the signed manifest is the sole trust
 * root):
 *   1. the static pointer catalog-latest.json on GitHub Pages,
 *   2. the same pointer via the raw GitHub mirror — only when the
 *      primary produced no pointer document (transport failure or a
 *      non-200); a pointer that ARRIVES but fails validation fails
 *      the check closed and no other source is tried,
 *   3. ONE bounded GitHub API attempt — only when both static
 *      sources produced no pointer document. An API 403/429 with
 *      rate-limit headers is a distinct "rate-limited" outcome.
 *
 * Verification (the same contract the app implements):
 *   - signed bytes = ASCII "nexora-catalog-manifest-v1" + 0x00
 *                    + the manifest's RFC 8785 canonical bytes;
 *   - the manifest must be byte-identical to its canonical form;
 *   - artifact roles come from a manifest-driven registry (desktop,
 *     devices, uaTemplates required; uaCatalog and the Tier-2
 *     groupedIndex optional) — unknown roles and unsupported schema
 *     versions are rejected, and only files the signed manifest
 *     references are ever downloaded;
 *   - every artifact's exact size and SHA-256 must match the signed
 *     manifest; the grouped index is streamed with an incremental
 *     SHA-256 under a 256 MiB cap and stored in IndexedDB;
 *   - the unified dataset is accepted only when its recomputed
 *     internal checksum, its recorded checksum and the signed
 *     manifest entry's datasetChecksum all three agree, its schema
 *     version is the supported version (1), and its catalog_version
 *     equals the manifest release id. The manifest entry's
 *     dataVersion is a data-revision identifier: format-validated,
 *     never equated with catalog_version (sequence 6 legitimately
 *     carries catalog_version 2026.12.05.2 with dataVersion
 *     2026.12.05.1 — the accepted Windows identity semantics);
 *   - sequences follow the release rules: an ordinary release is the
 *     active sequence + 1, a removal-bearing release lands on the
 *     next multiple of 100 and is NEVER activated by this consumer
 *     without its own authenticated removal-list confirmation — it
 *     is reported as confirmation-required and the active catalog is
 *     left untouched (fail closed).
 *
 * Activation: checking never downloads artifacts and never activates
 * anything. Download + activation happen only on the explicit user
 * action (activateUpdate). A page session stays pinned to the
 * snapshot it resolved at load; a newly activated snapshot applies
 * to subsequent sessions. Explicit rollback to the previous verified
 * snapshot is preserved. Every failure is fail-closed: the active
 * stored catalog (and the bundled fallback) is left exactly as it
 * was, and a failed unified update is never silently treated as a
 * successful legacy fallback.
 *
 * The bundled sequence-3 catalog remains the compatibility fallback:
 * it is legacy-only and UNSIGNED, is never represented as a signed
 * verified snapshot, and cannot provide a unified catalog.
 *
 * This script does not feed the UA generator (Stage 2D.2 is the data
 * layer only): the generator keeps reading the bundled web/
 * artifacts exactly as it does today. The verified snapshot is
 * surfaced as data on window.NexoraCatalogRemote (session facade,
 * status, check, activation, rollback).
 */
(function (root) {
  "use strict";

  /* ------------------------- strict JSON parsing -------------------------
   * Port of catalogVerify.ts parseStrictJson: JSON.parse cannot see
   * duplicate object keys, and a signature scheme whose parser tolerates
   * them lets two readers disagree about what was signed. This parser
   * accepts exactly the JSON grammar and rejects duplicate keys,
   * trailing input, non-finite numbers and unescaped control chars. */

  var MAX_DEPTH = 64;

  function parseStrictJson(text) {
    var pos = 0;
    var len = text.length;
    function err(msg) { return new Error("strict JSON: " + msg + " at offset " + pos); }
    function skipWs() {
      while (pos < len) {
        var c = text.charCodeAt(pos);
        if (c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d) pos++;
        else break;
      }
    }
    function parseValue(depth) {
      if (depth > MAX_DEPTH) throw err("nesting too deep");
      skipWs();
      if (pos >= len) throw err("unexpected end of input");
      var c = text[pos];
      if (c === "{") return parseObject(depth);
      if (c === "[") return parseArray(depth);
      if (c === '"') return parseString();
      if (c === "t") return literal("true", true);
      if (c === "f") return literal("false", false);
      if (c === "n") return literal("null", null);
      if (c === "-" || (c >= "0" && c <= "9")) return parseNumber();
      throw err("unexpected character " + JSON.stringify(c));
    }
    function literal(word, value) {
      if (text.startsWith(word, pos)) { pos += word.length; return value; }
      throw err("invalid literal");
    }
    function parseObject(depth) {
      pos++; // {
      // Null-prototype object: a "__proto__" key in the input must
      // become an ordinary own property, never a prototype mutation.
      var obj = Object.create(null);
      var seen = new Set();
      skipWs();
      if (text[pos] === "}") { pos++; return obj; }
      for (;;) {
        skipWs();
        if (text[pos] !== '"') throw err("object key must be a string");
        var key = parseString();
        if (seen.has(key)) throw err("duplicate key " + JSON.stringify(key));
        seen.add(key);
        skipWs();
        if (text[pos] !== ":") throw err("expected ':' after object key");
        pos++;
        obj[key] = parseValue(depth + 1);
        skipWs();
        if (text[pos] === ",") { pos++; continue; }
        if (text[pos] === "}") { pos++; return obj; }
        throw err("expected ',' or '}' in object");
      }
    }
    function parseArray(depth) {
      pos++; // [
      var arr = [];
      skipWs();
      if (text[pos] === "]") { pos++; return arr; }
      for (;;) {
        arr.push(parseValue(depth + 1));
        skipWs();
        if (text[pos] === ",") { pos++; continue; }
        if (text[pos] === "]") { pos++; return arr; }
        throw err("expected ',' or ']' in array");
      }
    }
    function parseString() {
      pos++; // opening quote
      var out = "";
      for (;;) {
        if (pos >= len) throw err("unterminated string");
        var code = text.charCodeAt(pos);
        if (code === 0x22) { pos++; return out; }
        if (code === 0x5c) {
          pos++;
          if (pos >= len) throw err("unterminated escape");
          var e = text[pos];
          if (e === '"' || e === "\\" || e === "/") out += e;
          else if (e === "b") out += "\b";
          else if (e === "f") out += "\f";
          else if (e === "n") out += "\n";
          else if (e === "r") out += "\r";
          else if (e === "t") out += "\t";
          else if (e === "u") {
            var hex = text.slice(pos + 1, pos + 5);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) throw err("invalid \\u escape");
            var unit = parseInt(hex, 16);
            pos += 4;
            if (unit >= 0xd800 && unit <= 0xdbff) {
              if (text[pos + 1] !== "\\" || text[pos + 2] !== "u") {
                throw err("unpaired high surrogate in string");
              }
              var hex2 = text.slice(pos + 3, pos + 7);
              if (!/^[0-9a-fA-F]{4}$/.test(hex2)) throw err("invalid \\u escape");
              var low = parseInt(hex2, 16);
              if (low < 0xdc00 || low > 0xdfff) throw err("unpaired high surrogate in string");
              out += String.fromCharCode(unit, low);
              pos += 6;
            } else if (unit >= 0xdc00 && unit <= 0xdfff) {
              throw err("unpaired low surrogate in string");
            } else {
              out += String.fromCharCode(unit);
            }
          } else throw err("invalid escape '\\" + e + "'");
          pos++;
          continue;
        }
        if (code < 0x20) throw err("unescaped control character in string");
        out += text[pos];
        pos++;
      }
    }
    function parseNumber() {
      var start = pos;
      if (text[pos] === "-") pos++;
      if (text[pos] === "0") pos++;
      else if (text[pos] >= "1" && text[pos] <= "9") {
        while (text[pos] >= "0" && text[pos] <= "9") pos++;
      } else throw err("invalid number");
      if (text[pos] === ".") {
        pos++;
        if (!(text[pos] >= "0" && text[pos] <= "9")) throw err("invalid fraction");
        while (text[pos] >= "0" && text[pos] <= "9") pos++;
      }
      if (text[pos] === "e" || text[pos] === "E") {
        pos++;
        if (text[pos] === "+" || text[pos] === "-") pos++;
        if (!(text[pos] >= "0" && text[pos] <= "9")) throw err("invalid exponent");
        while (text[pos] >= "0" && text[pos] <= "9") pos++;
      }
      var value = Number(text.slice(start, pos));
      if (!Number.isFinite(value)) throw err("number out of range");
      return value;
    }
    var value = parseValue(0);
    skipWs();
    if (pos !== len) throw err("trailing characters after the JSON value");
    return value;
  }

  /* --------------------- RFC 8785 canonicalization -----------------------
   * Canonical JSON per RFC 8785 (JCS): object keys sorted by UTF-16
   * code unit, no whitespace, strings escaped exactly as JSON.stringify
   * escapes them, numbers serialized by the ECMAScript Number
   * algorithm — which is what the RFC normatively references. */

  function canonicalizeJson(value) {
    if (value === null) return "null";
    if (value === true) return "true";
    if (value === false) return "false";
    if (typeof value === "number") {
      if (!Number.isFinite(value)) throw new Error("canonical JSON: non-finite number");
      return String(value);
    }
    if (typeof value === "string") {
      for (var i = 0; i < value.length; i++) {
        var c = value.charCodeAt(i);
        if (c >= 0xd800 && c <= 0xdbff) {
          var next = value.charCodeAt(i + 1);
          if (!(next >= 0xdc00 && next <= 0xdfff)) {
            throw new Error("canonical JSON: unpaired surrogate in string");
          }
          i++;
        } else if (c >= 0xdc00 && c <= 0xdfff) {
          throw new Error("canonical JSON: unpaired surrogate in string");
        }
      }
      return JSON.stringify(value);
    }
    if (Array.isArray(value)) return "[" + value.map(canonicalizeJson).join(",") + "]";
    if (typeof value === "object") {
      var keys = Object.keys(value).sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
      return "{" + keys.map(function (k) { return JSON.stringify(k) + ":" + canonicalizeJson(value[k]); }).join(",") + "}";
    }
    throw new Error("canonical JSON: unsupported type " + typeof value);
  }

  /* ------------------------------ Ed25519 --------------------------------
   * Port of catalogVerify.ts. The canonical-encoding and small-order
   * checks always run locally first, so strictness is identical on
   * every runtime; the verification equation is delegated to the
   * platform's WebCrypto Ed25519 where available and falls back to the
   * pure-JavaScript implementation where it is not. Any platform error
   * fails closed. */

  var FIELD_P = (1n << 255n) - 19n;
  var GROUP_L = (1n << 252n) + 27742317777372353535851937790883648493n;
  var SQRT_M1 = null; // computed lazily below (needs modPow)
  var BASE_X = 15112221349535400772501151409588531511454012693041857206046113283949847762202n;
  var BASE_Y = 46316835694926478169428394003475163141307993866256225615783033603165251855960n;

  function modPow(base, exp, mod) {
    var result = 1n;
    var b = ((base % mod) + mod) % mod;
    var e = exp;
    while (e > 0n) {
      if (e & 1n) result = (result * b) % mod;
      b = (b * b) % mod;
      e >>= 1n;
    }
    return result;
  }
  function modInv(a, mod) { return modPow(a, mod - 2n, mod); }

  var cachedD = null;
  function curveD() {
    if (cachedD === null) {
      cachedD = ((FIELD_P - 121665n) * modInv(121666n, FIELD_P)) % FIELD_P;
    }
    return cachedD;
  }
  function sqrtM1() {
    if (SQRT_M1 === null) SQRT_M1 = modPow(2n, (FIELD_P - 1n) / 4n, FIELD_P);
    return SQRT_M1;
  }

  function toExt(x, y) { return { x: x, y: y, t: (x * y) % FIELD_P, z: 1n }; }

  function pointAdd(p, q) {
    var d2 = (2n * curveD()) % FIELD_P;
    var a = ((p.y - p.x + FIELD_P) % FIELD_P) * ((q.y - q.x + FIELD_P) % FIELD_P) % FIELD_P;
    var b = ((p.y + p.x) % FIELD_P) * ((q.y + q.x) % FIELD_P) % FIELD_P;
    var c = d2 * p.t % FIELD_P * q.t % FIELD_P;
    var dd = 2n * p.z % FIELD_P * q.z % FIELD_P;
    var e = (b - a + FIELD_P) % FIELD_P;
    var f = (dd - c + FIELD_P) % FIELD_P;
    var g = (dd + c) % FIELD_P;
    var h = (b + a) % FIELD_P;
    return { x: (e * f) % FIELD_P, y: (g * h) % FIELD_P, t: (e * h) % FIELD_P, z: (f * g) % FIELD_P };
  }

  function pointDouble(p) {
    var a = p.x * p.x % FIELD_P;
    var b = p.y * p.y % FIELD_P;
    var c = 2n * p.z % FIELD_P * p.z % FIELD_P;
    var dd = (FIELD_P - a) % FIELD_P;
    var e = ((p.x + p.y) % FIELD_P) ** 2n % FIELD_P;
    var eFull = (e - a - b + 2n * FIELD_P) % FIELD_P;
    var g = (dd + b) % FIELD_P;
    var f = (g - c + FIELD_P) % FIELD_P;
    var h = (dd - b + FIELD_P) % FIELD_P;
    return { x: (eFull * f) % FIELD_P, y: (g * h) % FIELD_P, t: (eFull * h) % FIELD_P, z: (f * g) % FIELD_P };
  }

  function scalarMult(point, scalar) {
    var acc = { x: 0n, y: 1n, t: 0n, z: 1n };
    var addend = point;
    var s = scalar;
    while (s > 0n) {
      if (s & 1n) acc = pointAdd(acc, addend);
      addend = pointDouble(addend);
      s >>= 1n;
    }
    return acc;
  }

  function pointDecode(bytes) {
    if (bytes.length !== 32) return null;
    var y = 0n;
    for (var i = 31; i >= 0; i--) y = (y << 8n) | BigInt(bytes[i]);
    var sign = (y >> 255n) & 1n;
    y &= (1n << 255n) - 1n;
    if (y >= FIELD_P) return null;
    var y2 = y * y % FIELD_P;
    var xx = (y2 - 1n + FIELD_P) % FIELD_P * modInv((curveD() * y2 + 1n) % FIELD_P, FIELD_P) % FIELD_P;
    var x = modPow(xx, (FIELD_P + 3n) / 8n, FIELD_P);
    if ((x * x - xx + FIELD_P) % FIELD_P !== 0n) {
      x = x * sqrtM1() % FIELD_P;
      if ((x * x - xx + FIELD_P) % FIELD_P !== 0n) return null;
    }
    if (x === 0n && sign === 1n) return null;
    if ((x & 1n) !== sign) x = (FIELD_P - x) % FIELD_P;
    return toExt(x, y);
  }

  function leInt(bytes) {
    var v = 0n;
    for (var i = bytes.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[i]);
    return v;
  }

  function sha512(bytes) {
    return crypto.subtle.digest("SHA-512", bytes).then(
      function (d) { return new Uint8Array(d); },
      function () { return null; }
    );
  }

  function isSmallOrder(point) {
    var p8 = scalarMult(point, 8n);
    return p8.x === 0n && p8.y === p8.z;
  }

  function decodeCheckedPoint(bytes) {
    var point = pointDecode(bytes);
    if (point === null || isSmallOrder(point)) return null;
    var lTimes = scalarMult(point, GROUP_L);
    if (lTimes.x !== 0n || lTimes.y !== lTimes.z) return null;
    return point;
  }

  /** RFC 8032 verification, pure JavaScript: [S]B == R + [H(R,A,M)]A,
   *  with S < L, canonical point encodings, and small-order points
   *  rejected. The fallback for runtimes without WebCrypto Ed25519
   *  and the reference the platform path is cross-checked against. */
  async function verifyEd25519Pure(publicKey, message, signature) {
    if (signature.length !== 64 || publicKey.length !== 32) return false;
    var rBytes = signature.subarray(0, 32);
    var s = leInt(signature.subarray(32, 64));
    if (s >= GROUP_L) return false;
    var aPoint = decodeCheckedPoint(publicKey);
    var rPoint = decodeCheckedPoint(rBytes);
    if (aPoint === null || rPoint === null) return false;
    var digestInput = new Uint8Array(32 + 32 + message.length);
    digestInput.set(rBytes, 0);
    digestInput.set(publicKey, 32);
    digestInput.set(message, 64);
    var hash = await sha512(digestInput);
    if (hash === null) return false;
    var h = leInt(hash) % GROUP_L;
    var left = scalarMult(toExt(BASE_X, BASE_Y), s);
    var right = pointAdd(rPoint, scalarMult(aPoint, h));
    return (
      (left.x * right.z) % FIELD_P === (right.x * left.z) % FIELD_P &&
      (left.y * right.z) % FIELD_P === (right.y * left.z) % FIELD_P
    );
  }

  var webCryptoProbe = null;
  function webCryptoEd25519Available() {
    if (webCryptoProbe === null) {
      webCryptoProbe = (async function () {
        try {
          if (typeof crypto === "undefined" || !crypto.subtle || !crypto.subtle.importKey) return false;
          var probe = new Uint8Array(32).fill(0x66);
          probe[0] = 0x58;
          await crypto.subtle.importKey("raw", probe, "Ed25519", false, ["verify"]);
          return true;
        } catch (e) {
          return false;
        }
      })();
    }
    return webCryptoProbe;
  }

  async function verifyEd25519Signature(publicKey, message, signature) {
    if (publicKey.length !== 32 || signature.length !== 64) return false;
    if (decodeCheckedPoint(publicKey) === null) return false;
    if (decodeCheckedPoint(signature.subarray(0, 32)) === null) return false;
    if (leInt(signature.subarray(32, 64)) >= GROUP_L) return false;
    if (await webCryptoEd25519Available()) {
      try {
        var key = await crypto.subtle.importKey("raw", publicKey, "Ed25519", false, ["verify"]);
        return await crypto.subtle.verify("Ed25519", key, signature, message);
      } catch (e) {
        return false;
      }
    }
    return verifyEd25519Pure(publicKey, message, signature);
  }

  /* --------------------------- trusted keys ------------------------------
   * The same compiled-in slot table as the app (catalogKeys.ts): the
   * verifier accepts a manifest only when its key id names a populated
   * slot. Only public keys live here. */

  var CATALOG_PUBLIC_KEY_SLOTS = [
    { slot: 1, keyId: "nexora-catalog-1", publicKeyBase64: "rX3KuDDgiworoiYGN1zM8PxniW0KTaO763uatWBcLSk=" },
    { slot: 2, keyId: null, publicKeyBase64: null },
  ];

  function catalogKeySlot(keyId, slots) {
    var table = slots || CATALOG_PUBLIC_KEY_SLOTS;
    for (var i = 0; i < table.length; i++) {
      var s = table[i];
      if (s.keyId !== null && s.keyId === keyId && s.publicKeyBase64 !== null) return s;
    }
    return null;
  }

  function decodeBase64Strict(text) {
    if (typeof text !== "string" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(text)) {
      return null;
    }
    try {
      var bin = atob(text);
      var out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      if (btoa(bin) !== text) return null;
      return out;
    } catch (e) {
      return null;
    }
  }

  /* --------------------- signed-manifest verification ---------------------
   * Port of catalogVerify.ts verifySignedCatalogManifest. Fail-closed,
   * in this order: strict-parse the manifest -> canonicalize -> the
   * downloaded bytes must EQUAL the canonical form byte for byte ->
   * parse the envelope -> key-id agreement and trusted-slot lookup ->
   * Ed25519 signature check -> the signed fields' own semantics. */

  var DOMAIN_SEPARATOR = "nexora-catalog-manifest-v1";
  var MAX_MANIFEST_BYTES = 1 << 20;
  var MAX_ENVELOPE_BYTES = 16 * 1024;

  function isStrArr(v) {
    return Array.isArray(v) && v.every(function (x) { return typeof x === "string" && x !== ""; });
  }

  async function verifySignedCatalogManifest(manifestBytes, envelopeBytes, slots) {
    var fail = function (error) { return { ok: false, error: error }; };
    if (manifestBytes.length === 0 || manifestBytes.length > MAX_MANIFEST_BYTES) {
      return fail("manifest size out of bounds");
    }
    if (envelopeBytes.length === 0 || envelopeBytes.length > MAX_ENVELOPE_BYTES) {
      return fail("envelope size out of bounds");
    }
    var manifestText, envelopeText;
    try {
      manifestText = new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes);
      envelopeText = new TextDecoder("utf-8", { fatal: true }).decode(envelopeBytes);
    } catch (e) {
      return fail("manifest or envelope is not valid UTF-8");
    }
    var manifest;
    try {
      manifest = parseStrictJson(manifestText);
    } catch (e) {
      return fail("manifest rejected: " + e.message);
    }
    if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
      return fail("manifest is not a JSON object");
    }
    var canonicalBytes;
    try {
      canonicalBytes = new TextEncoder().encode(canonicalizeJson(manifest));
    } catch (e) {
      return fail("manifest cannot be canonicalized: " + e.message);
    }
    if (
      canonicalBytes.length !== manifestBytes.length ||
      !canonicalBytes.every(function (b, i) { return b === manifestBytes[i]; })
    ) {
      return fail("manifest bytes are not the canonical form of their content");
    }
    var envelope;
    try {
      envelope = parseStrictJson(envelopeText);
    } catch (e) {
      return fail("envelope rejected: " + e.message);
    }
    if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) {
      return fail("envelope is not a JSON object");
    }
    if (envelope.algorithm !== "ed25519") return fail("envelope algorithm is not ed25519");
    if (typeof envelope.key_id !== "string" || envelope.key_id === "") {
      return fail("envelope key_id is missing");
    }
    var signature = decodeBase64Strict(envelope.signature);
    if (signature === null || signature.length !== 64) {
      return fail("envelope signature is not a 64-byte base64 Ed25519 signature");
    }
    var signing = manifest.signing;
    if (!signing || typeof signing !== "object" || Array.isArray(signing)) {
      return fail("manifest has no signing block");
    }
    if (signing.keyId !== envelope.key_id) {
      return fail("manifest signing.keyId does not match the envelope key_id");
    }
    var slot = catalogKeySlot(envelope.key_id, slots);
    if (slot === null) return fail("untrusted catalog key id: " + envelope.key_id);
    var publicKey = decodeBase64Strict(slot.publicKeyBase64);
    if (publicKey === null || publicKey.length !== 32) {
      return fail("trusted slot holds a malformed public key");
    }
    var message = new Uint8Array(canonicalBytes.length + DOMAIN_SEPARATOR.length + 1);
    message.set(new TextEncoder().encode(DOMAIN_SEPARATOR), 0);
    message[DOMAIN_SEPARATOR.length] = 0;
    message.set(canonicalBytes, DOMAIN_SEPARATOR.length + 1);
    if (!(await verifyEd25519Signature(publicKey, message, signature))) {
      return fail("Ed25519 signature does not verify");
    }
    if (signing.status !== "signed") return fail("manifest signing.status is not 'signed'");
    if (signing.algorithm !== "ed25519") return fail("manifest signing.algorithm is not ed25519");

    var isSafeInt = function (v) { return typeof v === "number" && Number.isSafeInteger(v); };
    if (typeof manifest.catalogReleaseId !== "string" || manifest.catalogReleaseId === "") {
      return fail("manifest catalogReleaseId is missing");
    }
    if (!isSafeInt(manifest.releaseSequence) || manifest.releaseSequence < 0) {
      return fail("manifest releaseSequence is not a non-negative safe integer");
    }
    if (!isSafeInt(manifest.schemaVersion) || manifest.schemaVersion < 1) {
      return fail("manifest schemaVersion is not a positive safe integer");
    }
    var artifacts = manifest.artifacts;
    if (artifacts !== undefined && artifacts !== null) {
      if (typeof artifacts !== "object" || Array.isArray(artifacts)) {
        return fail("manifest artifacts section is malformed");
      }
      var entries = Object.entries(artifacts);
      for (var i = 0; i < entries.length; i++) {
        var key = entries[i][0], entry = entries[i][1];
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          return fail("manifest artifacts section is malformed");
        }
        if (entry.sizeBytes !== undefined && (!isSafeInt(entry.sizeBytes) || entry.sizeBytes < 0)) {
          return fail("artifact sizeBytes is not a non-negative safe integer");
        }
        if (entry.schemaVersion !== undefined && (!isSafeInt(entry.schemaVersion) || entry.schemaVersion < 1)) {
          return fail("artifact schemaVersion is not a positive safe integer");
        }
        if (
          key === "uaCatalog" &&
          (typeof entry.datasetChecksum !== "string" || !/^[0-9a-f]{64}$/.test(entry.datasetChecksum))
        ) {
          return fail("uaCatalog datasetChecksum is missing or malformed");
        }
      }
    }

    var releaseType = manifest.releaseType;
    if (releaseType !== "ordinary" && releaseType !== "removal-bearing") {
      return fail("manifest releaseType is missing or not a known classification");
    }
    var breakingChanges = null;
    var bc = manifest.breakingChanges;
    if (releaseType === "removal-bearing") {
      if (!bc || typeof bc !== "object" || Array.isArray(bc)) {
        return fail("removal-bearing manifest carries no breakingChanges section");
      }
      if (!isStrArr(bc.removedDevices) || !isStrArr(bc.removedBrowserVersions) || !isStrArr(bc.removedTemplates)) {
        return fail("breakingChanges lists are missing or malformed");
      }
      if (bc.removedDevices.length + bc.removedBrowserVersions.length + bc.removedTemplates.length === 0) {
        return fail("removal-bearing manifest lists no removals");
      }
      breakingChanges = {
        removedDevices: bc.removedDevices.slice(),
        removedBrowserVersions: bc.removedBrowserVersions.slice(),
        removedTemplates: bc.removedTemplates.slice(),
      };
    } else if (bc !== undefined && bc !== null) {
      var rd = bc.removedDevices || [], rb = bc.removedBrowserVersions || [], rt = bc.removedTemplates || [];
      if (
        typeof bc !== "object" || Array.isArray(bc) ||
        !isStrArr(rd) || !isStrArr(rb) || !isStrArr(rt) ||
        rd.length + rb.length + rt.length > 0
      ) {
        return fail("ordinary manifest carries removals in its breakingChanges section");
      }
    }

    return {
      ok: true,
      keyId: envelope.key_id,
      slot: slot.slot,
      releaseType: releaseType,
      breakingChanges: breakingChanges,
      manifest: manifest,
    };
  }

  /* --------------------------- SHA-256 -----------------------------------
   * sha256Hex is the one-shot WebCrypto digest used for the small
   * artifacts. The grouped device index (tens of MB, 256 MiB cap)
   * is hashed INCREMENTALLY while it streams: createSha256 is a
   * self-contained FIPS 180-4 implementation whose update() accepts
   * arbitrary chunk boundaries; the test suite pins it against
   * WebCrypto on every boundary class. */

  async function sha256Hex(bytes) {
    try {
      var digest = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest)).map(function (b) {
        return b.toString(16).padStart(2, "0");
      }).join("");
    } catch (e) {
      return null;
    }
  }

  var SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  function createSha256() {
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var buffer = new Uint8Array(64);
    var bufferLength = 0;
    var totalLength = 0;
    var w = new Int32Array(64);

    function compress(block, offset) {
      for (var t = 0; t < 16; t++) {
        w[t] = (block[offset + t * 4] << 24) | (block[offset + t * 4 + 1] << 16) |
          (block[offset + t * 4 + 2] << 8) | block[offset + t * 4 + 3];
      }
      for (var t2 = 16; t2 < 64; t2++) {
        var s0 = ((w[t2 - 15] >>> 7) | (w[t2 - 15] << 25)) ^ ((w[t2 - 15] >>> 18) | (w[t2 - 15] << 14)) ^ (w[t2 - 15] >>> 3);
        var s1 = ((w[t2 - 2] >>> 17) | (w[t2 - 2] << 15)) ^ ((w[t2 - 2] >>> 19) | (w[t2 - 2] << 13)) ^ (w[t2 - 2] >>> 10);
        w[t2] = (w[t2 - 16] + s0 + w[t2 - 7] + s1) | 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (var t3 = 0; t3 < 64; t3++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var ch = (e & f) ^ (~e & g);
        var temp1 = (hh + S1 + ch + SHA256_K[t3] + w[t3]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;
        hh = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }

    return {
      update: function (chunk) {
        totalLength += chunk.length;
        var offset = 0;
        if (bufferLength > 0) {
          var take = Math.min(64 - bufferLength, chunk.length);
          buffer.set(chunk.subarray(0, take), bufferLength);
          bufferLength += take;
          offset += take;
          if (bufferLength === 64) {
            compress(buffer, 0);
            bufferLength = 0;
          }
        }
        while (offset + 64 <= chunk.length) {
          compress(chunk, offset);
          offset += 64;
        }
        if (offset < chunk.length) {
          buffer.set(chunk.subarray(offset), 0);
          bufferLength = chunk.length - offset;
        }
      },
      digestHex: function () {
        var bitLengthLow = (totalLength << 3) >>> 0;
        var bitLengthHigh = Math.floor(totalLength / 0x20000000) >>> 0;
        var padLength = bufferLength < 56 ? 56 - bufferLength : 120 - bufferLength;
        var tail = new Uint8Array(padLength + 8);
        tail[0] = 0x80;
        var view = new DataView(tail.buffer);
        view.setUint32(padLength, bitLengthHigh);
        view.setUint32(padLength + 4, bitLengthLow);
        // Feed the padding through the same buffered path (totalLength
        // is no longer consulted after this point).
        var offset = 0;
        if (bufferLength > 0) {
          var take = Math.min(64 - bufferLength, tail.length);
          buffer.set(tail.subarray(0, take), bufferLength);
          bufferLength += take;
          offset += take;
          if (bufferLength === 64) { compress(buffer, 0); bufferLength = 0; }
        }
        while (offset + 64 <= tail.length) { compress(tail, offset); offset += 64; }
        if (offset < tail.length) {
          buffer.set(tail.subarray(offset), 0);
          bufferLength = tail.length - offset;
        }
        if (bufferLength !== 0) throw new Error("sha256: internal padding error");
        return h.map(function (x) {
          return ("00000000" + (x >>> 0).toString(16)).slice(-8);
        }).join("");
      },
    };
  }

  /** Hash a byte string in fixed-size slices through the incremental
   *  implementation (used for stored grouped-index values, whose
   *  bytes may arrive as one large buffer). */
  function sha256HexChunked(bytes, chunkSize) {
    var hasher = createSha256();
    var step = chunkSize || 1024 * 1024;
    for (var offset = 0; offset < bytes.length; offset += step) {
      hasher.update(bytes.subarray(offset, Math.min(offset + step, bytes.length)));
    }
    if (bytes.length === 0) hasher.update(new Uint8Array(0));
    return hasher.digestHex();
  }

  /* ------------------------- manifest schema ------------------------------
   * Port of the manifest half of catalogSchema.ts (itself a port of
   * catalog/manifest.schema.json): the structural contract every
   * manifest — bundled or remote — must satisfy. The Tier-2 grouped
   * device index is recognized exactly as the sequence-6 signed
   * manifest uses it: a fifth artifact role whose entry carries the
   * five standard fields plus tier "grouped-index" (the one tier
   * value any entry may carry). */

  var VERSION_VALUE_RE = /^\d{4}\.\d{2}\.\d{2}\.\d+$/;
  var SHA256_RE = /^[0-9a-f]{64}$/;

  function isCalendarDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1) return false;
    var leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    var days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return d <= days[m - 1];
  }
  function isVersionValue(v) {
    if (typeof v !== "string" || !VERSION_VALUE_RE.test(v)) return false;
    var parts = v.split(".").map(Number);
    return isCalendarDate(parts[0], parts[1], parts[2]);
  }
  var isObj = function (v) { return !!v && typeof v === "object" && !Array.isArray(v); };
  var hasOnlyKeys = function (v, allowed) {
    return Object.keys(v).every(function (k) { return allowed.indexOf(k) !== -1; });
  };
  var hasKeys = function (v, required) {
    return required.every(function (k) { return k in v; });
  };

  var MANIFEST_KEYS = ["schemaVersion", "catalogReleaseId", "releaseSequence", "artifacts", "signing"];
  var MANIFEST_OPTIONAL_KEYS = ["releaseType", "breakingChanges"];
  var BREAKING_CHANGE_KEYS = ["removedDevices", "removedBrowserVersions", "removedTemplates"];
  var ARTIFACT_KEYS = ["desktop", "devices", "uaTemplates"];
  var ARTIFACT_ENTRY_KEYS = ["dataVersion", "schemaVersion", "file", "sha256", "sizeBytes"];
  var ARTIFACT_ENTRY_KEYS_WITH_TIER = ARTIFACT_ENTRY_KEYS.concat(["tier"]);
  var ARTIFACT_TIERS = ["grouped-index"];
  var UA_CATALOG_ENTRY_KEYS = ARTIFACT_ENTRY_KEYS.concat(["datasetChecksum"]);
  var SIGNING_KEYS = ["status", "algorithm", "keyId", "signature", "note"];

  function validateManifestSchema(raw) {
    var bad = function (d) { return "catalog: catalog-manifest.json fails schema validation: " + d; };
    if (!isObj(raw)) return bad("root must be an object");
    if (!hasKeys(raw, MANIFEST_KEYS)) return bad("a required top-level field is missing");
    if (!hasOnlyKeys(raw, MANIFEST_KEYS.concat(MANIFEST_OPTIONAL_KEYS))) {
      return bad("an unexpected top-level field is present");
    }
    if (raw.schemaVersion !== 1) return bad("schemaVersion must be 1");
    if (!isVersionValue(raw.catalogReleaseId)) return bad("catalogReleaseId must be a YYYY.MM.DD.N version value");
    if (!Number.isInteger(raw.releaseSequence) || raw.releaseSequence < 1) {
      return bad("releaseSequence must be an integer >= 1");
    }
    if (!isObj(raw.artifacts)) return bad("artifacts must be an object");
    if (!hasKeys(raw.artifacts, ARTIFACT_KEYS)) return bad("artifacts must list desktop, devices and uaTemplates");
    if (!hasOnlyKeys(raw.artifacts, ARTIFACT_KEYS.concat(["uaCatalog", "groupedIndex"]))) {
      return bad("an unexpected artifact entry is present");
    }
    var checkTier = function (a, key) {
      if (a.tier !== undefined && ARTIFACT_TIERS.indexOf(a.tier) === -1) {
        return bad("artifacts." + key + ".tier is not a recognised tier");
      }
      return null;
    };
    var checkStandardEntry = function (a, key, expectedFile) {
      if (!isObj(a)) return bad("artifacts." + key + " must be an object");
      if (!hasKeys(a, ARTIFACT_ENTRY_KEYS)) return bad("artifacts." + key + " is missing a required field");
      if (!hasOnlyKeys(a, ARTIFACT_ENTRY_KEYS_WITH_TIER)) return bad("artifacts." + key + " has an unexpected field");
      var tierError = checkTier(a, key);
      if (tierError) return tierError;
      if (!isVersionValue(a.dataVersion)) return bad("artifacts." + key + ".dataVersion must be a YYYY.MM.DD.N version value");
      if (!Number.isInteger(a.schemaVersion) || a.schemaVersion < 1) {
        return bad("artifacts." + key + ".schemaVersion must be an integer >= 1");
      }
      if (expectedFile !== null) {
        if (a.file !== expectedFile) return bad("artifacts." + key + ".file must name " + expectedFile);
      } else if (typeof a.file !== "string" || !/\.json$/.test(a.file)) {
        return bad("artifacts." + key + ".file must name a .json file");
      }
      if (typeof a.sha256 !== "string" || !SHA256_RE.test(a.sha256)) return bad("artifacts." + key + ".sha256 must be 64 lowercase hex characters");
      if (!Number.isInteger(a.sizeBytes) || a.sizeBytes < 0) return bad("artifacts." + key + ".sizeBytes must be an integer >= 0");
      return null;
    };
    for (var i = 0; i < ARTIFACT_KEYS.length; i++) {
      var entryError = checkStandardEntry(raw.artifacts[ARTIFACT_KEYS[i]], ARTIFACT_KEYS[i], null);
      if (entryError) return entryError;
    }
    var ua = raw.artifacts.uaCatalog;
    if (ua !== undefined) {
      if (!isObj(ua)) return bad("artifacts.uaCatalog must be an object");
      if (!hasKeys(ua, UA_CATALOG_ENTRY_KEYS)) return bad("artifacts.uaCatalog is missing a required field");
      if (!hasOnlyKeys(ua, UA_CATALOG_ENTRY_KEYS.concat(["tier"]))) return bad("artifacts.uaCatalog has an unexpected field");
      var uaTierError = checkTier(ua, "uaCatalog");
      if (uaTierError) return uaTierError;
      if (!isVersionValue(ua.dataVersion)) return bad("artifacts.uaCatalog.dataVersion must be a YYYY.MM.DD.N version value");
      if (!Number.isInteger(ua.schemaVersion) || ua.schemaVersion < 1) {
        return bad("artifacts.uaCatalog.schemaVersion must be an integer >= 1");
      }
      if (ua.file !== "unified-catalog.json") return bad("artifacts.uaCatalog.file must name unified-catalog.json");
      if (typeof ua.sha256 !== "string" || !SHA256_RE.test(ua.sha256)) return bad("artifacts.uaCatalog.sha256 must be 64 lowercase hex characters");
      if (!Number.isInteger(ua.sizeBytes) || ua.sizeBytes < 0) return bad("artifacts.uaCatalog.sizeBytes must be an integer >= 0");
      if (typeof ua.datasetChecksum !== "string" || !SHA256_RE.test(ua.datasetChecksum)) {
        return bad("artifacts.uaCatalog.datasetChecksum must be 64 lowercase hex characters");
      }
    }
    var gi = raw.artifacts.groupedIndex;
    if (gi !== undefined) {
      var giError = checkStandardEntry(gi, "groupedIndex", "devices.standard.json");
      if (giError) return giError;
    }
    var s = raw.signing;
    if (!isObj(s)) return bad("signing must be an object");
    if (!hasKeys(s, SIGNING_KEYS)) return bad("signing is missing a required field");
    if (!hasOnlyKeys(s, SIGNING_KEYS)) return bad("signing has an unexpected field");
    if (s.status !== "unsigned" && s.status !== "signed") return bad('signing.status must be "unsigned" or "signed"');
    var sk = ["algorithm", "keyId", "signature"];
    for (var j = 0; j < sk.length; j++) {
      if (s[sk[j]] !== null && typeof s[sk[j]] !== "string") return bad("signing." + sk[j] + " must be a string or null");
    }
    if (typeof s.note !== "string") return bad("signing.note must be a string");
    var isStrArrLoose = function (v) {
      return Array.isArray(v) && v.every(function (x) { return typeof x === "string"; });
    };
    var rt = raw.releaseType;
    if (rt !== undefined && rt !== "ordinary" && rt !== "removal-bearing") {
      return bad('releaseType must be "ordinary" or "removal-bearing"');
    }
    var bc = raw.breakingChanges;
    var removals = 0;
    if (bc !== undefined) {
      if (!isObj(bc)) return bad("breakingChanges must be an object");
      if (!hasOnlyKeys(bc, BREAKING_CHANGE_KEYS)) return bad("breakingChanges has an unexpected field");
      for (var k = 0; k < BREAKING_CHANGE_KEYS.length; k++) {
        var bk = BREAKING_CHANGE_KEYS[k];
        if (bc[bk] !== undefined && !isStrArrLoose(bc[bk])) {
          return bad("breakingChanges." + bk + " must be an array of strings");
        }
        if (Array.isArray(bc[bk])) removals += bc[bk].length;
      }
    }
    if (rt === "removal-bearing") {
      if (!isObj(bc)) return bad("a removal-bearing manifest must carry breakingChanges");
      for (var m = 0; m < BREAKING_CHANGE_KEYS.length; m++) {
        if (!isStrArrLoose(bc[BREAKING_CHANGE_KEYS[m]])) {
          return bad("breakingChanges." + BREAKING_CHANGE_KEYS[m] + " must be an array of strings");
        }
      }
      if (removals === 0) return bad("a removal-bearing manifest must list at least one removal");
    } else if (removals > 0) {
      return bad("an ordinary manifest must not list removals");
    }
    return null;
  }

  /* ------------------------- artifact role registry -----------------------
   * Port of CATALOG_ARTIFACT_ROLES (catalogLoader.ts): the manifest
   * is read THROUGH this registry — the registry's file names and
   * accepted schema versions are enforced for every role the
   * manifest lists, roles the registry does not know are rejected by
   * the manifest schema above, and downloads are built from this
   * table and from nothing else. maxBytes caps the bytes a download
   * of that role may deliver; the grouped index streams under a
   * 256 MiB cap. */

  var CATALOG_ARTIFACT_ROLES = {
    desktop: { file: "desktop-catalog.json", required: true, schemaVersions: [1], maxBytes: 1024 * 1024 },
    devices: { file: "devices.json", required: true, schemaVersions: [2], maxBytes: 2 * 1024 * 1024 },
    uaTemplates: { file: "ua_templates.json", required: true, schemaVersions: [1], maxBytes: 1024 * 1024 },
    uaCatalog: { file: "unified-catalog.json", required: false, schemaVersions: [1], maxBytes: 2 * 1024 * 1024 },
    groupedIndex: { file: "devices.standard.json", required: false, schemaVersions: [1], maxBytes: 256 * 1024 * 1024 },
  };
  var CATALOG_ROLE_ORDER = ["desktop", "devices", "uaTemplates", "uaCatalog", "groupedIndex"];
  var MANIFEST_DOWNLOAD_CAP = 64 * 1024;
  var SIGNATURE_DOWNLOAD_CAP = 1024;

  /* ------------------------- snapshot validation --------------------------
   * Port of catalogLoader.ts validateCatalogSnapshot, held to the
   * integrity contract the website enforces: exact size and SHA-256
   * against the signed manifest, and cross-file agreement of release
   * id, data version and schema version — while the unified dataset
   * additionally gets its full internal validation, including the
   * three-way datasetChecksum agreement. The grouped index is
   * verified by its streamed digest: callers pass either its bytes
   * or a {sizeBytes, sha256} descriptor computed while streaming, and
   * the descriptor is held to the manifest entry exactly as bytes
   * would be. Either way a snapshot is accepted whole or rejected
   * whole; there is no partial catalog. */

  var SUPPORTED_UA_CATALOG_SCHEMA_VERSION = 1;

  var isNonEmptyStr = function (v) { return typeof v === "string" && v !== ""; };
  var isHex64 = function (v) { return typeof v === "string" && /^[0-9a-f]{64}$/.test(v); };

  function parseJsonBytes(bytes, label) {
    try {
      return { value: JSON.parse(new TextDecoder().decode(bytes)) };
    } catch (e) {
      return { error: "catalog: " + label + " is not valid JSON" };
    }
  }

  /** Parse a (signature-verified) manifest into its artifact table,
   *  against the role registry: file names and accepted schema
   *  versions are enforced for every listed role, and every required
   *  role must be listed. Returns null on any deviation — fail
   *  closed. */
  function parseManifest(raw) {
    if (!isObj(raw)) return null;
    if (raw.schemaVersion !== 1) return null;
    if (!isNonEmptyStr(raw.catalogReleaseId)) return null;
    if (!Number.isInteger(raw.releaseSequence)) return null;
    if (!isObj(raw.signing) || typeof raw.signing.status !== "string") return null;
    if (!isObj(raw.artifacts)) return null;
    var artifacts = {};
    for (var i = 0; i < CATALOG_ROLE_ORDER.length; i++) {
      var key = CATALOG_ROLE_ORDER[i];
      var role = CATALOG_ARTIFACT_ROLES[key];
      var a = raw.artifacts[key];
      if (a === undefined) {
        if (role.required) return null;
        continue;
      }
      if (!isObj(a)) return null;
      if (a.file !== role.file) return null;
      if (!isNonEmptyStr(a.dataVersion)) return null;
      if (!Number.isInteger(a.schemaVersion)) return null;
      if (role.schemaVersions.indexOf(a.schemaVersion) === -1) return null;
      if (!isHex64(a.sha256)) return null;
      if (!Number.isInteger(a.sizeBytes) || a.sizeBytes <= 0) return null;
      if (a.sizeBytes > role.maxBytes) return null;
      var entry = {
        file: a.file, dataVersion: a.dataVersion, schemaVersion: a.schemaVersion,
        sha256: a.sha256, sizeBytes: a.sizeBytes,
      };
      if (key === "uaCatalog") {
        if (!isHex64(a.datasetChecksum)) return null;
        entry.datasetChecksum = a.datasetChecksum;
      }
      artifacts[key] = entry;
    }
    return {
      releaseId: raw.catalogReleaseId,
      releaseSequence: raw.releaseSequence,
      signingStatus: raw.signing.status,
      artifacts: artifacts,
    };
  }

  function declaredReleaseId(key, value) {
    if (!isObj(value)) return null;
    if (key === "devices") {
      return isObj(value.meta) && typeof value.meta.catalogReleaseId === "string"
        ? value.meta.catalogReleaseId : null;
    }
    return typeof value.catalogReleaseId === "string" ? value.catalogReleaseId : null;
  }
  function declaredDataVersion(key, value) {
    if (!isObj(value)) return null;
    if (key === "devices") {
      return isObj(value.meta) && typeof value.meta.dataVersion === "string"
        ? value.meta.dataVersion : null;
    }
    return typeof value.dataVersion === "string" ? value.dataVersion : null;
  }
  function declaredSchemaVersion(key, value) {
    if (!isObj(value)) return null;
    if (key === "devices") {
      return isObj(value.meta) && Number.isInteger(value.meta.schemaVersion)
        ? value.meta.schemaVersion : null;
    }
    if (key === "uaTemplates") {
      return Number.isInteger(value.uaTemplatesSchema) ? value.uaTemplatesSchema : null;
    }
    return Number.isInteger(value.schemaVersion) ? value.schemaVersion : null;
  }

  /** The unified dataset's internal validation: beyond the size/
   *  SHA-256 anchor every artifact gets, the dataset carries an
   *  internal checksum over its own canonical content — the dataset
   *  envelope fields plus all sections, the checksum itself excluded.
   *  The dataset is accepted only when the recomputed checksum, the
   *  dataset's recorded checksum and the signed manifest entry all
   *  three agree.
   *
   *  Identity semantics (accepted Windows rules, Stage 1 Option 3):
   *  the dataset's catalog_version must equal the manifest RELEASE
   *  identity. The manifest entry's dataVersion is the dataset's
   *  data revision — format-validated by the manifest schema and
   *  NEVER equated with catalog_version: sequence 6 legitimately
   *  carries catalog_version 2026.12.05.2 with dataVersion
   *  2026.12.05.1. */
  async function validateUnifiedCatalog(manifest, entry, bytes) {
    var bad = function (error) { return { error: error }; };
    if (entry.schemaVersion !== SUPPORTED_UA_CATALOG_SCHEMA_VERSION) {
      return bad("catalog: " + entry.file + " schema version " + entry.schemaVersion + " is not supported by this build");
    }
    if (bytes.length !== entry.sizeBytes) {
      return bad("catalog: " + entry.file + " size does not match the manifest");
    }
    var digest = await sha256Hex(bytes);
    if (digest === null) return bad("catalog: could not calculate the SHA-256 of " + entry.file);
    if (digest !== entry.sha256) {
      return bad("catalog: " + entry.file + " hash does not match the manifest");
    }
    var root;
    try {
      root = parseStrictJson(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch (e) {
      return bad("catalog: " + entry.file + " is not valid JSON");
    }
    if (!isObj(root) || !isObj(root.dataset) || !isObj(root.sections)) {
      return bad("catalog: " + entry.file + " does not match the expected schema");
    }
    var dataset = root.dataset;
    if (dataset.catalog_version !== manifest.releaseId) {
      return bad("catalog: " + entry.file + " belongs to a different catalog release");
    }
    if (dataset.schema_version !== entry.schemaVersion) {
      return bad("catalog: " + entry.file + " schema version does not match the manifest");
    }
    var isCount = function (v) { return Number.isInteger(v) && v >= 0; };
    if (
      !isNonEmptyStr(dataset.generated_from) ||
      !isCount(dataset.verified_template_count) ||
      !isCount(dataset.candidate_count) ||
      !isCount(dataset.deferred_template_count) ||
      !isCount(dataset.total_known_combinations)
    ) {
      return bad("catalog: " + entry.file + " does not match the expected schema");
    }
    var checksum = dataset.checksum;
    if (!isObj(checksum) || checksum.algorithm !== "SHA-256" || !isHex64(checksum.value)) {
      return bad("catalog: " + entry.file + " does not match the expected schema");
    }
    if (entry.datasetChecksum !== checksum.value) {
      return bad("catalog: " + entry.file + " dataset checksum does not match the manifest");
    }
    var recomputed;
    try {
      var covered = {
        catalog_version: dataset.catalog_version,
        schema_version: dataset.schema_version,
        generated_from: dataset.generated_from,
        verified_template_count: dataset.verified_template_count,
        candidate_count: dataset.candidate_count,
        deferred_template_count: dataset.deferred_template_count,
        total_known_combinations: dataset.total_known_combinations,
        sections: root.sections,
      };
      recomputed = await sha256Hex(new TextEncoder().encode(canonicalizeJson(covered)));
    } catch (e) {
      recomputed = null;
    }
    if (recomputed === null) {
      return bad("catalog: could not calculate the dataset checksum of " + entry.file);
    }
    if (recomputed !== checksum.value) {
      return bad("catalog: " + entry.file + " dataset checksum does not recompute");
    }
    return {
      verifiedTemplates: dataset.verified_template_count,
      candidateTemplates: dataset.candidate_count,
      deferredTemplates: dataset.deferred_template_count,
    };
  }

  /** files: {manifest, desktop, devices, uaTemplates, uaCatalog?,
   *  groupedIndex?} — artifact values are Uint8Array, except
   *  groupedIndex, which may be a {sizeBytes, sha256} descriptor
   *  computed while streaming. Returns {ok:true, snapshot} or
   *  {ok:false, error}. */
  async function validateCatalogSnapshot(files) {
    var fail = function (error) { return { ok: false, error: error }; };
    var keys = ["manifest", "desktop", "devices", "uaTemplates"];
    for (var i = 0; i < keys.length; i++) {
      if (!files[keys[i]] || files[keys[i]].length === 0) {
        return fail('catalog: missing artifact "' + keys[i] + '"');
      }
    }
    var manifestJson = parseJsonBytes(files.manifest, "catalog-manifest.json");
    if ("error" in manifestJson) return fail(manifestJson.error);
    var manifestSchemaError = validateManifestSchema(manifestJson.value);
    if (manifestSchemaError) return fail(manifestSchemaError);
    var manifest = parseManifest(manifestJson.value);
    if (!manifest) return fail("catalog: manifest does not match the expected schema");

    var parsed = {};
    var legacyKeys = ["desktop", "devices", "uaTemplates"];
    for (var j = 0; j < legacyKeys.length; j++) {
      var key = legacyKeys[j];
      var entry = manifest.artifacts[key];
      if (files[key].length !== entry.sizeBytes) {
        return fail("catalog: " + entry.file + " size does not match the manifest");
      }
      var digest = await sha256Hex(files[key]);
      if (digest === null) return fail("catalog: could not calculate the SHA-256 of " + entry.file);
      if (digest !== entry.sha256) {
        return fail("catalog: " + entry.file + " hash does not match the manifest");
      }
      var json = parseJsonBytes(files[key], entry.file);
      if ("error" in json) return fail(json.error);
      parsed[key] = json.value;
      if (declaredReleaseId(key, json.value) !== manifest.releaseId) {
        return fail("catalog: " + entry.file + " belongs to a different catalog release");
      }
      if (declaredDataVersion(key, json.value) !== entry.dataVersion) {
        return fail("catalog: " + entry.file + " data version does not match the manifest");
      }
      if (declaredSchemaVersion(key, json.value) !== entry.schemaVersion) {
        return fail("catalog: " + entry.file + " schema version does not match the manifest");
      }
    }
    // Template record-ID uniqueness is not expressible in the JSON
    // Schema; the loader checks it, and so does this port.
    if (parsed.uaTemplates && Array.isArray(parsed.uaTemplates.records)) {
      var seen = new Set();
      for (var r = 0; r < parsed.uaTemplates.records.length; r++) {
        var rec = parsed.uaTemplates.records[r];
        if (rec && typeof rec.id === "string") {
          if (seen.has(rec.id)) return fail('catalog: duplicate template id "' + rec.id + '"');
          seen.add(rec.id);
        }
      }
    }

    // The unified artifact: manifest and supplied files must agree
    // about its presence in BOTH directions.
    var uaEntry = manifest.artifacts.uaCatalog;
    if (uaEntry === undefined && files.uaCatalog !== undefined && files.uaCatalog.length > 0) {
      return fail("catalog: unified-catalog.json is present but the manifest does not list it");
    }
    var unifiedInfo = null;
    if (uaEntry !== undefined) {
      if (!files.uaCatalog || files.uaCatalog.length === 0) {
        return fail('catalog: missing artifact "uaCatalog"');
      }
      var unified = await validateUnifiedCatalog(manifest, uaEntry, files.uaCatalog);
      if ("error" in unified) return fail(unified.error);
      unifiedInfo = {
        dataVersion: uaEntry.dataVersion,
        schemaVersion: uaEntry.schemaVersion,
        datasetChecksum: uaEntry.datasetChecksum,
        verifiedTemplates: unified.verifiedTemplates,
        candidateTemplates: unified.candidateTemplates,
        deferredTemplates: unified.deferredTemplates,
      };
    }

    // The grouped device index: same two-direction presence rule.
    // Its bytes never pass through here — the streamed descriptor is
    // held to the signed manifest entry's exact size and SHA-256.
    var giEntry = manifest.artifacts.groupedIndex;
    if (giEntry === undefined && files.groupedIndex !== undefined) {
      return fail("catalog: devices.standard.json is present but the manifest does not list it");
    }
    var groupedInfo = null;
    if (giEntry !== undefined) {
      var gi = files.groupedIndex;
      if (gi === undefined || gi === null) {
        return fail('catalog: missing artifact "groupedIndex"');
      }
      var giSize, giSha;
      if (gi instanceof Uint8Array) {
        giSize = gi.length;
        giSha = sha256HexChunked(gi);
      } else {
        giSize = gi.sizeBytes;
        giSha = gi.sha256;
      }
      if (giSize !== giEntry.sizeBytes) {
        return fail("catalog: devices.standard.json size does not match the manifest");
      }
      if (giSha !== giEntry.sha256) {
        return fail("catalog: devices.standard.json hash does not match the manifest");
      }
      groupedInfo = {
        dataVersion: giEntry.dataVersion,
        schemaVersion: giEntry.schemaVersion,
        sizeBytes: giEntry.sizeBytes,
        sha256: giEntry.sha256,
      };
    }

    var snapshot = {
      releaseId: manifest.releaseId,
      releaseSequence: manifest.releaseSequence,
      signingStatus: manifest.signingStatus,
      artifacts: {
        desktop: { dataVersion: manifest.artifacts.desktop.dataVersion, schemaVersion: manifest.artifacts.desktop.schemaVersion },
        devices: { dataVersion: manifest.artifacts.devices.dataVersion, schemaVersion: manifest.artifacts.devices.schemaVersion },
        uaTemplates: { dataVersion: manifest.artifacts.uaTemplates.dataVersion, schemaVersion: manifest.artifacts.uaTemplates.schemaVersion },
      },
    };
    if (unifiedInfo) snapshot.artifacts.uaCatalog = unifiedInfo;
    if (groupedInfo) snapshot.artifacts.groupedIndex = groupedInfo;
    return { ok: true, snapshot: snapshot };
  }

  /* ------------------------------ pointer ---------------------------------
   * Port of catalogPointer.ts. A small static file on owner-controlled
   * GitHub static hosting names the current catalog release. The
   * pointer is DISCOVERY ONLY: it is not signed, it is never trusted,
   * and nothing it says can make this consumer accept a catalog — the
   * signed manifest remains the sole trust root and every
   * verification step runs unchanged on whatever the pointer names.
   * A forged or corrupted pointer can at worst point at a release
   * whose manifest will not verify.
   *
   * What the pointer buys is reachability: the hosts that serve it
   * are CDNs, not the quota-limited GitHub API (60 unauthenticated
   * requests per hour per source IP — the failure the Windows app
   * hit as "unexpected HTTP status 403" before Stage 1), and its
   * bounded history list lets an older client compute the verified
   * step-by-step catch-up chain instead of being offered a release
   * its own sequence rule must reject. */

  var CATALOG_POINTER_PAGES_URL =
    "https://parkerlovealex.github.io/NEXORA/catalog-latest.json";
  var CATALOG_POINTER_RAW_URL =
    "https://raw.githubusercontent.com/parkerlovealex/NEXORA/catalog-pointer/catalog-latest.json";
  var CATALOG_API_LATEST_URL =
    "https://api.github.com/repos/parkerlovealex/NEXORA/releases/latest";

  /** The whole pointer must fit in 16 KiB — it is a name and a short
   *  history, never data. */
  var MAX_POINTER_BYTES = 16 * 1024;
  var POINTER_SCHEMA_VERSION = 1;
  /** The history bound: at most the 32 most recent prior releases. A
   *  client older than the window cannot establish a verified path
   *  from the pointer alone and fails closed to path-unavailable. */
  var POINTER_HISTORY_MAX = 32;
  var PUBLISHED_AT_SKEW_MS = 5 * 60 * 1000;
  var MAX_METADATA_BYTES = 256 * 1024;

  var RELEASE_ID_PATTERN = /^\d{4}\.\d{2}\.\d{2}\.\d+$/;
  var SHA256_PATTERN = /^[0-9a-f]{64}$/;

  function hasExactlyKeys(v, keys) {
    var own = Object.keys(v);
    return own.length === keys.length && keys.every(function (k) { return k in v; });
  }

  var POINTER_KEYS = [
    "schemaVersion", "catalogReleaseId", "releaseSequence", "releaseTag",
    "publishedAt", "manifest", "history",
  ];
  var POINTER_MANIFEST_KEYS = ["file", "sizeBytes", "sha256"];
  var POINTER_HISTORY_KEYS = ["releaseSequence", "catalogReleaseId", "releaseTag"];

  /** Strictly validate a parsed pointer value. Returns an error
   *  string, or null when the value is a well-formed pointer. Every
   *  rule here is a shape rule: unknown keys, a tag that disagrees
   *  with its release id, a history that is not strictly descending —
   *  each rejects the whole pointer, and a rejected pointer never
   *  falls back to another discovery source (fallback is for
   *  transport failure, not validation failure). */
  function validateCatalogPointer(value, nowMs) {
    if (!isObj(value)) return "pointer is not an object";
    if (!hasExactlyKeys(value, POINTER_KEYS)) return "pointer carries unexpected or missing fields";
    if (value.schemaVersion !== POINTER_SCHEMA_VERSION) return "pointer schemaVersion is not supported";
    if (!isVersionValue(value.catalogReleaseId)) return "pointer catalogReleaseId is malformed";
    if (
      typeof value.releaseSequence !== "number" ||
      !Number.isSafeInteger(value.releaseSequence) ||
      value.releaseSequence < 1
    ) {
      return "pointer releaseSequence is malformed";
    }
    if (value.releaseTag !== "catalog-" + value.catalogReleaseId) {
      return "pointer releaseTag does not match its catalogReleaseId";
    }
    if (typeof value.publishedAt !== "string") return "pointer publishedAt is malformed";
    var publishedMs = Date.parse(value.publishedAt);
    if (!Number.isFinite(publishedMs)) return "pointer publishedAt is malformed";
    if (publishedMs - nowMs > PUBLISHED_AT_SKEW_MS) return "pointer publishedAt is in the future";

    var manifest = value.manifest;
    if (!isObj(manifest)) return "pointer manifest block is malformed";
    if (!hasExactlyKeys(manifest, POINTER_MANIFEST_KEYS)) return "pointer manifest block carries unexpected or missing fields";
    if (manifest.file !== "catalog-manifest.json") return "pointer manifest file is unexpected";
    if (
      typeof manifest.sizeBytes !== "number" ||
      !Number.isSafeInteger(manifest.sizeBytes) ||
      manifest.sizeBytes <= 0 ||
      manifest.sizeBytes > 64 * 1024
    ) {
      return "pointer manifest sizeBytes is malformed";
    }
    if (typeof manifest.sha256 !== "string" || !SHA256_PATTERN.test(manifest.sha256)) {
      return "pointer manifest sha256 is malformed";
    }

    var history = value.history;
    if (!Array.isArray(history)) return "pointer history is malformed";
    if (history.length > POINTER_HISTORY_MAX) return "pointer history exceeds its bound";
    var previousSequence = value.releaseSequence;
    var seenIds = new Set([value.catalogReleaseId]);
    for (var i = 0; i < history.length; i++) {
      var entry = history[i];
      if (!isObj(entry)) return "pointer history entry is malformed";
      if (!hasExactlyKeys(entry, POINTER_HISTORY_KEYS)) return "pointer history entry carries unexpected or missing fields";
      if (!isVersionValue(entry.catalogReleaseId)) return "pointer history entry catalogReleaseId is malformed";
      if (
        typeof entry.releaseSequence !== "number" ||
        !Number.isSafeInteger(entry.releaseSequence) ||
        entry.releaseSequence < 1
      ) {
        return "pointer history entry releaseSequence is malformed";
      }
      if (entry.releaseTag !== "catalog-" + entry.catalogReleaseId) {
        return "pointer history entry releaseTag does not match its catalogReleaseId";
      }
      if (entry.releaseSequence >= previousSequence) {
        return "pointer history is not strictly descending below the latest release";
      }
      if (seenIds.has(entry.catalogReleaseId)) return "pointer history repeats a release";
      seenIds.add(entry.catalogReleaseId);
      previousSequence = entry.releaseSequence;
    }
    return null;
  }

  /** Parse and validate raw pointer bytes: size cap, fatal UTF-8,
   *  strict JSON (duplicate keys rejected), exact schema. */
  function parseCatalogPointer(bytes, nowMs) {
    if (bytes.length === 0) return { ok: false, error: "pointer is empty" };
    if (bytes.length > MAX_POINTER_BYTES) return { ok: false, error: "pointer exceeds its size cap" };
    var text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch (e) {
      return { ok: false, error: "pointer is not valid UTF-8" };
    }
    var value;
    try {
      value = parseStrictJson(text);
    } catch (e) {
      return { ok: false, error: "pointer is not valid strict JSON" };
    }
    var error = validateCatalogPointer(value, nowMs);
    if (error !== null) return { ok: false, error: error };
    return { ok: true, pointer: value };
  }

  /** Asset locations are DERIVED from the release tag, never taken
   *  from untrusted JSON: the deterministic release-download URL on
   *  github.com. */
  function catalogReleaseAssetUrl(releaseTag, fileName) {
    return "https://github.com/parkerlovealex/NEXORA/releases/download/" + releaseTag + "/" + fileName;
  }

  /** The pointer's manifest pre-check: the downloaded manifest bytes
   *  must be exactly the size and hash the pointer published. A cheap
   *  early failure — the signature verification that follows remains
   *  the only authenticity judgment. */
  function pointerManifestPrecheck(pointer, manifestBytes, manifestSha256) {
    if (manifestBytes.length !== pointer.manifest.sizeBytes) {
      return "downloaded manifest size does not match the pointer";
    }
    if (manifestSha256 !== pointer.manifest.sha256) {
      return "downloaded manifest hash does not match the pointer";
    }
    return null;
  }

  /* ------------------------- failure classification -----------------------
   * Port of classifyDiscoveryHttp (catalogDiscovery.ts): a 403/429
   * carrying a Retry-After header, or a rate-limit-remaining of 0,
   * is a RATE LIMIT with a computable wait; anything else is a plain
   * HTTP failure. The rate-limit outcome is a distinct user-facing
   * state ("rate limited — retry after"), never folded into a
   * generic error. */

  function classifyDiscoveryHttp(status, headers, nowMs) {
    var reason = "unexpected HTTP status " + status;
    function headerValue(name) {
      try {
        var v = headers && typeof headers.get === "function" ? headers.get(name) : null;
        return typeof v === "string" ? v : null;
      } catch (e) {
        return null;
      }
    }
    if (status === 403 || status === 429) {
      var retryAfter = headerValue("retry-after");
      if (retryAfter !== null && /^\d+$/.test(retryAfter.trim())) {
        return { kind: "rate-limited", reason: reason, retryAfterMs: Number(retryAfter.trim()) * 1000 };
      }
      var remaining = headerValue("x-ratelimit-remaining");
      if (remaining !== null && remaining.trim() === "0") {
        var reset = headerValue("x-ratelimit-reset");
        var retryAfterMs = null;
        if (reset !== null && /^\d+$/.test(reset.trim())) {
          retryAfterMs = Math.max(0, Number(reset.trim()) * 1000 - nowMs);
        }
        return { kind: "rate-limited", reason: reason, retryAfterMs: retryAfterMs };
      }
    }
    return { kind: "http", reason: reason, retryAfterMs: null };
  }

  /* ------------------------------ transport -------------------------------
   * Browsers cannot expose intermediate redirect hops — with
   * redirect: "manual" a cross-origin redirect returns an opaque
   * response with no readable Location — so per-hop validation is
   * impossible through the fetch API. The transport therefore
   * validates what the platform DOES expose: every request URL is
   * constructed by this module (derived from a validated tag, never
   * taken from untrusted JSON), redirects are followed by the
   * platform, and the FINAL response URL must parse, be https, and
   * sit on the allowlisted host for that request class; anything
   * else fails closed. Content integrity never rests on the
   * transport: it is enforced independently by signature, SHA-256
   * and size verification of every artifact. Injected fetchers
   * (tests) bypass this and keep redirect-refusing semantics. */

  var ASSET_HOSTS = new Set([
    "github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
  ]);
  var POINTER_HOSTS = {
    pages: new Set(["parkerlovealex.github.io"]),
    raw: new Set(["raw.githubusercontent.com"]),
  };
  var API_HOSTS = new Set(["api.github.com"]);

  function isValidCatalogAssetUrl(raw) {
    if (typeof raw !== "string" || raw === "") return false;
    var url;
    try {
      url = new URL(raw);
    } catch (e) {
      return false;
    }
    if (url.protocol !== "https:") return false;
    if (url.username !== "" || url.password !== "") return false;
    if (url.port !== "") return false;
    return ASSET_HOSTS.has(url.hostname);
  }

  /** Reads a response body incrementally, enforcing the byte cap on
   *  actual received bytes; the moment the cap is exceeded the stream
   *  is cancelled and null is returned. */
  async function readBoundedBody(response, maxBytes) {
    if (response.body === null || response.body === undefined) return new Uint8Array(0);
    var reader = response.body.getReader();
    var chunks = [];
    var total = 0;
    for (;;) {
      var step = await reader.read();
      if (step.done) break;
      var value = step.value;
      if (value !== undefined && value.byteLength > 0) {
        total += value.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch (e) { /* rejected either way */ }
          return null;
        }
        chunks.push(value);
      }
    }
    var out = new Uint8Array(total);
    var offset = 0;
    for (var i = 0; i < chunks.length; i++) {
      out.set(chunks[i], offset);
      offset += chunks[i].byteLength;
    }
    return out;
  }

  async function fetchDefaultTransport(url, init, allowedHosts) {
    var response = await fetch(url, Object.assign({}, init, { redirect: "follow" }));
    var finalUrl;
    try {
      finalUrl = new URL(response.url);
    } catch (e) {
      throw new Error("response final URL is not a valid URL");
    }
    if (finalUrl.protocol !== "https:") throw new Error("response final URL is not https");
    if (!allowedHosts.has(finalUrl.hostname)) {
      throw new Error("response final host is not allowed: " + finalUrl.hostname);
    }
    return response;
  }

  /** One bounded metadata fetch: {status, headers, bytes}. Throws on
   *  transport failure. deps may inject pointerFetcher/apiFetcher
   *  with the same contract (url) -> Promise<{status, headers,
   *  bytes}>; a stub response carrying a body stream instead of
   *  bytes is read through readBoundedBody. */
  async function fetchMetadata(url, maxBytes, allowedHosts, injected) {
    var init = {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/vnd.github+json" },
    };
    var response;
    if (injected) {
      response = await injected(url);
    } else {
      response = await fetchDefaultTransport(url, init, allowedHosts);
    }
    // A real fetch Response carries a bytes() METHOD, not a bytes
    // property: only a Uint8Array value counts as a pre-read body
    // (the injected-fetcher shape); anything else is read from the
    // body stream under the cap.
    var bytes = response.bytes;
    if (!(bytes instanceof Uint8Array)) {
      bytes = await readBoundedBody(response, maxBytes);
      if (bytes === null) throw new Error("metadata response is oversized");
    }
    return { status: response.status, headers: response.headers || { get: function () { return null; } }, bytes: bytes };
  }

  /** Download one release asset as bytes: the URL is validated
   *  against the asset host allowlist at download time and the byte
   *  cap is enforced on bytes actually received. Throws on any
   *  failure; callers fail closed. */
  async function fetchAssetBytes(url, maxBytes, fetcher) {
    if (!isValidCatalogAssetUrl(url)) throw new Error("unacceptable download URL");
    var init = {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/octet-stream" },
    };
    var response;
    if (fetcher) {
      response = await fetcher(url, Object.assign({ redirect: "error" }, init));
    } else {
      response = await fetchDefaultTransport(url, init, ASSET_HOSTS);
    }
    if (response.status !== 200) throw new Error("unexpected HTTP status " + response.status);
    var bytes = await readBoundedBody(response, maxBytes);
    if (bytes === null) throw new Error("asset exceeds its size cap");
    return bytes;
  }

  /** Download the grouped device index as a STREAM: the incremental
   *  SHA-256 is fed chunk by chunk under the byte cap (the moment
   *  the cap is exceeded the stream is cancelled), and the chunks
   *  are retained as a Blob — never as one in-memory string — for
   *  IndexedDB storage. Returns {sizeBytes, sha256, value} where
   *  value is the Blob (production transport) or the bytes
   *  (injected fetcher). The caller holds the result unstored until
   *  the ENTIRE snapshot has passed verification. */
  async function fetchGroupedIndex(url, maxBytes, fetcher) {
    if (!isValidCatalogAssetUrl(url)) throw new Error("unacceptable download URL");
    var init = {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/octet-stream" },
    };
    if (fetcher) {
      var bytes = await fetcher(url, maxBytes);
      if (bytes.length > maxBytes) throw new Error("asset exceeds its size cap");
      return { sizeBytes: bytes.length, sha256: sha256HexChunked(bytes), value: bytes };
    }
    var response = await fetchDefaultTransport(url, init, ASSET_HOSTS);
    if (response.status !== 200) throw new Error("unexpected HTTP status " + response.status);
    if (response.body === null || response.body === undefined) {
      throw new Error("grouped index response has no body stream");
    }
    var reader = response.body.getReader();
    var hasher = createSha256();
    var parts = [];
    var total = 0;
    for (;;) {
      var step = await reader.read();
      if (step.done) break;
      var value = step.value;
      if (value !== undefined && value.byteLength > 0) {
        total += value.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch (e) { /* rejected either way */ }
          throw new Error("asset exceeds its size cap");
        }
        hasher.update(value);
        parts.push(value);
      }
    }
    var blob = typeof Blob !== "undefined" ? new Blob(parts) : null;
    return { sizeBytes: total, sha256: hasher.digestHex(), value: blob !== null ? blob : parts };
  }

  /* ------------------------------ discovery -------------------------------
   * Port of catalogUpdateDiscovery.ts. One check asks, in order:
   * the pointer on GitHub Pages, the same pointer via the raw
   * mirror (only when the primary produced no pointer document),
   * and the GitHub REST API — ONE bounded attempt (only when both
   * static sources produced no pointer document). The outcome is
   * one of: up-to-date, a concrete catch-up chain of step offers,
   * path-unavailable (the chain cannot be established — a distinct,
   * honest state), or failed with a classified reason. Discovery
   * downloads nothing but the pointer and metadata; the signed
   * manifest remains the sole trust root. */

  var CATALOG_PATH_UNAVAILABLE_MESSAGE =
    "A verified update path from your current catalog is unavailable. Your existing catalog remains active.";

  function stepOffer(releaseTag, catalogReleaseId, declaredSequence, manifestPrecheck) {
    return {
      releaseTag: releaseTag,
      catalogReleaseId: catalogReleaseId,
      manifestUrl: catalogReleaseAssetUrl(releaseTag, "catalog-manifest.json"),
      signatureUrl: catalogReleaseAssetUrl(releaseTag, "catalog-manifest.sig"),
      declaredSequence: declaredSequence,
      manifestPrecheck: manifestPrecheck,
    };
  }

  function nextRemovalSequence(s) { return (Math.floor(s / 100) + 1) * 100; }

  /** Plan the chain from a validated pointer. From any sequence, the
   *  next release is either the next integer (ordinary) or the next
   *  multiple of 100 (removal-bearing). A window of history that
   *  cannot connect the active sequence to the latest by those steps
   *  has a gap — the chain is NOT plannable from the pointer alone
   *  and the check fails closed to path-unavailable. A stale or
   *  replayed pointer names nothing newer: it can never downgrade
   *  the active catalog. */
  function planChainFromPointer(pointer, active) {
    if (active !== null && pointer.releaseSequence <= active.releaseSequence) {
      return { kind: "up-to-date" };
    }
    var latestStep = stepOffer(
      pointer.releaseTag,
      pointer.catalogReleaseId,
      pointer.releaseSequence,
      { sizeBytes: pointer.manifest.sizeBytes, sha256: pointer.manifest.sha256 }
    );
    if (active === null) return { kind: "chain", steps: [latestStep] };
    var ascending = pointer.history
      .filter(function (h) { return h.releaseSequence > active.releaseSequence; })
      .sort(function (a, b) { return a.releaseSequence - b.releaseSequence; });
    var steps = ascending.map(function (h) {
      return stepOffer(h.releaseTag, h.catalogReleaseId, h.releaseSequence, null);
    });
    steps.push(latestStep);
    var current = active.releaseSequence;
    for (var i = 0; i < steps.length; i++) {
      var declared = steps[i].declaredSequence;
      if (declared !== current + 1 && declared !== nextRemovalSequence(current)) {
        return { kind: "gap" };
      }
      current = declared;
    }
    return { kind: "chain", steps: steps };
  }

  var TAG_PATTERN = /^catalog-(\d{4}\.\d{2}\.\d{2}\.\d+)$/;

  /** Discovery outcomes that mean the check succeeded and there is
   *  simply nothing to offer (preserved from the API-only era). */
  var NO_UPDATE_REASONS = new Set([
    "latest release is not a catalog release",
    "latest release is a draft or prerelease",
  ]);

  function parseApiLatestRelease(bytes) {
    var fail = function (reason) { return { ok: false, reason: reason }; };
    var text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch (e) {
      return fail("discovery metadata is not valid UTF-8");
    }
    var release;
    try {
      release = parseStrictJson(text);
    } catch (e) {
      return fail("discovery metadata is not valid strict JSON");
    }
    if (!release || typeof release !== "object" || Array.isArray(release)) {
      return fail("discovery metadata is not an object");
    }
    if (release.draft !== false || release.prerelease !== false) {
      return fail("latest release is a draft or prerelease");
    }
    if (typeof release.tag_name !== "string") return fail("release tag is missing");
    var tagMatch = TAG_PATTERN.exec(release.tag_name);
    if (tagMatch === null) return fail("latest release is not a catalog release");
    // Only the tag is taken from the API response: asset locations
    // are derived from it, and the signed manifest — fetched next —
    // is the sole authority on what the release contains.
    return { ok: true, releaseTag: release.tag_name, catalogReleaseId: tagMatch[1] };
  }

  async function attemptPointer(source, deps, nowMs) {
    var url = source === "pages" ? CATALOG_POINTER_PAGES_URL : CATALOG_POINTER_RAW_URL;
    var reply;
    try {
      reply = await fetchMetadata(url, MAX_POINTER_BYTES * 4, POINTER_HOSTS[source], deps.pointerFetcher);
    } catch (e) {
      return {
        kind: "unavailable",
        failure: { kind: "transport", reason: "pointer request failed", retryAfterMs: null },
      };
    }
    if (reply.status !== 200) {
      // No pointer document arrived (the file is not published yet,
      // the host is down): the source is unavailable, a
      // transport-class outcome — the next source may be tried. A
      // document that DOES arrive is judged below, and its failure
      // is final.
      return {
        kind: "unavailable",
        failure: classifyDiscoveryHttp(reply.status, reply.headers, nowMs),
      };
    }
    var parsed = parseCatalogPointer(reply.bytes, nowMs);
    if (!parsed.ok) return { kind: "invalid", error: parsed.error };
    return { kind: "ok", pointer: parsed.pointer };
  }

  /** active: {releaseId, releaseSequence} or null. deps may inject
   *  {pointerFetcher, apiFetcher, now}. */
  async function discoverCatalogUpdate(active, deps) {
    deps = deps || {};
    var nowMs = deps.now ? deps.now() : Date.now();
    var failures = [];

    var sources = ["pages", "raw"];
    for (var s = 0; s < sources.length; s++) {
      var source = sources[s];
      var attempt = await attemptPointer(source, deps, nowMs);
      if (attempt.kind === "ok") {
        var plan = planChainFromPointer(attempt.pointer, active);
        if (plan.kind === "up-to-date") return { status: "up-to-date", source: source };
        if (plan.kind === "chain") {
          return {
            status: "chain",
            source: source,
            steps: plan.steps,
            latestReleaseId: attempt.pointer.catalogReleaseId,
          };
        }
        // A gap in the pointer's own history window: no verified
        // path can be established from the pointer alone — fail
        // closed (the API attempt below exists for transport
        // failure, not for routing around a validation outcome).
        return { status: "path-unavailable", source: source, reason: CATALOG_PATH_UNAVAILABLE_MESSAGE };
      }
      if (attempt.kind === "invalid") {
        // An invalid pointer fails closed: fallback exists for
        // transport failure, never to route around a validation
        // failure.
        return {
          status: "failed",
          source: source,
          failure: { kind: "validation", reason: attempt.error, retryAfterMs: null },
        };
      }
      failures.push(attempt.failure);
    }

    // Both static sources produced no pointer document: ONE bounded
    // API attempt.
    var apiFailure = null;
    try {
      var reply = await fetchMetadata(CATALOG_API_LATEST_URL, MAX_METADATA_BYTES, API_HOSTS, deps.apiFetcher);
      if (reply.status !== 200) {
        apiFailure = classifyDiscoveryHttp(reply.status, reply.headers, nowMs);
      } else {
        var parsedApi = parseApiLatestRelease(reply.bytes);
        if (parsedApi.ok) {
          if (active !== null && parsedApi.catalogReleaseId === active.releaseId) {
            return { status: "up-to-date", source: "api" };
          }
          var latestStep = stepOffer(parsedApi.releaseTag, parsedApi.catalogReleaseId, null, null);
          // The API names only the latest release and no sequence is
          // known for it: the single step is the chain and the
          // sequence rule judges it at activation (a gap there fails
          // closed to path-unavailable, never to a silent skip).
          return {
            status: "chain",
            source: "api",
            steps: [latestStep],
            latestReleaseId: latestStep.catalogReleaseId,
          };
        }
        if (NO_UPDATE_REASONS.has(parsedApi.reason)) {
          return { status: "up-to-date", source: "api" };
        }
        apiFailure = { kind: "validation", reason: parsedApi.reason, retryAfterMs: null };
      }
    } catch (e) {
      apiFailure = { kind: "transport", reason: "discovery request failed", retryAfterMs: null };
    }
    failures.push(apiFailure);
    // Report the most actionable failure: a rate limit names its own
    // remedy; otherwise the API attempt's classification stands.
    var rateLimited = null;
    for (var f = 0; f < failures.length; f++) {
      if (failures[f] && failures[f].kind === "rate-limited") { rateLimited = failures[f]; break; }
    }
    return { status: "failed", source: "api", failure: rateLimited || apiFailure };
  }

  /* ------------------------------- storage --------------------------------
   * IndexedDB — durable browser storage that can hold the grouped
   * index's ~69 MB; snapshots are NEVER stored in localStorage.
   * Snapshots are stored as the exact artifact bytes under
   * per-release keys, so sequences can never mix artifacts;
   * activation is a single pointer-record write made only after
   * every artifact of the new sequence is durably stored, and the
   * previously active sequence's files are kept whole for rollback.
   * Any storage failure fails closed: the active pointer is never
   * moved by a partial write.
   *
   * The store surface is injectable so the pipeline runs against an
   * in-memory store in tests: {get(key), set(key, value),
   * remove(key), keys()} over Uint8Array values (the grouped index
   * may be a Blob under the production store), every method async,
   * throwing on failure. */

  var STORE_PREFIX = "nexora-catalog-remote:v2:";
  var POINTER_RECORD_KEY = STORE_PREFIX + "meta:pointer";
  var BOOKKEEPING_KEY = STORE_PREFIX + "meta:bookkeeping";
  var FILE_NAMES = [
    "catalog-manifest.json",
    "catalog-manifest.sig",
    "desktop-catalog.json",
    "devices.json",
    "ua_templates.json",
    "unified-catalog.json",
    "devices.standard.json",
  ];

  function snapshotKey(releaseId, fileName) {
    return STORE_PREFIX + "snap:" + releaseId + ":" + fileName;
  }

  function createIndexedDbStore() {
    if (typeof indexedDB === "undefined") return null;
    var dbPromise = null;
    function openDb() {
      if (dbPromise === null) {
        dbPromise = new Promise(function (resolve, reject) {
          var request = indexedDB.open("nexora-catalog-remote", 1);
          request.onupgradeneeded = function () {
            request.result.createObjectStore("kv");
          };
          request.onsuccess = function () { resolve(request.result); };
          request.onerror = function () { reject(request.error); };
          request.onblocked = function () { reject(new Error("indexedDB open blocked")); };
        });
      }
      return dbPromise;
    }
    function run(mode, operation) {
      return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction("kv", mode);
          var store = tx.objectStore("kv");
          var request = operation(store);
          var result;
          request.onsuccess = function () { result = request.result; };
          request.onerror = function () { reject(request.error); };
          tx.oncomplete = function () { resolve(result); };
          tx.onerror = function () { reject(tx.error); };
          tx.onabort = function () { reject(tx.error || new Error("indexedDB transaction aborted")); };
        });
      });
    }
    return {
      get: function (key) {
        return run("readonly", function (store) { return store.get(key); }).then(function (v) {
          return v === undefined ? null : v;
        });
      },
      set: function (key, value) {
        return run("readwrite", function (store) { return store.put(value, key); }).then(function () { return undefined; });
      },
      remove: function (key) {
        return run("readwrite", function (store) { return store.delete(key); }).then(function () { return undefined; });
      },
      keys: function () {
        return run("readonly", function (store) { return store.getAllKeys(); }).then(function (ks) {
          return ks.map(function (k) { return String(k); });
        });
      },
    };
  }

  function createMemoryStore() {
    var map = new Map();
    return {
      get: function (key) { return Promise.resolve(map.has(key) ? map.get(key) : null); },
      set: function (key, value) { map.set(key, value); return Promise.resolve(); },
      remove: function (key) { map.delete(key); return Promise.resolve(); },
      keys: function () { return Promise.resolve(Array.from(map.keys())); },
    };
  }

  var productionStoreInstance = undefined;
  function productionStore() {
    if (productionStoreInstance === undefined) {
      productionStoreInstance = createIndexedDbStore();
    }
    return productionStoreInstance;
  }

  async function writeSnapshot(store, releaseId, filesByName) {
    var written = [];
    try {
      var names = Object.keys(filesByName);
      for (var i = 0; i < names.length; i++) {
        var key = snapshotKey(releaseId, names[i]);
        await store.set(key, filesByName[names[i]]);
        written.push(key);
      }
    } catch (e) {
      for (var j = 0; j < written.length; j++) {
        try { await store.remove(written[j]); } catch (ignored) { /* best effort */ }
      }
      throw e;
    }
  }

  async function discardSnapshot(store, releaseId) {
    for (var i = 0; i < FILE_NAMES.length; i++) {
      try { await store.remove(snapshotKey(releaseId, FILE_NAMES[i])); } catch (e) { /* best effort */ }
    }
  }

  async function listSnapshotIds(store) {
    var ids = new Set();
    var keys = await store.keys();
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k && k.indexOf(STORE_PREFIX + "snap:") === 0) {
        var rest = k.slice((STORE_PREFIX + "snap:").length);
        var sep = rest.lastIndexOf(":");
        if (sep > 0) ids.add(rest.slice(0, sep));
      }
    }
    return Array.from(ids);
  }

  /** Read one snapshot's text files as bytes. The file set is decided
   *  by the snapshot's own verified manifest (see loadStoredSnapshot):
   *  callers pass the names the manifest requires. Returns a
   *  {fileName: Uint8Array} map, or null when any file is missing. */
  async function readSnapshotFiles(store, releaseId, fileNames) {
    var out = {};
    for (var i = 0; i < fileNames.length; i++) {
      var value = await store.get(snapshotKey(releaseId, fileNames[i]));
      if (value === null || value === undefined) return null;
      if (value instanceof Uint8Array) {
        out[fileNames[i]] = value;
      } else if (typeof Blob !== "undefined" && value instanceof Blob) {
        out[fileNames[i]] = new Uint8Array(await value.arrayBuffer());
      } else {
        return null;
      }
    }
    return out;
  }

  async function readGroupedIndexValue(store, releaseId) {
    var value = await store.get(snapshotKey(releaseId, CATALOG_ARTIFACT_ROLES.groupedIndex.file));
    return value === undefined ? null : value;
  }

  /** Stream-hash a stored grouped-index value (Blob, byte array, or
   *  an array of byte parts) into its {sizeBytes, sha256}
   *  descriptor, without ever materializing it as a string. */
  async function hashGroupedIndexValue(value) {
    var hasher = createSha256();
    var total = 0;
    function feed(chunk) {
      if (chunk && chunk.byteLength > 0) {
        hasher.update(chunk);
        total += chunk.byteLength;
      }
    }
    if (value instanceof Uint8Array) {
      var step = 1024 * 1024;
      for (var offset = 0; offset < value.length; offset += step) {
        feed(value.subarray(offset, Math.min(offset + step, value.length)));
      }
      if (value.length === 0) hasher.update(new Uint8Array(0));
    } else if (typeof Blob !== "undefined" && value instanceof Blob) {
      if (typeof value.stream === "function") {
        var reader = value.stream().getReader();
        for (;;) {
          var step2 = await reader.read();
          if (step2.done) break;
          feed(step2.value);
        }
      } else {
        var buffer = new Uint8Array(await value.arrayBuffer());
        for (var o2 = 0; o2 < buffer.length; o2 += 1024 * 1024) {
          feed(buffer.subarray(o2, Math.min(o2 + 1024 * 1024, buffer.length)));
        }
        if (buffer.length === 0) hasher.update(new Uint8Array(0));
      }
    } else if (Array.isArray(value)) {
      for (var i = 0; i < value.length; i++) feed(value[i]);
    } else {
      return null;
    }
    return { sizeBytes: total, sha256: hasher.digestHex() };
  }

  /* --------------------- activation pointer record ------------------------
   * The stored activation pointer: which verified snapshot is
   * active, and which verified snapshot rollback returns to. It is
   * bookkeeping, not trust — every snapshot it names is re-verified
   * end to end before it is reported or used. */

  function parsePointerRecord(rawBytes) {
    if (rawBytes === null || rawBytes === undefined) return null;
    try {
      var text = new TextDecoder("utf-8", { fatal: true }).decode(rawBytes);
      var p = parseStrictJson(text);
      if (!p || typeof p !== "object" || Array.isArray(p)) return null;
      if (typeof p.activeReleaseId !== "string" || !RELEASE_ID_PATTERN.test(p.activeReleaseId)) return null;
      if (typeof p.releaseSequence !== "number" || !Number.isSafeInteger(p.releaseSequence) || p.releaseSequence < 0) return null;
      if (p.previousReleaseId !== null && typeof p.previousReleaseId !== "string") return null;
      if (typeof p.previousReleaseId === "string" && !RELEASE_ID_PATTERN.test(p.previousReleaseId)) return null;
      return {
        activeReleaseId: p.activeReleaseId,
        releaseSequence: p.releaseSequence,
        previousReleaseId: p.previousReleaseId,
      };
    } catch (e) {
      return null;
    }
  }

  async function readPointerRecord(store) {
    var raw = null;
    try {
      raw = await store.get(POINTER_RECORD_KEY);
    } catch (e) {
      return null;
    }
    return parsePointerRecord(raw);
  }

  async function writePointerRecord(store, pointer) {
    await store.set(POINTER_RECORD_KEY, new TextEncoder().encode(JSON.stringify(pointer)));
  }

  /* ------------------------------ bookkeeping ------------------------------
   * Native-style check bookkeeping, held in the same durable store:
   * when the last check ran and what it concluded. The status
   * surface reads it; nothing in the trust path depends on it. */

  async function readBookkeeping(store) {
    try {
      var raw = await store.get(BOOKKEEPING_KEY);
      if (raw === null || raw === undefined) return null;
      var parsed = JSON.parse(new TextDecoder().decode(raw));
      if (!parsed || typeof parsed !== "object") return null;
      return {
        lastCheckedAt: typeof parsed.lastCheckedAt === "string" ? parsed.lastCheckedAt : null,
        lastOutcome: typeof parsed.lastOutcome === "string" ? parsed.lastOutcome : null,
        lastSource: typeof parsed.lastSource === "string" ? parsed.lastSource : null,
      };
    } catch (e) {
      return null;
    }
  }

  async function writeBookkeeping(store, record) {
    try {
      await store.set(BOOKKEEPING_KEY, new TextEncoder().encode(JSON.stringify(record)));
    } catch (e) {
      // Bookkeeping is observability, never a reason to fail a check.
    }
  }

  /* --------------------- stored-snapshot resolution -----------------------
   * The resolver trusts nothing it reads: a pointed snapshot is
   * re-verified end to end (signature, artifact hashes, grouped-index
   * streamed digest, whole-snapshot validation, identity and
   * sequence agreement with the pointer record) before it is
   * reported, and any failure walks the recovery chain — current
   * pointer, last-known-good previous, none (the bundled catalog,
   * which the site itself keeps using, is the fallback). */

  async function loadStoredSnapshot(store, releaseId, expectedSequence, slots) {
    try {
      var head = await readSnapshotFiles(store, releaseId, [
        "catalog-manifest.json",
        "catalog-manifest.sig",
      ]);
      if (head === null) return null;
      var verified = await verifySignedCatalogManifest(
        head["catalog-manifest.json"],
        head["catalog-manifest.sig"],
        slots
      );
      if (!verified.ok) return null;
      if (verified.manifest.catalogReleaseId !== releaseId) return null;
      if (verified.manifest.releaseSequence !== expectedSequence) return null;
      var table = parseManifest(verified.manifest);
      if (table === null) return null;
      var textRoles = ["desktop", "devices", "uaTemplates", "uaCatalog"];
      var names = ["catalog-manifest.json"];
      for (var i = 0; i < textRoles.length; i++) {
        if (table.artifacts[textRoles[i]] !== undefined) {
          names.push(table.artifacts[textRoles[i]].file);
        }
      }
      var files = await readSnapshotFiles(store, releaseId, names);
      if (files === null) return null;
      var snapshotFiles = {
        manifest: files["catalog-manifest.json"],
        desktop: files[CATALOG_ARTIFACT_ROLES.desktop.file],
        devices: files[CATALOG_ARTIFACT_ROLES.devices.file],
        uaTemplates: files[CATALOG_ARTIFACT_ROLES.uaTemplates.file],
      };
      if (table.artifacts.uaCatalog !== undefined) {
        snapshotFiles.uaCatalog = files[CATALOG_ARTIFACT_ROLES.uaCatalog.file];
      }
      if (table.artifacts.groupedIndex !== undefined) {
        var groupedValue = await readGroupedIndexValue(store, releaseId);
        if (groupedValue === null) return null;
        var descriptor = await hashGroupedIndexValue(groupedValue);
        if (descriptor === null) return null;
        snapshotFiles.groupedIndex = descriptor;
      }
      var validated = await validateCatalogSnapshot(snapshotFiles);
      if (!validated.ok) return null;
      if (validated.snapshot.releaseId !== releaseId) return null;
      if (validated.snapshot.releaseSequence !== expectedSequence) return null;
      return validated.snapshot;
    } catch (e) {
      return null;
    }
  }

  /** Resolve the stored catalog: current pointer, then previous.
   *  Returns {snapshot, pointer, via:"current"|"previous"} or null
   *  when no stored snapshot verifies (bundled fallback governs). */
  async function resolveStoredCatalog(store, slots) {
    var pointer = await readPointerRecord(store);
    if (pointer === null) return null;
    var current = await loadStoredSnapshot(store, pointer.activeReleaseId, pointer.releaseSequence, slots);
    if (current !== null) return { snapshot: current, pointer: pointer, via: "current" };
    if (pointer.previousReleaseId !== null) {
      // The previous entry's sequence is not recorded in the pointer;
      // it is taken from its own verified manifest, so load it by id
      // with the sequence read from its manifest bytes first.
      var head = await readSnapshotFiles(store, pointer.previousReleaseId, [
        "catalog-manifest.json",
        "catalog-manifest.sig",
      ]);
      if (head !== null) {
        var verified = await verifySignedCatalogManifest(
          head["catalog-manifest.json"],
          head["catalog-manifest.sig"],
          slots
        );
        if (verified.ok && verified.manifest.catalogReleaseId === pointer.previousReleaseId) {
          var previous = await loadStoredSnapshot(
            store, pointer.previousReleaseId, verified.manifest.releaseSequence, slots
          );
          if (previous !== null) return { snapshot: previous, pointer: pointer, via: "previous" };
        }
      }
    }
    return null;
  }

  /* --------------------------- snapshot facade ----------------------------
   * The website-side equivalent of the Windows CatalogRead facade:
   * one resolved snapshot supplies the unified catalog, the legacy
   * device inventory, the desktop catalog, the in-app templates and
   * the grouped-index metadata as ONE consistent whole — artifacts
   * are never mixed across sequences, because every value below was
   * read from the single snapshot the resolver verified. The
   * grouped index itself stays in durable storage; the facade
   * exposes its verified metadata and an on-demand byte accessor.
   *
   * A page session resolves its facade ONCE and stays pinned to it:
   * activation writes a new stored snapshot for the NEXT session
   * and never mutates the facade this session already holds. */

  var sessionSnapshot = null;

  function buildStoredFacade(resolved, store) {
    var snapshot = resolved.snapshot;
    var parsedCache = null;
    async function loadParsed() {
      if (parsedCache !== null) return parsedCache;
      var table = null;
      var head = await readSnapshotFiles(store, snapshot.releaseId, ["catalog-manifest.json"]);
      if (head !== null) {
        try {
          table = parseManifest(parseStrictJson(new TextDecoder("utf-8", { fatal: true }).decode(head["catalog-manifest.json"])));
        } catch (e) {
          table = null;
        }
      }
      if (table === null) return null;
      var names = [];
      var roles = ["desktop", "devices", "uaTemplates", "uaCatalog"];
      for (var i = 0; i < roles.length; i++) {
        if (table.artifacts[roles[i]] !== undefined) names.push(table.artifacts[roles[i]].file);
      }
      var files = await readSnapshotFiles(store, snapshot.releaseId, names);
      if (files === null) return null;
      function parseRole(role) {
        var entry = table.artifacts[role];
        if (entry === undefined) return null;
        try {
          return JSON.parse(new TextDecoder().decode(files[entry.file]));
        } catch (e) {
          return null;
        }
      }
      parsedCache = {
        desktop: parseRole("desktop"),
        devices: parseRole("devices"),
        uaTemplates: parseRole("uaTemplates"),
        unifiedCatalog: parseRole("uaCatalog"),
      };
      return parsedCache;
    }
    return {
      source: "remote",
      via: resolved.via,
      releaseId: snapshot.releaseId,
      releaseSequence: snapshot.releaseSequence,
      signingStatus: snapshot.signingStatus,
      legacyOnly: snapshot.artifacts.uaCatalog === undefined,
      artifacts: snapshot.artifacts,
      unifiedCatalog: function () {
        return loadParsed().then(function (p) { return p === null ? null : p.unifiedCatalog; });
      },
      legacy: function () {
        return loadParsed().then(function (p) {
          return p === null ? null : { desktop: p.desktop, devices: p.devices, uaTemplates: p.uaTemplates };
        });
      },
      groupedIndex: snapshot.artifacts.groupedIndex !== undefined ? snapshot.artifacts.groupedIndex : null,
      groupedIndexBytes: function () {
        if (snapshot.artifacts.groupedIndex === undefined) return Promise.resolve(null);
        return readGroupedIndexValue(store, snapshot.releaseId);
      },
    };
  }

  function buildBundledFacade(baseline) {
    return {
      source: "bundled",
      via: "bundled",
      releaseId: baseline.releaseId,
      releaseSequence: baseline.releaseSequence,
      signingStatus: "unsigned",
      legacyOnly: true,
      artifacts: null,
      unifiedCatalog: function () { return Promise.resolve(null); },
      legacy: function () { return Promise.resolve(null); },
      groupedIndex: null,
      groupedIndexBytes: function () { return Promise.resolve(null); },
    };
  }

  /** Resolve this session's snapshot facade and pin it: the first
   *  resolution wins for the life of the page. A stored verified
   *  snapshot supplies the facade; anything else resolves to the
   *  bundled fallback facade (legacy-only, unsigned). */
  async function resolveSessionSnapshot(deps) {
    deps = deps || {};
    if (sessionSnapshot !== null && !deps.fresh) return sessionSnapshot;
    var facade = null;
    var store = deps.store || productionStore();
    if (store !== null && store !== undefined) {
      var resolved = await resolveStoredCatalog(store, deps.slots);
      if (resolved !== null) facade = buildStoredFacade(resolved, store);
    }
    if (facade === null) {
      var baseline = deps.baseline || null;
      if (baseline === null) {
        try {
          baseline = await fetchBundledBaseline(deps.bundledManifestUrl, deps.bundledFetcher);
        } catch (e) {
          baseline = { releaseId: "2026.11.28.3", releaseSequence: 3, source: "bundled" };
        }
      }
      facade = buildBundledFacade(baseline);
    }
    if (sessionSnapshot === null || deps.fresh) sessionSnapshot = facade;
    return sessionSnapshot;
  }

  function getSessionSnapshot() {
    return sessionSnapshot;
  }

  /* --------------------------- staging pipeline ---------------------------
   * Manifest-first staging of ONE catch-up step, ported from
   * catalogStaging.ts: download the step's manifest and signature
   * (locations derived from the step's tag) -> pointer pre-check
   * where the pointer published one -> signature verification ->
   * identity and sequence rules -> download exactly the artifacts
   * the signed manifest's role registry lists -> whole-snapshot
   * validation -> store the snapshot -> preserve the previous
   * pointer -> flip the pointer (one write) -> collect garbage.
   * The grouped index streams into memory as a Blob and is stored
   * only after the ENTIRE snapshot has passed verification. A
   * removal-bearing release is never activated by this consumer:
   * it stops at confirmation-required with the authenticated
   * removal lists, stored nowhere. Any failure before the pointer
   * write leaves the active catalog exactly as it was. */

  function expectedCandidateSequence(releaseType, activeSequence) {
    if (releaseType === "removal-bearing") {
      return (Math.floor(activeSequence / 100) + 1) * 100;
    }
    return activeSequence + 1;
  }

  /** deps: {store, slots?, fetcher?, groupedFetcher?} — fetcher(url,
   *  maxBytes) returns Promise<Uint8Array> and defaults to
   *  fetchAssetBytes over fetch; groupedFetcher(url, maxBytes)
   *  returns the fetchGroupedIndex result shape. */
  async function stageCatalogStep(step, baseline, deps) {
    var store = deps.store;
    var slots = deps.slots;
    var fetchBytes = deps.fetcher || function (url, maxBytes) { return fetchAssetBytes(url, maxBytes); };
    var fetchGrouped = deps.groupedFetcher || function (url, maxBytes) { return fetchGroupedIndex(url, maxBytes); };
    var reject = function (reason, code) {
      return { status: "rejected", reason: reason, code: code || "verification" };
    };

    // Step 1 — manifest and signature first, from derived URLs.
    var manifestBytes, sigBytes;
    try {
      manifestBytes = await fetchBytes(step.manifestUrl, MANIFEST_DOWNLOAD_CAP);
      sigBytes = await fetchBytes(step.signatureUrl, SIGNATURE_DOWNLOAD_CAP);
    } catch (e) {
      return reject("manifest download failed", "transport");
    }

    // Step 2 — the pointer's pre-check for the latest step, then
    // signature verification (the only authenticity judgment).
    if (step.manifestPrecheck) {
      var manifestSha = await sha256Hex(manifestBytes);
      if (manifestSha === null) return reject("could not calculate the SHA-256 of the manifest");
      var precheckError = pointerManifestPrecheck(
        { manifest: step.manifestPrecheck }, manifestBytes, manifestSha
      );
      if (precheckError !== null) return reject(precheckError);
    }
    var verified = await verifySignedCatalogManifest(manifestBytes, sigBytes, slots);
    if (!verified.ok) return reject("signature verification failed: " + verified.error);
    var manifest = verified.manifest;

    // Three-way identity: step offer == signed manifest.
    if (manifest.catalogReleaseId !== step.catalogReleaseId) {
      return reject("signed manifest release id does not match the discovery tag");
    }
    if (step.declaredSequence !== null && manifest.releaseSequence !== step.declaredSequence) {
      return reject("signed manifest sequence does not match the discovery declaration", "sequence");
    }

    // Exact sequence semantics, from the validated baseline.
    var expected = expectedCandidateSequence(verified.releaseType, baseline.releaseSequence);
    if (manifest.releaseSequence !== expected) {
      return reject(
        "release sequence " + manifest.releaseSequence + " does not follow " +
        baseline.releaseSequence + " for a " + verified.releaseType +
        " release (expected " + expected + ")",
        "sequence"
      );
    }

    // Removal-bearing releases never activate without their own
    // authenticated removal-list confirmation, which this consumer
    // does not take: stop here, stored nowhere, active untouched.
    if (verified.releaseType === "removal-bearing") {
      return {
        status: "confirmation-required",
        releaseId: manifest.catalogReleaseId,
        releaseSequence: manifest.releaseSequence,
        breakingChanges: verified.breakingChanges,
      };
    }

    // Step 3 — the download list comes from the signed manifest's
    // role registry, and from nothing else: unreferenced release
    // assets are never downloaded.
    var table = parseManifest(manifest);
    if (table === null) return reject("signed manifest does not match the expected schema");
    var files = { manifest: manifestBytes };
    var groupedResult = null;
    try {
      for (var i = 0; i < CATALOG_ROLE_ORDER.length; i++) {
        var role = CATALOG_ROLE_ORDER[i];
        var entry = table.artifacts[role];
        if (entry === undefined) continue;
        var url = catalogReleaseAssetUrl(step.releaseTag, entry.file);
        if (role === "groupedIndex") {
          groupedResult = await fetchGrouped(url, CATALOG_ARTIFACT_ROLES.groupedIndex.maxBytes);
        } else {
          files[role] = await fetchBytes(url, CATALOG_ARTIFACT_ROLES[role].maxBytes);
        }
      }
    } catch (e) {
      return reject("catalog data download failed", "transport");
    }

    // Step 4 — whole-snapshot validation. The grouped index enters
    // by its streamed descriptor; nothing has been stored yet.
    var snapshotFiles = {
      manifest: files.manifest,
      desktop: files.desktop,
      devices: files.devices,
      uaTemplates: files.uaTemplates,
    };
    if (files.uaCatalog !== undefined) snapshotFiles.uaCatalog = files.uaCatalog;
    if (groupedResult !== null) {
      snapshotFiles.groupedIndex = { sizeBytes: groupedResult.sizeBytes, sha256: groupedResult.sha256 };
    }
    var snapshot = await validateCatalogSnapshot(snapshotFiles);
    if (!snapshot.ok) return reject("snapshot validation failed: " + snapshot.error);
    if (
      snapshot.snapshot.releaseId !== manifest.catalogReleaseId ||
      snapshot.snapshot.releaseSequence !== manifest.releaseSequence
    ) {
      return reject("validated snapshot disagrees with the signed manifest");
    }

    // Step 5 — store the snapshot whole, then flip the pointer. The
    // current pointer is preserved as the rollback target only when
    // its snapshot fully re-verifies; otherwise an existing verified
    // previous survives untouched (assessed via resolveStoredCatalog,
    // which itself walks current -> previous).
    var stored = {};
    stored["catalog-manifest.json"] = manifestBytes;
    stored["catalog-manifest.sig"] = sigBytes;
    for (var j = 0; j < CATALOG_ROLE_ORDER.length; j++) {
      var r2 = CATALOG_ROLE_ORDER[j];
      if (r2 === "groupedIndex") {
        if (groupedResult !== null) stored[CATALOG_ARTIFACT_ROLES.groupedIndex.file] = groupedResult.value;
      } else if (files[r2] !== undefined) {
        stored[CATALOG_ARTIFACT_ROLES[r2].file] = files[r2];
      }
    }
    try {
      await writeSnapshot(store, step.catalogReleaseId, stored);
    } catch (e) {
      return reject("snapshot could not be stored", "storage");
    }
    var resolved = await resolveStoredCatalog(store, slots);
    var previousReleaseId = resolved !== null ? resolved.snapshot.releaseId : null;
    if (previousReleaseId === step.catalogReleaseId) previousReleaseId = null;
    try {
      await writePointerRecord(store, {
        activeReleaseId: step.catalogReleaseId,
        releaseSequence: manifest.releaseSequence,
        previousReleaseId: previousReleaseId,
      });
    } catch (e) {
      return reject("pointer commit failed", "storage");
    }

    // Step 6 — garbage collection, only after the pointer is durably
    // committed: keep the active snapshot and the rollback target.
    try {
      var keep = new Set([step.catalogReleaseId, previousReleaseId].filter(Boolean));
      var ids = await listSnapshotIds(store);
      for (var g = 0; g < ids.length; g++) {
        if (!keep.has(ids[g])) await discardSnapshot(store, ids[g]);
      }
    } catch (e) {
      // A failed sweep leaves extra snapshots stored, never bad state.
    }

    return { status: "activated", releaseId: step.catalogReleaseId, releaseSequence: manifest.releaseSequence };
  }

  /** Port of runCatalogCatchUp: apply the planned steps in order
   *  against a running baseline. A confirmation-required step stops
   *  the run with the steps before it applied. A sequence rejection
   *  of an UNDECLARED step means the path did not connect —
   *  path-unavailable; every other rejection is a verification-class
   *  failure of that step. */
  async function runCatalogCatchUp(steps, baseline, deps) {
    var running = baseline;
    for (var i = 0; i < steps.length; i++) {
      var step = steps[i];
      var result = await stageCatalogStep(step, running, deps);
      if (result.status === "activated") {
        running = { releaseId: result.releaseId, releaseSequence: result.releaseSequence, source: "remote" };
        continue;
      }
      if (result.status === "confirmation-required") {
        return {
          status: "confirmation-required",
          stepIndex: i,
          releaseId: result.releaseId,
          releaseSequence: result.releaseSequence,
          breakingChanges: result.breakingChanges,
          appliedBaseline: running,
        };
      }
      if (result.code === "sequence" && step.declaredSequence === null) {
        return { status: "path-unavailable", appliedBaseline: running };
      }
      return { status: "failed", reason: result.reason, appliedBaseline: running };
    }
    if (steps.length === 0) {
      return { status: "failed", reason: "no update steps were provided", appliedBaseline: baseline };
    }
    return {
      status: "activated",
      releaseId: running.releaseId,
      releaseSequence: running.releaseSequence,
      appliedSteps: steps.length,
    };
  }

  /* ------------------------------ rollback --------------------------------
   * Explicit rollback to the previous verified catalog. The previous
   * snapshot is fully re-verified first; the swap preserves the
   * currently active release as the new previous, so a second
   * rollback undoes the first. */

  async function rollBackCatalog(deps) {
    deps = deps || {};
    var store = deps.store || productionStore();
    if (store === null || store === undefined) {
      return { status: "unavailable", reason: "durable storage is unavailable" };
    }
    var slots = deps.slots;
    var pointer = await readPointerRecord(store);
    if (pointer === null || pointer.previousReleaseId === null) {
      return { status: "unavailable", reason: "no previous catalog is recorded" };
    }
    var head = await readSnapshotFiles(store, pointer.previousReleaseId, [
      "catalog-manifest.json",
      "catalog-manifest.sig",
    ]);
    if (head === null) return { status: "unavailable", reason: "the previous catalog is missing" };
    var verified = await verifySignedCatalogManifest(
      head["catalog-manifest.json"],
      head["catalog-manifest.sig"],
      slots
    );
    if (!verified.ok || verified.manifest.catalogReleaseId !== pointer.previousReleaseId) {
      return { status: "unavailable", reason: "the previous catalog failed verification" };
    }
    var previous = await loadStoredSnapshot(
      store, pointer.previousReleaseId, verified.manifest.releaseSequence, slots
    );
    if (previous === null) {
      return { status: "unavailable", reason: "the previous catalog failed verification" };
    }
    var current = await loadStoredSnapshot(store, pointer.activeReleaseId, pointer.releaseSequence, slots);
    if (current === null) {
      return { status: "unavailable", reason: "the active catalog is not in a state that can roll back" };
    }
    try {
      await writePointerRecord(store, {
        activeReleaseId: pointer.previousReleaseId,
        releaseSequence: previous.releaseSequence,
        previousReleaseId: pointer.activeReleaseId,
      });
    } catch (e) {
      return { status: "unavailable", reason: "the rollback could not be committed" };
    }
    await writeBookkeeping(store, {
      lastCheckedAt: new Date().toISOString(),
      lastOutcome: "rolled-back",
      lastSource: "rollback",
    });
    return {
      status: "rolled-back",
      releaseId: previous.releaseId,
      releaseSequence: previous.releaseSequence,
    };
  }

  /* --------------------------- check + activation -------------------------
   * checkForUpdates performs DISCOVERY ONLY: it downloads the
   * pointer (and, on transport failure of both static sources, one
   * bounded API metadata response) and reports. It never downloads
   * a release artifact and never activates anything. Activation is
   * the separate, explicit activateUpdate action. */

  var lastStatus = { status: "idle" };
  var pendingChain = null;

  async function fetchBundledBaseline(bundledManifestUrl, injectedFetcher) {
    var bytes;
    if (injectedFetcher) {
      bytes = await injectedFetcher(bundledManifestUrl || "./catalog-manifest.json");
    } else {
      var response = await fetch(bundledManifestUrl || "./catalog-manifest.json", { cache: "no-store" });
      if (!response.ok) throw new Error("bundled manifest unavailable");
      bytes = await readBoundedBody(response, MAX_METADATA_BYTES);
      if (bytes === null) throw new Error("bundled manifest oversized");
    }
    var parsed = parseStrictJson(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed.catalogReleaseId !== "string" || !Number.isSafeInteger(parsed.releaseSequence)) {
      throw new Error("bundled manifest malformed");
    }
    return { releaseId: parsed.catalogReleaseId, releaseSequence: parsed.releaseSequence, source: "bundled" };
  }

  async function resolveBaseline(deps) {
    var store = deps.store || productionStore();
    if (store !== null && store !== undefined) {
      var resolved = await resolveStoredCatalog(store, deps.slots);
      if (resolved !== null) {
        return {
          releaseId: resolved.snapshot.releaseId,
          releaseSequence: resolved.snapshot.releaseSequence,
          source: "remote",
        };
      }
    }
    if (deps.baseline) return deps.baseline;
    return fetchBundledBaseline(deps.bundledManifestUrl, deps.bundledFetcher);
  }

  async function checkForUpdates(deps) {
    deps = deps || {};
    pendingChain = null;
    var store = deps.store || productionStore();
    try {
      var baseline = await resolveBaseline(deps);
      var active = { releaseId: baseline.releaseId, releaseSequence: baseline.releaseSequence };
      var outcome = await discoverCatalogUpdate(active, deps);
      if (outcome.status === "up-to-date") {
        lastStatus = {
          status: "current",
          source: outcome.source,
          releaseId: baseline.releaseId,
          releaseSequence: baseline.releaseSequence,
          baseline: baseline,
        };
      } else if (outcome.status === "chain") {
        pendingChain = { steps: outcome.steps, baseline: baseline };
        lastStatus = {
          status: "update-available",
          source: outcome.source,
          latestReleaseId: outcome.latestReleaseId,
          latestSequence: outcome.steps[outcome.steps.length - 1].declaredSequence,
          steps: outcome.steps.length,
          baseline: baseline,
        };
      } else if (outcome.status === "path-unavailable") {
        lastStatus = {
          status: "path-unavailable",
          source: outcome.source,
          reason: outcome.reason,
          baseline: baseline,
        };
      } else {
        // failed, classified
        if (outcome.failure && outcome.failure.kind === "rate-limited") {
          lastStatus = {
            status: "rate-limited",
            source: outcome.source,
            reason: outcome.failure.reason,
            retryAfterMs: outcome.failure.retryAfterMs,
            baseline: baseline,
          };
        } else {
          lastStatus = {
            status: "failed",
            source: outcome.source,
            reason: outcome.failure ? outcome.failure.reason : "discovery failed",
            failureKind: outcome.failure ? outcome.failure.kind : "unknown",
            baseline: baseline,
          };
        }
      }
    } catch (e) {
      lastStatus = { status: "error", reason: String(e && e.message ? e.message : e) };
    }
    if (store !== null && store !== undefined) {
      await writeBookkeeping(store, {
        lastCheckedAt: new Date().toISOString(),
        lastOutcome: lastStatus.status,
        lastSource: lastStatus.source || "check",
      });
    }
    return lastStatus;
  }

  /** The explicit user action: download and activate the update a
   *  prior check found (re-checking first when no check is on
   *  record). Runs the verified catch-up chain step by step; the
   *  session's pinned snapshot is NOT changed — the newly activated
   *  snapshot applies to subsequent sessions. */
  async function activateUpdate(deps) {
    deps = deps || {};
    var store = deps.store || productionStore();
    if (store === null || store === undefined) {
      lastStatus = { status: "failed", reason: "durable storage is unavailable" };
      return lastStatus;
    }
    if (pendingChain === null) {
      var check = await checkForUpdates(deps);
      if (check.status !== "update-available") return check;
    }
    var chain = pendingChain;
    pendingChain = null;
    var result = await runCatalogCatchUp(chain.steps, chain.baseline, {
      store: store,
      slots: deps.slots,
      fetcher: deps.fetcher,
      groupedFetcher: deps.groupedFetcher,
    });
    if (result.status === "activated") {
      lastStatus = {
        status: "activated",
        releaseId: result.releaseId,
        releaseSequence: result.releaseSequence,
        appliedSteps: result.appliedSteps,
        baseline: chain.baseline,
      };
    } else if (result.status === "confirmation-required") {
      lastStatus = {
        status: "confirmation-required",
        releaseId: result.releaseId,
        releaseSequence: result.releaseSequence,
        breakingChanges: result.breakingChanges,
        appliedBaseline: result.appliedBaseline,
      };
    } else if (result.status === "path-unavailable") {
      lastStatus = {
        status: "path-unavailable",
        reason: CATALOG_PATH_UNAVAILABLE_MESSAGE,
        appliedBaseline: result.appliedBaseline,
      };
    } else {
      lastStatus = {
        status: "failed",
        reason: result.reason,
        appliedBaseline: result.appliedBaseline,
      };
    }
    await writeBookkeeping(store, {
      lastCheckedAt: new Date().toISOString(),
      lastOutcome: lastStatus.status,
      lastSource: "activation",
    });
    return lastStatus;
  }

  function getStatus() {
    return lastStatus;
  }

  /* ------------------------------- exports -------------------------------- */

  var api = {
    CATALOG_POINTER_PAGES_URL: CATALOG_POINTER_PAGES_URL,
    CATALOG_POINTER_RAW_URL: CATALOG_POINTER_RAW_URL,
    CATALOG_API_LATEST_URL: CATALOG_API_LATEST_URL,
    CATALOG_PATH_UNAVAILABLE_MESSAGE: CATALOG_PATH_UNAVAILABLE_MESSAGE,
    CATALOG_ARTIFACT_ROLES: CATALOG_ARTIFACT_ROLES,
    CATALOG_PUBLIC_KEY_SLOTS: CATALOG_PUBLIC_KEY_SLOTS,
    SUPPORTED_UA_CATALOG_SCHEMA_VERSION: SUPPORTED_UA_CATALOG_SCHEMA_VERSION,
    parseStrictJson: parseStrictJson,
    canonicalizeJson: canonicalizeJson,
    createSha256: createSha256,
    sha256Hex: sha256Hex,
    sha256HexChunked: sha256HexChunked,
    verifyEd25519Signature: verifyEd25519Signature,
    verifyEd25519Pure: verifyEd25519Pure,
    verifySignedCatalogManifest: verifySignedCatalogManifest,
    validateManifestSchema: validateManifestSchema,
    parseManifest: parseManifest,
    validateCatalogSnapshot: validateCatalogSnapshot,
    validateCatalogPointer: validateCatalogPointer,
    parseCatalogPointer: parseCatalogPointer,
    catalogReleaseAssetUrl: catalogReleaseAssetUrl,
    pointerManifestPrecheck: pointerManifestPrecheck,
    classifyDiscoveryHttp: classifyDiscoveryHttp,
    planChainFromPointer: planChainFromPointer,
    discoverCatalogUpdate: discoverCatalogUpdate,
    isValidCatalogAssetUrl: isValidCatalogAssetUrl,
    fetchAssetBytes: fetchAssetBytes,
    fetchGroupedIndex: fetchGroupedIndex,
    expectedCandidateSequence: expectedCandidateSequence,
    createIndexedDbStore: createIndexedDbStore,
    createMemoryStore: createMemoryStore,
    resolveStoredCatalog: resolveStoredCatalog,
    loadStoredSnapshot: loadStoredSnapshot,
    resolveSessionSnapshot: resolveSessionSnapshot,
    getSessionSnapshot: getSessionSnapshot,
    stageCatalogStep: stageCatalogStep,
    runCatalogCatchUp: runCatalogCatchUp,
    rollBackCatalog: rollBackCatalog,
    checkForUpdates: checkForUpdates,
    activateUpdate: activateUpdate,
    readBookkeeping: readBookkeeping,
    getStatus: getStatus,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.NexoraCatalogRemote = api;

  /* ------------------------------ browser boot ----------------------------
   * Deferred and inert on failure: on page load the session
   * snapshot is resolved and pinned, the pointer is checked
   * (discovery only — nothing downloads, nothing activates), and
   * the outcome is surfaced in the existing topbar catalog status
   * block: the active release, its sequence and the last-checked
   * time, plus the explicit actions the state allows (recheck,
   * download-and-activate, rollback). Any failure simply leaves the
   * bundled catalog as the site's only catalog — exactly the state
   * the site is in without this script. This script never writes to
   * the generator's own status elements and never feeds the
   * generator. */

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    var uiBusy = false;

    var formatTime = function (iso) {
      if (!iso) return "not checked yet";
      var d = new Date(iso);
      if (!isFinite(d.getTime())) return "not checked yet";
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    };

    var renderCatalogStatus = async function () {
      var host = document.querySelector(".catalog-status.topbar-status > span:last-child");
      if (!host) return;
      var line = document.getElementById("uaRemoteCatalogStatus");
      if (line === null) {
        line = document.createElement("small");
        line.id = "uaRemoteCatalogStatus";
        host.appendChild(line);
      }
      var outcome = document.getElementById("uaRemoteCatalogOutcome");
      if (outcome === null) {
        outcome = document.createElement("small");
        outcome.id = "uaRemoteCatalogOutcome";
        host.appendChild(outcome);
      }
      var actions = document.getElementById("uaRemoteCatalogActions");
      if (actions === null) {
        actions = document.createElement("span");
        actions.id = "uaRemoteCatalogActions";
        actions.className = "ua-remote-actions";
        host.appendChild(actions);
      }
      var snapshot = sessionSnapshot;
      var bookkeeping = null;
      var pointer = null;
      var store = productionStore();
      if (store !== null) {
        bookkeeping = await readBookkeeping(store);
        pointer = await readPointerRecord(store);
      }
      if (snapshot !== null) {
        var origin = snapshot.source === "bundled"
          ? "Bundled catalog (unsigned)"
          : "Verified catalog";
        line.textContent =
          origin + " " + snapshot.releaseId + " · seq " + snapshot.releaseSequence +
          " · checked " + formatTime(bookkeeping ? bookkeeping.lastCheckedAt : null);
      } else {
        line.textContent = "Catalog status unavailable";
      }
      var s = lastStatus;
      var text = "";
      if (s.status === "current") text = "Up to date";
      else if (s.status === "update-available") text = "Update available: " + s.latestReleaseId;
      else if (s.status === "rate-limited") {
        text = "Rate limited — retry after " +
          (s.retryAfterMs !== null && s.retryAfterMs !== undefined
            ? Math.ceil(s.retryAfterMs / 1000) + "s"
            : "a short wait");
      } else if (s.status === "path-unavailable") text = "Update path unavailable — current catalog kept";
      else if (s.status === "confirmation-required") text = "Release " + s.releaseId + " needs removal confirmation — not applied";
      else if (s.status === "activated") text = "Catalog " + s.releaseId + " activated — applies on next load";
      else if (s.status === "rolled-back") text = "Rolled back to " + s.releaseId + " — applies on next load";
      else if (s.status === "failed" || s.status === "error") text = "Catalog check failed — current catalog kept";
      else if (s.status === "checking") text = "Checking for catalog updates…";
      else if (s.status === "activating") text = "Downloading and verifying catalog…";
      outcome.textContent = text;

      actions.textContent = "";
      function addButton(label, handler) {
        var button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.disabled = uiBusy;
        button.addEventListener("click", function () {
          uiBusy = true;
          renderCatalogStatus();
          Promise.resolve()
            .then(handler)
            .catch(function () { /* status already recorded */ })
            .then(function () {
              uiBusy = false;
              renderCatalogStatus();
            });
        });
        actions.appendChild(button);
      }
      addButton("Check for updates", async function () {
        lastStatus = { status: "checking" };
        await checkForUpdates({});
      });
      if (s.status === "update-available") {
        addButton("Download and activate", async function () {
          lastStatus = { status: "activating" };
          renderCatalogStatus();
          await activateUpdate({});
        });
      }
      if (pointer !== null && pointer.previousReleaseId !== null) {
        addButton("Roll back", async function () {
          var result = await rollBackCatalog({});
          lastStatus = result.status === "rolled-back"
            ? { status: "rolled-back", releaseId: result.releaseId, releaseSequence: result.releaseSequence }
            : { status: "failed", reason: result.reason };
        });
      }
    };

    var boot = function () {
      setTimeout(function () {
        (async function () {
          try {
            await resolveSessionSnapshot({});
          } catch (e) { /* bundled fallback facade governs */ }
          try {
            await renderCatalogStatus();
          } catch (e) { /* status surface is best-effort */ }
          try {
            await checkForUpdates({});
          } catch (e) { /* status already recorded */ }
          try {
            await renderCatalogStatus();
          } catch (e) { /* status surface is best-effort */ }
        })();
      }, 0);
    };
    if (document.readyState === "complete") boot();
    else window.addEventListener("load", boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
