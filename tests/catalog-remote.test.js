/* Tests for web/catalog-remote.js — the website catalog consumer
 * (v2.3.0 Stage 2D.2: pointer discovery, manifest-driven roles,
 * grouped-index streaming, IndexedDB-shaped storage, explicit
 * activation).
 *
 * Run: node tests/catalog-remote.test.js
 *
 * The pipeline tests build synthetic catalog releases signed with a
 * throwaway Ed25519 test key (injected through the verifier's slot
 * table, exactly as the app suite does) and drive discovery,
 * staging, catch-up, storage, activation and rollback against stub
 * fetchers and an in-memory store — no network. The production-key
 * tests use the real signed 2026.12.05.1 / 2026.12.05.2 manifests +
 * envelopes and the real published pointer kept in tests/fixtures/.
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

function artifactBytes(releaseId, opts = {}) {
  return {
    desktop: enc(JSON.stringify({
      schemaVersion: 1, dataVersion: DESKTOP_DV, catalogReleaseId: releaseId, platforms: {},
    })),
    devices: enc(JSON.stringify({
      meta: { schemaVersion: opts.devicesSchemaVersion || 2, dataVersion: DEVICES_DV, catalogReleaseId: releaseId },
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
 *   grouped: include a grouped device index artifact (bytes)
 *   uaDataVersion: manifest uaCatalog entry dataVersion (defaults to
 *                  the release id; sequence 6 uses an OLDER data
 *                  revision than its release identity)
 *   datasetMutate / entryDatasetChecksum / uaSchemaVersion /
 *   devicesSchemaVersion / extraArtifacts (manifest-level roles the
 *   registry does not know) / releaseType / breakingChanges
 * Returns {releaseId, sequence, files: {fileName: bytes},
 *          manifestBytes, envelopeBytes, manifest}                 */
function buildRelease(sequence, releaseId, opts = {}) {
  const arts = artifactBytes(releaseId, opts);
  const artifacts = {
    desktop: { dataVersion: DESKTOP_DV, file: "desktop-catalog.json", schemaVersion: 1, sha256: sha256(arts.desktop), sizeBytes: arts.desktop.length },
    devices: { dataVersion: DEVICES_DV, file: "devices.json", schemaVersion: opts.devicesSchemaVersion || 2, sha256: sha256(arts.devices), sizeBytes: arts.devices.length },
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
      dataVersion: opts.uaDataVersion || releaseId,
      datasetChecksum: opts.entryDatasetChecksum || JSON.parse(Buffer.from(dsBytes).toString("utf8")).dataset.checksum.value,
      file: "unified-catalog.json",
      schemaVersion: opts.uaSchemaVersion || 1,
      sha256: sha256(dsBytes),
      sizeBytes: dsBytes.length,
    };
    files["unified-catalog.json"] = dsBytes;
  }
  if (opts.grouped) {
    artifacts.groupedIndex = {
      dataVersion: releaseId,
      file: "devices.standard.json",
      schemaVersion: 1,
      sha256: sha256(opts.grouped),
      sizeBytes: opts.grouped.length,
      tier: "grouped-index",
    };
    files["devices.standard.json"] = opts.grouped;
  }
  if (opts.extraArtifacts) Object.assign(artifacts, opts.extraArtifacts);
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

function stepFor(release, declaredSequence, manifestPrecheck) {
  const tag = "catalog-" + release.releaseId;
  return {
    releaseTag: tag,
    catalogReleaseId: release.releaseId,
    declaredSequence: declaredSequence === undefined ? release.sequence : declaredSequence,
    manifestPrecheck: manifestPrecheck || null,
    manifestUrl: api.catalogReleaseAssetUrl(tag, "catalog-manifest.json"),
    signatureUrl: api.catalogReleaseAssetUrl(tag, "catalog-manifest.sig"),
  };
}

/* Serves a set of releases by their derived download URLs and
 * records every requested URL. */
function assetFetcherFor(releases, calls) {
  const byUrl = new Map();
  for (const release of releases) {
    const tag = "catalog-" + release.releaseId;
    for (const name of Object.keys(release.files)) {
      byUrl.set(api.catalogReleaseAssetUrl(tag, name), release.files[name]);
    }
  }
  return async (url) => {
    if (calls) calls.push(url);
    if (!byUrl.has(url)) throw new Error("unexpected download " + url);
    return byUrl.get(url);
  };
}

function groupedFetcherFor(releases, calls) {
  const inner = assetFetcherFor(releases, calls);
  return async (url, maxBytes) => {
    const bytes = await inner(url);
    if (bytes.length > maxBytes) throw new Error("asset exceeds its size cap");
    return { sizeBytes: bytes.length, sha256: api.sha256HexChunked(bytes), value: bytes };
  };
}

