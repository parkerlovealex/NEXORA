const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const web = path.resolve(__dirname, '..');
const overlayPath = path.join(web, 'research/activation-312.json');
const overlayBytes = fs.readFileSync(overlayPath);
const overlaySha = crypto.createHash('sha256').update(overlayBytes).digest('hex');
const overlay = JSON.parse(overlayBytes.toString('utf8'));
const appSource = fs.readFileSync(path.join(web, 'app.js'), 'utf8');

function makeElement() {
  return {
    checked: false, value: 'latest', dataset: {}, textContent: '', innerHTML: '',
    classList: { add(){}, remove(){}, toggle(){} },
    setAttribute(){}, removeAttribute(){},
  };
}
function buildHarness() {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, makeElement());
    return elements.get(id);
  };
  const document = {
    getElementById: get,
    querySelector: selector => selector.includes('uaDistribution') ? { value: 'custom' } : null,
    querySelectorAll: () => [],
  };
  const context = {
    window: { NEXORA_CONFIG: { researchCatalogEnabled: true, researchActivationEnabled: false, researchCandidatePreviewEnabled: true, collect382ResearchEnabled: true } },
    document, console, URL, URLSearchParams, TextDecoder, Uint8Array,
    crypto: crypto.webcrypto,
    fetch: async () => ({ ok: true, arrayBuffer: async () => overlayBytes.buffer.slice(overlayBytes.byteOffset, overlayBytes.byteOffset + overlayBytes.byteLength) }),
    Event: class Event {}, setTimeout, clearTimeout,
  };
  vm.createContext(context);
  vm.runInContext(appSource.replace(/\ninit\(\);\s*$/, '\n'), context, { filename: 'app.js' });
  vm.runInContext(`
    globalThis.__state = state;
    globalThis.__mapCollect382 = mapCollect382Overlay;
    globalThis.__loadCollect382 = loadCollect382Overlay;
    globalThis.__platformDevices = platformDevices;
    globalThis.__renderUaDevicePicker = renderUaDevicePicker;
    globalThis.__generateUaBatchInner = generateUaBatchInner;
  `, context);
  context.brandLogo = () => '';
  context.currentPlatformQuantities = () => ({ android: 1, ios: 0, windows: 0, macos: 0, linux: 0 });
  context.getSelectedBrowsers = () => ['chrome'];
  context.browserUsable = () => true;
  context.browserVersion = () => '138.0.0.0';
  context.browserVersionInputId = () => 'uaChromeVersion';
  context.localeMeta = () => ({ country: null, language: 'en-US', acceptLanguage: 'en-US,en;q=0.9' });
  context.meta = () => ({ dataVersion: '632 + Collect382 staging' });
  for (const id of ['uaDeduplicate','uaIncludeApps','uaAndroidOs','uaChromeVersion','uaDevicePicker','uaDeviceSearch',
    'uaAndroidDeviceList','uaIosDeviceList','uaAndroidDeviceCount','uaIosDeviceCount','uaSelectedCount',
    'uaDistributionHint','uaResearchStatus','uaDeviceMeta','uaStudioStatus','uaCatalogVersion','uaCountry']) get(id);
  get('uaDeduplicate').checked = true;
  get('uaIncludeApps').checked = false;
  get('uaAndroidOs').value = 'latest';
  get('uaChromeVersion').value = '138.0.0.0';
  get('uaDeviceSearch').value = '';
  get('uaCountry').value = '';
  const fixtureDevices = [
    ...Array.from({ length: 44 }, (_, i) => ({ platform: 'android', record: { id: `fixture-android-${i}`, brand: 'Fixture', model: `Android fixture ${i}`, osVersions: ['15'] } })),
    ...Array.from({ length: 15 }, (_, i) => ({ platform: 'ios_emulation', record: { id: `fixture-ios-${i}`, brand: 'Apple', model: `iPhone fixture ${i}`, osVersions: ['18'] } })),
  ];
  context.__state.devices = fixtureDevices;
  context.__state.data = { android: [], ios_emulation: [] };
  context.__state.catalogLoading = false;
  context.__state.researchActivationRecords = [];
  context.__state.researchCollect382Records = context.__mapCollect382(overlay);
  context.__state.researchInventory = { records: [] };
  context.__state.researchStatus = { source: 'test', enabled: true };
  context.__state.deviceTab = 'android';
  context.__state.genMode = 'browser';
  context.__state.selectedDevices = { android: [], ios: [] };
  context.__state.customQuantities = {};
  context.__state.appSelection = { android: [], ios: [] };
  context.__state.uaWarnings = [];
  context.__state.data = {};
  return { context, get };
}

