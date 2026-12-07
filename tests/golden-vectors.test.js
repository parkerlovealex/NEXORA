/* Shared golden-vector corpus (v2.3.0 Stage 2D.4).
 *
 * Run: node tests/golden-vectors.test.js
 *
 * ONE canonical corpus, established independently of both
 * implementations (signed catalog fixtures, the datasets' recorded
 * classifications and exclusions, and hand mechanical substitution
 * over the declared token sequences — never the output of either
 * engine). The canonical home is THIS repository
 * (tests/fixtures/golden-vectors.json); the byte-identical copy in
 * parkerlovealex/NEXORA-Browser
 * (src/entities/catalog/model/goldenVectors.fixtures.json) is
 * consumed by the Windows suite. Both suites pin the corpus SHA-256
 * (below) and verify it before any vector runs.
 *
 * Every vector produces exactly one recorded outcome — a match, a
 * mismatch, or (on the Windows side only) an explicit unsupported
 * entry for the corpus's one website-only vector. Nothing is
 * skipped silently. Engine modes run against web/unified-engine.js
 * over the published unified datasets committed as fixtures
 * (tests/fixtures/unified-catalog-<release>.json, byte-identical to
 * the signed release artifacts); the Android device modes run
 * through the live adapter sliced from web/app.js (the Stage 2D.3
 * pattern) over the same releases' device inventories
 * (tests/fixtures/devices-<release>.json). Rejections compare by
 * normalized error code through the same mapping table the Windows
 * suite uses, never by message text.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const crypto = require("crypto");

const root = path.resolve(__dirname, "..");
const engine = require(path.join(root, "web", "unified-engine.js"));
const app = fs.readFileSync(path.join(root, "web", "app.js"), "utf8");

const CORPUS_SHA256 = "b30627a749637336775b3552bb21d7a025a5ce309a22242bd12a5baa66e2d6a3";
const corpusBytes = fs.readFileSync(path.join(__dirname, "fixtures", "golden-vectors.json"));
const corpus = JSON.parse(corpusBytes.toString("utf8"));

let passed = 0;
const failures = [];
function check(name, fn) {
  try {
    fn();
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

/* The corpus's normalized rejection vocabulary — the SAME ordered
 * mapping table the Windows suite applies to its engine's errors. */
function normalizeError(message) {
  const rules = [
    [/is a candidate example/, "CANDIDATE_TEMPLATE"],
    [/is deferred/, "DEFERRED_TEMPLATE"],
    [/names an excluded record/, "EXCLUDED_RECORD"],
    [/excluded by the catalog/, "EXCLUDED_COMBINATION"],
    [/records no verified template for/, "NO_VERIFIED_TEMPLATE"],
    [/has no unified template/, "UNKNOWN_TEMPLATE"],
    [/records no version mapping/, "NO_VERSION_MAPPING"],
    [/only paired with browser version|records no browser\/engine version pairing/, "UNPAIRED_VERSION"],
    [/none was supplied/, "MISSING_VERSION_INPUT"],
    [/records no build for|has no recorded build for/, "MISSING_ANDROID_BUILD"],
    [/carries no unified dataset/, "NO_UNIFIED_DATASET"],
  ];
  for (const [pattern, code] of rules) {
    if (pattern.test(message)) return code;
  }
  return "UNNORMALIZED";
}

/* ---------------- live-path adapter (Stage 2D.3 slice) ---------------- */

function slice(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert(start >= 0 && end > start, `could not locate slice ${from} -> ${to}`);
  return source.slice(start, end);
}

const elementValues = new Map([
  ["uaVersionMode", "latest"],
  ["uaChromiumEngineVersion", ""],
]);
const liveContext = {
  state: { unifiedCatalog: null },
  NexoraUnifiedEngine: engine,
  BROWSER_LABELS: { chrome: "Chrome", safari: "Safari", firefox: "Firefox", edge: "Edge", opera: "Opera", webview: "Android WebView", headless: "Headless Chrome", yandex: "Yandex" },
  browserVersion: () => "",
  desktopBrowserEntry: () => null,
  $: (id) => (elementValues.has(id) ? { value: elementValues.get(id) } : null),
  versions: () => ({}),
};
vm.createContext(liveContext);
const linuxConst = slice(app, "const LINUX_OS_PRESETS", "];") + "];";
const idsSlice = slice(app, "function browserVersionInputId(", "function browserUsable(");
const usableSlice = slice(app, "function browserUsable(", "function browserVersion(");
const adapterSlice = slice(app, "let unifiedReadCache", "function buildVerifiedAppUa");
vm.runInContext(
  `${linuxConst}\n${idsSlice}\n${usableSlice}\n${adapterSlice}\n` +
  "this.buildBrowserUa = buildBrowserUa;",
  liveContext,
);
const build = liveContext.buildBrowserUa;

