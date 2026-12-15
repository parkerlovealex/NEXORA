const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appPath = path.resolve(__dirname, '..', 'app.js');
const source = fs.readFileSync(appPath, 'utf8');

function buildHarness() {
  const elements = new Map();
  const get = id => {
    if (!elements.has(id)) elements.set(id, { checked: false, value: 'latest', dataset: {}, textContent: '', classList: { add(){}, remove(){}, toggle(){} }, setAttribute(){}, removeAttribute(){} });
    return elements.get(id);
  };
  const document = {
    getElementById: get,
    querySelector: selector => selector.includes('uaDistribution') ? { value: 'custom' } : null,
    querySelectorAll: () => []
  };
  const context = {
    window: { NEXORA_CONFIG: { researchActivationEnabled: false, researchCandidatePreviewEnabled: true } },
    document, console, URL, URLSearchParams, TextDecoder, Uint8Array, crypto: require('node:crypto').webcrypto,
    fetch: async () => { throw new Error('fetch should not be called in this generation test'); },
    Event: class Event {},
    setTimeout, clearTimeout
  };
  vm.createContext(context);
  vm.runInContext(source.replace(/\ninit\(\);\s*$/, '\n'), context, { filename: 'app.js' });
  vm.runInContext(`
    globalThis.__state = state;
    globalThis.__generate = generateUaBatchInner;
  `, context);
  const candidateUa = 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro XL Build/ABC123) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36';
  const device = {
    id: 'pixel-10-pro-xl', brand: 'Google', model: 'Pixel 10 Pro XL', uaModel: 'Pixel 10 Pro XL',
    platform: 'android', osVersions: ['16'], builds: {},
    _nexoraResearch: { grade: 'B2', status: 'candidate', selectable: true, fullUa: candidateUa,
      sourceUrl: 'https://evidence.example/pixel-10-pro-xl', sourceBatch: '632', conflictUnresolved: false }
  };
  context.__state.genMode = 'browser';
  context.__state.data = {};
  context.__state.catalogLoading = false;
  context.__state.devices = Array.from({ length: 59 }, (_, i) => ({ id: `fixture-${i}` }));
  context.__state.selectedDevices.android = [device.id];
  context.__state.selectedDevices.ios = [];
  context.__state.appSelection = { android: [], ios: [] };
  context.__state.researchActivationRecords = [device];
  context.currentPlatformQuantities = () => ({ android: 1, ios: 0, windows: 0, macos: 0, linux: 0 });
  context.getSelectedBrowsers = () => ['chrome'];
  context.browserUsable = () => true;
  context.browserVersion = () => '138.0.0.0';
  context.browserVersionInputId = () => 'uaChromeVersion';
  context.deviceSchedule = () => [device];
  context.localeMeta = () => ({ country: null, language: 'en-US', acceptLanguage: 'en-US,en;q=0.9' });
  context.meta = () => ({ dataVersion: '632-staging' });
  get('uaDeduplicate').checked = true;
  get('uaIncludeApps').checked = false;
  get('uaAndroidOs').value = 'latest';
  get('uaChromeVersion').value = '138.0.0.0';
  return { context, candidateUa };
}

test('B2 candidate Generate path returns exact observed UA and explicit unverified warning', () => {
  const { context, candidateUa } = buildHarness();
  const rows = context.__generate();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].userAgent, candidateUa);
  assert.equal(rows[0].sourceType, 'research-observed-candidate');
  assert.equal(rows[0].templateStatus, 'candidate');
  assert.ok(context.__state.uaWarnings.some(w => /B2 observed-UA candidates are unverified staging previews/.test(w)));
});

test('observed OS parsing handles Android and iOS UA whitespace', () => {
  assert.match(source, /rawUa\.match\(\/Android\\s\+\(\[0-9\.\]\+\)\/i\)/);
  assert.match(source, /rawUa\.match\(\/\(\?:CPU \(\?:iPhone \)\?OS\|iPhone OS\)\\s\+\(\[0-9_\]\+\)\/i\)/);
  assert.equal('Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro XL)'.match(/Android\s+([0-9.]+)/i)[1], '16');
  assert.equal('Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)'.match(/(?:CPU (?:iPhone )?OS|iPhone OS)\s+([0-9_]+)/i)[1], '18_2');
});