test('Collect382 overlay SHA, counts, eligibility, and canonical collision fixes are pinned', () => {
  assert.equal(overlaySha, '0ee6393ba7371558eb4cd211941c659e25eadfec0c59c9fff4801da8af9286cf');
  assert.deepEqual(overlay.counts, { total: 312, b2Candidate: 50, b1ReviewOnly: 1, dResearchOnly: 257, heldB2: 4, quarantineExcluded: 70 });
  assert.equal(overlay.records.length, 312);
  assert.equal(new Set(overlay.records.map(x => x.id)).size, 312);
  assert.equal(new Set(overlay.records.map(x => x.canonicalId)).size, 312);
  assert.equal(overlay.records.filter(x => x.selectable).length, 50);
  assert.equal(overlay.records.filter(x => x.grade === 'B1' && x.status === 'verified-review' && !x.fullUa).length, 1);
  assert.equal(overlay.records.filter(x => x.grade === 'D' && x.status === 'research-only' && !x.selectable).length, 257);
  assert.equal(overlay.records.filter(x => x.grade === 'B2' && x.status === 'held' && !x.selectable && !x.fullUa).length, 4);
  assert.equal(overlay.canonicalCollisionFixes.length, 3);
  assert.equal(overlay.records.some(x => x.quarantineReason), false);
  for (const r of overlay.records.filter(x => x.selectable)) {
    assert.equal(r.grade, 'B2');
    assert.equal(r.normalizedStatus, 'confirmed');
    assert.equal(r.fullUa, r.sourceObservedUa);
    assert.ok(r.sourceUrl);
    assert.ok(!r.fullUa.includes('...') && !r.fullUa.includes('…'));
  }
});

test('runtime loader validates and maps all 312 records without modifying the 632 activation file', async () => {
  const { context } = buildHarness();
  const loaded = await context.__loadCollect382();
  assert.equal(loaded.length, 312);
  assert.equal(loaded.filter(x => x._nexoraResearch.selectable).length, 50);
  assert.equal(loaded.filter(x => x._nexoraResearch.status === 'verified-review').length, 1);
  assert.equal(loaded.filter(x => x._nexoraResearch.status === 'held').length, 4);
  assert.equal(loaded.filter(x => x._nexoraResearch.grade === 'D').length, 257);
  const activation632 = fs.readFileSync(path.join(web, 'research/activation-632.json'));
  assert.equal(crypto.createHash('sha256').update(activation632).digest('hex'), '701e70f181c2899c6c764bfce0bc95491ea136c422ac304947b4feb48b947b14');
  const records632 = JSON.parse(activation632.toString('utf8')).records;
  const ids632 = new Set(records632.map(x => x.id));
  assert.equal(loaded.some(x => ids632.has(x.id)), false, 'Collect382 IDs must not collide with the existing 632 layer.');
  context.__state.researchActivationRecords = records632.map(x => ({ ...x, platform: x.platform === 'ios' ? 'ios_emulation' : 'android', _nexoraResearch: x }));
  assert.equal(context.__platformDevices('android').length, 976, '44 fixtures + 620 existing 632 Android + 312 Collect382.');
  assert.equal(context.__platformDevices('ios').length, 27, '15 fixtures + 12 existing 632 iOS.');
  assert.equal(context.__state.researchActivationRecords.length, 632, 'existing 632 layer remains intact.');
  const config = fs.readFileSync(path.join(web, 'config.js'), 'utf8');
  assert.match(config, /researchActivationEnabled \?\?= false/);
  assert.match(config, /collect382ResearchEnabled \?\?= true/);
  const fixtures = fs.readFileSync(path.join(web, 'devices.json'));
  assert.equal(crypto.createHash('sha256').update(fixtures).digest('hex'), 'a6bf665fa6e6fbff0ba93581263ea6d4f21abc508b399d1f960f17e4aca3640e');
});

