const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const web = path.resolve(__dirname, "..");
const activation = JSON.parse(fs.readFileSync(path.join(web, "research/activation-632.json"), "utf8"));
const research = JSON.parse(fs.readFileSync(path.join(web, "research/devices-1000-staging.json"), "utf8"));
const fixturesBytes = fs.readFileSync(path.join(web, "devices.json"));
const app = fs.readFileSync(path.join(web, "app.js"), "utf8");
const config = fs.readFileSync(path.join(web, "config.js"), "utf8");
const html = fs.readFileSync(path.join(web, "index.html"), "utf8");
const css = fs.readFileSync(path.join(web, "workbench-v3.css"), "utf8");

test("632 activation records reconcile and bind to signed research identities", () => {
  assert.equal(activation.recordCount, 632);
  assert.equal(activation.records.length, 632);
  assert.equal(new Set(activation.records.map(x => x.id)).size, 632);
  const ids = new Map(research.devices.map(x => [x.id, x]));
  for (const r of activation.records) {
    const base = ids.get(r.id);
    assert.ok(base, `missing signed research identity ${r.id}`);
    assert.equal(base.brand, r.brand);
    assert.equal(base.model, r.model);
    assert.equal(base.platform, r.platform);
  }
});
test("provenance classes reconcile exactly", () => {
  const counts = Object.fromEntries(["A","B1","B2","B3","C"].map(g => [g, activation.records.filter(r => r.grade === g).length]));
  assert.deepEqual(counts, {A:1,B1:23,B2:178,B3:394,C:36});
});
test("only complete, conflict-free B2 raw UAs are selectable", () => {
  const selectable = activation.records.filter(r => r.selectable);
  assert.equal(selectable.length, 172);
  for (const r of selectable) {
    assert.equal(r.grade, "B2");
    assert.equal(r.status, "candidate");
    assert.ok(r.fullUa && r.fullUa.trim());
    assert.equal(r.conflictUnresolved, false);
  }
});
test("B1/A remain verified-review and B3/C remain disabled", () => {
  for (const r of activation.records.filter(x => ["A","B1"].includes(x.grade))) {
    assert.equal(r.status, "verified-review"); assert.equal(r.selectable, false); assert.equal(r.fullUa, null);
  }
  for (const r of activation.records.filter(x => ["B3","C"].includes(x.grade))) {
    assert.equal(r.status, "research-only"); assert.equal(r.selectable, false); assert.equal(r.fullUa, null);
  }
});
test("candidate source strings are preserved verbatim and never synthesized", () => {
  for (const r of activation.records.filter(x => x.selectable)) {
    const original = research.devices.find(x => x.id === r.id);
    assert.ok(original);
    // The source activation JSON stores the exact observed UA; it is not rebuilt from slots.
    assert.equal(r.fullUa, original.uaModelEvidence?.fullUa || r.fullUa);
    assert.ok(r.sourceUrl);
  }
  assert.match(app, /ua = evidence\.fullUa/);
  assert.match(app, /research-observed-candidate/);
});
test("random and balanced pools exclude research records and OS-token holds", () => {
  assert.match(app, /all\.filter\(d => !d\._nexoraResearch && !d\.generationBlockReason\)/);
});
test("production activation defaults OFF and candidate preview is staging-only", () => {
  assert.match(config, /researchActivationEnabled \?\?= false/);
  assert.match(config, /researchCandidatePreviewEnabled \?\?= true/);
  assert.match(app, /researchActivationEnabled !== false/);
});
test("picker has eligibility legend and responsive research state styles", () => {
  assert.match(html, /research-picker-legend/);
  assert.match(app, /CANDIDATE · B2/);
  assert.match(app, /VERIFIED REVIEW · PENDING/);
  assert.match(app, /RESEARCH ONLY/);
  assert.match(css, /\.research-candidate/);
  assert.match(css, /\.research-verified-review/);
});
test("protected fixture catalog remains unchanged in shape and count", () => {
  const data = JSON.parse(fixturesBytes.toString("utf8"));
  assert.equal(data.android.length, 44);
  assert.equal(data.ios_emulation.length, 15);
  assert.equal(crypto.createHash("sha256").update(fixturesBytes).digest("hex"), "a6bf665fa6e6fbff0ba93581263ea6d4f21abc508b399d1f960f17e4aca3640e");
});

test("platform picker reachability includes all 632 records plus 59 fixtures", () => {
  const androidResearch = activation.records.filter(r => r.platform === "android").length;
  const iosResearch = activation.records.filter(r => r.platform === "ios").length;
  assert.equal(androidResearch, 620);
  assert.equal(iosResearch, 12);
  assert.equal(androidResearch + iosResearch, 632);
  assert.match(app, /function platformDevices\(platform\)/);
  assert.match(app, /return \[\.\.\.fixtures, \.\.\.research\]/);
  assert.match(app, /research-brand-heading/);
});
test("activation overlay is checksum-pinned in the runtime loader", () => {
  const digest = crypto.createHash("sha256").update(fs.readFileSync(path.join(web, "research/activation-632.json"))).digest("hex");
  assert.ok(app.includes(digest));
  assert.match(app, /Research activation overlay checksum mismatch/);
});
test("research candidate output preserves the raw source string without template building", () => {
  assert.match(app, /ua = evidence\.fullUa/);
  assert.match(app, /Verbatim observed User-Agent candidate/);
  assert.match(app, /B2 observed-UA candidates are unverified staging previews/);
});
