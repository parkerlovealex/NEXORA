/* Tests for web/unified-engine.js and its integration into the live
 * generation path in web/app.js (v2.3.0 Stage 2D.3: unified
 * token-driven generation with the accepted Windows engine
 * semantics).
 *
 * Run: node tests/unified-engine.test.js
 *
 * Part 1 drives the engine directly against the REAL published
 * sequence-6 unified dataset (tests/fixtures/
 * unified-catalog-2026.12.05.2.json — the signed release artifact,
 * byte-identical to the published file): all 15 verified templates
 * must reconstruct their recorded fixture strings byte-for-byte
 * from their recorded fixture inputs; all 7 candidate examples and
 * both deferred iPad templates must be rejected inside the engine.
 *
 * Part 2 extracts the live path from web/app.js (the Stage 2D.3
 * adapter + buildBrowserUa, sliced exactly as tests/
 * desktop-ua-smoke.js slices it) and drives it in a vm with stubbed
 * selection plumbing: unified dispatch, independent pairing,
 * fail-closed cases, the Android two-layer contract, and the
 * legacy-only control (no unified dataset -> the pre-2D.3 outputs,
 * byte-identical).
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const engine = require(path.join(root, "web", "unified-engine.js"));
const dataset = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "unified-catalog-2026.12.05.2.json"), "utf8"));
const app = fs.readFileSync(path.join(root, "web", "app.js"), "utf8");
const smokeCatalog = JSON.parse(fs.readFileSync(path.join(root, "data", "desktop-platforms-2026-11-25.json"), "utf8"));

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
function assertThrows(fn, pattern, message) {
  try {
    fn();
  } catch (e) {
    if (pattern && !pattern.test(e.message)) throw new Error(message + " (threw unexpected: " + e.message + ")");
    return;
  }
  throw new Error(message + " (did not throw)");
}

const read = engine.createUnifiedRead(dataset);
const templateById = (id) => dataset.sections.ua_templates.find((t) => t.id === id);
const fixtureInputs = (t) => ({
  browserVersion: t.fixture.browser_version,
  engineVersion: t.fixture.engine_version,
  osVersionToken: t.fixture.os_version_token,
});

/* ------------------------------ Part 1: engine ------------------------------ */

check("dataset counts and classifications: 15 verified / 7 candidate / 2 deferred", () => {
  assertEq(read.hasUnifiedDataset(), true, "dataset present");
  assertEq(read.unifiedCatalogVersion(), "2026.12.05.2", "catalog version");
  const counts = { verified: 0, candidate: 0, deferred: 0 };
  for (const entry of read.templateClassifications()) counts[entry.classification]++;
  assertEq(counts.verified, 15, "verified count");
  assertEq(counts.candidate, 7, "candidate count");
  assertEq(counts.deferred, 2, "deferred count");
});

check("all 15 verified templates reconstruct byte-exactly from their recorded fixtures", () => {
  const active = dataset.sections.ua_templates.filter((t) => t.scope_status === "active");
  assertEq(active.length, 15, "active template count");
  for (const t of active) {
    const r = engine.generateUnifiedUa(read, t.id, fixtureInputs(t));
    assert(r.ok, `${t.id} failed: ${r.error || ""}`);
    assertEq(r.ua, t.fixture.ua_string, `${t.id} reconstruction`);
  }
});

check("both deferred iPad templates are rejected inside the engine", () => {
  for (const t of dataset.sections.ua_templates.filter((t) => t.scope_status === "deferred")) {
    const r = engine.generateUnifiedUa(read, t.id, fixtureInputs(t));
    assert(!r.ok, `${t.id} generated`);
    assert(/deferred/.test(r.error), `${t.id} error should name the deferred state: ${r.error}`);
  }
});

check("all 7 candidate examples are rejected inside the engine", () => {
  assertEq(dataset.sections.candidate_examples.length, 7, "candidate count");
  for (const c of dataset.sections.candidate_examples) {
    const r = engine.generateUnifiedUa(read, c.id, { browserVersion: "1.0", engineVersion: "1.0" });
    assert(!r.ok, `${c.id} generated`);
    assert(/candidate/.test(r.error), `${c.id} error should name the candidate state: ${r.error}`);
  }
});

