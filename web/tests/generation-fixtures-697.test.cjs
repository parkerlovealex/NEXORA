const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const web = path.resolve(__dirname, '..');
const appSource = fs.readFileSync(path.join(web, 'app.js'), 'utf8');
const readBytes = name => fs.readFileSync(path.join(web, name));
const parse = name => JSON.parse(readBytes(name).toString('utf8'));
const baseFixtures = parse('devices.json');
const overlayBytes = readBytes('generation-fixtures-638.json');
const overlay = JSON.parse(overlayBytes.toString('utf8'));
const researchRaw = parse('research/devices-1000-staging.json');
const activationBytes = readBytes('research/activation-632.json');
const collectBytes = readBytes('research/activation-312.json');

function makeElement() {
  return {
    checked: false, disabled: false, value: 'latest', dataset: {}, textContent: '', innerHTML: '',
    classList: { add(){}, remove(){}, toggle(){} },
    setAttribute(name, value){ this[name] = value; }, removeAttribute(name){ delete this[name]; },
  };
}
function buildHarness() {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, makeElement());
    return elements.get(id);
  };
  const files = {
    './generation-fixtures-638.json': overlayBytes,
    './research/activation-632.json': activationBytes,
    './research/activation-312.json': collectBytes,
  };
  const document = {
    getElementById: get,
    querySelector: selector => selector.includes('uaDistribution') ? { value: 'custom' } : null,
    querySelectorAll: () => [],
  };
  const context = {
    window: { NEXORA_CONFIG: {
      generationFixtureOverlayEnabled: true,
      researchCatalogEnabled: true,
      researchActivationEnabled: false,
      researchCandidatePreviewEnabled: true,
      collect382ResearchEnabled: true
    } },
    document, console, URL, URLSearchParams, TextDecoder, Uint8Array, Buffer,
    crypto: crypto.webcrypto,
    fetch: async url => {
      const bytes = files[url];
      if (!bytes) return { ok: false, status: 404 };
      return { ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
    },
    Event: class Event {}, setTimeout, clearTimeout, AbortController,
  };
  vm.createContext(context);
  vm.runInContext(appSource.replace(/\ninit\(\);\s*$/, '\n'), context, { filename: 'app.js' });
  vm.runInContext(`
    globalThis.__state = state;
    globalThis.__loadGenerationFixtureOverlay = loadGenerationFixtureOverlay;
    globalThis.__loadResearchActivation = loadResearchActivation;
    globalThis.__loadCollect382 = loadCollect382Overlay;
    globalThis.__filterResearchDuplicates = filterResearchDuplicates;
    globalThis.__platformDevices = platformDevices;
    globalThis.__renderUaDevicePicker = renderUaDevicePicker;
    globalThis.__generateUaBatchInner = generateUaBatchInner;
    globalThis.__generateUaBatch = generateUaBatch;
    globalThis.__updateResearchStatus = updateResearchStatus;
  `, context);
  context.brandLogo = () => '';
  context.computeActiveAppPairs = () => ({});
  return { context, get };
}
function identityPart(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}
function identityKey(record) {
  const brand = identityPart(record.brand);
  const model = identityPart(record.uaModel || record._nexoraResearch?.uaModelToken);
  return brand && model ? `${brand}|${model}` : '';
}