function stageDeps(store, releases, calls) {
  return {
    store,
    slots: TEST_SLOTS,
    fetcher: assetFetcherFor(releases, calls),
    groupedFetcher: groupedFetcherFor(releases, calls),
  };
}

const BUNDLED_BASELINE = { releaseId: "2026.11.28.3", releaseSequence: 3, source: "bundled" };
const baselineOf = (release) => ({ releaseId: release.releaseId, releaseSequence: release.sequence, source: "remote" });

const noHeaders = { get: () => null };

function pointerFetcherReturning(bytes, status) {
  return async () => ({ status: status === undefined ? 200 : status, headers: noHeaders, bytes });
}
function pointerFetcherFor(pointerObj) {
  return pointerFetcherReturning(enc(JSON.stringify(pointerObj)));
}

const REAL_POINTER_BYTES = new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-latest.json")));
const REAL_POINTER = JSON.parse(Buffer.from(REAL_POINTER_BYTES).toString("utf8"));

/* --------------------------------- tests ------------------------------- */

(async () => {
  await check("incremental sha256 matches WebCrypto on every boundary class", async () => {
    const cases = [
      new Uint8Array(0),
      enc("abc"),
      enc("a".repeat(55)),
      enc("a".repeat(56)),
      enc("a".repeat(64)),
      enc("a".repeat(65)),
      new Uint8Array(crypto.randomBytes(1024 * 1024 + 12345)),
    ];
    for (const data of cases) {
      const expected = sha256(data);
      assertEq(api.sha256HexChunked(data), expected, "one-shot chunked hash");
      for (const chunkSize of [1, 3, 63, 64, 65, 1000, 65536]) {
        const hasher = api.createSha256();
        for (let off = 0; off < data.length; off += chunkSize) {
          hasher.update(data.subarray(off, Math.min(off + chunkSize, data.length)));
        }
        if (data.length === 0) hasher.update(new Uint8Array(0));
        assertEq(hasher.digestHex(), expected, "chunked hash at chunk size " + chunkSize + " for length " + data.length);
      }
    }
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
    const bad = new Uint8Array(manifest);
    bad[50] ^= 1;
    const res2 = await api.verifySignedCatalogManifest(bad, envelope);
    assertEq(res2.ok, false, "tampered real manifest rejected");
  });

  await check("production key: real 2026.12.05.2 (sequence 6) manifest verifies; schema + registry accept the grouped index", async () => {
    const manifest = new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-2026.12.05.2-manifest.json")));
    const envelope = new Uint8Array(fs.readFileSync(path.join(__dirname, "fixtures", "catalog-2026.12.05.2-manifest.sig")));
    const res = await api.verifySignedCatalogManifest(manifest, envelope);
    assertEq(res.ok, true, "real seq-6 manifest verifies: " + (res.error || ""));
    assertEq(res.manifest.releaseSequence, 6, "sequence 6");
    assertEq(api.validateManifestSchema(res.manifest), null, "seq-6 manifest passes the schema (groupedIndex + tier)");
    const table = api.parseManifest(res.manifest);
    assert(table !== null, "seq-6 manifest parses through the role registry");
    assertEq(table.artifacts.groupedIndex.file, "devices.standard.json", "grouped index role file");
    assertEq(table.artifacts.groupedIndex.sizeBytes, 68926996, "grouped index size");
    assertEq(table.artifacts.groupedIndex.sha256, "96ad0529366e41681980131d673bbc77acabaa05ef0c47ea12a547bcc6774519", "grouped index hash");
    // The identity distinction the Option-3 ruling mandates:
    assertEq(res.manifest.catalogReleaseId, "2026.12.05.2", "release identity");
    assertEq(table.artifacts.uaCatalog.dataVersion, "2026.12.05.1", "data revision differs from release identity — and is accepted as such");
  });

  await check("pointer: the real published pointer parses and plans the 4→5→6 chain", async () => {
    const parsed = api.parseCatalogPointer(REAL_POINTER_BYTES, Date.now());
    assertEq(parsed.ok, true, "real pointer parses: " + (parsed.error || ""));
    assertEq(parsed.pointer.releaseSequence, 6, "latest sequence");
    const fromBundled = api.planChainFromPointer(parsed.pointer, { releaseId: "2026.11.28.3", releaseSequence: 3 });
    assertEq(fromBundled.kind, "chain", "chain from bundled seq 3");
    assertEq(fromBundled.steps.map((s) => s.declaredSequence).join(","), "4,5,6", "steps climb 4,5,6 in order");
    assertEq(fromBundled.steps[2].manifestPrecheck.sha256, REAL_POINTER.manifest.sha256, "latest step carries the pointer pre-check");
    assertEq(fromBundled.steps[0].manifestPrecheck, null, "history steps carry no pre-check");
    const fromFive = api.planChainFromPointer(parsed.pointer, { releaseId: "2026.12.05.1", releaseSequence: 5 });
    assertEq(fromFive.steps.length, 1, "one step from seq 5");
    const current = api.planChainFromPointer(parsed.pointer, { releaseId: "2026.12.05.2", releaseSequence: 6 });
    assertEq(current.kind, "up-to-date", "seq 6 is current");
    const ancient = api.planChainFromPointer(parsed.pointer, { releaseId: "2026.11.20.1", releaseSequence: 2 });
    assertEq(ancient.kind, "gap", "seq 2 cannot connect through the history window");
  });

  await check("pointer: malformed pointers are invalid (never a fallback trigger)", async () => {
    const now = Date.now();
    const variant = (mutate) => {
      const p = JSON.parse(JSON.stringify(REAL_POINTER));
      mutate(p);
      return enc(JSON.stringify(p));
    };
    const cases = [
      ["tag mismatch", variant((p) => { p.releaseTag = "catalog-2026.12.05.9"; })],
      ["future publishedAt", variant((p) => { p.publishedAt = new Date(now + 3600e3).toISOString(); })],
      ["history not descending", variant((p) => { p.history.reverse(); })],
      ["unexpected key", variant((p) => { p.extra = 1; })],
      ["bad manifest hash", variant((p) => { p.manifest.sha256 = "zz"; })],
      ["duplicate history id", variant((p) => { p.history.push(p.history[0]); })],
    ];
    for (const [name, bytes] of cases) {
      assertEq(api.parseCatalogPointer(bytes, now).ok, false, name + " rejected");
    }
    assertEq(api.parseCatalogPointer(new Uint8Array(17 * 1024), now).ok, false, "oversize pointer rejected");
    assertEq(api.parseCatalogPointer(enc("{}"), now).ok, false, "empty object rejected");
  });

  await check("discovery: pages pointer is primary; raw is tried only on transport failure", async () => {
    const active = { releaseId: "2026.12.05.1", releaseSequence: 5 };
    let rawCalls = 0, apiCalls = 0;
    const deps = {
      now: () => Date.now(),
      pointerFetcher: async (url) => {
        if (url === api.CATALOG_POINTER_PAGES_URL) return { status: 200, headers: noHeaders, bytes: REAL_POINTER_BYTES };
        rawCalls++;
        throw new Error("raw must not be consulted");
      },
      apiFetcher: async () => { apiCalls++; throw new Error("api must not be consulted"); },
    };
    const outcome = await api.discoverCatalogUpdate(active, deps);
    assertEq(outcome.status, "chain", "pages pointer yields the chain");
    assertEq(outcome.source, "pages", "source is pages");
    assertEq(rawCalls + apiCalls, 0, "no fallback consulted");

    const deps2 = {
      now: () => Date.now(),
      pointerFetcher: async (url) => {
        if (url === api.CATALOG_POINTER_PAGES_URL) throw new Error("connection reset");
        return { status: 200, headers: noHeaders, bytes: REAL_POINTER_BYTES };
      },
      apiFetcher: async () => { throw new Error("api must not be consulted"); },
    };
    const outcome2 = await api.discoverCatalogUpdate(active, deps2);
    assertEq(outcome2.status, "chain", "raw mirror yields the chain after a transport failure");
    assertEq(outcome2.source, "raw", "source is raw");
  });

  await check("discovery: a fetch-shaped response (bytes() method, body stream) is read from the stream", async () => {
    // Regression: a real fetch Response has a bytes() METHOD — a
    // consumer that mistakes it for a pre-read body reads zero bytes
    // and reports "pointer is empty" against a healthy endpoint.
    const stream = new ReadableStream({
      start(c) { c.enqueue(REAL_POINTER_BYTES); c.close(); },
    });
    const deps = {
      now: () => Date.now(),
      pointerFetcher: async () => ({ status: 200, headers: noHeaders, body: stream, bytes: async () => REAL_POINTER_BYTES }),
      apiFetcher: async () => { throw new Error("api must not be consulted"); },
    };
    const outcome = await api.discoverCatalogUpdate({ releaseId: "2026.12.05.1", releaseSequence: 5 }, deps);
    assertEq(outcome.status, "chain", "stream body is read and the chain is planned");
  });

  await check("discovery: an invalid pointer fails closed — raw and API are never consulted", async () => {
    const bad = JSON.parse(JSON.stringify(REAL_POINTER));
    bad.releaseTag = "catalog-1999.01.01.1";
    let consulted = 0;
    const deps = {
      now: () => Date.now(),
      pointerFetcher: async (url) => {
        if (url === api.CATALOG_POINTER_PAGES_URL) return { status: 200, headers: noHeaders, bytes: enc(JSON.stringify(bad)) };
        consulted++;
        return { status: 200, headers: noHeaders, bytes: REAL_POINTER_BYTES };
      },
      apiFetcher: async () => { consulted++; throw new Error("unreachable"); },
    };
    const outcome = await api.discoverCatalogUpdate({ releaseId: "2026.12.05.1", releaseSequence: 5 }, deps);
    assertEq(outcome.status, "failed", "invalid pointer fails the check");
    assertEq(outcome.failure.kind, "validation", "failure is a validation failure");
    assertEq(consulted, 0, "no fallback source was consulted");
  });

  await check("discovery: both static sources down → ONE bounded API attempt; 403 is a distinct rate-limit state", async () => {
    const active = { releaseId: "2026.12.05.1", releaseSequence: 5 };
    let apiCalls = 0;
    const apiRelease = enc(JSON.stringify({ tag_name: "catalog-2026.12.05.2", draft: false, prerelease: false, assets: [] }));
    const deps = {
      now: () => Date.now(),
      pointerFetcher: async () => ({ status: 404, headers: noHeaders, bytes: new Uint8Array(0) }),
      apiFetcher: async () => { apiCalls++; return { status: 200, headers: noHeaders, bytes: apiRelease }; },
    };
    const outcome = await api.discoverCatalogUpdate(active, deps);
    assertEq(outcome.status, "chain", "API attempt yields the latest step");
    assertEq(outcome.source, "api", "source is api");
    assertEq(outcome.steps.length, 1, "single undeclared step");
    assertEq(outcome.steps[0].declaredSequence, null, "API step declares no sequence — judged at activation");
    assertEq(apiCalls, 1, "exactly one API attempt");

    const resetSeconds = Math.floor(Date.now() / 1000) + 600;
    const rateHeaders = {
      get: (name) => (name === "x-ratelimit-remaining" ? "0" : name === "x-ratelimit-reset" ? String(resetSeconds) : null),
    };
    const deps2 = {
      now: () => Date.now(),
      pointerFetcher: async () => ({ status: 404, headers: noHeaders, bytes: new Uint8Array(0) }),
      apiFetcher: async () => ({ status: 403, headers: rateHeaders, bytes: new Uint8Array(0) }),
    };
    const outcome2 = await api.discoverCatalogUpdate(active, deps2);
    assertEq(outcome2.status, "failed", "rate-limited API fails the check");
    assertEq(outcome2.failure.kind, "rate-limited", "failure kind is rate-limited, not generic http");
    assert(outcome2.failure.retryAfterMs > 0 && outcome2.failure.retryAfterMs <= 600000, "retry-after computed from the reset header");

    const deps3 = {
      now: () => Date.now(),
      pointerFetcher: pointerFetcherFor(REAL_POINTER),
      apiFetcher: async () => { throw new Error("api must not be consulted"); },
    };
    const outcome3 = await api.discoverCatalogUpdate({ releaseId: "2026.12.05.2", releaseSequence: 6 }, deps3);
    assertEq(outcome3.status, "up-to-date", "stale-pointer protection: seq 6 active is up to date");
  });

  await check("staging: legacy seq-4 step activates; stored bytes round-trip exactly", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(4, "2026.12.02.1");
    const result = await api.stageCatalogStep(stepFor(rel), BUNDLED_BASELINE, stageDeps(store, [rel]));
    assertEq(result.status, "activated", "activation");
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assert(resolved !== null, "stored catalog resolves");
    assertEq(resolved.snapshot.releaseId, "2026.12.02.1", "resolved id");
    assertEq(resolved.snapshot.releaseSequence, 4, "resolved sequence");
    assertEq(resolved.via, "current", "resolved via current pointer");
    for (const name of Object.keys(rel.files)) {
      const stored = await store.get("nexora-catalog-remote:v2:snap:2026.12.02.1:" + name);
      assert(stored !== null && stored !== undefined, "stored " + name);
      assertEq(Buffer.from(stored).toString("hex"), Buffer.from(rel.files[name]).toString("hex"), "stored bytes for " + name);
    }
  });

  await check("staging: sequence rules enforced (repeat and skip rejected)", async () => {
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await api.stageCatalogStep(stepFor(rel4), BUNDLED_BASELINE, stageDeps(store, [rel4]))).status, "activated", "seq 4 activates");
    const again = await api.stageCatalogStep(stepFor(buildRelease(4, "2026.12.03.1")), baselineOf(rel4), stageDeps(store, [rel4]));
    assertEq(again.status, "rejected", "repeated sequence rejected");
    const skipRel = buildRelease(6, "2026.12.06.1", { unified: true });
    const skip = await api.stageCatalogStep(stepFor(skipRel), baselineOf(rel4), stageDeps(store, [skipRel]));
    assertEq(skip.status, "rejected", "skipped sequence rejected");
    assertEq(skip.code, "sequence", "rejection is sequence-class");
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 4, "active catalog unchanged after rejections");
  });

  await check("identity: dataVersion is a data revision, never equated with the release identity (the sequence-6 shape)", async () => {
    const store = api.createMemoryStore();
    // Dataset catalog_version = the release id 2026.12.05.2, while the
    // signed manifest's uaCatalog entry keeps dataVersion 2026.12.05.1.
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    assertEq((await api.stageCatalogStep(stepFor(rel5), BUNDLED_BASELINE, stageDeps(store, [rel5]))).status, "rejected", "seq 5 from seq 3 baseline is a skip — rejected");
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await api.stageCatalogStep(stepFor(rel4), BUNDLED_BASELINE, stageDeps(store, [rel4]))).status, "activated", "seq 4 activates");
    assertEq((await api.stageCatalogStep(stepFor(rel5), baselineOf(rel4), stageDeps(store, [rel4, rel5]))).status, "activated", "seq 5 activates");
    const rel6 = buildRelease(6, "2026.12.05.2", { unified: true, uaDataVersion: "2026.12.05.1" });
    const result = await api.stageCatalogStep(stepFor(rel6), baselineOf(rel5), stageDeps(store, [rel6]));
    assertEq(result.status, "activated", "seq-6-shaped release (dataVersion != release identity) activates: " + (result.reason || ""));
    // The converse: a dataset whose catalog_version disagrees with the
    // manifest release id is rejected.
    const wrong = buildRelease(6, "2026.12.05.2", {
      unified: true,
      datasetMutate: (dataset) => { dataset.catalog_version = "2026.12.05.1"; },
    });
    // Recompute the internal checksum honestly over the mutated dataset
    // so only the identity leg can fail.
    const store2 = api.createMemoryStore();
    const rel5b = buildRelease(5, "2026.12.05.1", { unified: true });
    await api.stageCatalogStep(stepFor(rel5b), { releaseId: "2026.12.02.1", releaseSequence: 4, source: "remote" }, stageDeps(store2, [rel5b]));
    const rejected = await api.stageCatalogStep(stepFor(wrong), baselineOf(rel5b), stageDeps(store2, [wrong]));
    assertEq(rejected.status, "rejected", "dataset catalog_version != manifest release id rejected");
  });

  await check("staging: sequence-6 shape (unified + grouped index) activates; grouped bytes stored and resolvable", async () => {
    const store = api.createMemoryStore();
    const groupedBytes = enc(JSON.stringify({ groups: { example: [{ slug: "example-1" }] } }));
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    const rel6 = buildRelease(6, "2026.12.05.2", { unified: true, uaDataVersion: "2026.12.05.1", grouped: groupedBytes });
    const deps = stageDeps(store, [rel5, rel6]);
    const catchUp = await api.runCatalogCatchUp(
      [stepFor(rel5, 5), stepFor(rel6, 6)],
      { releaseId: "2026.12.02.1", releaseSequence: 4, source: "remote" },
      deps
    );
    assertEq(catchUp.status, "activated", "catch-up activates: " + (catchUp.reason || ""));
    assertEq(catchUp.releaseSequence, 6, "lands on sequence 6");
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 6, "active is seq 6");
    assert(resolved.snapshot.artifacts.groupedIndex, "grouped index metadata present");
    assertEq(resolved.snapshot.artifacts.groupedIndex.sizeBytes, groupedBytes.length, "grouped size recorded");
    assertEq(resolved.snapshot.artifacts.groupedIndex.sha256, sha256(groupedBytes), "grouped hash recorded");
    const storedGrouped = await store.get("nexora-catalog-remote:v2:snap:2026.12.05.2:devices.standard.json");
    assertEq(Buffer.from(storedGrouped).toString("hex"), Buffer.from(groupedBytes).toString("hex"), "grouped bytes stored whole");
    // The facade exposes the grouped metadata + on-demand bytes.
    const facade = await api.resolveSessionSnapshot({ store, slots: TEST_SLOTS, fresh: true });
    assertEq(facade.source, "remote", "facade source");
    assertEq(facade.releaseSequence, 6, "facade sequence");
    assertEq(facade.groupedIndex.sha256, sha256(groupedBytes), "facade grouped metadata");
    const facadeBytes = await facade.groupedIndexBytes();
    assertEq(Buffer.from(facadeBytes).toString("hex"), Buffer.from(groupedBytes).toString("hex"), "facade grouped bytes");
    const unified = await facade.unifiedCatalog();
    assert(unified !== null && unified.dataset.catalog_version === "2026.12.05.2", "facade unified catalog from the same snapshot");
  });

  await check("staging: unknown roles, unsupported schema versions and missing grouped files are rejected; unreferenced assets are never downloaded", async () => {
    const store = api.createMemoryStore();
    const base4 = { releaseId: "2026.12.02.1", releaseSequence: 4, source: "remote" };
    // Unknown artifact role in the signed manifest.
    const bogus = buildRelease(5, "2026.12.05.1", {
      extraArtifacts: { bogus: { dataVersion: "2026.12.05.1", file: "bogus.json", schemaVersion: 1, sha256: "0".repeat(64), sizeBytes: 2 } },
    });
    let result = await api.stageCatalogStep(stepFor(bogus), base4, stageDeps(store, [bogus]));
    assertEq(result.status, "rejected", "unknown role rejected");
    // Unsupported schema version for a known role.
    const badSchema = buildRelease(5, "2026.12.05.1", { devicesSchemaVersion: 3 });
    result = await api.stageCatalogStep(stepFor(badSchema), base4, stageDeps(store, [badSchema]));
    assertEq(result.status, "rejected", "devices schemaVersion 3 rejected");
    // Manifest lists the grouped index but the release does not carry it.
    const groupedBytes = enc("{}");
    const missing = buildRelease(5, "2026.12.05.1", { grouped: groupedBytes });
    delete missing.files["devices.standard.json"];
    result = await api.stageCatalogStep(stepFor(missing), base4, stageDeps(store, [missing]));
    assertEq(result.status, "rejected", "missing grouped file rejected");
    // A release carrying an extra UNREFERENCED file: downloads are
    // manifest-driven, so the extra file is never requested.
    const extra = buildRelease(5, "2026.12.05.1", { unified: true });
    extra.files["unreferenced.json"] = enc("{}");
    const calls = [];
    result = await api.stageCatalogStep(stepFor(extra), base4, stageDeps(store, [extra], calls));
    assertEq(result.status, "activated", "release with an unreferenced extra file still activates");
    assert(!calls.some((u) => u.endsWith("unreferenced.json")), "unreferenced asset was never downloaded");
    assert(!calls.some((u) => u.endsWith("devices.standard.json")), "grouped index not downloaded when the manifest does not list it");
  });

  await check("staging: invalid signature and tampered artifacts are rejected, active untouched", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(4, "2026.12.02.1", { unified: true });
    const tampered = { releaseId: rel.releaseId, sequence: 4, files: Object.assign({}, rel.files) };
    const ds = new Uint8Array(tampered.files["unified-catalog.json"]);
    ds[ds.length - 20] ^= 1;
    tampered.files["unified-catalog.json"] = ds;
    let result = await api.stageCatalogStep(stepFor(tampered), BUNDLED_BASELINE, stageDeps(store, [tampered]));
    assertEq(result.status, "rejected", "hash-mismatched dataset rejected");
    // Wrong-key envelope.
    const otherKey = crypto.generateKeyPairSync("ed25519");
    const canonical = Buffer.from(rel.manifestBytes).toString("utf8");
    const message = Buffer.concat([Buffer.from("nexora-catalog-manifest-v1\0", "ascii"), Buffer.from(canonical, "utf8")]);
    const badSig = crypto.sign(null, message, otherKey.privateKey);
    const badFiles = Object.assign({}, rel.files, {
      "catalog-manifest.sig": enc(JSON.stringify({ key_id: "nexora-catalog-test-1", algorithm: "ed25519", signature: badSig.toString("base64") })),
    });
    const badRel = { releaseId: rel.releaseId, sequence: 4, files: badFiles };
    result = await api.stageCatalogStep(stepFor(badRel), BUNDLED_BASELINE, stageDeps(store, [badRel]));
    assertEq(result.status, "rejected", "wrong-key signature rejected");
    // Stale internal dataset checksum (content changed, file hash and
    // manifest honestly recomputed, recorded checksum left stale).
    const stale = buildRelease(4, "2026.12.02.1", { unified: true });
    const parsed = JSON.parse(Buffer.from(stale.files["unified-catalog.json"]).toString("utf8"));
    parsed.sections.templates.push({ id: "tpl.injected.fake" });
    const restaled = enc(JSON.stringify(parsed));
    const manifest2 = JSON.parse(Buffer.from(stale.manifestBytes).toString("utf8"));
    manifest2.artifacts.uaCatalog.sha256 = sha256(restaled);
    manifest2.artifacts.uaCatalog.sizeBytes = restaled.length;
    const signed2 = signManifest(manifest2);
    const release2 = { releaseId: stale.releaseId, sequence: 4, files: Object.assign({}, stale.files, {
      "unified-catalog.json": restaled,
      "catalog-manifest.json": signed2.manifestBytes,
      "catalog-manifest.sig": signed2.envelopeBytes,
    }) };
    result = await api.stageCatalogStep(stepFor(release2), BUNDLED_BASELINE, stageDeps(store, [release2]));
    assertEq(result.status, "rejected", "stale internal checksum rejected (three-way agreement)");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "nothing was stored by any rejection");
  });

  await check("catch-up: a declared step that breaks the sequence rule fails; an undeclared one reports path-unavailable", async () => {
    const store = api.createMemoryStore();
    const rel6 = buildRelease(6, "2026.12.05.2", { unified: true });
    const declared = await api.runCatalogCatchUp([stepFor(rel6, 6)], BUNDLED_BASELINE, stageDeps(store, [rel6]));
    assertEq(declared.status, "failed", "declared skip fails the run");
    const undeclaredStep = stepFor(rel6, null);
    const undeclared = await api.runCatalogCatchUp([undeclaredStep], BUNDLED_BASELINE, stageDeps(store, [rel6]));
    assertEq(undeclared.status, "path-unavailable", "undeclared skip reports path-unavailable");
    assertEq(undeclared.appliedBaseline.releaseSequence, 3, "nothing applied");
  });

  await check("removal-bearing release is never activated: confirmation-required, nothing stored", async () => {
    const store = api.createMemoryStore();
    const rel = buildRelease(100, "2026.12.20.1", {
      releaseType: "removal-bearing",
      breakingChanges: { removedDevices: ["dev-x"], removedBrowserVersions: [], removedTemplates: [] },
    });
    const result = await api.stageCatalogStep(stepFor(rel), BUNDLED_BASELINE, stageDeps(store, [rel]));
    assertEq(result.status, "confirmation-required", "removal-bearing held for confirmation");
    assertEq(result.breakingChanges.removedDevices[0], "dev-x", "authenticated removal list surfaced");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "nothing was stored");
  });

  await check("rollback round-trip: 5 → 4 → 5, unified dataset leaves with its sequence", async () => {
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await api.stageCatalogStep(stepFor(rel4), BUNDLED_BASELINE, stageDeps(store, [rel4]))).status, "activated", "seq 4 activates");
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    assertEq((await api.stageCatalogStep(stepFor(rel5), baselineOf(rel4), stageDeps(store, [rel5]))).status, "activated", "seq 5 activates");
    let resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 5, "active is seq 5");
    assert(resolved.snapshot.artifacts.uaCatalog, "unified info present");
    assertEq(resolved.snapshot.artifacts.uaCatalog.verifiedTemplates, 15, "verified count");
    assertEq(resolved.snapshot.artifacts.uaCatalog.candidateTemplates, 7, "candidate count");
    assertEq(resolved.snapshot.artifacts.uaCatalog.deferredTemplates, 2, "deferred count");
    const back = await api.rollBackCatalog({ store, slots: TEST_SLOTS });
    assertEq(back.status, "rolled-back", "rollback succeeds");
    resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 4, "active is seq 4 after rollback");
    assertEq(resolved.snapshot.artifacts.uaCatalog, undefined, "legacy snapshot carries no unified artifact — no cross-sequence mixing");
    const fwd = await api.rollBackCatalog({ store, slots: TEST_SLOTS });
    assertEq(fwd.status, "rolled-back", "second rollback succeeds");
    resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assertEq(resolved.snapshot.releaseSequence, 5, "active is seq 5 again");
  });

  await check("corrupt active snapshot falls back to last-known-good", async () => {
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    assertEq((await api.stageCatalogStep(stepFor(rel4), BUNDLED_BASELINE, stageDeps(store, [rel4]))).status, "activated", "seq 4 activates");
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    assertEq((await api.stageCatalogStep(stepFor(rel5), baselineOf(rel4), stageDeps(store, [rel5]))).status, "activated", "seq 5 activates");
    const key = "nexora-catalog-remote:v2:snap:2026.12.05.1:devices.json";
    const original = await store.get(key);
    const corrupted = new Uint8Array(original);
    corrupted[corrupted.length - 30] ^= 1;
    await store.set(key, corrupted);
    const resolved = await api.resolveStoredCatalog(store, TEST_SLOTS);
    assert(resolved !== null, "resolution still succeeds");
    assertEq(resolved.via, "previous", "fell back to previous");
    assertEq(resolved.snapshot.releaseSequence, 4, "last-known-good is seq 4");
  });

  await check("check + activation glue: check downloads nothing; activation is explicit; the session stays pinned", async () => {
    // A fresh module instance: session pinning is module state, and
    // earlier groups have already pinned a facade on the shared one.
    const api = loadFreshCatalogRemote();
    const store = api.createMemoryStore();
    const rel4 = buildRelease(4, "2026.12.02.1");
    const rel5 = buildRelease(5, "2026.12.05.1", { unified: true });
    const rel6 = buildRelease(6, "2026.12.05.2", { unified: true, uaDataVersion: "2026.12.05.1", grouped: enc(JSON.stringify({ groups: {} })) });
    const assetCalls = [];
    const deps = {
      store,
      slots: TEST_SLOTS,
      baseline: BUNDLED_BASELINE,
      now: () => Date.now(),
      pointerFetcher: pointerFetcherFor(REAL_POINTER),
      fetcher: assetFetcherFor([rel4, rel5, rel6], assetCalls),
      groupedFetcher: groupedFetcherFor([rel4, rel5, rel6], assetCalls),
    };
    // The synthetic releases do not match the REAL pointer's manifest
    // pre-check for seq 6, so drive the glue with a synthetic pointer
    // whose history names the synthetic releases instead.
    const syntheticPointer = {
      schemaVersion: 1,
      catalogReleaseId: "2026.12.05.2",
      releaseSequence: 6,
      releaseTag: "catalog-2026.12.05.2",
      publishedAt: "2026-12-05T17:25:40Z",
      manifest: { file: "catalog-manifest.json", sizeBytes: rel6.manifestBytes.length, sha256: sha256(rel6.manifestBytes) },
      history: [
        { releaseSequence: 5, catalogReleaseId: "2026.12.05.1", releaseTag: "catalog-2026.12.05.1" },
        { releaseSequence: 4, catalogReleaseId: "2026.12.02.1", releaseTag: "catalog-2026.12.02.1" },
      ],
    };
    deps.pointerFetcher = pointerFetcherFor(syntheticPointer);

    const session = await api.resolveSessionSnapshot({ store, slots: TEST_SLOTS, baseline: BUNDLED_BASELINE });
    assertEq(session.source, "bundled", "empty store resolves to the bundled facade");
    assertEq(session.signingStatus, "unsigned", "bundled facade is identified as unsigned");
    assertEq(session.releaseSequence, 3, "bundled sequence 3");
    assertEq(await session.unifiedCatalog(), null, "bundled facade cannot provide a unified catalog");

    const checkResult = await api.checkForUpdates(deps);
    assertEq(checkResult.status, "update-available", "check reports the update");
    assertEq(checkResult.latestReleaseId, "2026.12.05.2", "latest is seq 6");
    assertEq(assetCalls.length, 0, "checking downloaded NO release artifacts");
    assertEq(await api.resolveStoredCatalog(store, TEST_SLOTS), null, "checking activated nothing");

    const activated = await api.activateUpdate(deps);
    assertEq(activated.status, "activated", "explicit activation succeeds: " + (activated.reason || ""));
    assertEq(activated.releaseSequence, 6, "activated sequence 6");
    assert(assetCalls.length > 0, "activation downloaded the artifacts");

    // Session pinning: the facade this session resolved at load is
    // unchanged; a fresh resolution sees the new snapshot.
    assertEq(api.getSessionSnapshot().releaseSequence, 3, "session stays pinned to its original snapshot");
    const fresh = await api.resolveSessionSnapshot({ store, slots: TEST_SLOTS, fresh: true });
    assertEq(fresh.releaseSequence, 6, "subsequent sessions resolve the activated snapshot");

    const secondCheck = await api.checkForUpdates(deps);
    assertEq(secondCheck.status, "current", "second check reports current");

    const bookkeeping = await api.readBookkeeping(store);
    assert(bookkeeping !== null && bookkeeping.lastCheckedAt !== null, "bookkeeping recorded the check");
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

  console.log("");
  if (failures.length) {
    console.log(failures.length + " failing, " + passed + " passed.");
    process.exit(1);
  }
  console.log("All catalog-remote tests passed (" + passed + " groups).");
})();