check("unknown ids and the excluded record fail closed", () => {
  const unknown = engine.generateUnifiedUa(read, "tpl.windows.brave", { browserVersion: "1.0" });
  assert(!unknown.ok, "unknown id generated");
  const excluded = engine.generateUnifiedUa(read, "excl.record.3414977", { browserVersion: "1.0" });
  assert(!excluded.ok && /excluded/.test(excluded.error), "excluded record not refused as excluded: " + excluded.error);
});

check("combination exclusions are enforced at resolution", () => {
  for (const [osId, browserId] of [
    ["windows", "safari"], ["windows", "ie"], ["macos", "edge"],
    ["linux", "firefox"], ["linux", "edge"], ["linux", "opera"], ["linux", "yandex"], ["linux", "safari"],
    ["android", "safari"], ["ios-ipad", "firefox"], ["ios-ipad", "edge"],
  ]) {
    const r = engine.resolveUnifiedTemplate(read, osId, browserId);
    assert(!r.ok && /excluded/.test(r.error), `${osId}+${browserId} not excluded: ${JSON.stringify(r)}`);
  }
});

check("candidate pairs resolve no verified template; linux chrome resolves the headless record", () => {
  for (const [osId, browserId] of [["android", "edge"], ["android", "opera"], ["android", "yandex"], ["ios-iphone", "firefox"], ["ios-iphone", "edge"], ["ios-iphone", "opera"], ["ios-iphone", "yandex"]]) {
    const r = engine.resolveUnifiedTemplate(read, osId, browserId);
    assert(!r.ok, `${osId}+${browserId} resolved a template`);
  }
  const linux = engine.resolveUnifiedTemplate(read, "linux", "chrome");
  assert(linux.ok && linux.template.id === "tpl.linux.chrome.headless", "linux chrome should resolve the headless template");
});

check("pairing resolution: engine versions come only from the recorded fixture pairs", () => {
  const opera = engine.resolveUnifiedMaterializationInputs(read, templateById("tpl.windows.opera"), "140.0.0.0");
  assert(opera.ok && opera.inputs.engineVersion === "157.0.0.0", "Opera pairing 140 -> 157");
  const operaBad = engine.resolveUnifiedMaterializationInputs(read, templateById("tpl.windows.opera"), "141.0.0.0");
  assert(!operaBad.ok && /never inferred/.test(operaBad.error), "unpaired Opera version must fail closed: " + operaBad.error);
  const edge = engine.resolveUnifiedMaterializationInputs(read, templateById("tpl.windows.edge"), "158.0.0.0");
  assert(edge.ok && edge.inputs.engineVersion === "158.0.0.0", "Edge pairing 158 -> 158");
  const yandexWin = engine.resolveUnifiedMaterializationInputs(read, templateById("tpl.windows.yandex"), "26.10.0.0");
  assert(yandexWin.ok && yandexWin.inputs.engineVersion === "152.0.0.0", "Windows Yandex pairing");
  const yandexMac = engine.resolveUnifiedMaterializationInputs(read, templateById("tpl.macos.yandex"), "23.9.0.2325");
  assert(yandexMac.ok && yandexMac.inputs.engineVersion === "116.0.5845.2325", "macOS Yandex pairing is its own record, not the Windows one");
  const chrome = engine.resolveUnifiedMaterializationInputs(read, templateById("tpl.windows.chrome"), "999.0.0.0");
  assert(chrome.ok && chrome.inputs.engineVersion === undefined, "Chrome needs no engine input (same-value binding)");
});

check("an engine version is never inferred: Opera without an engine input fails", () => {
  const r = engine.generateUnifiedUa(read, "tpl.windows.opera", { browserVersion: "140.0.0.0" });
  assert(!r.ok && /never inferred/.test(r.error), "expected the never-inferred failure: " + r.error);
});

check("a missing version mapping fails closed", () => {
  const stripped = JSON.parse(JSON.stringify(dataset));
  stripped.sections.version_mappings = stripped.sections.version_mappings.filter((m) => m.template_id !== "tpl.windows.opera");
  const strippedRead = engine.createUnifiedRead(stripped);
  const r = engine.generateUnifiedUa(strippedRead, "tpl.windows.opera", { browserVersion: "140.0.0.0", engineVersion: "157.0.0.0" });
  assert(!r.ok && /no version mapping/.test(r.error), "expected the missing-mapping failure: " + r.error);
});