async function prepare() {
  const { context, get } = buildHarness();
  const overlayResult = await context.__loadGenerationFixtureOverlay(baseFixtures);
  const data = structuredClone(baseFixtures);
  data.android.push(...overlayResult.android);
  data.ios_emulation.push(...overlayResult.ios_emulation);
  const fixtureRecords = [...data.android, ...data.ios_emulation];
  const researchProjection = {
    records: researchRaw.devices.map(row => ({
      id: row.id, brand: row.brand, model: row.model, platform: row.platform, uaModel: row.uaModel
    }))
  };
  const activationRaw = await context.__loadResearchActivation(researchProjection);
  const activation = context.__filterResearchDuplicates(activationRaw, fixtureRecords);
  const collectRaw = await context.__loadCollect382();
  const collect = context.__filterResearchDuplicates(collectRaw, fixtureRecords.concat(activation));

  const state = context.__state;
  state.data = data;
  state.devices = [
    ...data.android.map(record => ({ platform: 'android', record, sourceStatus: 'bundled' })),
    ...data.ios_emulation.map(record => ({ platform: 'ios_emulation', record, sourceStatus: 'bundled' }))
  ];
  state.expectedFixtureCount = fixtureRecords.length;
  state.catalogLoading = false;
  state.fixtureOverlayError = '';
  state.fixtureOverlayStats = { added: overlayResult.count, held: overlayResult.held, enabled: true };
  state.researchInventory = researchProjection;
  state.researchStatus = { source: 'local', rejection: '', fixtureWarning: '', enabled: true };
  state.researchActivationRecords = activation;
  state.researchCollect382Records = collect;
  state.researchActivationError = '';
  state.researchCollect382Error = '';
  state.researchDedupStats = {
    activationRemoved: activationRaw.length - activation.length,
    collectRemoved: collectRaw.length - collect.length
  };
  state.deviceTab = 'android';
  state.genMode = 'browser';
  state.selectedDevices = { android: [], ios: [] };
  state.customQuantities = {};
  state.appSelection = { android: [], ios: [] };
  state.uaWarnings = [];
  state.uaResults = [];
  state.dataset = [];
  state.duplicatesBlocked = 0;

  for (const id of [
    'uaDevicePicker','uaDeviceSearch','uaAndroidDeviceList','uaIosDeviceList','uaAndroidDeviceCount','uaIosDeviceCount',
    'uaSelectedCount','uaDistributionHint','uaResearchStatus','uaDeviceMeta','uaStudioStatus','uaCatalogVersion',
    'uaCountry','uaDeduplicate','uaIncludeApps','uaAndroidOs','uaIosOs','uaChromeVersion','uaSafariVersion'
  ]) get(id);
  get('uaDeviceSearch').value = '';
  get('uaCountry').value = '';
  get('uaDeduplicate').checked = true;
  get('uaIncludeApps').checked = false;
  get('uaAndroidOs').value = 'latest';
  get('uaIosOs').value = 'latest';
  get('uaChromeVersion').value = '159.0.8154.33';
  get('uaSafariVersion').value = '27.2';

  context.currentPlatformQuantities = () => ({ android: 1, ios: 0, windows: 0, macos: 0, linux: 0 });
  context.getSelectedBrowsers = platform => [platform === 'ios' ? 'safari' : 'chrome'];
  context.browserUsable = () => true;
  context.browserVersion = platform => platform === 'ios' ? '27.2' : '159.0.8154.33';
  context.browserVersionInputId = platform => platform === 'ios' ? 'uaSafariVersion' : 'uaChromeVersion';
  context.localeMeta = () => ({ country: null, language: 'en-US', acceptLanguage: 'en-US,en;q=0.9' });
  return { context, get, overlayResult, activationRaw, collectRaw, activation, collect, fixtureRecords };
}

test('697 fixture overlay validates checksum, exact counts, identity uniqueness and source readiness', async () => {
  const { context, overlayResult, fixtureRecords } = await prepare();
  assert.equal(crypto.createHash('sha256').update(overlayBytes).digest('hex'), '0fa16b6522f4d25a8669c70bd1a0791b717c1a6de78aa92fe35ec58993331364');
  assert.equal(overlayResult.count, 638);
  assert.equal(overlayResult.android.length, 626);
  assert.equal(overlayResult.ios_emulation.length, 12);
  assert.equal(overlayResult.held, 0);
  assert.equal(fixtureRecords.length, 697);
  assert.equal(context.__state.devices.length, 697);
  assert.equal(context.__state.data.android.length, 670);
  assert.equal(context.__state.data.ios_emulation.length, 27);
  const ids = fixtureRecords.map(row => identityPart(row.id));
  const keys = fixtureRecords.map(identityKey);
  assert.equal(new Set(ids).size, 697);
  assert.equal(new Set(keys).size, 697);
  assert.equal(fixtureRecords.filter(row => !row.generationBlockReason).length, 697);
});

test('research layers are deduplicated against 697 fixtures and against each other', async () => {
  const { activationRaw, collectRaw, activation, collect, fixtureRecords, context } = await prepare();
  assert.equal(activationRaw.length, 632);
  assert.equal(activation.length, 59);
  assert.equal(collectRaw.length, 312);
  assert.equal(collect.length, 193);
  assert.equal(context.__state.researchDedupStats.activationRemoved, 573);
  assert.equal(context.__state.researchDedupStats.collectRemoved, 119);
  const remaining = activation.concat(collect);
  assert.equal(remaining.length, 252);
  assert.equal(remaining.filter(row => row._nexoraResearch?.selectable).length, 2);
  assert.equal(remaining.filter(row => !row._nexoraResearch?.selectable).length, 250);
  const all = fixtureRecords.concat(remaining);
  const ids = all.map(row => identityPart(row.id));
  const keys = all.map(identityKey).filter(Boolean);
  assert.equal(new Set(ids).size, all.length, 'no duplicate IDs across fixtures/research');
  assert.equal(new Set(keys).size, keys.length, 'no duplicate brand+UA-model keys across fixtures/research');
});