test('real picker renders B2 as selectable and held/B1/D as disabled states', () => {
  const { context, get } = buildHarness();
  const candidate = context.__state.researchCollect382Records.find(x => x._nexoraResearch.selectable);
  const held = context.__state.researchCollect382Records.find(x => x._nexoraResearch.status === 'held');
  const b1 = context.__state.researchCollect382Records.find(x => x._nexoraResearch.grade === 'B1');
  const d = context.__state.researchCollect382Records.find(x => x._nexoraResearch.grade === 'D');
  context.__state.selectedDevices.android = [candidate.id];
  context.__renderUaDevicePicker();
  const html = get('uaAndroidDeviceList').innerHTML;
  assert.match(html, new RegExp(`data-device-id="${candidate.id}"[^>]*checked`));
  assert.match(html, /CANDIDATE · B2/);
  assert.match(html, /Observed UA preview only\. Exact source string; unverified\./);
  assert.match(html, new RegExp(`data-device-id="${held.id}"[^>]*disabled`));
  assert.match(html, /HELD · B2/);
  assert.match(html, new RegExp(`data-device-id="${b1.id}"[^>]*disabled`));
  assert.match(html, /VERIFIED REVIEW · PENDING/);
  assert.match(html, new RegExp(`data-device-id="${d.id}"[^>]*disabled`));
  assert.match(html, /RESEARCH ONLY · D/);
});

test('Generate UI path emits the exact selected Collect382 B2 observed UA and warning', () => {
  const { context, get } = buildHarness();
  const candidate = context.__state.researchCollect382Records.find(x => x._nexoraResearch.selectable);
  context.__state.selectedDevices.android = [candidate.id];
  context.__state.customQuantities[candidate.id] = 1;
  const rows = context.__generateUaBatchInner();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].deviceId, candidate.id);
  assert.equal(rows[0].userAgent, candidate._nexoraResearch.fullUa);
  assert.equal(rows[0].sourceType, 'research-observed-candidate');
  assert.equal(rows[0].templateStatus, 'candidate');
  assert.equal(rows[0].browserVersionSource, 'observed-source');
  assert.ok(context.__state.uaWarnings.some(w => /B2 observed-UA candidates are unverified staging previews/.test(w)));
  assert.equal(rows[0].note, 'Verbatim observed User-Agent candidate. No UA fields were synthesized.');
});

test('B1, held B2, and D cannot produce output', () => {
  const { context } = buildHarness();
  const records = [
    context.__state.researchCollect382Records.find(x => x._nexoraResearch.status === 'verified-review'),
    context.__state.researchCollect382Records.find(x => x._nexoraResearch.status === 'held'),
    context.__state.researchCollect382Records.find(x => x._nexoraResearch.grade === 'D'),
  ];
  for (const record of records) {
    assert.ok(record);
    context.__state.selectedDevices.android = [record.id];
    context.__state.customQuantities[record.id] = 1;
    assert.throws(() => context.__generateUaBatchInner(), /no generation output is authorized/i);
  }
});


test('Collect382 staging toggle can disable the separate overlay without touching 632', async () => {
  const { context } = buildHarness();
  context.window.NEXORA_CONFIG.collect382ResearchEnabled = false;
  assert.equal((await context.__loadCollect382()).length, 0);
  assert.equal(context.__state.researchActivationRecords.length, 0);
});


test('master research rollback disables Collect382 as well as the 632 research layer', async () => {
  const { context } = buildHarness();
  context.window.NEXORA_CONFIG.researchCatalogEnabled = false;
  assert.equal((await context.__loadCollect382()).length, 0);
});