/* ------------------------------ runner ------------------------------ */

function toInputs(v) {
  const inp = {};
  if (typeof v.inputs?.browser_version === "string") inp.browserVersion = v.inputs.browser_version;
  if (typeof v.inputs?.engine_version === "string") inp.engineVersion = v.inputs.engine_version;
  if (typeof v.inputs?.os_version_token === "string") inp.osVersionToken = v.inputs.os_version_token;
  return inp;
}

function runVector(dataset, devices, v) {
  let ds = dataset;
  if (v.dataset_mutation?.remove_version_mapping_for) {
    ds = JSON.parse(JSON.stringify(dataset));
    ds.sections.version_mappings = ds.sections.version_mappings.filter(
      (m) => m.template_id !== v.dataset_mutation.remove_version_mapping_for,
    );
  }
  const read = engine.createUnifiedRead(ds);
  if (v.mode === "engine-template") {
    const r = engine.generateUnifiedUa(read, v.template_id, toInputs(v));
    return r.ok ? { kind: "ok", ua: r.ua } : { kind: "rejected", code: normalizeError(r.error), raw: r.error };
  }
  if (v.mode === "engine-pair" || v.mode === "engine-pair-materialized") {
    const resolved = engine.resolveUnifiedTemplate(read, v.os_id, v.browser_id);
    if (!resolved.ok) return { kind: "rejected", code: normalizeError(resolved.error), raw: resolved.error };
    let inputs = toInputs(v);
    if (v.mode === "engine-pair-materialized") {
      const mat = engine.resolveUnifiedMaterializationInputs(read, resolved.template, v.inputs?.browser_version ?? "");
      if (!mat.ok) return { kind: "rejected", code: normalizeError(mat.error), raw: mat.error };
      inputs = { ...mat.inputs };
      if (typeof v.inputs?.os_version_token === "string") inputs.osVersionToken = v.inputs.os_version_token;
    }
    const r = engine.generateUnifiedUa(read, resolved.template.id, inputs);
    return r.ok ? { kind: "ok", ua: r.ua } : { kind: "rejected", code: normalizeError(r.error), raw: r.error };
  }
  if (v.mode === "android-device" || v.mode === "website-only") {
    const dev = JSON.parse(JSON.stringify(
      devices.android.find((d) => d.id === v.device.device_id),
    ));
    assert(dev, `${v.id}: device ${v.device.device_id} present in the release inventory`);
    if (v.device_mutation?.strip_builds) {
      dev.builds = {};
      dev.buildsRecent = [];
    }
    // The recorded build in the corpus must be the build the release's
    // own device record carries for the recorded OS (before mutation).
    if (!v.device_mutation) {
      const recorded = (dev.builds && dev.builds[v.device.os_version]) ||
        (dev.buildsRecent || []).find((x) => String(x.version) === String(v.device.os_version))?.build;
      assertEq(recorded, v.device.build, `${v.id}: corpus build agrees with the device record`);
    }
    liveContext.state.unifiedCatalog = ds;
    elementValues.set("uaChromiumEngineVersion", v.inputs?.engine_version || "");
    try {
      const ua = build("android", dev, v.device.os_version, v.browser_id,
        v.inputs?.browser_version ?? null);
      return { kind: "ok", ua };
    } catch (e) {
      return { kind: "rejected", code: normalizeError(e.message), raw: e.message };
    }
  }
  return { kind: "unsupported", note: `unknown mode ${v.mode}` };
}