test('picker exposes all new Android and iOS fixtures as selectable, including source-backed Huawei OS tokens', async () => {
  const { context, get, overlayResult } = await prepare();
  const android = overlayResult.android.find(row => row.id === 'huawei-mate-70-pro-plus');
  const ios = overlayResult.ios_emulation[0];
  context.__state.selectedDevices.android = [android.id];
  context.__renderUaDevicePicker();
  let html = get('uaAndroidDeviceList').innerHTML;
  assert.match(html, new RegExp(`data-device-id="${android.id}"[^>]*checked`));
  assert.doesNotMatch(html, new RegExp(`data-device-id="${android.id}"[^>]*disabled`));
  assert.doesNotMatch(html, /OS TOKEN HOLD/);
  const assertAllSelectable = (markup, rows) => {
    for (const row of rows) {
      const marker = `data-device-id="${row.id}"`;
      const at = markup.indexOf(marker);
      assert.ok(at >= 0, `${row.id} must be present in the picker`);
      const start = markup.lastIndexOf('<input', at);
      const end = markup.indexOf('>', at);
      assert.ok(start >= 0 && end > at, `${row.id} input tag must be complete`);
      assert.doesNotMatch(markup.slice(start, end + 1), /\sdisabled(?:\s|>)/, `${row.id} fixture must be selectable`);
    }
  };
  assertAllSelectable(html, context.__state.data.android);
  assert.equal(context.__state.data.android.length, 670);
  assert.match(get('uaDeviceMeta').textContent, /697 fixtures · 697 generation-ready/);
  assert.match(get('uaResearchStatus').textContent, /252 remaining · Candidates: 2 · Disabled: 250/);
  assert.match(get('uaResearchStatus').title || '', /Duplicate research rows removed: 632 layer 573, Collect382 119/);

  context.__state.deviceTab = 'ios';
  context.__state.selectedDevices.ios = [ios.id];
  context.__renderUaDevicePicker();
  html = get('uaIosDeviceList').innerHTML;
  assert.match(html, new RegExp(`data-device-id="${ios.id}"[^>]*checked`));
  assert.doesNotMatch(html, new RegExp(`data-device-id="${ios.id}"[^>]*disabled`));
  assertAllSelectable(html, context.__state.data.ios_emulation);
  assert.equal(context.__state.data.ios_emulation.length, 27);
});

test('actual UI Generate path emits valid browser UAs for new Android, normalized iOS and all four Huawei variants', async () => {
  const { context, get, overlayResult } = await prepare();
  const android = overlayResult.android.find(row => row.id === 'huawei-mate-70-pro-plus') ||
    overlayResult.android.find(row => row.osVersions.every(v => /^\d+(?:\.\d+)*$/.test(String(v))));
  context.__state.selectedDevices.android = [android.id];
  context.__state.customQuantities[android.id] = 1;
  const androidRows = context.__generateUaBatch();
  assert.equal(androidRows.length, 1);
  assert.ok(androidRows[0].userAgent.includes(android.uaModel));
  assert.match(androidRows[0].userAgent, /Android\s+\d/);

  const ios = overlayResult.ios_emulation[0];
  context.__state.selectedDevices = { android: [], ios: [ios.id] };
  context.__state.customQuantities[ios.id] = 1;
  context.currentPlatformQuantities = () => ({ android: 0, ios: 1, windows: 0, macos: 0, linux: 0 });
  const iosRows = context.__generateUaBatch();
  assert.equal(iosRows.length, 1);
  assert.match(iosRows[0].userAgent, /iPhone; CPU iPhone OS \d+(?:_\d+)*/);
  assert.doesNotMatch(iosRows[0].userAgent, /iPhone OS iOS/);

  context.getSelectedBrowsers = () => ['chrome'];
  context.currentPlatformQuantities = () => ({ android: 1, ios: 0, windows: 0, macos: 0, linux: 0 });
  get('uaAndroidOs').value = '12';
  for (const row of overlayResult.android.filter(item => item.uaOsVersionEvidence)) {
    context.__state.selectedDevices = { android: [row.id], ios: [] };
    context.__state.customQuantities[row.id] = 1;
    const result = context.__generateUaBatch();
    assert.equal(result.length, 1, `${row.id} should generate`);
    assert.match(result[0].userAgent, /Android 12/);
    const evidence = row.uaOsVersionEvidence.observations.find(item => item.osVersion === '12');
    assert.ok(evidence);
    assert.ok(result[0].userAgent.includes(`Build/${evidence.buildToken}`), `${row.id} must use the observed build token`);
  }
});

