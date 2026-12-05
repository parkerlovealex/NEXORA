/* Tests for web/catalog-remote.js — the website catalog consumer gate.
 *
 * Run: node tests/catalog-remote.test.js
 *
 * The pipeline tests build synthetic catalog releases signed with a
 * throwaway Ed25519 test key (injected through the verifier's slot
 * table, exactly as the app suite does) and drive discovery, staging,
 * storage, activation and rollback against stub fetchers and an
 * in-memory store — no network. The production-key tests use the real
 * signed 2026.12.05.1 manifest + envelope kept in tests/fixtures/.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const api = require(path.join(__dirname, "..", "web", "catalog-remote.js"));

const enc = (text) => new Uint8Array(Buffer.from(text, "utf8"));
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log("ok - " + name);
  } catch (e) {
    failures.push(name + ": " + e.message);
    console.log("FAIL - " + name + ": " + e.message);
  }
}
function assert(cond, message) {
  if (!cond) throw new Error(message);
}
function assertEq(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message + " (expected " + JSON.stringify(expected) + ", got " + JSON.stringify(actual) + ")");
  }
}

/* ------------------------- test key + release builder ------------------ */

const testKey = crypto.generateKeyPairSync("ed25519");
const testPubRaw = new Uint8Array(testKey.publicKey.export({ type: "spki", format: "der" }).subarray(-32));
const TEST_SLOTS = [
  { slot: 1, keyId: "nexora-catalog-test-1", publicKeyBase64: Buffer.from(testPubRaw).toString("base64") },
  { slot: 2, keyId: null, publicKeyBase64: null },
];

function signManifest(manifestObj) {
  const canonical = api.canonicalizeJson(manifestObj);
  const bytes = enc(canonical);
  const message = Buffer.concat([Buffer.from("nexora-catalog-manifest-v1\0", "ascii"), Buffer.from(canonical, "utf8")]);
  const signature = crypto.sign(null, message, testKey.privateKey);
  const envelope = enc(JSON.stringify({
    key_id: "nexora-catalog-test-1",
    algorithm: "ed25519",
    signature: signature.toString("base64"),
  }));
  return { manifestBytes: bytes, envelopeBytes: envelope };
}

const DESKTOP_DV = "2026.11.28.2";
const DEVICES_DV = "2026.11.28.1";
const TEMPLATES_DV = "2026.11.28.2";

function artifactBytes(releaseId) {
  return {
    desktop: enc(JSON.stringify({
      schemaVersion: 1, dataVersion: DESKTOP_DV, catalogReleaseId: releaseId, platforms: {},
    })),
    devices: enc(JSON.stringify({
      meta: { schemaVersion: 2, dataVersion: DEVICES_DV, catalogReleaseId: releaseId },
      android: [], ios_emulation: [],
    })),
    uaTemplates: enc(JSON.stringify({
      uaTemplatesSchema: 1, dataVersion: TEMPLATES_DV, catalogReleaseId: releaseId, records: [],
    })),
  };
}

function unifiedDatasetBytes(releaseId, mutate) {
  const dataset = {
    catalog_version: releaseId,
    schema_version: 1,
    generated_from: "unit-test",
    verified_template_count: 15,
    candidate_count: 7,
    deferred_template_count: 2,
    total_known_combinations: 24,
  };
  const sections = {
    templates: [{ id: "tpl.windows.chrome" }, { id: "tpl.macos.safari" }],
    candidate_examples: [{ id: "cand.android.edge" }],
    exclusions: [{ id: "combo.windows.safari" }],
  };
  if (mutate) mutate(dataset, sections);
  const covered = {
    catalog_version: dataset.catalog_version,
    schema_version: dataset.schema_version,
    generated_from: dataset.generated_from,
    verified_template_count: dataset.verified_template_count,
    candidate_count: dataset.candidate_count,
    deferred_template_count: dataset.deferred_template_count,
    total_known_combinations: dataset.total_known_combinations,
    sections,
  };
  dataset.checksum = { algorithm: "SHA-256", value: sha256(enc(api.canonicalizeJson(covered))) };
  if (mutate && mutate.afterChecksum) mutate.afterChecksum(dataset, sections);
  return enc(JSON.stringify({ dataset, sections }));
}