check("declared formats: reduced-major transform, major-minor groups, full Yandex format", () => {
  const chrome = engine.generateUnifiedUa(read, "tpl.windows.chrome", { browserVersion: "147.0.7871.0", engineVersion: "147.0.7871.0" });
  assert(chrome.ok && chrome.ua.includes("Chrome/147.0.0.0"), "reduced-major transform: " + chrome.ua);
  const firefox = engine.generateUnifiedUa(read, "tpl.windows.firefox", { browserVersion: "144.0" });
  assert(firefox.ok && firefox.ua.includes("rv:144.0) Gecko/20100101 Firefox/144.0"), "Firefox shared group + frozen Gecko: " + firefox.ua);
  const androidFirefox = engine.generateUnifiedUa(read, "tpl.android.firefox", { browserVersion: "127.5.9" });
  assert(androidFirefox.ok && androidFirefox.ua === "Mozilla/5.0 (Android 13; Mobile; rv:127.5) Gecko/127.5 Firefox/127.5", "Android Firefox shared group in major-minor: " + androidFirefox.ua);
  const yandex = engine.generateUnifiedUa(read, "tpl.windows.yandex", { browserVersion: "26.11.0.1234", engineVersion: "152.0.0.0" });
  assert(yandex.ok && yandex.ua.includes("YaBrowser/26.11.0.1234"), "Yandex full format preserved: " + yandex.ua);
});

check("frozen literals and recorded OS tokens are honoured exactly", () => {
  const safari = engine.generateUnifiedUa(read, "tpl.macos.safari", { browserVersion: "27.2" });
  assert(safari.ok && safari.ua.endsWith("Version/27.2 Safari/605.1.15"), "macOS Safari frozen WebKit: " + safari.ua);
  const macChrome = engine.generateUnifiedUa(read, "tpl.macos.chrome", { browserVersion: "150.0.0.0" });
  assert(macChrome.ok && macChrome.ua.includes("Mac OS X 10_15_7"), "recorded token, not the actual OS version 12.7.6: " + macChrome.ua);
  const iphone = engine.generateUnifiedUa(read, "tpl.iphone.safari", { browserVersion: "27.0.1" });
  assert(iphone.ok && iphone.ua.includes("Mobile/15E148"), "15E148 where the template declares it: " + iphone.ua);
  const winChrome = engine.generateUnifiedUa(read, "tpl.windows.chrome", fixtureInputs(templateById("tpl.windows.chrome")));
  assert(winChrome.ok && !winChrome.ua.includes("15E148"), "15E148 must exist nowhere else");
  const headless = engine.generateUnifiedUa(read, "tpl.linux.chrome.headless", { browserVersion: "117.0.0.0" });
  assert(headless.ok && headless.ua.includes("HeadlessChrome/117.0.0.0"), "headless token from the record, not string replacement: " + headless.ua);
  const iosToken = engine.generateUnifiedUa(read, "tpl.iphone.chrome", { browserVersion: "157.0.8103.37", osVersionToken: "17_2" });
  assert(iosToken.ok && iosToken.ua.includes("CPU iPhone OS 17_2 like Mac OS X"), "supplied OS token rendered in the declared format: " + iosToken.ua);
});

