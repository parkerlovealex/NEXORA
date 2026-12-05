/* NEXORA website catalog consumer gate (unified-catalog consumer update).
 *
 * Discovery, verification and storage ONLY. This script never feeds the
 * UA generator: the generator keeps reading the bundled web/ artifacts
 * (devices.json, ua_templates.json, desktop-catalog.json) exactly as it
 * does today, and the bundled data remains the site's offline fallback.
 * A remotely delivered catalog is discovered from the data repository's
 * latest GitHub release, verified end to end, and stored under
 * localStorage with per-sequence isolation; the stored snapshot is
 * surfaced only as data on window.NexoraCatalogRemote (status and
 * rollback), never consumed by the generator and never rendered.
 *
 * The integrity contract is the same one the NEXORA Browser app
 * implements (catalogDiscovery / catalogVerify / catalogLoader /
 * catalogStaging in NEXORA-Browser):
 *   - signed bytes = ASCII "nexora-catalog-manifest-v1" + 0x00
 *                    + the manifest's RFC 8785 canonical bytes;
 *   - the manifest must be byte-identical to its canonical form;
 *   - a release is exactly the legacy five assets, or those five plus
 *     unified-catalog.json (the unified shape) — and the signed
 *     manifest's artifact list must match that shape exactly;
 *   - every artifact's size and SHA-256 must match the signed manifest;
 *   - the unified dataset is accepted only when its recomputed
 *     internal checksum, its recorded checksum and the signed manifest
 *     entry's datasetChecksum all three agree, its schema version is
 *     the one supported version (1), and its catalog_version agrees
 *     with both the manifest release id and the manifest entry's
 *     dataVersion;
 *   - sequences follow the release rules: an ordinary release is the
 *     active sequence + 1, a removal-bearing release lands on the next
 *     multiple of 100 — and a removal-bearing release is never
 *     auto-activated here (the site has no confirmation surface), it
 *     is reported as confirmation-required and the active catalog is
 *     left untouched.
 * Every failure is fail-closed: the active stored catalog (and the
 * bundled fallback) is left exactly as it was.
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

  /* ------------------------- manifest schema ------------------------------
   * Port of the manifest half of catalogSchema.ts (itself a port of
   * catalog/manifest.schema.json): the structural contract every
   * manifest — bundled or remote — must satisfy. */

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
    if (!hasOnlyKeys(raw.artifacts, ARTIFACT_KEYS.concat(["uaCatalog"]))) return bad("an unexpected artifact entry is present");
    for (var i = 0; i < ARTIFACT_KEYS.length; i++) {
      var key = ARTIFACT_KEYS[i];
      var a = raw.artifacts[key];
      if (!isObj(a)) return bad("artifacts." + key + " must be an object");
      if (!hasKeys(a, ARTIFACT_ENTRY_KEYS)) return bad("artifacts." + key + " is missing a required field");
      if (!hasOnlyKeys(a, ARTIFACT_ENTRY_KEYS)) return bad("artifacts." + key + " has an unexpected field");
      if (!isVersionValue(a.dataVersion)) return bad("artifacts." + key + ".dataVersion must be a YYYY.MM.DD.N version value");
      if (!Number.isInteger(a.schemaVersion) || a.schemaVersion < 1) {
        return bad("artifacts." + key + ".schemaVersion must be an integer >= 1");
      }
      if (typeof a.file !== "string" || !/\.json$/.test(a.file)) return bad("artifacts." + key + ".file must name a .json file");
      if (typeof a.sha256 !== "string" || !SHA256_RE.test(a.sha256)) return bad("artifacts." + key + ".sha256 must be 64 lowercase hex characters");
      if (!Number.isInteger(a.sizeBytes) || a.sizeBytes < 0) return bad("artifacts." + key + ".sizeBytes must be an integer >= 0");
    }
    var ua = raw.artifacts.uaCatalog;
    if (ua !== undefined) {
      if (!isObj(ua)) return bad("artifacts.uaCatalog must be an object");
      if (!hasKeys(ua, UA_CATALOG_ENTRY_KEYS)) return bad("artifacts.uaCatalog is missing a required field");
      if (!hasOnlyKeys(ua, UA_CATALOG_ENTRY_KEYS)) return bad("artifacts.uaCatalog has an unexpected field");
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

  /* ------------------------- snapshot validation --------------------------
   * Port of catalogLoader.ts validateCatalogSnapshot, minus the deep
   * per-artifact content schemas: the website never consumes a stored
   * snapshot (the generator reads only the bundled files), so stored
   * legacy artifacts are held to the integrity contract — exact size
   * and SHA-256 against the signed manifest, and cross-file agreement
   * of release id, data version and schema version — while the
   * unified dataset additionally gets its full internal validation,
   * including the three-way datasetChecksum agreement. Either way a
   * snapshot is accepted whole or rejected whole; there is no partial
   * catalog. */

  var SUPPORTED_UA_CATALOG_SCHEMA_VERSION = 1;

  var isNonEmptyStr = function (v) { return typeof v === "string" && v !== ""; };
  var isHex64 = function (v) { return typeof v === "string" && /^[0-9a-f]{64}$/.test(v); };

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

  function parseJsonBytes(bytes, label) {
    try {
      return { value: JSON.parse(new TextDecoder().decode(bytes)) };
    } catch (e) {
      return { error: "catalog: " + label + " is not valid JSON" };
    }
  }

  function parseManifest(raw) {
    if (!isObj(raw)) return null;
    if (raw.schemaVersion !== 1) return null;
    if (!isNonEmptyStr(raw.catalogReleaseId)) return null;
    if (!Number.isInteger(raw.releaseSequence)) return null;
    if (!isObj(raw.signing) || typeof raw.signing.status !== "string") return null;
    if (!isObj(raw.artifacts)) return null;
    var artifacts = {};
    var expectedFiles = {
      desktop: "desktop-catalog.json",
      devices: "devices.json",
      uaTemplates: "ua_templates.json",
    };
    var keys = ["desktop", "devices", "uaTemplates"];
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var a = raw.artifacts[key];
      if (!isObj(a)) return null;
      if (a.file !== expectedFiles[key]) return null;
      if (!isNonEmptyStr(a.dataVersion)) return null;
      if (!Number.isInteger(a.schemaVersion)) return null;
      if (!isHex64(a.sha256)) return null;
      if (!Number.isInteger(a.sizeBytes) || a.sizeBytes <= 0) return null;
      artifacts[key] = {
        file: a.file, dataVersion: a.dataVersion, schemaVersion: a.schemaVersion,
        sha256: a.sha256, sizeBytes: a.sizeBytes,
      };
    }
    var ua = raw.artifacts.uaCatalog;
    if (ua !== undefined) {
      if (!isObj(ua)) return null;
      if (ua.file !== "unified-catalog.json") return null;
      if (!isNonEmptyStr(ua.dataVersion)) return null;
      if (!Number.isInteger(ua.schemaVersion)) return null;
      if (!isHex64(ua.sha256)) return null;
      if (!Number.isInteger(ua.sizeBytes) || ua.sizeBytes <= 0) return null;
      if (!isHex64(ua.datasetChecksum)) return null;
      artifacts.uaCatalog = {
        file: ua.file, dataVersion: ua.dataVersion, schemaVersion: ua.schemaVersion,
        sha256: ua.sha256, sizeBytes: ua.sizeBytes, datasetChecksum: ua.datasetChecksum,
      };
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

  /** The unified dataset's internal validation (spec §3.1): beyond the
   *  size/SHA-256 anchor every artifact gets, the dataset carries an
   *  internal checksum over its own canonical content — the dataset
   *  envelope fields plus all sections, the checksum itself excluded.
   *  The dataset is accepted only when the recomputed checksum, the
   *  dataset's recorded checksum and the signed manifest entry all
   *  three agree. */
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
    if (dataset.catalog_version !== entry.dataVersion) {
      return bad("catalog: " + entry.file + " data version does not match the manifest");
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

  /** files: {manifest, desktop, devices, uaTemplates, uaCatalog?} as
   *  Uint8Array. Returns {ok:true, snapshot} or {ok:false, error}. */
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
    return { ok: true, snapshot: snapshot };
  }

  /* ------------------------------ discovery -------------------------------
   * Port of catalogDiscovery.ts. Discovery answers one question: does
   * the data repository currently offer a catalog release, and where
   * are its files? Discovery is NOT trust — an offer is an untrusted
   * pointer that the staging pipeline re-validates in full. Every
   * failure returns {status:"none"}. */

  var CATALOG_RELEASES_ENDPOINT =
    "https://api.github.com/repos/parkerlovealex/NEXORA/releases/latest";
  var MAX_METADATA_BYTES = 256 * 1024;

  var CATALOG_ASSET_CAPS = {
    manifest: { name: "catalog-manifest.json", maxBytes: 64 * 1024 },
    signature: { name: "catalog-manifest.sig", maxBytes: 1024 },
    desktop: { name: "desktop-catalog.json", maxBytes: 1024 * 1024 },
    devices: { name: "devices.json", maxBytes: 2 * 1024 * 1024 },
    uaTemplates: { name: "ua_templates.json", maxBytes: 1024 * 1024 },
  };
  var CATALOG_UNIFIED_ASSET = { name: "unified-catalog.json", maxBytes: 2 * 1024 * 1024 };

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

  var TAG_PATTERN = /^catalog-(\d{4}\.\d{2}\.\d{2}\.\d+)$/;
  var DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;
  var ASSET_HOSTS = new Set([
    "github.com",
    "objects.githubusercontent.com",
    "release-assets.githubusercontent.com",
  ]);

  function isValidCatalogAssetUrl(raw) {
    if (typeof raw !== "string" || raw === "") return false;
    var schemeEnd = raw.indexOf("://");
    if (schemeEnd === -1) return false;
    var afterScheme = raw.slice(schemeEnd + 3);
    var authorityEnd = afterScheme.search(/[/?#]/);
    var authority = authorityEnd === -1 ? afterScheme : afterScheme.slice(0, authorityEnd);
    if (authority.indexOf(":") !== -1) return false;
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

  var DISCOVERY_HOSTS = new Set(["api.github.com"]);

  /** Default transport: fetch with redirect: "follow", letting the
   *  platform follow redirects (GitHub's asset downloads answer 302
   *  to a CDN host, so refusing redirects breaks the default path).
   *  Browsers cannot expose intermediate redirect hops — with
   *  redirect: "manual" they return an opaque redirect response with
   *  no readable Location — so per-hop validation is impossible in
   *  the deployed website. Instead the FINAL URL is validated after
   *  the response arrives: response.url must parse, be https, and
   *  its host must be in allowedHosts; anything else fails closed.
   *  Content integrity does not rest on the transport: it is
   *  enforced independently by signature, SHA-256 and size
   *  verification of every artifact. The response is returned
   *  untouched, so status handling and bounded body reads stay with
   *  the callers. Injected fetchers never pass through here. */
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

  async function discoverCatalogRelease(fetcher) {
    var none = function (reason) { return { status: "none", reason: reason }; };
    var init = {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { Accept: "application/vnd.github+json" },
    };
    var response;
    try {
      if (fetcher) {
        response = await fetcher(
          CATALOG_RELEASES_ENDPOINT,
          Object.assign({ redirect: "error" }, init)
        );
      } else {
        response = await fetchDefaultTransport(CATALOG_RELEASES_ENDPOINT, init, DISCOVERY_HOSTS);
      }
    } catch (e) {
      return none("discovery request failed");
    }
    if (response.status !== 200) return none("unexpected HTTP status " + response.status);
    if (typeof response.url === "string" && response.url !== "") {
      var finalOrigin = null;
      try {
        finalOrigin = new URL(response.url).origin;
      } catch (e) {
        finalOrigin = null;
      }
      if (finalOrigin !== "https://api.github.com") {
        return none("discovery response arrived from an unexpected origin");
      }
    }
    var bodyBytes;
    try {
      bodyBytes = await readBoundedBody(response, MAX_METADATA_BYTES);
    } catch (e) {
      return none("discovery response body could not be read");
    }
    if (bodyBytes === null) return none("discovery metadata is oversized");
    var bodyText;
    try {
      bodyText = new TextDecoder("utf-8", { fatal: true }).decode(bodyBytes);
    } catch (e) {
      return none("discovery metadata is not valid UTF-8");
    }
    var release;
    try {
      release = parseStrictJson(bodyText);
    } catch (e) {
      return none("discovery metadata is not valid strict JSON");
    }
    if (!release || typeof release !== "object" || Array.isArray(release)) {
      return none("discovery metadata is not an object");
    }
    if (release.draft !== false || release.prerelease !== false) {
      return none("latest release is a draft or prerelease");
    }
    if (typeof release.tag_name !== "string") return none("release tag is missing");
    var tagMatch = TAG_PATTERN.exec(release.tag_name);
    if (tagMatch === null) return none("latest release is not a catalog release");
    if (!Array.isArray(release.assets)) return none("release assets are missing");

    var roles = Object.keys(CATALOG_ASSET_CAPS);
    if (release.assets.length !== roles.length && release.assets.length !== roles.length + 1) {
      return none("catalog release does not carry exactly the expected assets");
    }
    var byName = new Map();
    for (var i = 0; i < release.assets.length; i++) {
      var asset = release.assets[i];
      if (!asset || typeof asset !== "object" || Array.isArray(asset)) {
        return none("release asset entry is malformed");
      }
      if (typeof asset.name !== "string" || asset.name === "") {
        return none("release asset entry is malformed");
      }
      if (byName.has(asset.name)) return none("catalog release carries a duplicate asset");
      byName.set(asset.name, asset);
    }

    function readOffer(name, maxBytes) {
      var a = byName.get(name);
      if (a === undefined) return "catalog release is missing " + name;
      if (
        typeof a.size !== "number" || !Number.isSafeInteger(a.size) ||
        a.size < 0 || a.size > maxBytes
      ) {
        return "asset " + name + " reports an invalid or oversized size";
      }
      if (!isValidCatalogAssetUrl(a.browser_download_url)) {
        return "asset " + name + " reports an unacceptable download URL";
      }
      var digest = null;
      if (a.digest !== undefined && a.digest !== null) {
        if (typeof a.digest !== "string" || !DIGEST_PATTERN.test(a.digest)) {
          return "asset " + name + " reports a malformed digest";
        }
        digest = a.digest;
      }
      return { name: name, sizeBytes: a.size, downloadUrl: a.browser_download_url, digest: digest };
    }

    var assets = {};
    for (var r = 0; r < roles.length; r++) {
      var spec = CATALOG_ASSET_CAPS[roles[r]];
      var offer = readOffer(spec.name, spec.maxBytes);
      if (typeof offer === "string") return none(offer);
      assets[roles[r]] = offer;
    }
    var knownNames = new Set(roles.map(function (role) { return CATALOG_ASSET_CAPS[role].name; }));
    knownNames.add(CATALOG_UNIFIED_ASSET.name);
    for (var name of byName.keys()) {
      if (!knownNames.has(name)) return none("catalog release carries unexpected assets");
    }
    var shape = "legacy";
    if (byName.has(CATALOG_UNIFIED_ASSET.name)) {
      var uOffer = readOffer(CATALOG_UNIFIED_ASSET.name, CATALOG_UNIFIED_ASSET.maxBytes);
      if (typeof uOffer === "string") return none(uOffer);
      assets.uaCatalog = uOffer;
      shape = "unified";
    }

    return {
      status: "offer",
      releaseTag: release.tag_name,
      catalogReleaseId: tagMatch[1],
      shape: shape,
      assets: assets,
    };
  }

  /** Download one offered asset: the URL is re-validated at download
   *  time (the offer is untrusted input) and the byte cap is enforced
   *  on bytes actually received. The default transport follows
   *  redirects and validates the final URL against the asset host
   *  allowlist; an injected fetcher keeps the historical
   *  redirect-refusing behavior. Throws on any failure; callers fail
   *  closed. */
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

  /* ------------------------------- storage --------------------------------
   * localStorage — the site's existing durable-storage pattern (see
   * app.js: nexora_ua_batches, nexora_theme). Snapshots are stored as
   * the exact artifact texts under per-release keys, so sequences can
   * never mix artifacts; activation is a single pointer write made
   * only after every artifact of the new sequence is durably stored,
   * and the previously active sequence's files are kept whole for
   * rollback. Any storage failure (quota, private mode) fails closed:
   * the active pointer is never moved by a partial write.
   *
   * The store surface is injectable so the pipeline runs against an
   * in-memory store in tests: {get(key), set(key, value),
   * remove(key), keys()} over string values, throwing on failure. */

  var STORE_PREFIX = "nexora-catalog-remote:v1:";
  var POINTER_KEY = STORE_PREFIX + "pointer";
  var FILE_NAMES = [
    "catalog-manifest.json",
    "catalog-manifest.sig",
    "desktop-catalog.json",
    "devices.json",
    "ua_templates.json",
    "unified-catalog.json",
  ];

  function snapshotKey(releaseId, fileName) {
    return STORE_PREFIX + "snap:" + releaseId + ":" + fileName;
  }

  function createLocalStorageStore(storage) {
    var ls = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!ls) return null;
    try {
      var probe = STORE_PREFIX + "probe";
      ls.setItem(probe, "1");
      ls.removeItem(probe);
    } catch (e) {
      return null;
    }
    return {
      get: function (key) { return ls.getItem(key); },
      set: function (key, value) { ls.setItem(key, value); },
      remove: function (key) { ls.removeItem(key); },
      keys: function () {
        var out = [];
        for (var i = 0; i < ls.length; i++) out.push(ls.key(i));
        return out;
      },
    };
  }

  function createMemoryStore() {
    var map = new Map();
    return {
      get: function (key) { return map.has(key) ? map.get(key) : null; },
      set: function (key, value) { map.set(key, value); },
      remove: function (key) { map.delete(key); },
      keys: function () { return Array.from(map.keys()); },
    };
  }

  var RELEASE_ID_PATTERN = /^\d{4}\.\d{2}\.\d{2}\.\d+$/;

  function writeSnapshot(store, releaseId, filesByName) {
    var written = [];
    try {
      var names = Object.keys(filesByName);
      for (var i = 0; i < names.length; i++) {
        var key = snapshotKey(releaseId, names[i]);
        store.set(key, filesByName[names[i]]);
        written.push(key);
      }
    } catch (e) {
      for (var j = 0; j < written.length; j++) {
        try { store.remove(written[j]); } catch (ignored) { /* best effort */ }
      }
      throw e;
    }
  }

  function discardSnapshot(store, releaseId) {
    for (var i = 0; i < FILE_NAMES.length; i++) {
      try { store.remove(snapshotKey(releaseId, FILE_NAMES[i])); } catch (e) { /* best effort */ }
    }
  }

  function listSnapshotIds(store) {
    var ids = new Set();
    var keys = store.keys();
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

  /** Read one snapshot's files as bytes. The file set is decided by
   *  the snapshot's own verified manifest (see loadStoredSnapshot):
   *  callers pass the names the manifest requires. Returns a
   *  {fileName: Uint8Array} map, or null when any file is missing. */
  function readSnapshotFiles(store, releaseId, fileNames) {
    var out = {};
    for (var i = 0; i < fileNames.length; i++) {
      var text = store.get(snapshotKey(releaseId, fileNames[i]));
      if (text === null || text === undefined) return null;
      out[fileNames[i]] = new TextEncoder().encode(text);
    }
    return out;
  }

  function parsePointer(rawText) {
    if (rawText === null || rawText === undefined) return null;
    try {
      var p = parseStrictJson(rawText);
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

  function readPointer(store) {
    var raw = null;
    try {
      raw = store.get(POINTER_KEY);
    } catch (e) {
      return null;
    }
    return parsePointer(raw);
  }

  function writePointer(store, pointer) {
    store.set(POINTER_KEY, JSON.stringify(pointer));
  }

  /* --------------------- stored-snapshot resolution -----------------------
   * The resolver trusts nothing it reads: a pointed snapshot is
   * re-verified end to end (signature, artifact hashes, whole-snapshot
   * validation, identity and sequence agreement with the pointer)
   * before it is reported, and any failure walks the recovery chain —
   * current pointer, last-known-good previous, none (the bundled
   * catalog, which the site itself keeps using, is the fallback). */

  async function loadStoredSnapshot(store, releaseId, expectedSequence, slots) {
    try {
      var head = readSnapshotFiles(store, releaseId, [
        CATALOG_ASSET_CAPS.manifest.name,
        CATALOG_ASSET_CAPS.signature.name,
      ]);
      if (head === null) return null;
      var verified = await verifySignedCatalogManifest(
        head[CATALOG_ASSET_CAPS.manifest.name],
        head[CATALOG_ASSET_CAPS.signature.name],
        slots
      );
      if (!verified.ok) return null;
      if (verified.manifest.catalogReleaseId !== releaseId) return null;
      if (verified.manifest.releaseSequence !== expectedSequence) return null;
      var manifestUnified = verified.manifest.artifacts && verified.manifest.artifacts.uaCatalog !== undefined;
      var names = [
        CATALOG_ASSET_CAPS.manifest.name,
        CATALOG_ASSET_CAPS.desktop.name,
        CATALOG_ASSET_CAPS.devices.name,
        CATALOG_ASSET_CAPS.uaTemplates.name,
      ];
      if (manifestUnified) names.push(CATALOG_UNIFIED_ASSET.name);
      var files = readSnapshotFiles(store, releaseId, names);
      if (files === null) return null;
      var validated = await validateCatalogSnapshot({
        manifest: files[CATALOG_ASSET_CAPS.manifest.name],
        desktop: files[CATALOG_ASSET_CAPS.desktop.name],
        devices: files[CATALOG_ASSET_CAPS.devices.name],
        uaTemplates: files[CATALOG_ASSET_CAPS.uaTemplates.name],
        ...(manifestUnified ? { uaCatalog: files[CATALOG_UNIFIED_ASSET.name] } : {}),
      });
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
    var pointer = readPointer(store);
    if (pointer === null) return null;
    var current = await loadStoredSnapshot(store, pointer.activeReleaseId, pointer.releaseSequence, slots);
    if (current !== null) return { snapshot: current, pointer: pointer, via: "current" };
    if (pointer.previousReleaseId !== null) {
      // The previous entry's sequence is not recorded in the pointer;
      // it is taken from its own verified manifest, so load it by id
      // with the sequence read from its manifest bytes first.
      var head = readSnapshotFiles(store, pointer.previousReleaseId, [
        CATALOG_ASSET_CAPS.manifest.name,
        CATALOG_ASSET_CAPS.signature.name,
      ]);
      if (head !== null) {
        var verified = await verifySignedCatalogManifest(
          head[CATALOG_ASSET_CAPS.manifest.name],
          head[CATALOG_ASSET_CAPS.signature.name],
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

  /* --------------------------- staging pipeline ---------------------------
   * Port of catalogStaging.ts stageCatalogUpdate, adapted to the
   * website store: download -> verify signature -> verify hashes,
   * sizes and the whole snapshot -> store the snapshot -> preserve
   * the previous pointer -> flip the pointer (one write) -> collect
   * garbage. A removal-bearing release is never auto-activated (no
   * confirmation surface exists here): it is reported and nothing is
   * stored. Any failure before the pointer write leaves the active
   * catalog exactly as it was. */

  function expectedCandidateSequence(releaseType, activeSequence) {
    if (releaseType === "removal-bearing") {
      return (Math.floor(activeSequence / 100) + 1) * 100;
    }
    return activeSequence + 1;
  }

  /** deps: {store, slots?, fetcher?} — fetcher(url, maxBytes) returns
   *  Promise<Uint8Array> and defaults to fetchAssetBytes over fetch. */
  async function stageCatalogUpdate(offer, baseline, deps) {
    var store = deps.store;
    var slots = deps.slots;
    var fetchBytes = deps.fetcher || function (url, maxBytes) { return fetchAssetBytes(url, maxBytes); };
    var reject = function (reason) {
      try { discardSnapshot(store, offer.catalogReleaseId); } catch (e) { /* best effort */ }
      return { status: "rejected", reason: reason };
    };

    // Step 1 — re-validate every URL at download time; the offer is
    // untrusted input and discovery's validation is never relied on.
    var roles = Object.keys(CATALOG_ASSET_CAPS);
    for (var i = 0; i < roles.length; i++) {
      if (!isValidCatalogAssetUrl(offer.assets[roles[i]].downloadUrl)) {
        return reject("asset " + offer.assets[roles[i]].name + " has an unacceptable download URL");
      }
    }
    if (offer.assets.uaCatalog !== undefined && !isValidCatalogAssetUrl(offer.assets.uaCatalog.downloadUrl)) {
      return reject("asset " + offer.assets.uaCatalog.name + " has an unacceptable download URL");
    }

    // Step 2 — manifest and signature first.
    var manifestBytes, sigBytes;
    try {
      manifestBytes = await fetchBytes(offer.assets.manifest.downloadUrl, CATALOG_ASSET_CAPS.manifest.maxBytes);
      sigBytes = await fetchBytes(offer.assets.signature.downloadUrl, CATALOG_ASSET_CAPS.signature.maxBytes);
    } catch (e) {
      return reject("manifest download failed");
    }

    // Step 3 — signature verification.
    var verified = await verifySignedCatalogManifest(manifestBytes, sigBytes, slots);
    if (!verified.ok) return reject("signature verification failed: " + verified.error);
    var manifest = verified.manifest;

    // Three-way identity: discovery tag == signed manifest.
    if (manifest.catalogReleaseId !== offer.catalogReleaseId) {
      return reject("signed manifest release id does not match the discovery tag");
    }

    // Shape consistency: the signed manifest's artifact list must
    // match the discovered release shape exactly.
    var manifestUnified = manifest.artifacts && manifest.artifacts.uaCatalog !== undefined;
    if (manifestUnified !== (offer.assets.uaCatalog !== undefined)) {
      return reject("signed manifest artifact list does not match the discovered release shape");
    }
    if (manifestUnified && manifest.artifacts.uaCatalog.file !== CATALOG_UNIFIED_ASSET.name) {
      return reject("signed manifest uaCatalog entry does not name the unified catalog asset");
    }

    // Exact sequence semantics, from the validated baseline.
    var expected = expectedCandidateSequence(verified.releaseType, baseline.releaseSequence);
    if (manifest.releaseSequence !== expected) {
      return reject(
        "release sequence " + manifest.releaseSequence + " does not follow " +
        baseline.releaseSequence + " for a " + verified.releaseType +
        " release (expected " + expected + ")"
      );
    }

    // Removal-bearing releases never activate silently; with no
    // confirmation surface on the website they stop here, stored
    // nowhere, and the active catalog is untouched.
    if (verified.releaseType === "removal-bearing") {
      return {
        status: "confirmation-required",
        releaseId: manifest.catalogReleaseId,
        releaseSequence: manifest.releaseSequence,
        breakingChanges: verified.breakingChanges,
      };
    }

    // Step 4 — the data files, then whole-snapshot validation.
    var files = { manifest: manifestBytes };
    try {
      var dataRoles = ["desktop", "devices", "uaTemplates"];
      for (var d = 0; d < dataRoles.length; d++) {
        var role = dataRoles[d];
        files[role] = await fetchBytes(offer.assets[role].downloadUrl, CATALOG_ASSET_CAPS[role].maxBytes);
      }
      if (offer.assets.uaCatalog !== undefined) {
        files.uaCatalog = await fetchBytes(offer.assets.uaCatalog.downloadUrl, CATALOG_UNIFIED_ASSET.maxBytes);
      }
    } catch (e) {
      return reject("catalog data download failed");
    }
    var snapshot = await validateCatalogSnapshot(files);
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
    var texts = {};
    texts[CATALOG_ASSET_CAPS.manifest.name] = new TextDecoder().decode(manifestBytes);
    texts[CATALOG_ASSET_CAPS.signature.name] = new TextDecoder().decode(sigBytes);
    texts[CATALOG_ASSET_CAPS.desktop.name] = new TextDecoder().decode(files.desktop);
    texts[CATALOG_ASSET_CAPS.devices.name] = new TextDecoder().decode(files.devices);
    texts[CATALOG_ASSET_CAPS.uaTemplates.name] = new TextDecoder().decode(files.uaTemplates);
    if (files.uaCatalog !== undefined) {
      texts[CATALOG_UNIFIED_ASSET.name] = new TextDecoder().decode(files.uaCatalog);
    }
    try {
      writeSnapshot(store, offer.catalogReleaseId, texts);
    } catch (e) {
      return reject("snapshot could not be stored");
    }
    var resolved = await resolveStoredCatalog(store, slots);
    var previousReleaseId = resolved !== null ? resolved.snapshot.releaseId : null;
    if (previousReleaseId === offer.catalogReleaseId) previousReleaseId = null;
    try {
      writePointer(store, {
        activeReleaseId: offer.catalogReleaseId,
        releaseSequence: manifest.releaseSequence,
        previousReleaseId: previousReleaseId,
      });
    } catch (e) {
      return reject("pointer commit failed");
    }

    // Step 6 — garbage collection, only after the pointer is durably
    // committed: keep the active snapshot and the rollback target.
    try {
      var keep = new Set([offer.catalogReleaseId, previousReleaseId].filter(Boolean));
      var ids = listSnapshotIds(store);
      for (var g = 0; g < ids.length; g++) {
        if (!keep.has(ids[g])) discardSnapshot(store, ids[g]);
      }
    } catch (e) {
      // A failed sweep leaves extra snapshots stored, never bad state.
    }

    return { status: "activated", releaseId: offer.catalogReleaseId, releaseSequence: manifest.releaseSequence };
  }

  /* ------------------------------ rollback --------------------------------
   * Explicit rollback to the previous verified catalog. The previous
   * snapshot is fully re-verified first; the swap preserves the
   * currently active release as the new previous, so a second
   * rollback undoes the first. */

  async function rollBackCatalog(deps) {
    var store = deps.store;
    var slots = deps.slots;
    var pointer = readPointer(store);
    if (pointer === null || pointer.previousReleaseId === null) {
      return { status: "unavailable", reason: "no previous catalog is recorded" };
    }
    var head = readSnapshotFiles(store, pointer.previousReleaseId, [
      CATALOG_ASSET_CAPS.manifest.name,
      CATALOG_ASSET_CAPS.signature.name,
    ]);
    if (head === null) return { status: "unavailable", reason: "the previous catalog is missing" };
    var verified = await verifySignedCatalogManifest(
      head[CATALOG_ASSET_CAPS.manifest.name],
      head[CATALOG_ASSET_CAPS.signature.name],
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
      writePointer(store, {
        activeReleaseId: pointer.previousReleaseId,
        releaseSequence: previous.releaseSequence,
        previousReleaseId: pointer.activeReleaseId,
      });
    } catch (e) {
      return { status: "unavailable", reason: "the rollback could not be committed" };
    }
    return {
      status: "rolled-back",
      releaseId: previous.releaseId,
      releaseSequence: previous.releaseSequence,
    };
  }

  /* ------------------------------- checkNow -------------------------------
   * One update cycle: resolve the stored baseline (verified stored
   * snapshot, else the bundled manifest), discover, and stage when
   * the offered release is not the active one. deps may inject
   * {store, slots, fetcher, discoveryFetcher, baseline} for tests;
   * production uses localStorage, fetch, and the bundled manifest
   * fetched same-origin from ./catalog-manifest.json. */

  var lastStatus = { status: "idle" };

  async function fetchBundledBaseline(bundledManifestUrl) {
    var response = await fetch(bundledManifestUrl || "./catalog-manifest.json", { cache: "no-store" });
    if (!response.ok) throw new Error("bundled manifest unavailable");
    var bytes = await readBoundedBody(response, MAX_METADATA_BYTES);
    if (bytes === null) throw new Error("bundled manifest oversized");
    var parsed = parseStrictJson(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!parsed || typeof parsed.catalogReleaseId !== "string" || !Number.isSafeInteger(parsed.releaseSequence)) {
      throw new Error("bundled manifest malformed");
    }
    return { releaseId: parsed.catalogReleaseId, releaseSequence: parsed.releaseSequence, source: "bundled" };
  }

  async function checkNow(deps) {
    deps = deps || {};
    var store = deps.store || createLocalStorageStore();
    if (store === null) {
      lastStatus = { status: "unavailable", reason: "local storage is unavailable" };
      return lastStatus;
    }
    try {
      var resolved = await resolveStoredCatalog(store, deps.slots);
      var baseline;
      if (resolved !== null) {
        baseline = {
          releaseId: resolved.snapshot.releaseId,
          releaseSequence: resolved.snapshot.releaseSequence,
          source: "remote",
        };
      } else if (deps.baseline) {
        baseline = deps.baseline;
      } else {
        baseline = await fetchBundledBaseline(deps.bundledManifestUrl);
      }
      var offer = await discoverCatalogRelease(deps.discoveryFetcher);
      if (offer.status === "none") {
        lastStatus = { status: "none", reason: offer.reason, baseline: baseline };
        return lastStatus;
      }
      if (offer.catalogReleaseId === baseline.releaseId) {
        lastStatus = { status: "current", releaseId: baseline.releaseId, releaseSequence: baseline.releaseSequence, baseline: baseline };
        return lastStatus;
      }
      lastStatus = await stageCatalogUpdate(offer, baseline, {
        store: store,
        slots: deps.slots,
        fetcher: deps.fetcher,
      });
      lastStatus.baseline = baseline;
      return lastStatus;
    } catch (e) {
      lastStatus = { status: "error", reason: String(e && e.message ? e.message : e) };
      return lastStatus;
    }
  }

  function getStatus() {
    return lastStatus;
  }

  /* ------------------------------- exports -------------------------------- */

  var api = {
    CATALOG_RELEASES_ENDPOINT: CATALOG_RELEASES_ENDPOINT,
    CATALOG_ASSET_CAPS: CATALOG_ASSET_CAPS,
    CATALOG_UNIFIED_ASSET: CATALOG_UNIFIED_ASSET,
    CATALOG_PUBLIC_KEY_SLOTS: CATALOG_PUBLIC_KEY_SLOTS,
    SUPPORTED_UA_CATALOG_SCHEMA_VERSION: SUPPORTED_UA_CATALOG_SCHEMA_VERSION,
    parseStrictJson: parseStrictJson,
    canonicalizeJson: canonicalizeJson,
    verifyEd25519Signature: verifyEd25519Signature,
    verifyEd25519Pure: verifyEd25519Pure,
    verifySignedCatalogManifest: verifySignedCatalogManifest,
    validateManifestSchema: validateManifestSchema,
    validateCatalogSnapshot: validateCatalogSnapshot,
    discoverCatalogRelease: discoverCatalogRelease,
    isValidCatalogAssetUrl: isValidCatalogAssetUrl,
    fetchAssetBytes: fetchAssetBytes,
    expectedCandidateSequence: expectedCandidateSequence,
    createLocalStorageStore: createLocalStorageStore,
    createMemoryStore: createMemoryStore,
    resolveStoredCatalog: resolveStoredCatalog,
    stageCatalogUpdate: stageCatalogUpdate,
    rollBackCatalog: rollBackCatalog,
    checkNow: checkNow,
    getStatus: getStatus,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.NexoraCatalogRemote = api;

  /* ------------------------------ browser boot ----------------------------
   * Deferred and inert on failure: the check runs after page load,
   * never blocks rendering, never writes to the DOM, and any failure
   * simply leaves the bundled catalog as the site's only catalog —
   * which is exactly the state the site is in without this script. */

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    var boot = function () {
      setTimeout(function () {
        checkNow({}).catch(function () { /* status already recorded */ });
      }, 0);
    };
    if (document.readyState === "complete") boot();
    else window.addEventListener("load", boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