/* Builds a complete synthetic release. opts:
 *   unified: include the unified dataset artifact
 *   datasetMutate: fn(dataset, sections) applied before checksum,
 *                  with optional .afterChecksum fn applied after
 *   entryDatasetChecksum: override the manifest's uaCatalog entry
 *   uaSchemaVersion: manifest entry + dataset schema_version (default 1)
 *   releaseType / breakingChanges
 * Returns {releaseId, sequence, files: {fileName: bytes}, manifestBytes,
 *          envelopeBytes, manifest}                                   */
function buildRelease(sequence, releaseId, opts = {}) {
  const arts = artifactBytes(releaseId);
  const artifacts = {
    desktop: { dataVersion: DESKTOP_DV, file: "desktop-catalog.json", schemaVersion: 1, sha256: sha256(arts.desktop), sizeBytes: arts.desktop.length },
    devices: { dataVersion: DEVICES_DV, file: "devices.json", schemaVersion: 2, sha256: sha256(arts.devices), sizeBytes: arts.devices.length },
    uaTemplates: { dataVersion: TEMPLATES_DV, file: "ua_templates.json", schemaVersion: 1, sha256: sha256(arts.uaTemplates), sizeBytes: arts.uaTemplates.length },
  };
  const files = {
    "desktop-catalog.json": arts.desktop,
    "devices.json": arts.devices,
    "ua_templates.json": arts.uaTemplates,
  };
  if (opts.unified) {
    const dsBytes = unifiedDatasetBytes(releaseId, opts.datasetMutate);
    artifacts.uaCatalog = {
      dataVersion: releaseId,
      datasetChecksum: opts.entryDatasetChecksum || JSON.parse(Buffer.from(dsBytes).toString("utf8")).dataset.checksum.value,
      file: "unified-catalog.json",
      schemaVersion: opts.uaSchemaVersion || 1,
      sha256: sha256(dsBytes),
      sizeBytes: dsBytes.length,
    };
    files["unified-catalog.json"] = dsBytes;
  }
  const manifest = {
    schemaVersion: 1,
    catalogReleaseId: releaseId,
    releaseSequence: sequence,
    releaseType: opts.releaseType || "ordinary",
    artifacts,
    signing: { status: "signed", algorithm: "ed25519", keyId: "nexora-catalog-test-1", signature: null, note: "test" },
  };
  if (opts.breakingChanges) manifest.breakingChanges = opts.breakingChanges;
  const signed = signManifest(manifest);
  files["catalog-manifest.json"] = signed.manifestBytes;
  files["catalog-manifest.sig"] = signed.envelopeBytes;
  return { releaseId, sequence, files, manifestBytes: signed.manifestBytes, envelopeBytes: signed.envelopeBytes, manifest };
}

/* ------------------------------ stub fetchers -------------------------- */

const ASSET_URL = (tag, name) => "https://github.com/parkerlovealex/NEXORA/releases/download/" + tag + "/" + name;

function discoveryFetcherFor(release, mutateAssets) {
  const tag = "catalog-" + release.releaseId;
  const assets = Object.keys(release.files).map((name) => ({
    name,
    size: release.files[name].length,
    browser_download_url: ASSET_URL(tag, name),
  }));
  if (mutateAssets) mutateAssets(assets);
  const body = enc(JSON.stringify({ tag_name: tag, draft: false, prerelease: false, assets }));
  return async () => ({
    status: 200,
    url: "https://api.github.com/repos/parkerlovealex/NEXORA/releases/latest",
    body: new ReadableStream({
      start(c) { c.enqueue(body); c.close(); },
    }),
  });
}

function assetFetcherFor(release) {
  return async (url) => {
    const name = url.split("/").pop();
    if (!(name in release.files)) throw new Error("unexpected download " + url);
    return release.files[name];
  };
}

const BUNDLED_BASELINE = { releaseId: "2026.11.28.3", releaseSequence: 3, source: "bundled" };

