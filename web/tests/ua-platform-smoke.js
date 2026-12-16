/*
 * NEXORA UA Workbench platform smoke test.
 * Exercises the pinned 59-fixture baseline plus the 638-row generation overlay.
 * Run: node web/tests/ua-platform-smoke.js
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const engine = require('../engine.js');
const web = path.resolve(__dirname, '..');
const read = name => JSON.parse(fs.readFileSync(path.join(web, name), 'utf8'));
const fixtureRaw = fs.readFileSync(path.join(web, 'devices.json'));
const data = JSON.parse(fixtureRaw.toString('utf8'));
const overlayRaw = fs.readFileSync(path.join(web, 'generation-fixtures-638.json'));
const overlaySha = crypto.createHash('sha256').update(overlayRaw).digest('hex');
assert.equal(overlaySha, '0fa16b6522f4d25a8669c70bd1a0791b717c1a6de78aa92fe35ec58993331364', 'generation fixture overlay checksum');
const overlay = JSON.parse(overlayRaw.toString('utf8'));
assert.equal(overlay.schemaVersion, 'nexora-generation-fixtures/1');
assert.equal(overlay.recordCount, 638);
assert.equal(overlay.records.length, 638);
assert.deepEqual(overlay.counts, { android: 626, ios: 12, generationReady: 638, osTokenHold: 0 });

const identityPart = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const identityKey = row => `${identityPart(row.brand)}|${identityPart(row.uaModel)}`;
const seenIds = new Set([...data.android, ...data.ios_emulation].map(row => identityPart(row.id)));
const seenModels = new Set([...data.android, ...data.ios_emulation].map(identityKey));
const newAndroid = [];
const newIos = [];
for (const row of overlay.records) {
  assert.equal(row.fixtureReady, true, `${row.id} fixture-ready flag`);
  assert.ok(row.id && row.brand && row.model && row.uaModel, `${row.id} complete identity`);
  assert.ok(Array.isArray(row.osVersions) && row.osVersions.length, `${row.id} OS evidence`);
  assert.ok(Array.isArray(row.buildsRecent) && row.buildsRecent.length >= 1 && row.buildsRecent.length <= 5, `${row.id} build ladder`);
  assert.ok(row.buildsRecent.every(item => item && item.build), `${row.id} build strings`);
  assert.ok(!seenIds.has(identityPart(row.id)), `${row.id} duplicate fixture ID`);
  assert.ok(!seenModels.has(identityKey(row)), `${row.id} duplicate brand+UA model`);
  seenIds.add(identityPart(row.id));
  seenModels.add(identityKey(row));
  if (row.platform === 'ios') {
    assert.equal(row.brand, 'Apple');
    assert.ok(row.osVersions.every(value => /^\d+(?:\.\d+)*$/.test(String(value))), `${row.id} normalized iOS OS tokens`);
    newIos.push(row);
  } else {
    assert.equal(row.platform, 'android');
    if (row.generationBlockReason) {
      assert.ok(row.osVersions.some(value => /^(HarmonyOS|EMUI)\b/i.test(String(value))), `${row.id} source OS hold`);
    } else {
      assert.ok(row.osVersions.every(value => /^\d+(?:\.\d+)*$/.test(String(value))), `${row.id} numeric Android OS tokens`);
    }
    newAndroid.push(row);
  }
}
assert.equal(newAndroid.length, 626);
assert.equal(newIos.length, 12);
data.android.push(...newAndroid);
data.ios_emulation.push(...newIos);

const catalogs = {
  data,
  desktopCatalog: read('desktop-catalog.json'),
  browserVersionCatalog: read('browser-version-catalog.json'),
  uaTemplates: read('ua_templates.json')
};
const fixtureTotal = catalogs.data.android.length + catalogs.data.ios_emulation.length;
const generationReady = [...catalogs.data.android, ...catalogs.data.ios_emulation].filter(row => !row.generationBlockReason);
const held = [...catalogs.data.android, ...catalogs.data.ios_emulation].filter(row => row.generationBlockReason);
assert.equal(fixtureTotal, 697);
assert.equal(catalogs.data.android.length, 670);
assert.equal(catalogs.data.ios_emulation.length, 27);
assert.equal(generationReady.length, 697);
assert.equal(held.length, 0);

const platforms = {
  android: ['chrome', 'firefox', 'edge', 'opera', 'webview'],
  ios: ['safari', 'chrome', 'firefox'],
  windows: ['chrome', 'firefox', 'edge', 'opera'],
  macos: ['safari', 'chrome', 'firefox', 'edge', 'opera'],
  linux: ['chrome', 'firefox', 'edge', 'opera', 'headless']
};
const first = (values, fallback) => Array.isArray(values) && values.length ? values[0] : fallback;
const versionMap = {
  android: {
    chrome: first(catalogs.data.meta.browserVersions.chromeAndroid, '159.0.8154.33'),
    firefox: first(catalogs.data.meta.browserVersions.firefoxAndroid, '161.0'),
    edge: first(catalogs.data.meta.browserVersions.edgeAndroid, '158.0.4370.33'),
    opera: first(catalogs.data.meta.browserVersions.operaAndroid, '104.1.5262.91393'),
    webview: catalogs.data.meta.versions.chrome
  },
  ios: {
    safari: first(catalogs.data.meta.browserVersions.safariIos, '27.2'),
    chrome: first(catalogs.data.meta.browserVersions.chromeIos, '158.0.8127.86'),
    firefox: first(catalogs.data.meta.browserVersions.firefoxIos, '161.0'),
    edge: first(catalogs.data.meta.browserVersions.edgeIos, '158.0.4370.33')
  }
};
for (const platform of ['windows', 'macos', 'linux']) {
  const sourcePlatform = platform === 'linux' ? 'windows' : platform;
  versionMap[platform] = {};
  for (const browser of platforms[platform]) {
    const catalogBrowser = browser === 'headless' ? 'chrome' : browser;
    const entries = catalogs.desktopCatalog.platforms[sourcePlatform]?.browsers?.[catalogBrowser]?.versions || [];
    versionMap[platform][browser] = first(entries.map(entry => entry.uaVersion), '');
  }
}
const patterns = {
  android: {
    chrome: /Android\s+\d[\d.]*;[\s\S]*Chrome\/\d/,
    firefox: /Android\s+\d[\d.]*;[\s\S]*Firefox\/\d/,
    edge: /Android\s+\d[\d.]*;[\s\S]*EdgA?\/\d/,
    opera: /Android\s+\d[\d.]*;[\s\S]*OPR\/\d/,
    webview: /Android\s+\d[\d.]*;[\s\S]*; wv\)[\s\S]*Chrome\/\d/
  },
  ios: {
    safari: /iPhone; CPU iPhone OS \d+(?:_\d+)*[\s\S]*Version\/\d+[\d.]* Mobile\/[A-Za-z0-9.]+ Safari\//,
    chrome: /iPhone; CPU iPhone OS \d+(?:_\d+)*[\s\S]*CriOS\/\d/,
    firefox: /iPhone; CPU iPhone OS \d+(?:_\d+)*[\s\S]*FxiOS\/\d/,
    edge: /iPhone; CPU iPhone OS \d+(?:_\d+)*[\s\S]*EdgiOS\/\d/
  },
  windows: {
    chrome: /Windows NT 10\.0[\s\S]*Chrome\/\d/,
    firefox: /Windows NT 10\.0[\s\S]*Firefox\/\d/,
    edge: /Windows NT 10\.0[\s\S]*Edg\/\d/,
    opera: /Windows NT 10\.0[\s\S]*OPR\/\d/
  },
  macos: {
    safari: /Macintosh; Intel Mac OS X 10_15_7[\s\S]*Version\/\d+[\d.]* Safari\//,
    chrome: /Macintosh; Intel Mac OS X 10_15_7[\s\S]*Chrome\/\d/,
    firefox: /Macintosh; Intel Mac OS X 10\.15[\s\S]*Firefox\/\d/,
    edge: /Macintosh; Intel Mac OS X 10_15_7[\s\S]*Edg\/\d/,
    opera: /Macintosh; Intel Mac OS X 10_15_7[\s\S]*OPR\/\d/
  },
  linux: {
    chrome: /X11; Linux x86_64[\s\S]*Chrome\/\d/,
    firefox: /X11; (?:Ubuntu; )?Linux x86_64[\s\S]*Firefox\/\d/,
    edge: /X11; Linux x86_64[\s\S]*Edg\/\d/,
    opera: /X11; Linux x86_64[\s\S]*OPR\/\d/,
    headless: /X11; Linux x86_64[\s\S]*HeadlessChrome\/\d/
  }
};
let failures = [];
assert(!engine.browserOptions.windows.includes('safari'), 'Safari must not be selectable on Windows');
assert(!engine.browserOptions.ios.includes('opera'), 'Opera must not be selectable on iOS');
assert(!engine.browserOptions.android.includes('headless') && !engine.browserOptions.ios.includes('headless') && !engine.browserOptions.windows.includes('headless') && !engine.browserOptions.macos.includes('headless'), 'Headless Chrome must be Linux-only');

// The existing broad smoke remains: 500 outputs per supported platform/browser family.
for (const [platform, browsers] of Object.entries(platforms)) {
  const config = engine.defaultConfig();
  config.platforms = { android: 0, ios: 0, windows: 0, macos: 0, linux: 0, [platform]: 500 };
  config.browsers[platform] = browsers;
  config.distribution = 'random';
  config.versionMode = 'manual';
  config.inApp = { enabled: false, apps: [] };
  config.locale = { country: '', language: 'auto' };
  for (const browser of browsers) {
    const value = versionMap[platform][browser];
    if (!value) failures.push(`${platform}/${browser}: no catalog version available`);
    const key = browser === 'headless' ? 'chrome' : browser;
    config.versions[`${key}:${platform}`] = value;
  }
  if (platform === 'android') config.versions['webview:android'] = catalogs.data.meta.versions.chrome;
  const result = engine.generate(config, catalogs, { rng: () => 0.37 });
  assert.equal(result.records.length, 500, `${platform} must generate 500 rows`);
  for (const row of result.records) {
    const ua = row.userAgent;
    const browser = row.browser;
    const pattern = patterns[platform][browser];
    if (!pattern || !pattern.test(ua)) failures.push(`${platform}/${browser}: invalid UA token pattern: ${ua}`);
    if (platform === 'windows' && /Safari\/.*(?:iPhone|Macintosh)/.test(ua)) failures.push(`${platform}: Safari UA on Windows: ${ua}`);
    if (platform === 'ios' && /OPR\//.test(ua)) failures.push(`${platform}: Opera UA on iOS: ${ua}`);
    if (platform !== 'linux' && /HeadlessChrome\//.test(ua)) failures.push(`${platform}: Headless Chrome outside Linux: ${ua}`);
  }
  console.log(`${platform}: ${result.records.length} generated; ${result.warnings.length} warnings; ${browsers.length} evidenced browser families`);
}

// Exhaustive fixture-level generation: every eligible new or preserved mobile fixture is used once.
let checkedAndroid = 0;
let checkedIos = 0;
for (const [platform, rows] of [['android', catalogs.data.android], ['ios', catalogs.data.ios_emulation]]) {
  const browser = platform === 'android' ? 'chrome' : 'safari';
  for (const device of rows.filter(row => !row.generationBlockReason)) {
    const config = engine.defaultConfig();
    config.platforms = { android: 0, ios: 0, windows: 0, macos: 0, linux: 0, [platform]: 1 };
    config.browsers[platform] = [browser];
    config.distribution = 'custom';
    config.versionMode = 'manual';
    config.versions[`${browser}:${platform}`] = versionMap[platform][browser];
    if (platform === 'android') config.versions['webview:android'] = catalogs.data.meta.versions.chrome;
    config.devices[platform] = [device.id];
    config.customQty[device.id] = 1;
    config.locale = { country: '', language: 'auto' };
    const result = engine.generate(config, catalogs, { rng: () => 0.25 });
    assert.equal(result.records.length, 1, `${device.id} must produce one browser UA`);
    assert.match(result.records[0].userAgent, patterns[platform][browser], `${device.id} UA pattern`);
    if (platform === 'android') {
      assert.ok(result.records[0].userAgent.includes(device.uaModel), `${device.id} UA model token`);
      checkedAndroid++;
    } else {
      checkedIos++;
    }
  }
}
assert.equal(checkedAndroid, 670, '44 preserved + 626 new Android fixtures');
assert.equal(checkedIos, 27, '15 preserved + 12 new iOS fixtures');
if (failures.length) {
  console.error(`FAIL: ${failures.length} validation issues`);
  failures.slice(0, 40).forEach(item => console.error(item));
  process.exitCode = 1;
} else {
  console.log(`PASS: ${fixtureTotal} fixtures integrated (${generationReady.length} browser-generatable, ${held.length} OS-token holds); ${checkedAndroid + checkedIos} fixture-level outputs passed; 2,500 platform smoke outputs passed.`);
}