function matchesExpected(v, outcome) {
  if (v.expected.status === "ok") {
    return outcome.kind === "ok" && outcome.ua === v.expected.ua;
  }
  return outcome.kind === "rejected" && outcome.code === v.expected.code;
}

function describe(outcome) {
  if (outcome.kind === "ok") return `ok: ${outcome.ua}`;
  if (outcome.kind === "rejected") return `rejected[${outcome.code}]: ${outcome.raw}`;
  return `unsupported: ${outcome.note}`;
}

/* Registered cross-implementation divergences. The website matches
 * the corpus on every vector it implements, so this registry is
 * EMPTY: any mismatch fails the suite. (The Windows suite registers
 * the two Android Layer-2 divergences documented in the Stage 2D.4
 * evidence.) */
const KNOWN_DIVERGENCES = [];

function isKnownDivergence(v) {
  return KNOWN_DIVERGENCES.some(
    (d) => d.category === v.category && d.browser_id === v.browser_id,
  );
}

/* ------------------------------ checks ------------------------------ */

check("the corpus copy is byte-identical to the pinned canonical corpus", () => {
  const digest = crypto.createHash("sha256").update(corpusBytes).digest("hex");
  assertEq(digest, CORPUS_SHA256, "corpus SHA-256 pin");
  assertEq(corpus.corpus, "nexora-golden-vectors", "corpus identity");
  assert(Array.isArray(corpus.vectors) && corpus.vectors.length > 0, "vectors present");
});

for (const seq of [5, 6]) {
  const releaseId = corpus.catalogs[String(seq)].release_id;
  check(`corpus against the published ${releaseId} dataset (sequence ${seq})`, () => {
    const dataset = JSON.parse(fs.readFileSync(
      path.join(__dirname, "fixtures", `unified-catalog-${releaseId}.json`), "utf8"));
    const devices = JSON.parse(fs.readFileSync(
      path.join(__dirname, "fixtures", `devices-${releaseId}.json`), "utf8"));
    assertEq(dataset.dataset.catalog_version, releaseId,
      "fixture dataset is the release's own unified catalog");
    const vectors = corpus.vectors.filter((v) => v.release_id === releaseId);
    assert(vectors.length > 0, `${releaseId}: the corpus carries vectors for this release`);
    const mismatches = [];
    const divergences = [];
    let matched = 0;
    for (const v of vectors) {
      assertEq(v.data_revision, corpus.catalogs[String(seq)].data_revision,
        `${v.id}: data revision agrees with the corpus catalog table`);
      const outcome = runVector(dataset, devices, v);
      if (outcome.kind === "unsupported") {
        mismatches.push(`${v.id} [${v.category}]: UNSUPPORTED on the website — ${outcome.note}`);
        console.log(`${v.id} [${v.category}] UNSUPPORTED — ${outcome.note}`);
      } else if (matchesExpected(v, outcome)) {
        matched++;
        console.log(`${v.id} [${v.category}] MATCH`);
      } else if (isKnownDivergence(v)) {
        divergences.push(v.id);
        console.log(`${v.id} [${v.category}] KNOWN DIVERGENCE — expected ${JSON.stringify(v.expected)}, got ${describe(outcome)}`);
      } else {
        mismatches.push(`${v.id} [${v.category}]: expected ${JSON.stringify(v.expected)}, got ${describe(outcome)}`);
        console.log(`${v.id} [${v.category}] MISMATCH — expected ${JSON.stringify(v.expected)}, got ${describe(outcome)}`);
      }
    }
    console.log(`${releaseId}: ${vectors.length} vectors — ${matched} matched, ${divergences.length} known divergences, ${mismatches.length} mismatches`);
    assertEq(mismatches.length, 0, `${releaseId}: unexplained mismatches:\n` + mismatches.join("\n"));
    const expectedDivergences = vectors.filter(isKnownDivergence).map((v) => v.id).sort();
    assertEq(JSON.stringify([...divergences].sort()), JSON.stringify(expectedDivergences),
      `${releaseId}: the divergence registry must name exactly the diverging vectors`);
  });
}

console.log("");
if (failures.length) {
  console.log(failures.length + " failing, " + passed + " passed.");
  process.exit(1);
}
console.log("All golden-vector tests passed (" + passed + " groups).");