async function stage(release, baseline, store) {
  const offer = await api.discoverCatalogRelease(discoveryFetcherFor(release));
  assertEq(offer.status, "offer", "discovery should offer the release");
  return api.stageCatalogUpdate(offer, baseline || BUNDLED_BASELINE, {
    store, slots: TEST_SLOTS, fetcher: assetFetcherFor(release),
  });
}

/* --------------------------------- tests ------------------------------- */

(async () => {
  await check("legacy discovery pass", async () => {
    const rel = buildRelease(4, "2026.12.02.1");
    const offer = await api.discoverCatalogRelease(discoveryFetcherFor(rel));
    assertEq(offer.status, "offer", "status");
    assertEq(offer.shape, "legacy", "shape");
    assertEq(offer.catalogReleaseId, "2026.12.02.1", "release id");
    assertEq(offer.assets.uaCatalog, undefined, "no unified asset");
  });

  await check("unified discovery pass", async () => {
    const rel = buildRelease(5, "2026.12.05.1", { unified: true });
    const offer = await api.discoverCatalogRelease(discoveryFetcherFor(rel));
    assertEq(offer.status, "offer", "status");
    assertEq(offer.shape, "unified", "shape");
    assert(offer.assets.uaCatalog, "unified asset offered");
    assertEq(offer.assets.uaCatalog.name, "unified-catalog.json", "asset name");
  });

  await check("invalid asset combinations rejected", async () => {
    const rel = buildRelease(4, "2026.12.02.1");
    // Four assets (one missing).
    let offer = await api.discoverCatalogRelease(discoveryFetcherFor(rel, (a) => a.splice(0, 1)));
    assertEq(offer.status, "none", "four assets must be rejected");
    // Six assets, but the sixth is not the unified dataset.
    offer = await api.discoverCatalogRelease(discoveryFetcherFor(rel, (a) => {
      a.push({ name: "extra.json", size: 3, browser_download_url: ASSET_URL("catalog-2026.12.02.1", "extra.json") });
    }));
    assertEq(offer.status, "none", "unexpected sixth asset must be rejected");
    // Duplicate asset name.
    offer = await api.discoverCatalogRelease(discoveryFetcherFor(rel, (a) => {
      a.push({ name: "devices.json", size: 3, browser_download_url: ASSET_URL("catalog-2026.12.02.1", "devices.json") });
      a.splice(0, 1);
    }));
    assertEq(offer.status, "none", "duplicate asset must be rejected");
    // Non-catalog tag.
    const body = enc(JSON.stringify({ tag_name: "v1.0", draft: false, prerelease: false, assets: [] }));
    offer = await api.discoverCatalogRelease(async () => ({
      status: 200, url: "https://api.github.com/repos/parkerlovealex/NEXORA/releases/latest",
      body: new ReadableStream({ start(c) { c.enqueue(body); c.close(); } }),
    }));
    assertEq(offer.status, "none", "non-catalog tag must be rejected");
    // Disallowed download host.
    offer = await api.discoverCatalogRelease(discoveryFetcherFor(rel, (a) => {
      a[0].browser_download_url = "https://evil.example.com/catalog-manifest.json";
    }));
    assertEq(offer.status, "none", "disallowed host must be rejected");
  });

  await check("storage round-trip + sequence activation (legacy, seq 4)", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(4, "2026.12.02.1");
    const result = await stage(rel, BUNDLED_BASELINE, store);
    assertEq(result.status, "activated", "activation");
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assert(resolved !== null, "stored catalog resolves");
    assertEq(resolved.snapshot.releaseId, "2026.12.02.1", "resolved id");
    assertEq(resolved.snapshot.releaseSequence, 4, "resolved sequence");
    assertEq(resolved.via, "current", "resolved via current pointer");
    // Round-trip: the stored bytes are exactly the released bytes.
    for (const name of Object.keys(rel.files)) {
      const stored = store.get("nexora-catalog-remote:v1:snap:2026.12.02.1:" + name);
      assert(stored !== null, "stored " + name);
      assertEq(Buffer.from(stored, "utf8").toString("hex"), Buffer.from(rel.files[name]).toString("hex"), "stored bytes for " + name);
    }
  });

  await check("sequence rules enforced", async () => {
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await stage(rel4, BUNDLED_BASELINE, store)).status, "activated", "seq 4 activates");
    const baseline4 = { releaseId: "2026.12.02.1", releaseSequence: 4, source: "remote" };
    // Same sequence again: rejected, active untouched.
    const again = await stage(buildRelease(4, "2026.12.03.1"), baseline4, store);
    assertEq(again.status, "rejected", "repeated sequence rejected");
    // Skipping a sequence: rejected.
    const skip = await stage(buildRelease(6, "2026.12.06.1", { unified: true }), baseline4, store);
    assertEq(skip.status, "rejected", "skipped sequence rejected");
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 4, "active catalog unchanged after rejections");
  });

  await check("unified activation (seq 5) + rollback round-trip", async () => {
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await stage(rel4, BUNDLED_BASELINE, store)).status, "activated", "seq 4 activates");
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    const baseline4 = { releaseId: "2026.12.02.1", releaseSequence: 4, source: "remote" };
    assertEq((await stage(rel5, baseline4, store)).status, "activated", "seq 5 activates");
    let resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 5, "active is seq 5");
    assert(resolved.snapshot.artifacts.uaCatalog, "unified info present");
    assertEq(resolved.snapshot.artifacts.uaCatalog.verifiedTemplates, 15, "verified count");
    assertEq(resolved.snapshot.artifacts.uaCatalog.candidateTemplates, 7, "candidate count");
    assertEq(resolved.snapshot.artifacts.uaCatalog.deferredTemplates, 2, "deferred count");
    // Rollback to seq 4 (legacy): the unified dataset leaves with its
    // sequence — no mixing across sequences.
    const back = await api.rollBackCatalog({ store, slots: TEST_SLOTS });
    assertEq(back.status, "rolled-back", "rollback succeeds");
    resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 4, "active is seq 4 after rollback");
    assertEq(resolved.snapshot.artifacts.uaCatalog, undefined, "legacy snapshot carries no unified artifact");
    // A second rollback undoes the first.
    const fwd = await api.rollBackCatalog({ store, slots: TEST_SLOTS });
    assertEq(fwd.status, "rolled-back", "second rollback succeeds");
    resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 5, "active is seq 5 again");
  });

  await check("manifest mismatch rejected", async () => {
    const store = api.createMemoryStore();
    // Unified offer, but the signed manifest lists no uaCatalog.
    const legacy = buildRelease(4, "2026.12.02.1");
    const unified = buildRelease(4, "2026.12.02.1", { unified: true });
    const hybrid = { releaseId: legacy.releaseId, files: Object.assign({}, unified.files, {
      "catalog-manifest.json": legacy.manifestBytes,
      "catalog-manifest.sig": legacy.envelopeBytes,
    }) };
    let result = await stage(hybrid, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "unified offer + legacy manifest rejected");
    // Legacy offer, but the signed manifest lists uaCatalog.
    const hybrid2 = { releaseId: legacy.releaseId, files: Object.assign({}, legacy.files, {
      "catalog-manifest.json": unified.manifestBytes,
      "catalog-manifest.sig": unified.envelopeBytes,
    }) };
    result = await stage(hybrid2, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "legacy offer + unified manifest rejected");
    // Manifest release id disagrees with the discovery tag.
    const other = buildRelease(4, "2026.12.09.1");
    const mismatched = { releaseId: legacy.releaseId, files: Object.assign({}, legacy.files, {
      "catalog-manifest.json": other.manifestBytes,
      "catalog-manifest.sig": other.envelopeBytes,
    }) };
    result = await stage(mismatched, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "manifest id != tag rejected");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "nothing was stored");
  });

  await check("invalid signature rejected", async () => {
    const rel = buildRelease(4, "2026.12.02.1");
    // Envelope signed by a different key.
    const otherKey = crypto.generateKeyPairSync("ed25519");
    const canonical = Buffer.from(rel.manifestBytes).toString("utf8");
    const message = Buffer.concat([Buffer.from("nexora-catalog-manifest-v1\0", "ascii"), Buffer.from(canonical, "utf8")]);
    const badSig = crypto.sign(null, message, otherKey.privateKey);
    const badEnvelope = enc(JSON.stringify({
      key_id: "nexora-catalog-test-1", algorithm: "ed25519", signature: badSig.toString("base64"),
    }));
    let res = await api.verifySignedCatalogManifest(rel.manifestBytes, badEnvelope, TEST_SLOTS);
    assertEq(res.ok, false, "wrong-key signature rejected");
    // Tampered manifest bytes (no longer canonical / signature fails).
    const tampered = new Uint8Array(rel.manifestBytes);
    tampered[tampered.length - 3] ^= 1;
    res = await api.verifySignedCatalogManifest(tampered, rel.envelopeBytes, TEST_SLOTS);
    assertEq(res.ok, false, "tampered manifest rejected");
    // Untrusted key id.
    const res2 = await api.verifySignedCatalogManifest(rel.manifestBytes, rel.envelopeBytes, [
      { slot: 1, keyId: "someone-else", publicKeyBase64: Buffer.from(testPubRaw).toString("base64") },
    ]);
    assertEq(res2.ok, false, "untrusted key id rejected");
  });

  await check("tampered unified dataset rejected", async () => {
    const store = api.createMemoryStore();
    // (a) A section byte flipped after the manifest was built: the
    // artifact hash no longer matches the signed manifest.
    const rel = buildRelease(4, "2026.12.02.1", { unified: true });
    const tampered = { releaseId: rel.releaseId, files: Object.assign({}, rel.files) };
    const ds = new Uint8Array(tampered.files["unified-catalog.json"]);
    ds[ds.length - 20] ^= 1;
    tampered.files["unified-catalog.json"] = ds;
    let result = await stage(tampered, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "hash-mismatched dataset rejected");
    // (b) Dataset content changed and its file hash honestly recomputed
    // into a re-signed manifest, but the recorded internal checksum is
    // now stale: the recompute leg of the three-way agreement fails.
    const stale = buildRelease(4, "2026.12.02.1", {
      unified: true,
      datasetMutate: null,
    });
    const parsed = JSON.parse(Buffer.from(stale.files["unified-catalog.json"]).toString("utf8"));
    parsed.sections.templates.push({ id: "tpl.injected.fake" });
    const restaled = enc(JSON.stringify(parsed));
    const manifest2 = JSON.parse(Buffer.from(stale.manifestBytes).toString("utf8"));
    manifest2.artifacts.uaCatalog.sha256 = sha256(restaled);
    manifest2.artifacts.uaCatalog.sizeBytes = restaled.length;
    const signed2 = signManifest(manifest2);
    const release2 = { releaseId: stale.releaseId, files: Object.assign({}, stale.files, {
      "unified-catalog.json": restaled,
      "catalog-manifest.json": signed2.manifestBytes,
      "catalog-manifest.sig": signed2.envelopeBytes,
    }) };
    result = await stage(release2, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "stale internal checksum rejected");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "nothing was stored");
  });

  await check("dataset checksum mismatch rejected (manifest entry)", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(4, "2026.12.02.1", {
      unified: true,
      entryDatasetChecksum: "0".repeat(64),
    });
    const result = await stage(rel, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "entry checksum != recorded checksum rejected");
  });

  await check("unsupported unified schema rejected", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(4, "2026.12.02.1", {
      unified: true,
      uaSchemaVersion: 2,
      datasetMutate: (dataset) => { dataset.schema_version = 2; },
    });
    const result = await stage(rel, BUNDLED_BASELINE, store);
    assertEq(result.status, "rejected", "schema version 2 rejected");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "nothing was stored");
  });

  await check("removal-bearing release is never auto-activated", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(100, "2026.12.20.1", {
      releaseType: "removal-bearing",
      breakingChanges: { removedDevices: ["dev-x"], removedBrowserVersions: [], removedTemplates: [] },
    });
    const result = await stage(rel, BUNDLED_BASELINE, store);
    assertEq(result.status, "confirmation-required", "removal-bearing held for confirmation");
    assertEq(result.breakingChanges.removedDevices[0], "dev-x", "authenticated removal list surfaced");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "nothing was stored");
  });

  await check("corrupt active snapshot falls back to last-known-good", async () => {
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await stage(rel4, BUNDLED_BASELINE, store)).status, "activated", "seq 4 activates");
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    const baseline4 = { releaseId: "2026.12.02.1", releaseSequence: 4, source: "remote" };
    assertEq((await stage(rel5, baseline4, store)).status, "activated", "seq 5 activates");
    // Corrupt the active snapshot's devices artifact in storage.
    const key = "nexora-catalog-remote:v1:snap:2026.12.05.1:devices.json";
    store.set(key, store.get(key).replace("2026.12.05.1", "2026.12.05.9"));
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assert(resolved !== null, "resolution still succeeds");
    assertEq(resolved.via, "previous", "fell back to previous");
    assertEq(resolved.snapshot.releaseSequence, 4, "last-known-good is seq 4");
  });

  await check("production key: real 2026.12.05.1 manifest verifies", async () => {
    const manifest = new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-2026.12.05.1-manifest.json")));
    const envelope = new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-2026.12.05.1-manifest.sig")));
    const res = await api.verifySignedCatalogManifest(manifest, envelope);
    assertEq(res.ok, true, "real manifest verifies with the compiled-in key: " + (res.error || ""));
    assertEq(res.keyId, "nexora-catalog-1", "production key id");
    assertEq(res.manifest.catalogReleaseId, "2026.12.05.1", "release id");
    assertEq(res.manifest.releaseSequence, 5, "sequence");
    assert(res.manifest.artifacts.uaCatalog, "unified artifact listed");
    // The pure-JavaScript verifier agrees on the same vector.
    const env = JSON.parse(Buffer.from(envelope).toString("utf8"));
    const message = Buffer.concat([Buffer.from("nexora-catalog-manifest-v1\0", "ascii"), Buffer.from(manifest)]);
    const pub = Buffer.from("rX3KuDDgiworoiYGN1zM8PxniW0KTaO763uatWBcLSk=", "base64");
    const pure = await api.verifyEd25519Pure(
      new Uint8Array(pub), new Uint8Array(message), new Uint8Array(Buffer.from(env.signature, "base64"))
    );
    assertEq(pure, true, "pure verifier agrees");
    // And a flipped byte fails.
    const bad = new Uint8Array(manifest);
    bad[50] ^= 1;
    const res2 = await api.verifySignedCatalogManifest(bad, envelope);
    assertEq(res2.ok, false, "tampered real manifest rejected");
  });

  /* ------------- dual-path Ed25519 forcing (pre-publication) ----------
   * verifyEd25519Signature dispatches on a module-scope probe of the
   * global WebCrypto, so each scenario loads a FRESH module instance
   * with a controlled global `crypto` installed:
   *  - WebCrypto forced: a counting wrapper around the real WebCrypto —
   *    the platform verify must be called, and the pure path's SHA-512
   *    digest must not run.
   *  - Fallback forced: importKey rejects (a runtime whose WebCrypto
   *    serves digests but has no Ed25519) — the platform verify must
   *    never be called, and the pure path's SHA-512 digest must run.
   * Both scenarios verify the REAL production manifest + signature
   * fixtures against the compiled-in production key, then reject a
   * signature with one flipped bit and a manifest with one flipped
   * byte — so each path is independently exercised, not just whichever
   * one the host runtime happens to pick. */

  function loadFreshCatalogRemote() {
    const modPath = require.resolve(path.join(__dirname, "..", "web", "catalog-remote.js"));
    delete require.cache[modPath];
    return require(modPath);
  }

  async function withGlobalCrypto(fakeCrypto, fn) {
    const original = globalThis.crypto;
    Object.defineProperty(globalThis, "crypto", { value: fakeCrypto, configurable: true, writable: true });
    try {
      return await fn();
    } finally {
      Object.defineProperty(globalThis, "crypto", { value: original, configurable: true, writable: true });
    }
  }

  function countingSubtle(realSubtle, opts) {
    const counts = { verifyCalls: 0, sha512Digests: 0 };
    const subtle = {
      importKey: (...args) => {
        if (opts && opts.noEd25519) return Promise.reject(new Error("Ed25519 unsupported (test-forced)"));
        return realSubtle.importKey(...args);
      },
      verify: (...args) => { counts.verifyCalls++; return realSubtle.verify(...args); },
      digest: (algorithm, data) => {
        const name = typeof algorithm === "string" ? algorithm : algorithm && algorithm.name;
        if (name === "SHA-512") counts.sha512Digests++;
        return realSubtle.digest(algorithm, data);
      },
    };
    return { subtle, counts };
  }

  function productionFixtureBytes() {
    return {
      manifest: new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-2026.12.05.1-manifest.json"))),
      envelope: new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-2026.12.05.1-manifest.sig"))),
    };
  }

  function tamperedSignatureEnvelope(envelopeBytes) {
    const env = JSON.parse(Buffer.from(envelopeBytes).toString("utf8"));
    const sig = Buffer.from(env.signature, "base64");
    sig[32] ^= 1; // lowest bit of the S scalar: still a canonical S < L,
    // so the rejection must come from the verification itself.
    env.signature = sig.toString("base64");
    return enc(JSON.stringify(env));
  }

  await check("ed25519 webcrypto path forced: production signature accepted, tampered rejected", async () => {
    const { manifest, envelope } = productionFixtureBytes();
    const { subtle, counts } = countingSubtle(globalThis.crypto.subtle);
    await withGlobalCrypto({ subtle }, async () => {
      const fresh = loadFreshCatalogRemote();
      const ok = await fresh.verifySignedCatalogManifest(manifest, envelope);
      assertEq(ok.ok, true, "valid production signature verifies via WebCrypto: " + (ok.error || ""));
      assert(counts.verifyCalls >= 1, "platform subtle.verify was actually used");
      assertEq(counts.sha512Digests, 0, "pure-JS fallback did not run");
      const badSig = await fresh.verifySignedCatalogManifest(manifest, tamperedSignatureEnvelope(envelope));
      assertEq(badSig.ok, false, "tampered signature rejected via WebCrypto");
      const badManifest = new Uint8Array(manifest);
      badManifest[50] ^= 1;
      const badMsg = await fresh.verifySignedCatalogManifest(badManifest, envelope);
      assertEq(badMsg.ok, false, "tampered manifest rejected via WebCrypto");
    });
  });

  await check("ed25519 pure-js fallback forced: production signature accepted, tampered rejected", async () => {
    const { manifest, envelope } = productionFixtureBytes();
    const { subtle, counts } = countingSubtle(globalThis.crypto.subtle, { noEd25519: true });
    await withGlobalCrypto({ subtle }, async () => {
      const fresh = loadFreshCatalogRemote();
      const ok = await fresh.verifySignedCatalogManifest(manifest, envelope);
      assertEq(ok.ok, true, "valid production signature verifies via pure-JS fallback: " + (ok.error || ""));
      assertEq(counts.verifyCalls, 0, "platform subtle.verify was never used");
      assert(counts.sha512Digests >= 1, "pure-JS verifier actually ran (SHA-512 digest used)");
      const badSig = await fresh.verifySignedCatalogManifest(manifest, tamperedSignatureEnvelope(envelope));
      assertEq(badSig.ok, false, "tampered signature rejected via pure-JS fallback");
      const badManifest = new Uint8Array(manifest);
      badManifest[50] ^= 1;
      const badMsg = await fresh.verifySignedCatalogManifest(badManifest, envelope);
      assertEq(badMsg.ok, false, "tampered manifest rejected via pure-JS fallback");
    });
  });

  await check("checkNow glue: discover + stage + current", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(4, "2026.12.02.1");
    const deps = {
      store, slots: TEST_SLOTS, baseline: BUNDLED_BASELINE,
      discoveryFetcher: discoveryFetcherFor(rel), fetcher: assetFetcherFor(rel),
    };
    const first = await api.checkNow(deps);
    assertEq(first.status, "activated", "first check activates");
    const second = await api.checkNow(deps);
    assertEq(second.status, "current", "second check reports current");
  });

  /* ------------- default transport (no injected fetcher) ---------------
   * These stub the GLOBAL fetch, so the module's default transport —
   * redirect: "follow" with validation of the FINAL response URL —
   * is what runs. GitHub's real asset URLs answer 302 to a CDN host;
   * a followed fetch reports that CDN URL as response.url. */

  function stubResponse(status, bodyBytes, finalUrl) {
    return {
      status,
      url: finalUrl || "",
      headers: { get: () => null },
      body: bodyBytes
        ? new ReadableStream({ start(c) { c.enqueue(bodyBytes); c.close(); } })
        : null,
    };
  }

  async function withStubFetch(impl, fn) {
    const original = globalThis.fetch;
    globalThis.fetch = impl;
    try {
      return await fn();
    } finally {
      globalThis.fetch = original;
    }
  }

  const GITHUB_ASSET = "https://github.com/parkerlovealex/NEXORA/releases/download/catalog-2026.12.05.1/devices.json";
  const CDN_ASSET = "https://release-assets.githubusercontent.com/github-production-release-asset/123/devices.json?sig=abc";

  await check("default transport accepts a followed redirect landing on an allowlisted CDN host", async () => {
    const payload = enc("catalog-bytes");
    const calls = [];
    await withStubFetch(async (url, init) => {
      calls.push({ url, init });
      // Simulate fetch AFTER it followed GitHub's 302: one response,
      // status 200, response.url = the CDN destination.
      return stubResponse(200, payload, CDN_ASSET);
    }, async () => {
      const bytes = await api.fetchAssetBytes(GITHUB_ASSET, 1024);
      assertEq(Buffer.from(bytes).toString("utf8"), "catalog-bytes", "final bytes returned");
    });
    assertEq(calls.length, 1, "a single followed fetch was made");
    assertEq(calls[0].url, GITHUB_ASSET, "the request went to the original asset URL");
    assertEq(calls[0].init.redirect, "follow", "redirects are followed by the platform");
  });

  await check("default transport rejects a final URL on a non-allowlisted host", async () => {
    await withStubFetch(async () => stubResponse(200, enc("catalog-bytes"), "https://evil.example.com/devices.json"), async () => {
      let threw = null;
      try {
        await api.fetchAssetBytes(GITHUB_ASSET, 1024);
      } catch (e) {
        threw = e;
      }
      assert(threw !== null, "a final URL on a non-allowlisted host must fail");
      assert(/not allowed/.test(threw.message), "failure names the host rule: " + threw.message);
    });
  });

  await check("default transport fails closed when fetch rejects (redirect loop)", async () => {
    await withStubFetch(async () => {
      // A real fetch rejects outright on a redirect loop / too many
      // redirects; the default transport must not swallow that.
      throw new TypeError("fetch failed");
    }, async () => {
      let threw = null;
      try {
        await api.fetchAssetBytes(GITHUB_ASSET, 1024);
      } catch (e) {
        threw = e;
      }
      assert(threw !== null, "a rejected fetch must fail the download");
      assert(/fetch failed/.test(threw.message), "the fetch failure propagates: " + threw.message);
    });
  });

  await check("default transport enforces the size cap on the final response", async () => {
    await withStubFetch(async () => stubResponse(200, enc("0123456789"), CDN_ASSET), async () => {
      let threw = null;
      try {
        await api.fetchAssetBytes(GITHUB_ASSET, 4);
      } catch (e) {
        threw = e;
      }
      assert(threw !== null, "an over-cap final body must fail");
      assert(/size cap/.test(threw.message), "failure is the size cap: " + threw.message);
    });
  });

  console.log("");
  if (failures.length) {
    console.log(failures.length + " failing, " + passed + " passed.");
    process.exit(1);
  }
  console.log("All catalog-remote tests passed (" + passed + " groups).");
})();
