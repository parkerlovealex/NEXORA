(function(root){
const platforms=["android","ios","windows","macos","linux"];
const browserOptions={android:["chrome","firefox","edge","opera","webview","yandex"],ios:["safari","chrome","firefox","edge","yandex"],windows:["chrome","firefox","edge","opera"],macos:["safari","chrome","firefox","edge","opera"],linux:["chrome","firefox","edge","opera","headless"]};
function defaultConfig(){return {platforms:{android:10,ios:0,windows:0,macos:0,linux:0},browsers:Object.fromEntries(platforms.map(p=>[p,[browserOptions[p][0]]])),distribution:"random",devices:{android:[],ios:[]},customQty:{},os:{android:"latest",ios:"latest",windows:"latest",macos:"latest",linux:"generic-linux"},versionMode:"latest",versions:{},inApp:{enabled:false,apps:[]},locale:{country:"",language:"auto"},dedupe:false};}
function generate(config,catalogs,{rng=Math.random}={}){const state={data:catalogs.data,desktopCatalog:catalogs.desktopCatalog,browserVersionCatalog:catalogs.browserVersionCatalog,uaTemplates:catalogs.uaTemplates,selectedDevices:config.devices,customQuantities:config.customQty,selectedApps:config.inApp.apps};const versionSources={};
function allRecords() { return ["android","ios_emulation"].flatMap(platform => (state.data[platform]||[]).map(record=>({...record,platform,sourceStatus:record.sourceStatus||"bundled"}))); }
function meta() { return state.data?.meta || {}; }
function versions() { return meta().versions || {}; }
function apps() { return meta().apps || {}; }
function desktopPlatform(platform) { return state.desktopCatalog?.platforms?.[platform] || null; }
function desktopOsVersions(platform) { return desktopPlatform(platform)?.osVersions || []; }
function desktopBrowserEntries(platform, browser) {
  const catalogBrowser = browser === "headless" ? "chrome" : browser;
  const direct = desktopPlatform(platform)?.browsers?.[catalogBrowser]?.versions || [];
  if (direct.length) return direct;
  // Stable desktop release trains are shared for Linux UA templates when no Linux-specific feed is published.
  return platform === "linux" ? (desktopPlatform("windows")?.browsers?.[catalogBrowser]?.versions || []) : [];
}
function desktopBrowserEntry(platform, browser, uaVersion) {
  return desktopBrowserEntries(platform, browser).find(entry => entry.uaVersion === uaVersion) || null;
}


const UA_COUNTRIES = [
  ["", "All countries / automatic", "auto"],
  ["US","United States","en-US"],["GB","United Kingdom","en-GB"],["BD","Bangladesh","bn-BD"],
  ["IN","India","en-IN"],["PK","Pakistan","ur-PK"],["CA","Canada","en-CA"],["AU","Australia","en-AU"],
  ["DE","Germany","de-DE"],["FR","France","fr-FR"],["ES","Spain","es-ES"],["IT","Italy","it-IT"],
  ["BR","Brazil","pt-BR"],["MX","Mexico","es-MX"],["JP","Japan","ja-JP"],["KR","South Korea","ko-KR"],
  ["CN","China","zh-CN"],["TW","Taiwan","zh-TW"],["HK","Hong Kong","zh-HK"],["NL","Netherlands","nl-NL"],
  ["SE","Sweden","sv-SE"],["NO","Norway","nb-NO"],["DK","Denmark","da-DK"],["FI","Finland","fi-FI"],
  ["PL","Poland","pl-PL"],["GR","Greece","el-GR"],["TR","Türkiye","tr-TR"],["SA","Saudi Arabia","ar-SA"],
  ["AE","United Arab Emirates","ar-AE"],["EG","Egypt","ar-EG"],["NG","Nigeria","en-NG"],["ZA","South Africa","en-ZA"],
  ["ID","Indonesia","id-ID"],["MY","Malaysia","ms-MY"],["SG","Singapore","en-SG"],["PH","Philippines","en-PH"],
  ["VN","Vietnam","vi-VN"],["TH","Thailand","th-TH"],["LK","Sri Lanka","si-LK"],["NP","Nepal","ne-NP"]
];
const UA_APP_NAMES = {
  facebook:"Facebook", fb_lite:"Facebook Lite", instagram:"Instagram", tiktok:"TikTok", x:"X",
  threads:"Threads", linkedin:"LinkedIn", pinterest:"Pinterest", reddit:"Reddit", snapchat:"Snapchat",
  weibo:"Weibo", telegram:"Telegram", messenger:"Messenger", wechat:"WeChat", line:"LINE",
  kik:"Kik", discord:"Discord", viber:"Viber"
};
function templateRecords() {
  const source = state.uaTemplates;
  if (!source) return [];
  if (Array.isArray(source)) return source;
  return source.records || source.templates || source.uaTemplates || [];
}
function verifiedTemplates(appId, platform) {
  const aliases = appId === "fb_lite" ? ["fb_lite", "fblite", "facebook_lite"] : [appId];
  return templateRecords().filter(row => aliases.includes(row.app) && row.platform === platform && row.status === "verified");
}
function uaSlotContext(device, osVersion, appId) {
  const app = apps()[appId] || {};
  const appVersion = typeof app === "string" ? app : app.version || "";
  const appBuild = typeof app === "object" ? app.build || "" : "";
  const display = device.display || {};
  const loc = localeMeta();
  return {
    osVersion, model: device.uaModel || device.id,
    buildId: device.builds?.[osVersion] || device.buildsRecent?.find(x => String(x.version) === String(osVersion))?.build || "",
    chromeVersion: versions().chrome || "",
    appVersion, appBuild, appBuildId: appBuild,
    density: display.dpr ? `${Math.round(display.dpr * 160)}dpi` : "",
    resolution: display.w && display.h ? `${display.w}x${display.h}` : "",
    locale: (loc.language || "en-US").replace("-", "_"),
    brand: device.brand || "", width: display.w || "", height: display.h || "",
    codename: device.codename || "", chipset: device.soc || "",
    androidFull: `Android ${osVersion}`,
    sdkVersion: ({ "10":29,"11":30,"12":31,"13":33,"14":34,"15":35,"16":36,"17":37 })[String(osVersion).split(".")[0]] || ""
  };
}
function fillUaTemplate(template, context, appId, platform) {
  let ua = template || "";
  const placeholders = [...ua.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(m => m[1]);
  for (const key of placeholders) {
    if (!(key in context) || context[key] === "") throw new Error(`Template ${appId}/${platform} has unresolved slot: ${key}`);
    ua = ua.replaceAll(`{${key}}`, String(context[key]));
  }
  if (/\{[^}]+\}/.test(ua)) throw new Error(`Template ${appId}/${platform} contains unresolved placeholders.`);
  return ua;
}
function platformDevices(platform) {
  const expected = platform === "android" ? "android" : "ios_emulation";
  const country = config.locale.country || "";
  return allRecords().filter(d => d.platform === expected && !d.generationBlockReason && (!country || !Array.isArray(d.markets) || d.markets.includes(country)));
}
function numericVersionSort(values) {
  return [...new Set(values)].sort((a,b) => {
    const aa = String(a).split(/[._-]/).map(x => Number(x) || 0), bb = String(b).split(/[._-]/).map(x => Number(x) || 0);
    for (let i=0;i<Math.max(aa.length,bb.length);i++) { const diff=(aa[i]||0)-(bb[i]||0); if(diff) return diff; }
    return String(a).localeCompare(String(b));
  });
}

function localeMeta() {
  const code = config.locale.country;
  const entry = UA_COUNTRIES.find(x => x[0] === code);
  const automaticLanguage = entry?.[2] && entry[2] !== "auto" ? entry[2] : "en-US";
  const language = config.locale.language === "auto" ? automaticLanguage : config.locale.language;
  return { country: code || null, language, acceptLanguage: `${language},${language.split("-")[0]};q=0.9` };
}


function getSelectedBrowsers(platform) {
  return config.browsers[platform] || [];
}
const BROWSER_LABELS = { chrome:"Chrome", safari:"Safari", firefox:"Firefox", edge:"Edge", opera:"Opera", webview:"Android WebView", headless:"Headless Chrome" };
function browserVersionInputId(platform, browser) {
  const ids = {
    android: { chrome:"uaChromeVersion", firefox:"uaFirefoxAndroidVersion", edge:"uaEdgeAndroidVersion", opera:"uaOperaVersion", webview:"uaChromiumEngineVersion", yandex:"uaYandexAndroidVersion" },
    ios: { safari:"uaSafariVersion", chrome:"uaChromeIosVersion", firefox:"uaFirefoxIosVersion", edge:"uaEdgeIosVersion", opera:"uaOperaIosVersion", yandex:"uaYandexIosVersion" },
    windows: { chrome:"uaChromeWindowsVersion", firefox:"uaFirefoxWindowsVersion", edge:"uaEdgeWindowsVersion", opera:"uaOperaWindowsVersion", yandex:"uaYandexWindowsVersion" },
    macos: { safari:"uaSafariMacosVersion", chrome:"uaChromeMacosVersion", firefox:"uaFirefoxMacosVersion", edge:"uaEdgeMacosVersion", opera:"uaOperaMacosVersion" },
    linux: { chrome:"uaChromeLinuxVersion", firefox:"uaFirefoxLinuxVersion", edge:"uaEdgeLinuxVersion", opera:"uaOperaLinuxVersion", headless:"uaChromeLinuxVersion" }
  };
  return ids[platform]?.[browser] || "";
}
function browserUsable(platform, browser) {
  return Boolean(browserVersion(platform, browser));
}
function browserVersion(platform, browser) {
  if (platform === "ios" && browser === "opera") {
    return config.versionMode === "manual" ? String(config.versions["opera:ios"] ?? "").trim() : "";
  }
  if (["android", "ios", "windows", "macos"].includes(platform) && browser === "yandex") {
    const record = state.browserVersionCatalog?.records?.find(item => item.platform === platform && item.browser === "yandex");
    if (config.versionMode === "manual") return String(config.versions[`yandex:${platform}`] ?? "").trim();
    if (config.versionMode === "latest" && record?.status === "verified" && record.productVersion && record.engineVersion) return String(record.productVersion);
    // Yandex has no approved Random-five feed. Unverified records stay unavailable.
    return "";
  }
  if (browser !== "webview" && config.versionMode === "random5") {
    let list = [];
    if (platform === "windows" || platform === "macos" || platform === "linux") {
      list = desktopBrowserEntries(platform, browser).map(entry => entry.uaVersion);
    } else {
      const key = {
        android: { chrome: "chromeAndroid", firefox: "firefoxAndroid", edge: "edgeAndroid", opera: "operaAndroid" },
        ios: { safari: "safariIos", chrome: "chromeIos", firefox: "firefoxIos", edge: "edgeIos" }
      }[platform]?.[browser];
      list = key ? (meta().browserVersions || {})[key] || [] : [];
    }
    if (list.length) return list[Math.floor(rng() * Math.min(5, list.length))];
  }
  const id = browserVersionInputId(platform, browser);
  const versionKey = browser === "headless" ? "chrome" : browser;
  return id ? String(config.versions[`${versionKey}:${platform}`] ?? "").trim() : "";
}

function buildBrowserUa(platform, device, osVersion, browser, versionOverride = null) {
  if (browser === "headless" && platform !== "linux") throw new Error("Headless Chrome is only available for Linux.");
  const version = versionOverride ?? browserVersion(platform, browser);
  if (platform === "android" && browser === "yandex") {
    const record = state.browserVersionCatalog?.records?.find(item => item.platform === "android" && item.browser === "yandex");
    const chromiumVersion = config.versionMode === "manual"
      ? String(config.versions["webview:android"] ?? "").trim()
      : String(record?.engineVersion ?? "").trim();
    if (!chromiumVersion) throw new Error("Yandex Chromium engine version is required.");
    if (!version) throw new Error("Yandex product version is required.");
    const androidModel = device.uaModel || device.id;
    return `Mozilla/5.0 (Linux; arm_64; Android ${osVersion}; ${androidModel}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromiumVersion} YaBrowser/${version} Mobile Safari/537.36`;
  }
  if (platform === "windows" || platform === "macos" || platform === "linux") {
    if (!version) throw new Error(`${BROWSER_LABELS[browser] || browser} ${platform} version is required. Open Advanced options.`);
    const catalogPlatform = platform === "linux" ? "windows" : platform;
    const entry = desktopBrowserEntry(catalogPlatform, browser, version);
    const operaEngineByMajor = { "140":"157.0.0.0", "139":"155.0.0.0", "138":"154.0.0.0", "137":"153.0.0.0", "136":"152.0.0.0" };
    const engineVersion = browser === "opera"
      ? (entry?.engineVersion || operaEngineByMajor[version.split(".")[0]] || "")
      : (entry?.engineVersion || version);
    if (browser === "opera" && !engineVersion) throw new Error("Opera's Chromium engine version is unknown for this manual release; choose one of the five catalog versions.");
    const chromiumPlatform = platform === "windows"
      ? "Windows NT 10.0; Win64; x64"
      : platform === "macos"
        ? "Macintosh; Intel Mac OS X 10_15_7"
        : "X11; Linux x86_64";
    if (browser === "firefox") {
      const linuxPreset = LINUX_OS_PRESETS.find(item => item.id === (config.os.linux || "generic-linux"));
      const firefoxPlatform = platform === "windows" ? "Windows NT 10.0; Win64; x64"
        : platform === "macos" ? "Macintosh; Intel Mac OS X 10.15"
        : linuxPreset?.uaFamily === "Ubuntu" ? "X11; Ubuntu; Linux x86_64" : "X11; Linux x86_64";
      return `Mozilla/5.0 (${firefoxPlatform}; rv:${version}) Gecko/20100101 Firefox/${version}`;
    }
    if (browser === "safari") {
      if (platform !== "macos") throw new Error("Safari is only available for macOS.");
      return `Mozilla/5.0 (${chromiumPlatform}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${version} Safari/605.1.15`;
    }
    if (browser === "yandex") {
      if (platform !== "windows" && platform !== "macos") throw new Error("Yandex is only available for Windows and macOS in this change.");
      const record = state.browserVersionCatalog?.records?.find(item => item.platform === platform && item.browser === "yandex");
      const chromiumVersion = config.versionMode === "manual"
        ? String(config.versions[`chrome:${platform}`] ?? "").trim()
        : String(record?.engineVersion ?? "").trim();
      if (!chromiumVersion) throw new Error("Yandex Chromium engine version is required.");
      if (!version) throw new Error("Yandex product version is required.");
      if (platform === "windows") {
        return `Mozilla/5.0 (${chromiumPlatform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromiumVersion} YaBrowser/${version} Safari/537.36`;
      }
      const selectedOs = desktopOsVersions("macos").find(item => item.version === osVersion);
      const macToken = /^\d+(?:\.\d+){2}$/.test(String(osVersion))
        ? String(osVersion).replace(/\./g, "_")
        : String(selectedOs?.latestVersion || osVersion).replace(/\./g, "_");
      const macPlatform = `Macintosh; Intel Mac OS X ${macToken}`;
      // Yowser is observed in this macOS capture only; it is never a global Yandex suffix.
      return `Mozilla/5.0 (${macPlatform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromiumVersion} YaBrowser/${version} Yowser/2.5 Safari/537.36`;
    }
    const base = `Mozilla/5.0 (${chromiumPlatform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${engineVersion} Safari/537.36`;
    if (browser === "chrome") return base;
    if (browser === "headless") {
      if (platform !== "linux") throw new Error("Headless Chrome is only available for Linux.");
      return base.replace("Chrome/", "HeadlessChrome/");
    }
    if (browser === "edge") return `${base} Edg/${version}`;
    if (browser === "opera") return `${base} OPR/${version}`;
    throw new Error(`Unsupported ${platform} browser: ${browser}`);
  }

  const model = device.uaModel || device.id;
  const build = device.builds?.[osVersion] || device.buildsRecent?.find(x => String(x.version) === String(osVersion))?.build || "";
  const engineVersion = String(config.versions["webview:android"] ?? "").trim();
  if (platform === "android") {
    if (browser === "chrome") {
      const v = version;
      if (!v) throw new Error("Chrome version is required. Enter a version or select a catalog version.");
      return `Mozilla/5.0 (Linux; Android ${osVersion}; ${model}${build ? ` Build/${build}` : ""}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v} Mobile Safari/537.36`;
    }
    if (browser === "webview") {
      if (!engineVersion) throw new Error("Chromium engine version is missing from the database.");
      return `Mozilla/5.0 (Linux; Android ${osVersion}; ${model}${build ? ` Build/${build}` : ""}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/${engineVersion} Mobile Safari/537.36`;
    }
    if (!version) throw new Error(`${BROWSER_LABELS[browser] || browser} Android version is required. Open Advanced options.`);
    if (browser === "firefox") return `Mozilla/5.0 (Android ${osVersion}; Mobile; rv:${version}) Gecko/${version} Firefox/${version}`;
    if (!engineVersion) throw new Error("Chromium engine version is required for Edge and Opera.");
    const base = `Mozilla/5.0 (Linux; Android ${osVersion}; ${model}${build ? ` Build/${build}` : ""}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${engineVersion} Mobile Safari/537.36`;
    if (browser === "edge") return `${base} EdgA/${version}`;
    if (browser === "opera") return `${base} OPR/${version}`;
  }
  const ios = String(osVersion).replace(/\./g, "_");
  const mobileBuild = build || "15E148";
  const head = `Mozilla/5.0 (iPhone; CPU iPhone OS ${ios} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) `;
  if (browser === "opera") {
    const compatibilityVersion = config.versionMode === "manual"
      ? String(config.versions["opera-compat:ios"] ?? "").trim()
      : "";
    if (!version) throw new Error("iPhone Opera OPT version is required.");
    if (!compatibilityVersion) throw new Error("iPhone Opera Version token is required.");
    return `${head}Version/${compatibilityVersion} Mobile/15E148 Safari/604.1 OPT/${version}`;
  }
  if (browser === "yandex") {
    const compatibilityVersion = config.versionMode === "manual"
      ? String(config.versions["yandex-compat:ios"] ?? "").trim()
      : "";
    if (!version) throw new Error("Yandex product version is required.");
    if (!compatibilityVersion) throw new Error("Yandex iOS compatibility Version token is required.");
    return `${head}Version/${compatibilityVersion} YaBrowser/${version} Mobile/15E148 Safari/604.1`;
  }
  if (!version) throw new Error(`${BROWSER_LABELS[browser] || browser} iOS version is required. Open Advanced options.`);
  if (browser === "safari") return `${head}Version/${version} Mobile/${mobileBuild} Safari/604.1`;
  if (browser === "chrome") return `${head}CriOS/${version} Mobile/${mobileBuild} Safari/604.1`;
  if (browser === "firefox") return `${head}FxiOS/${version} Mobile/${mobileBuild} Safari/604.1`;
  if (browser === "edge") {
    const compatibilityVersion = config.versionMode === "manual"
      ? String(config.versions["edge-compat:ios"] ?? "").trim()
      : "";
    if (!compatibilityVersion) throw new Error("iPhone Edge compatibility Version token is required.");
    return `${head}EdgiOS/${version} Version/${compatibilityVersion} Mobile/${mobileBuild} Safari/604.1`;
  }
  throw new Error(`Unsupported ${platform} browser: ${browser}`);
}

function buildVerifiedAppUa(appId, platform, device, osVersion) {
  const row = verifiedTemplates(appId, platform)[0];
  if (!row) throw new Error(`${UA_APP_NAMES[appId] || appId} has no verified ${platform} template.`);
  const context = uaSlotContext(device, osVersion, appId);
  const ua = fillUaTemplate(row.template || "", context, appId, platform);
  return { ua, appVersion: context.appVersion, appBuild: context.appBuild, templateId: row.id || `${appId}-${platform}`, evidence: row.evidence || [] };
}
function chooseOsVersion(device, platform) {
  const select = {value:config.os[platform]};
  const value = select.value;
  const supported = device.osVersions || [];
  if (!supported.length) throw new Error(`${device.model} has no supported OS versions in the catalog.`);
  if (platform === "android" && supported.some(v => !/^\d+(?:\.\d+)*$/.test(String(v)))) throw new Error(`${device.model} has no verified Android UA OS-version token; its source OS label is not an Android version.`);
  if (value === "latest") return numericVersionSort(supported).at(-1);
  if (value === "random") return supported[Math.floor(rng() * supported.length)];
  if (!supported.includes(value)) throw new Error(`${device.model} does not support selected OS ${value}.`);
  return value;
}
const LINUX_OS_PRESETS = [
  { id:"generic-linux", name:"Generic Linux x86_64", version:"x86_64", family:"Linux", uaFamily:"Linux" },
  { id:"ubuntu-24.04", name:"Ubuntu 24.04 LTS", version:"24.04", family:"Ubuntu", uaFamily:"Ubuntu" },
  { id:"debian-13", name:"Debian 13", version:"13", family:"Debian", uaFamily:"Debian" },
  { id:"fedora-43", name:"Fedora 43", version:"43", family:"Fedora", uaFamily:"Fedora" },
  { id:"arch-linux", name:"Arch Linux (rolling)", version:"rolling", family:"Arch Linux", uaFamily:"Arch" }
];
function chooseLinuxOs() {
  const selected = config.os.linux || "generic-linux";
  return LINUX_OS_PRESETS.find(record => record.id === selected) || LINUX_OS_PRESETS[0];
}
function chooseDesktopOs(platform) {
  const select = {value:config.os[platform]};
  const records = desktopOsVersions(platform);
  if (!records.length) throw new Error(`${platform} OS release catalog is unavailable.`);
  const value = select?.value || "latest";
  if (value === "latest") return records[0];
  if (value === "random") return records[Math.floor(rng() * records.length)];
  const selected = records.find(record => record.id === value);
  if (!selected) throw new Error(`Selected ${platform} release is not in the desktop catalog.`);
  return selected;
}

function deviceSchedule(platform, quantity, mode) {
  const all = platformDevices(platform);
  const chosenIds = state.selectedDevices[platform] || [];
  let pool = ["random", "balanced"].includes(mode) ? all : all.filter(d => chosenIds.includes(d.id));
  const osSelect = {value:config.os[platform]};
  const requestedOs = osSelect?.value || "latest";
  if (requestedOs !== "latest" && requestedOs !== "random") {
    if (mode === "custom") {
      const invalid = pool.filter(d => Number(state.customQuantities[d.id] || 0) > 0 && !(d.osVersions || []).includes(requestedOs));
      if (invalid.length) throw new Error(`${invalid.map(d => d.model).join(", ")} do not support OS ${requestedOs}.`);
    } else {
      pool = pool.filter(d => (d.osVersions || []).includes(requestedOs));
    }
  }
  if (!pool.length && quantity) throw new Error(`No eligible ${platform} devices match this selection and OS version.`);
  if (mode === "custom") {
    const custom = [];
    for (const d of pool) {
      const count = Math.max(0, Number(state.customQuantities[d.id]) || 0);
      for (let i=0;i<count;i++) custom.push(d);
    }
    if (custom.length !== quantity) throw new Error(`${platform.toUpperCase()} custom quantities total ${custom.length}; expected ${quantity}.`);
    return custom;
  }
  if (mode === "balanced") return Array.from({length:quantity}, (_,i)=>pool[i % pool.length]);
  return Array.from({length:quantity}, () => pool[Math.floor(rng()*pool.length)]);
}

function generateUaBatch() {
  const qty = config.platforms;
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0);
  if (!total || total > 500) throw new Error("Choose a total between 1 and 500.");
  const mode = config.distribution;
  const locale = localeMeta();
  const dedupe = config.dedupe;
  const output = [], seen = new Set();
  // Source labels mirror the original generator's source semantics; config.versions
  // carries resolved values and must not by itself imply that a value was manually entered.
  const warnings = [];
  let duplicatesBlocked = 0;
  for (const platform of ["android","ios","windows","macos","linux"]) {
    if (!qty[platform]) continue;
    const isDesktop = ["windows","macos","linux"].includes(platform);
    const platformLabel = platform === "android" ? "Android" : platform === "ios" ? "iOS" : platform === "windows" ? "Windows" : platform === "macos" ? "macOS" : "Linux";
    const selectedBrowsers = getSelectedBrowsers(platform);
    const browsers = selectedBrowsers.filter(b => browserUsable(platform, b));
    const skippedBrowsers = selectedBrowsers.filter(b => !browserUsable(platform, b));
    for (const browser of selectedBrowsers) {
      const usable = browsers.includes(browser);
      let source = "unavailable";
      if (usable) {
        if (isDesktop) {
          const selectedVersion = browserVersion(platform, browser);
          source = desktopBrowserEntry(platform, browser, selectedVersion) ? "desktop-catalog" : "manual";
        } else if (platform === "android" && ["chrome", "webview"].includes(browser)) {
          source = config.versionMode === "manual" ? "manual" : "database";
        } else {
          source = "manual";
        }
      }
      versionSources[`${platform}:${browser}`] = source;
    }
    const selectedAppIds = !isDesktop && config.inApp.enabled
      ? state.selectedApps.filter(id => verifiedTemplates(id, platform).length > 0)
      : [];
    if (selectedAppIds.length) versionSources[`${platform}:In-app`] = "verified-template";
    if (!browsers.length && !selectedAppIds.length) {
      if (skippedBrowsers.length) warnings.push(...skippedBrowsers.map(b => `${BROWSER_LABELS[b] || b} ${platformLabel} version is required. Open Advanced options.`));
      else warnings.push(`Choose a compatible ${platformLabel} browser${isDesktop ? "" : " or an in-app app"}.`);
      continue;
    }
    if (skippedBrowsers.length) warnings.push(...skippedBrowsers.map(b => `${BROWSER_LABELS[b] || b} skipped — no version set in Advanced options.`));
    const schedule = isDesktop
      ? Array.from({length: qty[platform]}, () => null)
      : deviceSchedule(platform, qty[platform], mode);
    for (let i=0;i<schedule.length;i++) {
      let device, osVersion, desktopOs = null;
      if (isDesktop) {
        desktopOs = platform === "linux" ? chooseLinuxOs() : chooseDesktopOs(platform);
        osVersion = desktopOs.version;
        device = {
          id: `${platform}-desktop`,
          brand: platform === "windows" ? "Microsoft" : platform === "macos" ? "Apple" : "Linux",
          model: platform === "windows" ? "Windows Desktop" : platform === "macos" ? "Mac Desktop" : "Linux Desktop",
          uaModel: null,
          builds: {}
        };
      } else {
        device = schedule[i];
        osVersion = chooseOsVersion(device, platform);
      }
      const useApp = !isDesktop && selectedAppIds.length && (browsers.length === 0 || (i % (browsers.length + selectedAppIds.length)) >= browsers.length);
      let ua, browser, selectedBrowserVersion = null, appId = null, appVersion = null, appBuild = null, templateId = null, templateEvidence = [], appSource = null;
      if (useApp) {
        appId = selectedAppIds[i % selectedAppIds.length];
        appSource = "verified-app-template";
        const built = buildVerifiedAppUa(appId, platform, device, osVersion);
        ua = built.ua; appVersion = built.appVersion; appBuild = built.appBuild; templateId = built.templateId; templateEvidence = built.evidence; browser = "In-app";
      } else {
        browser = browsers[i % browsers.length];
        selectedBrowserVersion = browserVersion(platform, browser);
        ua = buildBrowserUa(platform, device, osVersion, browser, selectedBrowserVersion);
      }
      if (dedupe && seen.has(ua)) { duplicatesBlocked++; continue; }
      seen.add(ua);
      const buildId = isDesktop ? null : (device.builds?.[osVersion] || device.buildsRecent?.find(x => String(x.version) === String(osVersion))?.build || null);
      const resolvedBrowserVersion = appId ? null : selectedBrowserVersion;
      const desktopBrowser = isDesktop ? desktopBrowserEntry(platform, browser, resolvedBrowserVersion) : null;
      const browserVersionValue = appId ? null : (isDesktop ? (desktopBrowser?.releaseVersion || resolvedBrowserVersion) : (resolvedBrowserVersion || null));
      const versionInputId = browserVersionInputId(platform, browser);
      const platformName = platformLabel;
      const platformNote = platform === "windows"
        ? "Selected Windows release/build is metadata. Standard reduced desktop UAs report Windows NT 10.0 for both Windows 10 and Windows 11."
        : platform === "macos"
          ? "Selected macOS release is metadata. Modern browser UAs use frozen Mac OS X 10_15_7 / 10.15 platform tokens."
          : platform === "ios"
            ? "iOS device identity is retained as metadata; standard iPhone UAs do not expose the exact iPhone model."
            : platform === "linux"
              ? "Linux distribution is retained as metadata. Chromium-family UA tokens use the generic Linux x86_64 platform string."
              : "Generated compatibility UA; this does not alter the real runtime device.";
      output.push({
        id: `nexora-ua-${String(output.length+1).padStart(4,"0")}`,
        platform: platformName,
        deviceId: isDesktop ? null : device.id,
        brand: device.brand,
        deviceModel: device.model,
        modelIdentifier: device.uaModel || null,
        osVersion,
        osReleaseName: desktopOs?.name || null,
        osReleaseId: desktopOs?.id || null,
        osFamily: desktopOs?.family || null,
        osBuild: desktopOs?.latestBuild || desktopOs?.baseBuild || null,
        osSecurityBuild: desktopOs?.latestSecurityBuild || null,
        osBuildChannel: desktopOs?.latestBuildChannel || null,
        buildId,
        browser,
        browserVersion: browserVersionValue,
        browserVersionToken: isDesktop ? resolvedBrowserVersion : null,
        browserVersionSource: versionSources[`${platform}:${browser}`] || "manual",
        appId, appVersion, appBuild, templateId, templateEvidence, userAgent: ua,
        country: locale.country, language: locale.language, acceptLanguage: locale.acceptLanguage,
        catalogDataVersion: meta().dataVersion || null,
        desktopCatalogDate: isDesktop ? state.desktopCatalog?.collectedAt || null : null,
        sourceType: appId ? appSource : "browser-template",
        note: platformNote
      });
    }
  }
  state.duplicatesBlocked = duplicatesBlocked;
  state.uaWarnings = warnings;
  if (!output.length && warnings.length) throw new Error(warnings.join(" "));
  return output;
}

const records=generateUaBatch();return {records,warnings:state.uaWarnings,duplicatesBlocked:state.duplicatesBlocked,versionSources};}
function format(records,kind,meta={}){const lines=records.map(r=>r.userAgent);const q=v=>'"'+String(typeof v==='object'?JSON.stringify(v):v??'').replaceAll('"','""')+'"';if(kind==='json')return JSON.stringify({meta,records},null,2);if(kind==='jsonArray')return JSON.stringify(lines,null,2);if(kind==='quotedComma')return lines.map(q).join(',');if(kind==='csv'){const keys=Object.keys(records[0]||{});return [keys.map(q).join(','),...records.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n');}return lines.join('\n');}const api={defaultConfig,generate,format,browserOptions,platforms};if(typeof module==='object')module.exports=api;else root.NexoraEngine=api;})(globalThis);