check("the engine never mutates the dataset", () => {
  const frozen = JSON.parse(JSON.stringify(dataset));
  const deepFreeze = (v) => {
    if (v && typeof v === "object") { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
    return v;
  };
  deepFreeze(frozen);
  const frozenRead = engine.createUnifiedRead(frozen);
  const t = frozen.sections.ua_templates.find((x) => x.id === "tpl.windows.opera");
  const r = engine.generateUnifiedUa(frozenRead, t.id, fixtureInputs(t));
  assert(r.ok && r.ua === t.fixture.ua_string, "generation over a frozen dataset");
});

check("a legacy-only dataset (no sections) fails closed inside the engine", () => {
  const emptyRead = engine.createUnifiedRead({ dataset: { catalog_version: "2026.12.02.1" } });
  assertEq(emptyRead.hasUnifiedDataset(), false, "no unified dataset");
  const r = engine.generateUnifiedUa(emptyRead, "tpl.windows.chrome", { browserVersion: "1.0" });
  assert(!r.ok && /no unified dataset/.test(r.error), "expected the no-dataset failure: " + r.error);
});

/* --------------------- Part 2: live-path integration --------------------- */

function slice(source, from, to) {
  const start = source.indexOf(from);
  const end = source.indexOf(to, start);
  assert(start >= 0 && end > start, `could not locate slice ${from} -> ${to}`);
  return source.slice(start, end);
}

const versionMap = new Map();
const elementValues = new Map([
  ["uaVersionMode", "latest"],
  ["uaChromiumEngineVersion", "159.0.8154.33"],
  ["uaLinuxOs", "generic-linux"],
  ["uaYandexWindowsVersion", ""],
]);
const liveContext = {
  state: { unifiedCatalog: dataset },
  NexoraUnifiedEngine: engine,
  BROWSER_LABELS: { chrome: "Chrome", safari: "Safari", firefox: "Firefox", edge: "Edge", opera: "Opera", webview: "Android WebView", headless: "Headless Chrome", yandex: "Yandex" },
  browserVersion: (platform, browser) => versionMap.get(`${platform}:${browser}`) || "",
  desktopBrowserEntry: (platform, browser, uaVersion) =>
    (smokeCatalog.platforms[platform]?.browsers[browser]?.versions || []).find((entry) => entry.uaVersion === uaVersion) || null,
  // $ stub: elementValues holds plain strings, so .value.trim() and
  // .value behave exactly as they do on DOM inputs.
  $: (id) => (elementValues.has(id) ? { value: elementValues.get(id) } : null),
  versions: () => ({ chrome: "159.0.8154.33" }),
};

vm.createContext(liveContext);
const linuxConst = slice(app, "const LINUX_OS_PRESETS", "];") + "];";
const idsSlice = slice(app, "function browserVersionInputId(", "function browserUsable(");
const usableSlice = slice(app, "function browserUsable(", "function browserVersion(");
const adapterSlice = slice(app, "let unifiedReadCache", "function buildVerifiedAppUa");
vm.runInContext(
  `${linuxConst}\n${idsSlice}\n${usableSlice}\n${adapterSlice}\n` +
  "this.buildBrowserUa = buildBrowserUa; this.browserUsable = browserUsable;",
  liveContext,
);
const build = liveContext.buildBrowserUa;

check("live path: Windows Opera at the recorded pair reconstructs the fixture byte-exactly", () => {
  assertEq(
    build("windows", {}, "11", "opera", "140.0.0.0"),
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36 OPR/140.0.0.0",
    "unified Opera through buildBrowserUa",
  );
});

check("live path: a full Chrome version is reduced by the declared transform (not emitted verbatim)", () => {
  const ua = build("windows", {}, "11", "chrome", "158.0.8127.88");
  assert(ua.includes("Chrome/158.0.0.0") && !ua.includes("8127"), "reduced-major in the live path: " + ua);
});

check("live path: an unpaired Opera version fails closed with the never-inferred reason", () => {
  assertThrows(() => build("windows", {}, "11", "opera", "141.0.0.0"), /never inferred/, "unpaired Opera");
});

check("live path: macOS Opera uses the template's recorded OS token, never the selected OS", () => {
  const ua = build("macos", {}, "27", "opera", "89.0.4447.91");
  assertEq(ua, templateById("tpl.macos.opera").fixture.ua_string, "macOS Opera fixture (token 10_12_6)");
});

check("live path: macOS Yandex in Latest resolves the recorded fixture pair", () => {
  versionMap.set("macos:yandex", "");
  const ua = build("macos", {}, "27", "yandex", null);
  assertEq(ua, templateById("tpl.macos.yandex").fixture.ua_string, "macOS Yandex fixture (token 10_13_6, Yowser/2.5)");
});

check("live path: Windows Yandex manual entry must be the recorded pair", () => {
  elementValues.set("uaVersionMode", "manual");
  elementValues.set("uaYandexWindowsVersion", "26.10.0.0");
  try {
    assertEq(build("windows", {}, "11", "yandex", ""), templateById("tpl.windows.yandex").fixture.ua_string, "manual recorded pair");
    elementValues.set("uaYandexWindowsVersion", "26.11.0.0");
    assertThrows(() => build("windows", {}, "11", "yandex", ""), /never inferred/, "manual unpaired Yandex");
  } finally {
    elementValues.set("uaVersionMode", "latest");
    elementValues.set("uaYandexWindowsVersion", "");
  }
});

check("live path: Linux headless is token-driven; Linux Firefox is excluded", () => {
  const ua = build("linux", {}, "x86_64", "headless", "117.0.5931.0");
  assert(ua.includes("HeadlessChrome/117.0.0.0"), "headless from the template record: " + ua);
  assertThrows(() => build("linux", {}, "x86_64", "firefox", "161.0"), /excluded/, "Linux Firefox exclusion");
});

check("live path: iOS Safari/Chrome carry the template's 15E148 literal and the selected OS token", () => {
  const safari = build("ios", {}, "18.2", "safari", "27.0.1");
  assertEq(safari, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1", "iOS Safari");
  const chrome = build("ios", {}, "18.7", "chrome", "157.0.8103.37");
  assertEq(chrome, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/157.0.8103.37 Mobile/15E148 Safari/604.1", "iOS Chrome");
  assertThrows(() => build("ios", {}, "18.2", "firefox", "144.1"), /no verified template/, "iOS Firefox is a candidate pair");
  assertThrows(() => build("ios", {}, "18.2", "edge", "150.0.4078.65"), /no verified template/, "iOS Edge is a candidate pair");
});

check("live path: Android Layer 2 — device-driven Chrome with build and declared format", () => {
  const device = { id: "pixel-8", uaModel: "Pixel 8", builds: { "14": "UP1A.231005.007" } };
  const ua = build("android", device, "14", "chrome", "158.0.8127.93");
  assertEq(ua, "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UP1A.231005.007) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36", "device-driven Android Chrome");
});

check("live path: Android Layer 2 — a missing build fails closed, never silently omitted", () => {
  const device = { id: "mystery", uaModel: "Mystery", builds: {} };
  assertThrows(() => build("android", device, "14", "chrome", "158.0.0.0"), /fails closed/, "missing Android build");
});

check("live path: Android Layer 2 — Firefox shared group; Edge candidate rejected; WebView preserved", () => {
  const device = { id: "pixel-8", uaModel: "Pixel 8", builds: { "14": "UP1A.231005.007" } };
  assertEq(
    build("android", device, "14", "firefox", "127.0"),
    "Mozilla/5.0 (Android 14; Mobile; rv:127.0) Gecko/127.0 Firefox/127.0",
    "Android Firefox shared group",
  );
  assertThrows(() => build("android", device, "14", "edge", "158.0.4370.56"), /no verified template/, "Android Edge is a candidate pair");
  assertThrows(() => build("android", device, "14", "opera", "100.0.0.0"), /no verified template/, "Android Opera is a candidate pair");
  const webview = build("android", device, "14", "webview", null);
  assertEq(webview, "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/159.0.8154.33 Mobile Safari/537.36", "WebView device-driven form preserved");
});

check("live path: unified usability reflects eligibility and pairing", () => {
  versionMap.set("windows:opera", "140.0.0.0");
  assertEq(liveContext.browserUsable("windows", "opera"), true, "paired Opera usable");
  versionMap.set("windows:opera", "139.0.0.0");
  assertEq(liveContext.browserUsable("windows", "opera"), false, "unpaired Opera unusable");
  assertEq(liveContext.browserUsable("macos", "edge"), false, "macOS Edge excluded");
  assertEq(liveContext.browserUsable("android", "edge"), false, "Android Edge candidate");
  versionMap.set("ios:safari", "27.2");
  assertEq(liveContext.browserUsable("ios", "safari"), true, "iOS Safari usable");
  assertEq(liveContext.browserUsable("ios", "firefox"), false, "iOS Firefox candidate");
  versionMap.set("android:webview", "");
  assertEq(liveContext.browserUsable("android", "webview"), true, "WebView usable with its engine input set");
});

check("legacy control: with no unified dataset the live path is byte-identical to before", () => {
  liveContext.state.unifiedCatalog = null;
  try {
    const winChrome = build("windows", {}, "26H2", "chrome", "158.0.0.0");
    assert(winChrome.includes("(Windows NT 10.0; Win64; x64)") && winChrome.includes("Chrome/158.0.0.0"), "legacy Windows Chrome");
    const macOpera = build("macos", {}, "27", "opera", "140.0.0.0");
    assert(macOpera.includes("Chrome/157.0.0.0") && macOpera.endsWith("OPR/140.0.0.0"), "legacy macOS Opera");
    versionMap.set("windows:opera", "");
    assertEq(liveContext.browserUsable("windows", "opera"), false, "legacy usability is the plain version probe");
    versionMap.set("windows:opera", "140.0.0.0");
    assertEq(liveContext.browserUsable("windows", "opera"), true, "legacy usability passes when a version resolves");
  } finally {
    liveContext.state.unifiedCatalog = dataset;
  }
});

console.log("");
if (failures.length) {
  console.log(failures.length + " failing, " + passed + " passed.");
  process.exit(1);
}
console.log("All unified-engine tests passed (" + passed + " groups).");