test('four Huawei OS mappings preserve firmware labels and use explicit observed Android UA evidence', async () => {
  const { overlayResult } = await prepare();
  const expected = {
    'huawei-mate-70-pro-plus': ['12', 'HUAWEIPLA-AL10'],
    'huawei-pura-70-pro-plus': ['12', 'HUAWEIHBN-AL10'],
    'huawei-pura-70-ultra': ['12,13', 'HUAWEIHBP-L29'],
    'huawei-nova-12-pro': ['12', 'HUAWEIADA-AL00']
  };
  for (const [id, [versions, build]] of Object.entries(expected)) {
    const row = overlayResult.android.find(item => item.id === id);
    assert.ok(row);
    assert.equal(row.osVersions.join(','), versions);
    assert.ok(row.sourceOsVersions.length > 0);
    assert.ok(row.uaOsVersionEvidence?.sourceUrl);
    assert.equal(row.builds['12'], build);
    assert.equal(row.generationBlockReason, undefined);
  }
});

test('loadData wires the verified overlay into the real workbench state without changing the signed 59-row base', async () => {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, makeElement());
    return elements.get(id);
  };
  const bytesByPath = {
    './generation-fixtures-638.json': overlayBytes,
    './research/activation-632.json': activationBytes,
    './research/activation-312.json': collectBytes,
    './ua_templates.json': readBytes('ua_templates.json'),
    './desktop-catalog.json': readBytes('desktop-catalog.json'),
    './threads-observed-pairs.json': readBytes('threads-observed-pairs.json'),
    './browser-version-catalog.json': readBytes('browser-version-catalog.json')
  };
  const researchProjection = {
    records: researchRaw.devices.map(row => ({
      id: row.id, brand: row.brand, model: row.model, platform: row.platform, uaModel: row.uaModel
    }))
  };
  const document = {
    getElementById: get,
    body: { classList: { remove(){}, add(){} } },
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const context = {
    window: { NEXORA_CONFIG: {
      apiBase: '',
      generationFixtureOverlayEnabled: true,
      researchCatalogEnabled: true,
      researchActivationEnabled: false,
      researchCandidatePreviewEnabled: true,
      collect382ResearchEnabled: true
    }},
    document, console, URL, URLSearchParams, TextDecoder, Uint8Array, Buffer,
    crypto: crypto.webcrypto,
    fetch: async url => {
      const bytes = bytesByPath[url];
      if (!bytes) return { ok: false, status: 404 };
      return {
        ok: true, status: 200,
        arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        json: async () => JSON.parse(bytes.toString('utf8'))
      };
    },
    Event: class Event {}, setTimeout, clearTimeout, AbortController,
  };
  context.window.NexoraCatalogGate = {
    load: async () => ({
      fixtures: structuredClone(baseFixtures),
      research: researchProjection,
      source: 'local', apiOnline: false, apiError: '', rejection: '', fixtureWarning: '', researchEnabled: true
    })
  };
  vm.createContext(context);
  vm.runInContext(appSource.replace(/\ninit\(\);\s*$/, '\n'), context, { filename: 'app.js' });
  vm.runInContext(`
    globalThis.__state = state;
    globalThis.__loadData = loadData;
    globalThis.__updateResearchStatus = updateResearchStatus;
    globalThis.renderAll = () => {};
    globalThis.updateHealth = () => {};
  `, context);
  await context.__loadData();
  assert.equal(context.__state.devices.length, 697);
  assert.equal(context.__state.expectedFixtureCount, 697);
  assert.equal(context.__state.data.android.length, 670);
  assert.equal(context.__state.data.ios_emulation.length, 27);
  assert.equal(context.__state.researchActivationRecords.length, 59);
  assert.equal(context.__state.researchCollect382Records.length, 193);
  assert.equal(context.__state.researchDedupStats.activationRemoved, 573);
  assert.equal(context.__state.researchDedupStats.collectRemoved, 119);
  assert.equal(context.__state.fixtureOverlayStats.added, 638);
  assert.equal(context.__state.fixtureOverlayStats.held, 0);
  assert.equal(context.__state.catalogLoading, false);
  assert.equal(context.__state.fixtureOverlayError, '');
});
