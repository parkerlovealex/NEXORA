"use strict";

/* NEXORA UA Workbench. */
const API_BASE = String(window.NEXORA_CONFIG?.apiBase || "").replace(/\/$/, "");
const GENERATION_FIXTURE_OVERLAY_SHA256 = "0fa16b6522f4d25a8669c70bd1a0791b717c1a6de78aa92fe35ec58993331364";
const GENERATION_FIXTURE_OVERLAY_COUNT = 638;
const state = {
  data: null, devices: [], desktopCatalog: null, desktopCatalogError: "", browserVersionCatalog: null, browserVersionCatalogError: "", apiOnline: false, apiError: "",
  researchInventory: null, researchStatus: null, researchActivationRecords: [], researchActivationError: "", researchCollect382Records: [], researchCollect382Error: "", catalogLoading: true,
  fixtureOverlayError: "", fixtureOverlayStats: { added: 0, held: 0, enabled: false }, expectedFixtureCount: 59, researchDedupStats: { activationRemoved: 0, collectRemoved: 0 },
  dataset: [], uaTemplates: null, uaTemplateError: "",
  uaResults: [], modeResults: { browser: null, social: null }, resultsDisplayMode: "browser", _resultsMode: null, uaWarnings: [], selectedDevices: { android: [], ios: [] }, customQuantities: {}, appSelection: { android: [], ios: [] }, platformMode: "android", appMode: false, genMode: "browser", drawerOs: "android", focusedApp: "facebook", appVersionSettings: { android: { mode: "latest", picks: {} }, ios: { mode: "latest", picks: {} } }, resultFilter: "all", showAllResults: false, duplicatesBlocked: 0,
  deviceTab: "android", completedSteps: []
};
let uaFlowStep = "target";
let uaExperience = "desktop";
const UA_FLOW_STEPS = [
  { id: "target", title: "Choose your target" },
  { id: "coverage", title: "Choose device coverage" },
  { id: "browsers", title: "Choose browsers and apps" },
  { id: "options", title: "Set versions and locale" },
  { id: "results", title: "Review your results" }
];
const $ = (id) => document.getElementById(id);
const setText = (id, value) => { const el = $(id); if (el) el.textContent = value; };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const BRAND_ICON_MAP = {
  android:["android","3DDC84"], apple:["apple","FFFFFF"], windows:["windows11","FFFFFF"], microsoft:["microsoft","FFFFFF"],
  chrome:["googlechrome","4285F4"], webview:["webview","FFFFFF"], yandex:["yandex","FFFFFF"], headless:["headless-chrome","FFFFFF"],
  safari:["safari","0A84FF"], firefox:["firefoxbrowser","FF7139"],
  edge:["microsoftedge","0A84FF"], opera:["opera","FF1B2D"],
  brave:["brave","FB542B"], vivaldi:["vivaldi","EF3939"],
  duckduckgo:["duckduckgo","DE5833"], samsunginternet:["samsunginternet","1428A0"],
  torbrowser:["torbrowser","7D4698"],
  facebook:["facebook","0866FF"], fb_lite:["facebook","0866FF"],
  instagram:["instagram","E4405F"], tiktok:["tiktok","FFFFFF"], x:["x","FFFFFF"],
  threads:["threads","FFFFFF"], linkedin:["linkedin","0A66C2"], pinterest:["pinterest","E60023"],
  reddit:["reddit","FF4500"], snapchat:["snapchat","FFFC00"], weibo:["sinaweibo","E6162D"],
  telegram:["telegram","26A5E4"], messenger:["messenger","0866FF"], whatsapp:["whatsapp","25D366"],
  wechat:["wechat","07C160"], line:["line","06C755"], kik:["kik","82BC23"],
  discord:["discord","5865F2"], viber:["viber","7360F2"],
  google:["googlepixel","4285F4"], googlepixel:["googlepixel","4285F4"], samsung:["samsung","1428A0"],
  xiaomi:["xiaomi","FF6900"], redmi:["xiaomi","FF6900"], poco:["xiaomi","FF6900"],
  motorola:["motorola","E60000"], oneplus:["oneplus","F5010C"], oppo:["oppo","00A862"],
  vivo:["vivo","415FFF"], realme:["realme","F9C700"], nothing:["nothing","FFFFFF"],
  infinix:["infinix","00B6A5"], tecno:["tecno","00A3E0"], linux:["linux","FCC624"],
  honor:["honor","FFFFFF"], huawei:["huawei","FF0000"], sony:["sony","FFFFFF"], asus:["asus","00539B"],
  macos:["finder","FFFFFF"], osx:["finder","FFFFFF"], ios:["apple","FFFFFF"], iphone:["apple","FFFFFF"], ipad:["apple","FFFFFF"],
  ubuntu:["ubuntu","E95420"], debian:["debian","A81D33"], fedora:["fedora","51A2DA"], archlinux:["archlinux","1793D1"]
};
const BRAND_ALIASES = {
  "google pixel":"googlepixel", "pixel":"googlepixel", "samsung":"samsung", "apple":"apple", "iphone":"apple", "ipad":"apple", "xiaomi":"xiaomi",
  "mac os":"macos", "macos":"macos", "mac os x":"macos", "ubuntu linux":"ubuntu", "debian linux":"debian", "fedora linux":"fedora", "arch linux":"archlinux",
  "redmi":"xiaomi", "poco":"xiaomi", "motorola":"motorola", "oneplus":"oneplus",
  "oppo":"oppo", "vivo":"vivo", "iqoo":"vivo", "realme":"realme", "nothing":"nothing",
  "infinix":"infinix", "tecno":"tecno", "honor":"honor", "huawei":"huawei", "sony":"sony", "asus":"asus", "hmd":"googlepixel"
};
function brandKey(value) {
  const key = String(value || "").toLowerCase();
  return BRAND_ALIASES[key] || key.replace(/[^a-z0-9_]/g, "");
}
const LOCAL_ICONS = { "webview": "./icons/webview.png", "yandex": "./icons/yandex.png", "headless-chrome": "./icons/headless-chrome.svg", android: "./icons/android.svg", apple: "./icons/apple.svg", archlinux: "./icons/archlinux.svg", asus: "./icons/asus.svg", brave: "./icons/brave.svg", debian: "./icons/debian.svg", discord: "./icons/discord.svg", duckduckgo: "./icons/duckduckgo.svg", facebook: "./icons/facebook.svg", fedora: "./icons/fedora.svg", firefoxbrowser: "./icons/firefoxbrowser.svg", finder: "./icons/finder.svg", googlechrome: "./icons/googlechrome.svg", googlepixel: "./icons/googlepixel.svg", honor: "./icons/honor.svg", huawei: "./icons/huawei.svg", instagram: "./icons/instagram.svg", kik: "./icons/kik.svg", line: "./icons/line.svg", linkedin: "./icons/linkedin.svg", linux: "./icons/linux.svg", messenger: "./icons/messenger.svg", whatsapp: "./icons/whatsapp.svg", microsoftedge: "./icons/microsoftedge.svg", motorola: "./icons/motorola.svg", oneplus: "./icons/oneplus.svg", oppo: "./icons/oppo.svg", opera: "./icons/opera.svg", nothing: "./icons/nothing.svg", realme: "./icons/realme.svg", pinterest: "./icons/pinterest.svg", reddit: "./icons/reddit.svg", safari: "./icons/safari.svg", samsung: "./icons/samsung.svg", samsunginternet: "./icons/samsunginternet.svg", snapchat: "./icons/snapchat.svg", sinaweibo: "./icons/sinaweibo.svg", sony: "./icons/sony.svg", telegram: "./icons/telegram.svg", threads: "./icons/threads.svg", tiktok: "./icons/tiktok.svg", torbrowser: "./icons/torbrowser.svg", ubuntu: "./icons/ubuntu.svg", vivaldi: "./icons/vivaldi.svg", viber: "./icons/viber.svg", vivo: "./icons/vivo.svg", wechat: "./icons/wechat.svg", windows11: "./icons/windows11.svg", x: "./icons/x.svg", xiaomi: "./icons/xiaomi.svg" };
const KARN_THEME_ICONS = {
  "webview": { light: "./icons/webview.png", dark: "./icons/webview-dark.png" },
  "yandex": { light: "./icons/yandex.png", dark: "./icons/yandex-dark.png" }
};
function syncKarnIconTheme() {
  const light = document.body?.classList.contains("theme-light");
  document.querySelectorAll("img[data-karn-icon]").forEach(img => {
    const next = light ? img.dataset.karnLightSrc : img.dataset.karnDarkSrc;
    if (next && img.getAttribute("src") !== next) img.setAttribute("src", next);
  });
}
function brandLogo(name, label, extraClass = "") {
  const key = String(name || "").toLowerCase();
  const brand = BRAND_ICON_MAP[key] || BRAND_ICON_MAP[brandKey(label)] || null;
  const fallback = String(label || name || "N").trim().slice(0,1).toUpperCase();
  if (!brand) return `<span class="brand-logo ${extraClass}"><span>${esc(fallback)}</span></span>`;
  const karnIcon = KARN_THEME_ICONS[brand[0]];
  const lightSrc = karnIcon?.light || "";
  const darkSrc = karnIcon?.dark || "";
  const src = karnIcon
    ? (document.body?.classList.contains("theme-light") ? lightSrc : darkSrc)
    : (LOCAL_ICONS[brand[0]] || `https://cdn.simpleicons.org/${brand[0]}/${brand[1]}`);
  const themeAttrs = karnIcon
    ? ` data-karn-icon="${brand[0]}" data-karn-light-src="${lightSrc}" data-karn-dark-src="${darkSrc}"`
    : "";
  return `<span class="brand-logo brand-${brand[0]} ${extraClass}"><img src="${src}"${themeAttrs} alt="" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="logo-fallback" hidden>${esc(fallback)}</span></span>`;
}
const UA_CANDIDATE_FORMATS = {
  facebook: {
    android: "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/{appVersion};IABMV/1;]",
    ios: "Mozilla/5.0 (iPhone; CPU iPhone OS {iosVersion} like Mac OS X) AppleWebKit/{webkitVersion} (KHTML, like Gecko) Mobile/{iosBuild} Safari/604.1 [FBAN/FBIOS;FBAV/{appVersion};FBBV/{appBuild};FBDV/{deviceModel};FBMD/iPhone;FBSN/iOS;FBSV/{iosVersion};FBSS/{scale};FBID/phone;FBLC/{locale};FBOP/5;FBRV/{runtimeVersion};IABMV/1]"
  },
  whatsapp: {
    androidObserved: "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 WA4A/{appVersion}"
  },
  instagram: {
    androidSamsung: "Mozilla/5.0 (Linux; {androidFull}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 Instagram {appVersion} Android ({sdkVersion}/{osVersion}; {density}; {resolution}; {brand}; {model}; {codename}; {chipset}; {locale}; {appBuildId}; IABMV/1)",
    androidMotorola: "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 Instagram {appVersion} Android ({sdkVersion}/{osVersion}; {density}; {resolution}; motorola; {model}; {chipset}; {locale}; {appBuildId}; IABMV/1)",
    ios: "Mozilla/5.0 (iPhone; CPU iPhone OS {iosVersion} like Mac OS X) AppleWebKit/{webkitVersion} (KHTML, like Gecko) Mobile/{iosBuild} Instagram {appVersion} ({deviceModel}; iOS {iosVersion}; {locale}; scale={scale}; {resolution}; IABMV/1 {appBuildId})"
  }
};
const UA_COLLECTED_FORMATS = {
 "messenger": {
  "androidNative": "Dalvik/2.1.0 (Linux; U; Android {osVersion}; {model} Build/{buildId}) [FBAN/Orca-Android;FBAV/{appVersion};FBPN/com.facebook.orca;FBLC/{locale};FBBV/{appBuild};FBCR/{carrier};FBMF/{manufacturer};FBBD/{brand};FBDV/{deviceModel};FBSV/{osVersion};FBCA/{abi};FBDM/{densityWidthHeight};FB_FW/1;] FBBK/1",
  "androidWebview": "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/{appVersion};]",
  "androidWebviewLegacy": "Mozilla/5.0 (Linux; U; Android 4.3; es-us; SM-G710 Build/JLS36C) AppleWebKit/534.30 (KHTML, like Gecko) Version/4.0 Mobile Safari/534.30 [FB_IAB/Orca-Android;FBAV/229.1.0.17.118;]/FB_MEXT_IAB",
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/{appVersion};FBBV/600000000;FBDV/iPhone16,2;FBMD/iPhone;FBSN/iOS;FBSV/18.2;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]",
  "desktop": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_12_6 like [FBAN/MessengerForiOS;FBDV/iPad4,1]; MacBookPro7,1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Safari/605.1.15"
 },
 "facebook": {
  "androidCollected": "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/{appVersion};]",
  "iosCollected": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/{appVersion};FBBV/600000000;FBDV/iPhone16,2;FBMD/iPhone;FBSN/iOS;FBSV/18.2;FBSS/3;FBID/phone;FBLC/en_US;FBOP/5]"
 },
 "fb_lite": {
  "android": "Mozilla/5.0 (Linux; Android 7.1.1; CPH1801 Build/NMF26F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/90.0.6045.193 Mobile Safari/537.36[FBAN/EMA;FBLC/id_ID;FBAV/500.0.0.8.103;FBCX/modulariab;]Android"
 },
 "tiktok": {
  "androidMusicalLy": "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 musical_ly_{appBuild} AppName/musical_ly ByteLocale/{locale}",
  "androidTrillFull": "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 trill_{appBuild} JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/{appVersion} ByteLocale/en ByteFullLocale/en Region/US BytedanceWebview/d8a21c6",
  "androidTrillDevice": "Mozilla/5.0 (Linux; Android 8.1.0; Pixel C Build/OPM8.190605.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/88.0.4324.152 Safari/537.36 trill_2021805060 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly app_version/18.5.6 ByteLocale/en-US ByteFullLocale/en-US Region/US",
  "androidTrillShort": "Mozilla/5.0 (Linux; Android 16; SM-A155F Build/BP2A.250605.031.A3; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/122.0.6225.0 Mobile Safari/537.36 trill_460403 AppName/trill ByteLocale/en",
  "androidTiktok": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/47.4.2 Mobile Safari/537.36 TikTok/39.2.3",
  "iosMusicalLyFull": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Musical_ly/33.0.0 JsSdk/1.0 NetType/WIFI Channel/App_Store_BundleId/com.zhiliaoapp.musically Language/zh-Hans-CN ByteLocale/zh_CN#0.0.0.0",
  "iosTrill": "Mozilla/5.0 (iPhone; CPU iPhone OS {iosVersion} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 trill_2021805060 JsSdk/1.0 NetType/WIFI Channel/AppStore AppName/musical_ly app_version/18.5.6 ByteLocale/en-US ByteFullLocale/en-US Region/US",
  "iosMusicalLyShort": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_38.0.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US",
  "iosMusicalLy": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_{appVersion} JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/en Region/US isDarkMode/0 WKWebView/1 BytedanceWebview/d8a21c6"
 },
 "x": {
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone/10.62",
  "android": "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Twitter for Android/10.61.0-release.0"
 },
 "snapchat": {
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Snapchat/13.20.0.36 (like Safari/604.1)",
  "android": "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Snapchat/13.19.0.44 (like Chrome/120.0.0.0 Mobile Safari/537.36)"
 },
 "telegram": {
  "androidWebview": "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.6998.135 Mobile Safari/537.36 Telegram-Android/11.9.0 (Samsung SM-A155M; Android 14; SDK 34; AVERAGE)",
  "androidStripped": "Mozilla/5.0 (Linux; Android 10; K) Telegram-Android/11.7.3 (Samsung SM-A750F; Android 10; SDK 29; LOW)",
  "ios": "Telegram/34474 CFNetwork/3860.700.1 Darwin/25.6.0"
 },
 "threads": {
  "android": "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 Barcelona {appVersion} Android ({sdkVersion}/{osVersion}; {density}dpi; {resolution}; {brand}; {model}; {codename}; {chipset}; {locale}; {installId})",
  "iosWebview": "Mozilla/5.0 (iPhone; CPU iPhone OS 26_6_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23G83 Barcelona 449.0.0.31.70 (iPhone15,3; iOS 26_6_1; en_US; en; scale=3.00; 1290x2796; IABMV/1; 1077561780)",
  "iosNative": "Barcelona 413.1.0.23.79 (iPhone12,5; iOS 26_6; en_GB; en-GB; scale=3.00; 1125x2436; 865807478) AppleWebKit/420+"
 },
 "discord": {
  "desktop": "Mozilla/5.0 ({osPlatform}) AppleWebKit/537.36 (KHTML, like Gecko) discord/{appVersion} Chrome/{chromeVersion} Electron/{electronVersion} Safari/537.36",
  "desktopClassic": "Mozilla/5.0 ({osPlatform}) AppleWebKit/537.36 (KHTML, like Gecko) Discord/0.0.75 Chrome/120.0.0.0 Electron/28.0.0 Safari/537.36",
  "android": "Mozilla/5.0 (Linux; Android 12; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/109.0.5414.86 mobile Discord/150.0"
 },
 "reddit": {
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Reddit/Version 2024.42.0/Build 1892000",
  "iosWebview": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  "iosIpadWebview": "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  "android": "Mozilla/5.0 (Linux; Android 13; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Reddit/Version 2024.42.0",
  "androidWebview": "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.135 Mobile Safari/537.36"
 },
 "linkedin": {
  "iosWebview": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/{appVersion}",
  "iosNative": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) LinkedIn/9.0 Mobile/15E148 Safari/604.1",
  "android": "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 [LinkedInApp]/{appVersion}",
  "desktop": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.32.3870"
 },
 "line": {
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS {iosVersion} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/{appVersion}",
  "iosNative": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) LINE/13.0 Mobile/15E148 Safari/604.1",
  "android": "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 Line/{appVersion}/IAB",
  "androidStripped": "Mozilla/5.0 (Linux;) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/153.0.8010.36 Mobile Safari/537.36 Line/26.15.1/IAB"
 },
 "viber": {
  "desktop": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{chromeVersion} Safari/537.36 OPR/{operaVersion} (Edition Viber)",
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Viber/20.0 Mobile/15E148 Safari/604.1",
  "iosModelToken": "Mozilla/5.0 (iPhone; CPU iPhone OS 26_2_1 like Mac OS X) AppleWebKit/604.3.5 (KHTML, like Gecko) Mobile/iPhone13,1 Viber/27.5.0.4",
  "iosNative": "Viber/28.0.2.6 CFNetwork/3860.300.31 Darwin/25.2.0",
  "android": "Mozilla/5.0 (Linux; Android 9; Redmi 7A Build/PKQ1.190319.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/76.0.3809.132 Mobile Safari/537.36 Viber/12.8.0.19"
 },
 "wechat": {
  "ios": "Mozilla/5.0 (iPhone; CPU iPhone OS {iosVersion} like Mac OS X) AppleWebKit/{webkitVersion} (KHTML, like Gecko) Mobile/{iosBuild} MicroMessenger/{appVersion}({appBuildHex}) NetType/{netType} Language/{locale}",
  "androidXweb": "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 XWEB/{xwebVersion} MMWEBSDK/{mmwebSdkVersion} MMWEBID/{mmwebId} REV/{revHash} MicroMessenger/{appVersion}({appBuildHex}) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64",
  "androidMmwebid": "Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/107.0.5304.107 Mobile Safari/537.36 MMWEBID/1234 MicroMessenger/{appVersion}(0x28000037) WeChat/arm64 Weixin NetType/WIFI Language/en ABI/arm64",
  "androidLegacy": "Mozilla/5.0 (Linux; Android 7.1.1; OPPO R11st Build/NMF26X; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/57.0.2987.132 MQQBrowser/6.2 TBS/044109 Mobile Safari/537.36 MicroMessenger/6.6.6.1300(0x26060638) NetType/4G Language/zh_CN"
 },
 "kik": {
  "androidNative": "Kik/17.8.3.33653 (Android 12) Dalvik/2.1.0 (Linux; U; Android 12; Sparx Neo 5 Plus Build/SP1A.210812.016)",
  "androidWebview": "Kik/{appVersion} (Android {osVersion}) Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36",
  "androidWebviewLegacy": "Kik/{appVersion} (Android {osVersion}) Mozilla/5.0 (Linux; U; Android {osVersion}; en-us; {model} Build/{buildId}) AppleWebKit/534.30 (KHTML, like Gecko) Version/4.0 Mobile Safari/534.30",
  "androidWebviewLegacy533": "Kik/8.7.0.1643 (Android 2.3.4) Mozilla/5.0 (Linux; U; Android 2.3.4; en-us; LG-LG855 Build/GRJ22) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1"
 }
};
for (const [id, forms] of Object.entries(UA_COLLECTED_FORMATS)) {
  UA_CANDIDATE_FORMATS[id] = { ...(UA_CANDIDATE_FORMATS[id] || {}), ...forms };
}
const UA_CANDIDATE_KIND = { facebook: "SCRIPT CANDIDATE", instagram: "SCRIPT CANDIDATE" };
function candidateKind(id) { return UA_CANDIDATE_KIND[id] || "COLLECTED CANDIDATE"; }
function candidateFormLabel(key) {
  const exact = { androidSamsung: "Android · Samsung script", androidMotorola: "Android · Motorola script", androidCollected: "Android · Collected", iosCollected: "iOS · Collected", androidNative: "Android · Native app", androidWebview: "Android · In-app WebView", androidWebviewLegacy: "Android · In-app WebView (legacy)", iosNative: "iOS · Native app", iosWebview: "iOS · In-app WebView", desktop: "Desktop", desktopClassic: "Desktop · Classic" };
  if (exact[key]) return exact[key];
  if (key.startsWith("android")) return "Android";
  if (key.startsWith("ios")) return "iOS";
  return key;
}

// Gate 8 activation overlay: metadata is bound to the signed 1,000-device research inventory.
const RESEARCH_ACTIVATION_SHA256 = "701e70f181c2899c6c764bfce0bc95491ea136c422ac304947b4feb48b947b14";
async function loadResearchActivation(research) {
  if (!research || !Array.isArray(research.records)) return [];
  const response = await fetch("./research/activation-632.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Research activation overlay unavailable (HTTP ${response.status}).`);
  const raw = await response.arrayBuffer();
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))]
    .map(x => x.toString(16).padStart(2, "0")).join("");
  if (digest !== RESEARCH_ACTIVATION_SHA256) throw new Error("Research activation overlay checksum mismatch.");
  const overlay = JSON.parse(new TextDecoder().decode(raw));
  if (overlay.schemaVersion !== "nexora-activation-overlay/1" || overlay.recordCount !== 632 ||
      !Array.isArray(overlay.records) || overlay.records.length !== 632) throw new Error("Research activation overlay schema/count mismatch.");
  const signed = new Map(research.records.map(r => [r.id, r]));
  const seen = new Set();
  return overlay.records.map(item => {
    if (!item || typeof item.id !== "string" || seen.has(item.id)) throw new Error("Duplicate or invalid activation device ID.");
    seen.add(item.id);
    const base = signed.get(item.id);
    if (!base || base.brand !== item.brand || base.model !== item.model ||
        (base.platform === "ios" ? "ios" : "android") !== item.platform) throw new Error(`Activation record is not bound to signed research identity: ${item.id}.`);
    if (!["A","B1","B2","B3","C"].includes(item.grade)) throw new Error(`Unknown provenance grade for ${item.id}.`);
    if (item.selectable && (item.grade !== "B2" || item.status !== "candidate" || !item.fullUa || item.conflictUnresolved)) throw new Error(`Unauthorized candidate state: ${item.id}.`);
    if (item.grade === "B1" || item.grade === "A") {
      if (item.selectable || item.status !== "verified-review") throw new Error(`Verified-review record cannot generate before approval: ${item.id}.`);
    }
    if (["B3","C"].includes(item.grade) && item.selectable) throw new Error(`Insufficient provenance cannot be selectable: ${item.id}.`);
    const rawUa = item.fullUa || "";
    const androidMatch = rawUa.match(/Android\s+([0-9.]+)/i);
    const iosMatch = rawUa.match(/(?:CPU (?:iPhone )?OS|iPhone OS)\s+([0-9_]+)/i);
    const observedOs = androidMatch ? androidMatch[1] : iosMatch ? iosMatch[1].replace(/_/g, ".") : null;
    return {
      ...base, id: item.id, brand: item.brand, model: item.model,
      uaModel: item.uaModelToken || base.uaModel || null,
      platform: item.platform === "ios" ? "ios_emulation" : "android",
      markets: base.markets ?? null, osVersions: observedOs ? [observedOs] : (base.osVersions || []),
      builds: {}, _nexoraResearch: item
    };
  });
}
// Collect382 is a separate, manifest-bound research layer. It never mutates the signed 632 layer or fixtures.
const COLLECT382_OVERLAY_SHA256 = "0ee6393ba7371558eb4cd211941c659e25eadfec0c59c9fff4801da8af9286cf";
function mapCollect382Overlay(overlay) {
  if (!overlay || overlay.schemaVersion !== "nexora-collect382-overlay/1" || overlay.recordCount !== 312 || !Array.isArray(overlay.records) || overlay.records.length !== 312) {
    throw new Error("Collect382 overlay schema/count mismatch.");
  }
  const expected = { total: 312, b2Candidate: 50, b1ReviewOnly: 1, dResearchOnly: 257, heldB2: 4, quarantineExcluded: 70 };
  for (const [key, value] of Object.entries(expected)) if (overlay.counts?.[key] !== value) throw new Error(`Collect382 overlay count mismatch: ${key}.`);
  const seenIds = new Set(), seenCanonical = new Set();
  const counts = { b2Candidate: 0, b1ReviewOnly: 0, dResearchOnly: 0, heldB2: 0 };
  return overlay.records.map(item => {
    if (!item || typeof item.id !== "string" || !item.id.startsWith("collect382-") || seenIds.has(item.id)) throw new Error("Duplicate or invalid Collect382 manifest ID.");
    if (typeof item.canonicalId !== "string" || !item.canonicalId || seenCanonical.has(item.canonicalId)) throw new Error(`Duplicate or invalid Collect382 canonical ID: ${item.canonicalId || "missing"}.`);
    seenIds.add(item.id); seenCanonical.add(item.canonicalId);
    if (item.platform !== "android" || item.manifestId !== item.id.slice("collect382-".length)) throw new Error(`Invalid Collect382 source identity: ${item.id}.`);
    if (item.selectable) {
      if (item.grade !== "B2" || item.status !== "candidate" || item.normalizedStatus !== "confirmed" || !item.fullUa || item.fullUa !== item.sourceObservedUa || !item.sourceUrl || item.fullUa.includes("...") || item.fullUa.includes("…")) throw new Error(`Unauthorized Collect382 B2 candidate: ${item.id}.`);
      counts.b2Candidate++;
    } else if (item.grade === "B1") {
      if (item.status !== "verified-review" || item.fullUa !== null) throw new Error(`B1 must remain review-only: ${item.id}.`);
      counts.b1ReviewOnly++;
    } else if (item.grade === "D") {
      if (item.status !== "research-only" || item.fullUa !== null) throw new Error(`D must remain research-only: ${item.id}.`);
      counts.dResearchOnly++;
    } else if (item.grade === "B2") {
      if (item.status !== "held" || item.fullUa !== null) throw new Error(`Held B2 must remain disabled: ${item.id}.`);
      counts.heldB2++;
    } else throw new Error(`Unexpected Collect382 grade/status: ${item.id}.`);
    const rawUa = item.fullUa || item.sourceObservedUa || "";
    const androidMatch = rawUa.match(/Android\s+([0-9.]+)/i);
    const observedOs = androidMatch ? androidMatch[1] : null;
    return {
      id: item.id, brand: item.brand, model: item.model, uaModel: item.uaModelToken || null,
      platform: "android", markets: null, osVersions: observedOs ? [observedOs] : [], builds: {},
      _nexoraResearch: {
        layer: "collect382", brand: item.brand, manifestId: item.manifestId, canonicalId: item.canonicalId,
        grade: item.grade, status: item.status, selectable: item.selectable, fullUa: item.fullUa,
        sourceUrl: item.sourceUrl, sourceBatch: item.sourceBatch, conflictUnresolved: false, reason: item.reason
      }
    };
  }).map(record => record);
}
async function loadCollect382Overlay() {
  if (window.NEXORA_CONFIG?.researchCatalogEnabled !== true || window.NEXORA_CONFIG?.collect382ResearchEnabled === false) return [];
  const response = await fetch("./research/activation-312.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Collect382 overlay unavailable (HTTP ${response.status}).`);
  const raw = await response.arrayBuffer();
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))].map(x => x.toString(16).padStart(2, "0")).join("");
  if (digest !== COLLECT382_OVERLAY_SHA256) throw new Error("Collect382 overlay checksum mismatch.");
  return mapCollect382Overlay(JSON.parse(new TextDecoder().decode(raw)));
}
// The signed research inventory is not a source of UA fixture fields.
// Generation fixtures are a separate, checksum-pinned extension. The signed 59-row
// baseline remains untouched so the existing research manifest trust chain stays valid.
function normalizedDeviceIdentityPart(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function deviceModelIdentity(record) {
  const brand = normalizedDeviceIdentityPart(record?.brand);
  const model = normalizedDeviceIdentityPart(record?.uaModel || record?._nexoraResearch?.uaModelToken);
  return brand && model ? `${brand}|${model}` : "";
}
async function loadGenerationFixtureOverlay(baseFixtures) {
  if (window.NEXORA_CONFIG?.generationFixtureOverlayEnabled === false) {
    return { android: [], ios_emulation: [], count: 0, held: 0, enabled: false };
  }
  const response = await fetch("./generation-fixtures-638.json", { cache: "no-store" });
  if (!response.ok) throw new Error(`Generation fixture overlay unavailable (HTTP ${response.status}).`);
  const raw = await response.arrayBuffer();
  if (raw.byteLength > 2 * 1024 * 1024) throw new Error("Generation fixture overlay exceeds the 2 MiB size limit.");
  const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", raw))]
    .map(x => x.toString(16).padStart(2, "0")).join("");
  if (digest !== GENERATION_FIXTURE_OVERLAY_SHA256) throw new Error("Generation fixture overlay checksum mismatch.");
  const overlay = JSON.parse(new TextDecoder().decode(raw));
  if (!overlay || overlay.schemaVersion !== "nexora-generation-fixtures/1" ||
      overlay.sourcePackSha256 !== "b7e4023bd6256a431e77b95c6f547c63196d56cece42e25a6420ee82b3163e42" ||
      overlay.recordCount !== GENERATION_FIXTURE_OVERLAY_COUNT ||
      !Array.isArray(overlay.records) || overlay.records.length !== GENERATION_FIXTURE_OVERLAY_COUNT) {
    throw new Error("Generation fixture overlay schema/count/source mismatch.");
  }
  if (overlay.counts?.android !== 626 || overlay.counts?.ios !== 12 ||
      overlay.counts?.generationReady !== 638 || overlay.counts?.osTokenHold !== 0) {
    throw new Error("Generation fixture overlay platform/readiness counts mismatch.");
  }
  const seenIds = new Set();
  const seenModels = new Set();
  for (const record of [...(baseFixtures.android || []), ...(baseFixtures.ios_emulation || [])]) {
    seenIds.add(normalizedDeviceIdentityPart(record.id));
    const key = deviceModelIdentity(record);
    if (key) seenModels.add(key);
  }
  const android = [], ios_emulation = [];
  let held = 0;
  for (const record of overlay.records) {
    if (!record || typeof record.id !== "string" || !record.id.trim() ||
        typeof record.brand !== "string" || !record.brand.trim() ||
        typeof record.model !== "string" || !record.model.trim() ||
        typeof record.uaModel !== "string" || !record.uaModel.trim() ||
        record.fixtureReady !== true || !Array.isArray(record.osVersions) || !record.osVersions.length ||
        !record.builds || typeof record.builds !== "object" || Array.isArray(record.builds) ||
        !Array.isArray(record.buildsRecent) || record.buildsRecent.length < 1 || record.buildsRecent.length > 5 ||
        !record.buildsRecent.every(item => item && typeof item.build === "string" && item.build.trim())) {
      throw new Error(`Invalid or incomplete generation fixture record: ${record?.id || "unknown"}.`);
    }
    const idKey = normalizedDeviceIdentityPart(record.id);
    const modelKey = deviceModelIdentity(record);
    if (seenIds.has(idKey) || (modelKey && seenModels.has(modelKey))) {
      throw new Error(`Duplicate generation fixture identity: ${record.id}.`);
    }
    seenIds.add(idKey);
    if (modelKey) seenModels.add(modelKey);
    if (record.platform === "ios") {
      if (record.brand !== "Apple" || !record.osVersions.every(v => /^\d+(?:\.\d+)*$/.test(String(v)))) {
        throw new Error(`Invalid iOS fixture OS token: ${record.id}.`);
      }
      ios_emulation.push(record);
    } else if (record.platform === "android") {
      const numericOs = record.osVersions.every(v => /^\d+(?:\.\d+)*$/.test(String(v)));
      if (!numericOs && !record.generationBlockReason) {
        throw new Error(`Android fixture has an unverified OS token without a hold: ${record.id}.`);
      }
      if (record.generationBlockReason) held++;
      android.push(record);
    } else {
      throw new Error(`Unknown generation fixture platform: ${record.id}.`);
    }
  }
  if (android.length !== 626 || ios_emulation.length !== 12 || held !== 0) {
    throw new Error("Generation fixture overlay platform reconciliation failed.");
  }
  return { android, ios_emulation, count: android.length + ios_emulation.length, held, enabled: true };
}
function filterResearchDuplicates(records, priorRecords) {
  const seenIds = new Set();
  const seenModels = new Set();
  for (const record of priorRecords || []) {
    const id = normalizedDeviceIdentityPart(record?.id);
    if (id) seenIds.add(id);
    const key = deviceModelIdentity(record);
    if (key) seenModels.add(key);
  }
  const kept = [];
  for (const record of records || []) {
    const id = normalizedDeviceIdentityPart(record?.id);
    const key = deviceModelIdentity(record);
    if ((id && seenIds.has(id)) || (key && seenModels.has(key))) continue;
    kept.push(record);
    if (id) seenIds.add(id);
    if (key) seenModels.add(key);
  }
  return kept;
}
async function loadData() {
  state.catalogLoading = true;
  state.researchInventory = null;
  state.researchStatus = null;
  state.researchCollect382Records = [];
  state.researchCollect382Error = "";
  setText("uaDeviceMeta", "Checking catalog…");
  setText("uaResearchStatus", "Checking catalog…");
  setText("uaStudioStatus", "CHECKING…");
  setText("topStatusText", "CHECKING…");
  $("generateButton")?.setAttribute("disabled", "");
  const loaded = await window.NexoraCatalogGate.load({
    apiBase: API_BASE,
    researchEnabled: window.NEXORA_CONFIG?.researchCatalogEnabled === true
  });
  state.data = loaded.fixtures;
  state.apiOnline = loaded.apiOnline;
  state.apiError = loaded.apiError;
  state.fixtureOverlayError = "";
  state.fixtureOverlayStats = { added: 0, held: 0, enabled: false };
  try {
    const fixtureOverlay = await loadGenerationFixtureOverlay(loaded.fixtures);
    state.data.android.push(...fixtureOverlay.android);
    state.data.ios_emulation.push(...fixtureOverlay.ios_emulation);
    state.fixtureOverlayStats = { added: fixtureOverlay.count, held: fixtureOverlay.held, enabled: fixtureOverlay.enabled };
  } catch (fixtureOverlayError) {
    state.fixtureOverlayError = fixtureOverlayError?.message || "Generation fixture overlay rejected.";
  }
  state.expectedFixtureCount = state.data.android.length + state.data.ios_emulation.length;
  const fixtureRecords = [...state.data.android, ...state.data.ios_emulation];
  state.researchInventory = loaded.research;
  state.researchActivationError = "";
  state.researchDedupStats = { activationRemoved: 0, collectRemoved: 0 };
  // Research deduplication belongs to the enabled 697-fixture overlay only.
  // During rollback, preserve both original research layers and their picker counts.
  const generationFixtureOverlayEnabled = window.NEXORA_CONFIG?.generationFixtureOverlayEnabled === true;
  const deduplicateResearchAgainstFixtures = generationFixtureOverlayEnabled && state.fixtureOverlayStats.enabled === true;
  try {
    const activationRows = await loadResearchActivation(loaded.research);
    state.researchActivationRecords = deduplicateResearchAgainstFixtures
      ? filterResearchDuplicates(activationRows, fixtureRecords)
      : activationRows;
    state.researchDedupStats.activationRemoved = deduplicateResearchAgainstFixtures
      ? activationRows.length - state.researchActivationRecords.length
      : 0;
  } catch (activationError) {
    state.researchActivationRecords = [];
    state.researchActivationError = activationError?.message || "Research activation overlay rejected.";
  }
  state.researchCollect382Error = "";
  try {
    const collectRows = await loadCollect382Overlay();
    state.researchCollect382Records = deduplicateResearchAgainstFixtures
      ? filterResearchDuplicates(collectRows, fixtureRecords.concat(state.researchActivationRecords))
      : collectRows;
    state.researchDedupStats.collectRemoved = deduplicateResearchAgainstFixtures
      ? collectRows.length - state.researchCollect382Records.length
      : 0;
  } catch (collect382Error) {
    state.researchCollect382Records = [];
    state.researchCollect382Error = collect382Error?.message || "Collect382 overlay rejected.";
  }
  state.researchStatus = { source: loaded.source, rejection: loaded.rejection, fixtureWarning: loaded.fixtureWarning, enabled: loaded.researchEnabled };
  state.devices = [
    ...state.data.android.map(record => ({ platform: "android", record, sourceStatus: record.sourceStatus || "bundled" })),
    ...state.data.ios_emulation.map(record => ({ platform: "ios_emulation", record, sourceStatus: record.sourceStatus || "bundled" }))
  ];
  state.uaTemplates = null; state.uaTemplateError = "";
  try {
    const templateResponse = await fetch("./ua_templates.json", { cache: "no-store" });
    if (templateResponse.ok) state.uaTemplates = await templateResponse.json();
    else state.uaTemplateError = templateResponse.status === 404 ? "UA template catalog has not been published." : `Template catalog unavailable (${templateResponse.status}).`;
  } catch (error) { state.uaTemplateError = error.message || "Template catalog unavailable."; }
  state.desktopCatalog = null; state.desktopCatalogError = "";
  try {
    const desktopResponse = await fetch("./desktop-catalog.json", { cache: "no-store" });
    if (!desktopResponse.ok) throw new Error(`Desktop catalog unavailable (${desktopResponse.status}).`);
    state.desktopCatalog = await desktopResponse.json();
  } catch (error) {
    state.desktopCatalogError = error.message || "Desktop catalog unavailable.";
  }
  state.threadsObservedPairs = null; state.threadsObservedPairsError = "";
  try {
    const threadsResponse = await fetch("./threads-observed-pairs.json", { cache: "no-store" });
    if (!threadsResponse.ok) throw new Error(`Threads observed-pair catalog unavailable (${threadsResponse.status}).`);
    state.threadsObservedPairs = await threadsResponse.json();
  } catch (error) { state.threadsObservedPairsError = error.message || "Threads observed-pair catalog unavailable."; }
  state.browserVersionCatalog = null; state.browserVersionCatalogError = "";
  try {
    const browserVersionResponse = await fetch("./browser-version-catalog.json", { cache: "no-store" });
    if (!browserVersionResponse.ok) throw new Error(`Browser version catalog unavailable (${browserVersionResponse.status}).`);
    state.browserVersionCatalog = await browserVersionResponse.json();
  } catch (error) {
    state.browserVersionCatalogError = error.message || "Browser version catalog unavailable.";
  }
  state.catalogLoading = false;
  renderAll();
  updateHealth();
  document.body.classList.remove("has-fatal-error");
  $("appFatal")?.classList.add("hidden");
}

function allRecords() { return state.devices.map(item => ({ ...item.record, platform: item.platform, sourceStatus: item.sourceStatus })); }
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

function updateCatalogNotice() {
  const notice = $("uaCatalogNotice");
  if (!notice) return;
  const messages = [];
  if (state.researchStatus?.rejection) messages.push(state.researchStatus.rejection + " Research inventory not loaded. Verified fixtures retained.");
  if (state.researchStatus?.fixtureWarning) messages.push(state.researchStatus.fixtureWarning);
  // Bundled-catalog fallback is the normal state for the static site; the owner asked not to show a notice for it (2026-12-05).
  if (state.desktopCatalogError) messages.push("Desktop browser release data could not be loaded. Desktop browser choices may be limited.");
  if (state.uaTemplateError) messages.push("The in-app User-Agent template catalog could not be loaded. Browser-based profiles remain available.");
  notice.textContent = messages.join(" ");
  notice.classList.toggle("hidden", messages.length === 0);
}

function getUaExperience() {
  if (window.matchMedia && window.matchMedia("(max-width: 767px)").matches) return "phone";
  if (window.matchMedia && window.matchMedia("(max-width: 1199px)").matches) return "tablet";
  return "desktop";
}

function updateUaFlowSummary() {
  const qty = currentPlatformQuantities();
  const active = Object.entries(qty).filter(([, count]) => count > 0).map(([platform]) => platform);
  const labels = { android: "Android", ios: "iOS", windows: "Windows", macos: "macOS", linux: "Linux" };
  const platforms = active.map(platform => labels[platform]);
  const browsers = [...new Set(active.flatMap(platform => getSelectedBrowsers(platform)))];
  const browserLabels = { chrome: "Chrome", safari: "Safari", firefox: "Firefox", edge: "Edge", opera: "Opera", webview: "WebView", yandex: "Yandex" };
  const browserText = browsers.map(browser => browserLabels[browser] || browser);
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0);
  const platformSummary = platforms.join(", ") || "Choose a platform";
  const browserSummary = browserText.join(", ") || "Choose browsers";
  const distribution = document.querySelector('input[name="uaDistribution"]:checked')?.value || "random";
  const coverageLabels = { random: "Random eligible", specific: "Selected models", balanced: "Balanced mix", custom: "Custom allocation" };
  const country = $("uaCountry")?.value || "";
  const locale = $("uaLanguage")?.value || "auto";
  const localeSummary = locale !== "auto" ? locale : country || "Automatic";
  const versionMode = $("uaVersionMode")?.value === "random10" ? "Random last 10" : "Latest";
  const sourceSummary = state.catalogLoading ? "Checking…" : state.data ? "Verified fixtures" : "Unavailable";
  setText("v2SummaryTotal", total);
  setText("v2SummaryPlatforms", platformSummary);
  setText("v2SummaryBrowsers", browserSummary);
  setText("v2SummarySource", sourceSummary);
  setText("desktopSummaryTotal", total);
  setText("desktopSummaryPlatforms", platformSummary);
  setText("desktopSummaryBrowsers", browserSummary);
  setText("desktopSummaryCoverage", coverageLabels[distribution] || "Random eligible");
  setText("desktopSummaryVersions", versionMode);
  setText("desktopSummaryLocale", localeSummary);
  setText("desktopSummarySource", sourceSummary);
  setText("uaWizardGenerateCount", total);
  const action = $("desktopSummaryAction");
  const actionLabels = {
    target: "Continue to device coverage",
    coverage: "Continue to browsers",
    browsers: "Continue to versions & locale",
    options: `Generate ${total} profiles`,
    results: "Edit configuration"
  };
  if (action) { action.textContent = actionLabels[uaFlowStep] || "Continue"; action.disabled = total > 500; }
  const validation = uaFlowStep === "results" ? "" : validateUaStep(uaFlowStep);
  const validationNode = $("desktopSummaryValidation");
  if (validationNode) { validationNode.textContent = validation; validationNode.classList.toggle("hidden", !validation); }
}

function updateUaFlowUi() {
  const root = $("uaGenerator");
  if (!root) return;
  const isDesktop = uaExperience === "desktop";
  root.dataset.experience = uaExperience;
  root.dataset.currentStep = uaFlowStep;
  const stepIndex = UA_FLOW_STEPS.findIndex(step => step.id === uaFlowStep);
  document.querySelectorAll("[data-ua-nav-step]").forEach(button => {
    const index = UA_FLOW_STEPS.findIndex(step => step.id === button.dataset.uaNavStep);
    const isCurrent = button.dataset.uaNavStep === uaFlowStep;
    button.classList.toggle("active", isCurrent);
    button.classList.toggle("complete", state.completedSteps.includes(button.dataset.uaNavStep));
    if (isCurrent) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
    if (button.dataset.uaNavStep === "results") button.disabled = !state.dataset.length;
  });
  const back = $("uaWizardBack"), next = $("uaWizardNext"), generate = $("uaWizardGenerate"), edit = $("uaWizardEdit");
  if (back) { back.disabled = uaFlowStep === "target"; back.classList.toggle("hidden", uaFlowStep === "results"); }
  if (next) next.classList.toggle("hidden", uaFlowStep === "options" || uaFlowStep === "results");
  if (generate) generate.classList.toggle("hidden", uaFlowStep !== "options");
  if (edit) edit.classList.toggle("hidden", uaFlowStep !== "results");
  $("uaConfigSummary")?.classList.toggle("hidden", !isDesktop || uaFlowStep === "results");
  $("uaResultsColumn")?.classList.toggle("is-results", isDesktop && uaFlowStep === "results");
  $("uaResultsColumn")?.classList.toggle("is-config-summary", isDesktop && uaFlowStep !== "results");
  setText("uaWizardStepTitle", UA_FLOW_STEPS[stepIndex]?.title || "Build a dataset");
  setText("uaWizardStepCount", uaFlowStep === "results" ? `Step 5 of 5` : `Step ${Math.max(1, stepIndex + 1)} of 5`);
  updateUaFlowSummary();
}

function syncUaExperience() {
  const next = getUaExperience();
  uaExperience = next;
  if (uaFlowStep === "results" && !state.dataset.length) uaFlowStep = "target";
  updateUaFlowUi();
}

function showUaFlowMessage(message = "") {
  const node = $("uaFlowMessage");
  if (node) node.textContent = message;
  const desktopValidation = $("desktopSummaryValidation");
  if (desktopValidation && message) { desktopValidation.textContent = message; desktopValidation.classList.remove("hidden"); }
  const inline = $("uaInlineValidation");
  if (inline) {
    inline.textContent = message;
    inline.classList.toggle("hidden", !message);
  }
}

function validateUaStep(step) {
  if (state.catalogLoading || !state.data) return "Verified fixture catalog is not ready.";
  const qty = currentPlatformQuantities();
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0);
  if (step === "target" && (total < 1 || total > 500)) return "Choose a total between 1 and 500 profiles.";
  if (step === "coverage") {
    const mode = document.querySelector('input[name="uaDistribution"]:checked')?.value || "random";
    const mobilePlatforms = ["android", "ios"].filter(platform => qty[platform] > 0);
    if (mode === "specific" && mobilePlatforms.some(platform => !(state.selectedDevices[platform] || []).length)) {
      return "Choose at least one device model for each selected mobile platform, or switch to Random.";
    }
    if (mode === "custom") {
      for (const platform of mobilePlatforms) {
        const selected = new Set(state.selectedDevices[platform] || []);
        const customTotal = [...selected].reduce((sum, id) => sum + Math.max(0, Number(state.customQuantities[id]) || 0), 0);
        if (!selected.size || customTotal !== qty[platform]) return `${platform.toUpperCase()} custom device quantities must add up to ${qty[platform]}.`;
      }
    }
  }
  if (step === "browsers") {
    // Social selection and partial/blocked outcomes are evaluated by its app-only generator.
    // Hidden browser selections must not validate or invalidate Social requests.
    if (state.genMode === "social") return "";
    for (const platform of ["android", "ios", "windows", "macos", "linux"]) {
      if (!qty[platform]) continue;
      const chosen = getSelectedBrowsers(platform);
      const usable = chosen.filter(browser => browserUsable(platform, browser));
      const appSelection = ["android", "ios"].includes(platform) && $("uaIncludeApps")?.checked
        ? selectedAppsFor(platform).filter(id => appGeneratable(id, platform)) : [];
      if (!usable.length && !appSelection.length) return `Choose at least one browser with a usable version for ${platform}.`;
    }
  }
  return "";
}

function setUaFlowStep(step, options = {}) {
  if (!UA_FLOW_STEPS.some(item => item.id === step)) return;
  if (step === "results" && !state.dataset.length) return;
  uaFlowStep = step;
  if (step === "options" && uaExperience !== "desktop") { const advanced = document.querySelector(".advanced-card"); if (advanced) advanced.open = true; }
  updateUaFlowUi();
  showUaFlowMessage("");
  if (options.scroll !== false && uaExperience !== "desktop") {
    const heading = $("view-generator");
    heading?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function advanceUaFlow() {
  const index = UA_FLOW_STEPS.findIndex(step => step.id === uaFlowStep);
  if (index < 0 || index >= 3) return;
  const message = validateUaStep(uaFlowStep);
  if (message) { showUaFlowMessage(message); return; }
  if (!state.completedSteps.includes(uaFlowStep)) state.completedSteps.push(uaFlowStep);
  setUaFlowStep(UA_FLOW_STEPS[index + 1].id);
}

function navigateUaFlow(target) {
  const targetIndex = UA_FLOW_STEPS.findIndex(step => step.id === target);
  const currentIndex = UA_FLOW_STEPS.findIndex(step => step.id === uaFlowStep);
  if (targetIndex < 0) return;
  if (target === "results" && !state.dataset.length) return;
  if (targetIndex > currentIndex) {
    for (let index = currentIndex; index < Math.min(targetIndex, 3); index++) {
      const message = validateUaStep(UA_FLOW_STEPS[index].id);
      if (message) { setUaFlowStep(UA_FLOW_STEPS[index].id, { scroll: false }); showUaFlowMessage(message); return; }
      if (!state.completedSteps.includes(UA_FLOW_STEPS[index].id)) state.completedSteps.push(UA_FLOW_STEPS[index].id);
    }
  }
  setUaFlowStep(target);
}

function thisResearchStatus(research, activation, currentState, fixtures, generationReadyFixtures, fixtureHolds) {
  if (currentState.fixtureOverlayError) {
    return `Generation fixture overlay rejected: ${currentState.fixtureOverlayError}. Preserved ${fixtures} base fixtures remain available; production activation OFF.`;
  }
  if (currentState.researchActivationError) {
    return `Research activation overlay rejected: ${currentState.researchActivationError}. ${fixtures} fixtures remain available; production activation OFF.`;
  }
  if (currentState.researchCollect382Error) {
    return `Collect382 overlay rejected: ${currentState.researchCollect382Error}. The filtered 632 layer and ${fixtures} fixtures remain separate; production activation OFF.`;
  }
  const collect = currentState.researchCollect382Records || [];
  const candidates = activation.filter(x => x._nexoraResearch?.selectable).length +
    collect.filter(x => x._nexoraResearch?.selectable).length;
  const totalRemaining = activation.length + collect.length;
  const disabled = totalRemaining - candidates;
  const activationCandidates = activation.filter(x => x._nexoraResearch?.selectable).length;
  const collectCandidates = collect.filter(x => x._nexoraResearch?.selectable).length;
  const collectGrades = collect.reduce((acc, item) => {
    const grade = item._nexoraResearch?.grade || "unknown";
    acc[grade] = (acc[grade] || 0) + 1;
    return acc;
  }, {});
  const dedup = currentState.researchDedupStats || {};
  const inventory = research ? `Signed read-only inventory ${research.records?.length || 0}` : "Signed read-only inventory unavailable";
  const fixtureText = `${fixtures} fixtures (${generationReadyFixtures} generation-ready, ${fixtureHolds} OS-token hold)`;
  const activationText = `632 layer remaining ${activation.length} (candidate ${activationCandidates}; disabled/review ${activation.length - activationCandidates})`;
  const collectText = `Collect382 remaining ${collect.length} (candidate ${collectCandidates}; D/restricted ${collectGrades.D || 0}, other ${collect.length - (collectGrades.D || 0) - collectCandidates})`;
  return `${inventory}; ${fixtureText}; non-duplicate research remaining ${totalRemaining} (candidate-selectable ${candidates}, disabled/research-only ${disabled}). ${activationText}; ${collectText}. Duplicate research rows removed: 632 layer ${dedup.activationRemoved || 0}, Collect382 ${dedup.collectRemoved || 0}. Production activation OFF.`;
}
function updateResearchStatus() {
  if (state.catalogLoading || !state.data) return;
  const fixtures = state.devices.length;
  const fixtureHolds = state.devices.filter(item => Boolean(item.record?.generationBlockReason)).length;
  const generationReadyFixtures = fixtures - fixtureHolds;
  setText("uaVerifiedFixtureCount", `Verified · ${fixtures} fixtures`);
  const research = state.researchInventory;
  const activation = state.researchActivationRecords || [];
  const collect = state.researchCollect382Records || [];
  const totalStaged = activation.length + collect.length;
  const candidates = activation.filter(x => x._nexoraResearch?.selectable).length +
    collect.filter(x => x._nexoraResearch?.selectable).length;
  const summary = research || totalStaged
    ? `Research: ${totalStaged.toLocaleString("en-US")} remaining · Candidates: ${candidates} · Disabled: ${totalStaged - candidates} · Fixtures: ${fixtures}`
    : `Research: ${state.researchStatus?.enabled ? "unavailable" : "off"} · Fixtures: ${fixtures}`;
  setText("uaDeviceMeta", `${fixtures} fixtures · ${generationReadyFixtures} generation-ready`);
  setText("uaStudioStatus", "VERIFIED FIXTURES");
  setText("uaResearchStatus", summary);
  const details = thisResearchStatus(research, activation, state, fixtures, generationReadyFixtures, fixtureHolds);
  $("uaResearchStatus")?.setAttribute("title", details);
  $("uaDeviceMeta")?.setAttribute("title", details);
}

function updateHealth() {
  $("topStatusDot")?.classList.toggle("good", Boolean(state.data));
  $("catalogStatusDot")?.classList.toggle("good", Boolean(state.data));
  setText("topStatusText", state.data ? "DATA READY" : "CHECKING…");
  if (state.data) {
    setText("uaCatalogVersion", `DATA ${meta().dataVersion || "LOCAL"}`);
    updateResearchStatus();
    setText("uaCatalogLastUpdated", meta().updatedAt || state.desktopCatalog?.collectedAt || "Not recorded");
  }
  updateCatalogNotice();
}

function renderAll() { renderGeneratorFilters(); }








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
  kik:"Kik", discord:"Discord", viber:"Viber", whatsapp:"WhatsApp"
};
// Social policy is separate from the immutable historical catalog.
const SOCIAL_ACTIVE = new Set(["facebook", "messenger", "instagram", "tiktok", "threads", "wechat", "line", "whatsapp"]);
const SOCIAL_HOLD = new Set(["pinterest", "weibo", "viber", "kik"]);
const SOCIAL_REMOVED = new Set(["reddit", "teams", "microsoft_teams", "snapchat", "discord", "x", "fb_lite", "instagram_lite", "linkedin", "telegram"]);
const WHATSAPP_OBSERVED = Object.freeze({ version: "2.26.47.82", platform: "android", device: "POCO F3 (Android 13)", source: "Owner capture, 2026-12-08; complete raw capture on file", format: "Mozilla/5.0 (Linux; Android 13; M2012K11AG Build/TKQ1.221114.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0.8127.92 Mobile Safari/537.36 WA4A/2.26.47.82" });
const SOCIAL_TOKENS = {
  facebook: /(?:FB_IAB\/FB4A|FBAN\/FBIOS)[;\]]/,
  messenger: /(?:FB_IAB\/FB4A;FBAV\/589\.0\.0\.118\.98;|FB_IAB\/Orca-Android|FBAN\/(?:Orca-Android|MessengerForiOS))[;\]]/,
  instagram: /\bInstagram\s+[0-9]+(?:\.[0-9]+)+\s/,
  tiktok: /(?:musical_ly[_\/]|trill_|TikTok\/)/i,
  threads: /\bBarcelona\s+[0-9]/,
  wechat: /\bMicroMessenger\/[0-9]/,
  line: /\bLine\/[0-9]/i,
  whatsapp: /\bWA4A\/[0-9]+(?:\.[0-9]+)+/
};
function socialTokenValid(id, ua) {
  if (id === "messenger") return /\[FB_IAB\/FB4A;FBAV\/589\.0\.0\.118\.98;\]/.test(ua) && !/IABMV\/1/.test(ua);
  return SOCIAL_ACTIVE.has(id) && !!SOCIAL_TOKENS[id]?.test(ua);
}
function socialPolicyReason(id) {
  return id === "whatsapp" ? "Android candidate generation uses collected APKMirror versions and the observed WA4A format; iOS blocked pending evidence" : SOCIAL_HOLD.has(id) ? "Evidence hold" : SOCIAL_REMOVED.has(id) ? "Excluded by Social token policy" : "Not eligible under Social token policy";
}
function templateRecords() {
  const source = state.uaTemplates;
  if (!source) return [];
  if (Array.isArray(source)) return source;
  return source.records || source.templates || source.uaTemplates || [];
}
function verifiedTemplates(appId, platform, device = null) {
  const aliases = appId === "fb_lite" ? ["fb_lite", "fblite", "facebook_lite"] : [appId];
  return templateRecords().filter(row =>
    aliases.includes(row.app) && row.platform === platform && row.status === "verified" &&
    (!Array.isArray(row.deviceUaModels) || !device || row.deviceUaModels.includes(String(device.uaModel || "")))
  );
}
const CANDIDATE_FORM_PREFERENCE = {
  android: ["androidWebview", "android", "androidNative", "androidCollected"],
  ios: ["iosWebview", "ios", "iosNative", "iosCollected"]
};
function candidateFormsFor(appId, platform) {
  const all = UA_CANDIDATE_FORMATS[appId] || {};
  const pref = CANDIDATE_FORM_PREFERENCE[platform] || [];
  return Object.keys(all)
    .filter(k => k.toLowerCase().startsWith(platform))
    .sort((a, b) => {
      const ia = pref.indexOf(a), ib = pref.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    })
    .map(k => ({ form: k, pattern: all[k] }));
}
function appGeneratable(appId, platform) {
  if (!SOCIAL_ACTIVE.has(appId)) return false;
  return verifiedTemplates(appId, platform).length > 0 || candidateFormsFor(appId, platform).length > 0;
}
function appCompletable(appId, platform) {
  if (!SOCIAL_ACTIVE.has(appId)) return false;
  if (appId === "threads") return platform === "android" && !!state.threadsObservedPairs?.records?.some(row => row.generationEligible);
  if (verifiedTemplates(appId, platform).length > 0) return true;
  if (!candidateFormsFor(appId, platform).length) return false;
  return probeCandidateApp(appId, platform) === null;
}
function threadsObservedPairsFor(device) {
  const key = String(device?.uaModel || "");
  return (state.threadsObservedPairs?.records || []).filter(row => row.generationEligible && row.uaModel === key && row.segment && row.barcelonaVersion && row.trailingNumber);
}
function buildThreadsObservedCandidate(device) {
  const pairs = threadsObservedPairsFor(device);
  if (!pairs.length) throw new Error(`Threads has no observed Barcelona pair for exact device variant ${device?.uaModel || "unknown"}.`);
  const pair = pairs[Math.floor(Math.random() * pairs.length)];
  const osVersion = String(pair.androidVersion);
  const context = uaSlotContext(device, osVersion, "threads", "android");
  if (!context.buildId || !context.chromeVersion) throw new Error("Threads observed pair cannot be completed: device build or Chrome version unavailable.");
  const ua = `Mozilla/5.0 (Linux; Android ${osVersion}; ${device.uaModel} Build/${context.buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/${context.chromeVersion} Mobile Safari/537.36 ${pair.segment}`;
  if (!socialTokenValid("threads", ua)) throw new Error("Threads candidate missing Barcelona token.");
  return { ua, appVersion: pair.barcelonaVersion, appBuild: pair.trailingNumber, osVersion, templateId: `observed-threads-${pair.barcelonaVersion}-${pair.trailingNumber}`, evidence: [{ sourceUrl: pair.sourceUrl, sourceDate: pair.sourceDate, uaModel: pair.uaModel, androidVersion: pair.androidVersion, notes: pair.notes }] };
}
function buildCandidateAppUa(appId, platform, device, osVersion) {
  if (!SOCIAL_ACTIVE.has(appId)) throw new Error(socialPolicyReason(appId));
  if (appId === "instagram" && platform === "android") {
    throw new Error(`Instagram Android verified evidence is limited to exact supported device variants; ${device?.uaModel || device?.model || "unknown device"} has no approved instagramVendor/instagramChipset pair.`);
  }
  if (appId === "threads") {
    if (platform !== "android") throw new Error("Threads iOS is blocked: no observed iOS evidence.");
    return buildThreadsObservedCandidate(device);
  }
  const context = uaSlotContext(device, osVersion, appId, platform);
  context.manufacturer = device.manufacturer || device.brand || "";
  if (platform === "ios") {
    context.iosVersion = osVersion;
    context.deviceModel = context.model;
    context.iosBuild = context.buildId;
  }
  let lastError = null;
  for (const { form, pattern } of candidateFormsFor(appId, platform)) {
    if (!/\{[A-Za-z0-9_]+\}/.test(pattern)) continue;
    try {
      const ua = fillUaTemplate(pattern, context, appId, platform);
      if (!socialTokenValid(appId, ua)) throw new Error("Missing app-specific UA token");
      return { ua, appVersion: context.appVersion, appBuild: context.appBuild, templateId: `candidate-${appId}-${form}`, evidence: [] };
    } catch (e) { lastError = e; }
  }
  throw lastError || new Error(`No completable candidate format for ${appId}/${platform}.`);
}
function uaSlotContext(device, osVersion, appId, platform) {
  const app = apps()[appId] || {};
  const pair = activeAppPairs && platform && activeAppPairs[platform] && activeAppPairs[platform][appId] ? activeAppPairs[platform][appId] : null;
  const appVersion = pair ? pair.version : typeof app === "string" ? app : app.version || "";
  const appBuild = pair ? pair.build || "" : typeof app === "object" ? app.build || "" : "";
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
    instagramVendor: device.instagramVendor || "",
    instagramChipset: device.instagramChipset || "",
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
  const country = $("uaCountry")?.value || "";
  const fixtures = allRecords().filter(d => d.platform === expected && (!country || !Array.isArray(d.markets) || d.markets.includes(country)));
  const research = [...(state.researchActivationRecords || []), ...(state.researchCollect382Records || [])].filter(d => d.platform === expected && (!country || !Array.isArray(d.markets) || d.markets.includes(country)));
  return [...fixtures, ...research];
}
function numericVersionSort(values) {
  return [...new Set(values)].sort((a,b) => {
    const aa = String(a).split(/[._-]/).map(x => Number(x) || 0), bb = String(b).split(/[._-]/).map(x => Number(x) || 0);
    for (let i=0;i<Math.max(aa.length,bb.length);i++) { const diff=(aa[i]||0)-(bb[i]||0); if(diff) return diff; }
    return String(a).localeCompare(String(b));
  });
}
function setupUaGenerator() {
  const androidVersions = numericVersionSort(platformDevices("android").filter(d => !d._nexoraResearch && !d.generationBlockReason).flatMap(d => d.osVersions || []).filter(v => /^\d+(?:\.\d+)*$/.test(String(v))));
  const iosVersions = numericVersionSort(platformDevices("ios").filter(d => !d._nexoraResearch && !d.generationBlockReason).flatMap(d => d.osVersions || []).filter(v => /^\d+(?:\.\d+)*$/.test(String(v))));
  const fillOs = (id, values) => {
    const el = $(id); if (!el) return;
    const previous = el.value;
    el.innerHTML = '<option value="latest">Latest supported per device</option><option value="random">Random supported version</option>' +
      values.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("");
    if ([...el.options].some(o => o.value === previous)) el.value = previous;
  };
  fillOs("uaAndroidOs", androidVersions); fillOs("uaIosOs", iosVersions);
  const fillDesktopOs = (id, platform) => {
    const el = $(id), records = desktopOsVersions(platform);
    if (!el || !records.length) return;
    const previous = el.value;
    const options = records.map(record => {
      const detail = platform === "windows"
        ? `${record.name} · build ${record.latestBuild || record.baseBuild}${record.latestBuildChannel ? ` · ${record.latestBuildChannel}` : ""}`
        : `${record.name} · ${record.latestVersion || record.version}`;
      return `<option value="${esc(record.id)}">${esc(detail)}</option>`;
    }).join("");
    el.innerHTML = `<option value="latest">Latest ${platform === "windows" ? "Windows" : "macOS"} release</option><option value="random">Random ${platform === "windows" ? "Windows" : "macOS"} release</option>${options}`;
    if ([...el.options].some(option => option.value === previous)) el.value = previous;
  };
  fillDesktopOs("uaWindowsOs", "windows"); fillDesktopOs("uaMacosOs", "macos");
  const country = $("uaCountry");
  if (country && !country.dataset.ready) {
    country.innerHTML = UA_COUNTRIES.map(([code,name]) => `<option value="${esc(code)}">${esc(name)}</option>`).join("");
    country.dataset.ready = "1";
  }
  const chromeVersion = versions().chrome || "";
  if ($("uaChromeVersion") && !$("uaChromeVersion").value) $("uaChromeVersion").value = chromeVersion;
  const browserVersionLists = (meta().browserVersions) || {};
  const datalistFor = {
    uaChromeVersion:{kind:"mobile",key:"chromeAndroid"}, uaSafariVersion:{kind:"mobile",key:"safariIos"},
    uaChromeIosVersion:{kind:"mobile",key:"chromeIos"}, uaFirefoxAndroidVersion:{kind:"mobile",key:"firefoxAndroid"},
    uaFirefoxIosVersion:{kind:"mobile",key:"firefoxIos"}, uaEdgeAndroidVersion:{kind:"mobile",key:"edgeAndroid"},
    uaEdgeIosVersion:{kind:"mobile",key:"edgeIos"}, uaOperaVersion:{kind:"mobile",key:"operaAndroid"},
    uaChromeWindowsVersion:{kind:"desktop",platform:"windows",browser:"chrome"},
    uaFirefoxWindowsVersion:{kind:"desktop",platform:"windows",browser:"firefox"},
    uaEdgeWindowsVersion:{kind:"desktop",platform:"windows",browser:"edge"},
    uaOperaWindowsVersion:{kind:"desktop",platform:"windows",browser:"opera"},
    uaChromeMacosVersion:{kind:"desktop",platform:"macos",browser:"chrome"},
    uaFirefoxMacosVersion:{kind:"desktop",platform:"macos",browser:"firefox"},
    uaEdgeMacosVersion:{kind:"desktop",platform:"macos",browser:"edge"},
    uaOperaMacosVersion:{kind:"desktop",platform:"macos",browser:"opera"},
    uaSafariMacosVersion:{kind:"desktop",platform:"macos",browser:"safari"},
    uaChromeLinuxVersion:{kind:"desktop",platform:"linux",browser:"chrome"},
    uaFirefoxLinuxVersion:{kind:"desktop",platform:"linux",browser:"firefox"},
    uaEdgeLinuxVersion:{kind:"desktop",platform:"linux",browser:"edge"},
    uaOperaLinuxVersion:{kind:"desktop",platform:"linux",browser:"opera"}
  };
  for (const [inputId, spec] of Object.entries(datalistFor)) {
    const input = $(inputId);
    const list = spec.kind === "desktop"
      ? desktopBrowserEntries(spec.platform, spec.browser).map(entry => entry.uaVersion)
      : browserVersionLists[spec.key] || [];
    if (!input || !list.length) continue;
    let dl = document.getElementById(`${inputId}List`);
    if (!dl) { dl = document.createElement("datalist"); dl.id = `${inputId}List`; input.after(dl); }
    input.setAttribute("list", dl.id);
    dl.innerHTML = list.map(v => `<option value="${esc(v)}"></option>`).join("");
    if (!input.value) input.value = list[0];
  }
  if ($("uaChromiumEngineVersion") && !$("uaChromiumEngineVersion").value) $("uaChromiumEngineVersion").value = chromeVersion;
  if ($("chromeCatalogVersion")) $("chromeCatalogVersion").textContent = chromeVersion ? `Catalog · ${chromeVersion}` : "Version not in catalog";
  $("uaCatalogVersion").textContent = `DATA ${meta().dataVersion || "LOCAL"}`;
  updateResearchStatus();
  renderUaDevicePicker();
  renderUaApps();
  updateUaTotals();
  updateCatalogNotice();
  syncUaExperience();
}
function renderUaDevicePicker() {
  const mode = document.querySelector('input[name="uaDistribution"]:checked')?.value || "random";
  $("uaDevicePicker").classList.toggle("hidden", mode === "random");
  document.querySelectorAll(".distribution-option").forEach(label => {
    const input = label.querySelector("input");
    label.classList.toggle("selected", Boolean(input?.checked));
  });
  const query = ($("uaDeviceSearch")?.value || "").trim().toLowerCase();
  const renderList = (platform) => {
    const target = $(platform === "android" ? "uaAndroidDeviceList" : "uaIosDeviceList");
    const visible = platformDevices(platform).filter(d => !query || [d.brand,d.model,d.id,d.uaModel,d._nexoraResearch?.grade].join(" ").toLowerCase().includes(query));
    const records = [...visible.filter(d => !d._nexoraResearch), ...visible.filter(d => d._nexoraResearch).sort((a,b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model))];
    const selected = state.selectedDevices[platform] || [];
    target.setAttribute("aria-busy", "false");
    target.classList.remove("catalog-skeleton");
    let lastResearchBrand = "";
    const rows = records.map(d => {
      const research = d._nexoraResearch || null;
      const checked = selected.includes(d.id);
      const checkId = `ua-device-${platform}-${d.id}`;
      const fixtureHold = d.generationBlockReason || "";
      const disabled = Boolean(fixtureHold || (research && (!research.selectable || !window.NEXORA_CONFIG?.researchCandidatePreviewEnabled)));
      const status = fixtureHold ? "OS TOKEN HOLD" : research ? (research.selectable ? "CANDIDATE · B2" : research.status === "verified-review" ? "VERIFIED REVIEW · PENDING" : research.status === "held" ? "HELD · B2" : `RESEARCH ONLY · ${research.grade}`) : "VERIFIED";
      const reason = fixtureHold || (research ? (research.selectable ? "Observed UA preview only. Exact source string; unverified." : research.reason || "Not eligible for generation.") : "");
      const custom = mode === "custom" && checked && !disabled
        ? `<input class="device-quantity" type="number" min="0" max="500" value="${esc(state.customQuantities[d.id] ?? 1)}" data-custom-qty="${esc(d.id)}" aria-label="Quantity for ${esc(d.model)}">`
        : "";
      let group = "";
      if (research && research.brand !== lastResearchBrand) {
        lastResearchBrand = research.brand;
        group = `<div class="research-brand-heading">${esc(research.brand)} <span>${platform === "android" ? "Android" : "iOS"}</span></div>`;
      }
      const logo = brandLogo(brandKey(d.brand), d.brand, "device-logo");
      return `${group}<div class="device-option ${research ? "research-device-option" : "fixture-device-option"} ${fixtureHold ? "fixture-os-hold" : ""} ${research ? `research-${research.selectable ? "candidate" : research.status}` : ""}" data-research-grade="${esc(research?.grade || "fixture")}" data-research-layer="${esc(research?.layer || "632")}">
        <input id="${esc(checkId)}" type="checkbox" data-device-id="${esc(d.id)}" data-device-platform="${platform}" ${checked ? "checked" : ""} ${disabled ? "disabled" : ""}>
        <label for="${esc(checkId)}" class="device-option-label">
          ${logo}
          <span class="device-option-copy"><b>${esc(d.brand)} ${esc(d.model)}</b><small>${fixtureHold ? `${esc(status)} · ${esc(reason)}` : research ? `${esc(status)} · ${esc(reason)}` : `${esc(d.uaModel || d.id)} · ${(d.osVersions || []).length} OS versions`}</small></span>
        </label>${custom}
      </div>`;
    });
    target.innerHTML = rows.join("") || '<div class="device-list-empty">No matching devices.</div>';
  };
  renderList("android"); renderList("ios");
  $("uaAndroidDeviceList").classList.toggle("hidden", state.deviceTab !== "android");
  $("uaIosDeviceList").classList.toggle("hidden", state.deviceTab !== "ios");
  document.querySelectorAll("[data-device-tab]").forEach(button => button.classList.toggle("active", button.dataset.deviceTab === state.deviceTab));
  $("uaAndroidDeviceCount").textContent = platformDevices("android").length;
  $("uaIosDeviceCount").textContent = platformDevices("ios").length;
  const totalSelected = state.selectedDevices.android.length + state.selectedDevices.ios.length;
  $("uaSelectedCount").textContent = `${totalSelected} selected`;
  updateResearchStatus();
  $("uaDistributionHint").textContent = mode === "custom"
    ? "Set quantities beside selected models. Their sum must equal that platform's batch quantity."
    : mode === "balanced"
      ? "Balanced distribution uses the 59 verified fixtures only."
      : "Choose verified fixtures or B2 observed-UA candidates. Research-only records are disabled.";
}
function selectedAppsFor(platform) { return state.appSelection[platform] || []; }
function versionSettings(platform) { return state.appVersionSettings[platform] || state.appVersionSettings.android; }
function appVersionMode(platform, appId) {
  if (appId === "wechat") return "latest";
  const settings = versionSettings(platform);
  return settings.modes?.[appId] || settings.mode || "latest";
}
function appStatusInfo(id) {
  if (id === "threads") return { ready: false, candidate: "Observed Android device/version pairs only", status: "OBSERVED-PAIR CANDIDATE", kind: "candidate" };
  if (id === "whatsapp") return { ready: false, candidate: UA_CANDIDATE_FORMATS.whatsapp, status: "ANDROID CANDIDATE", kind: "candidate" };
  if (SOCIAL_HOLD.has(id)) return { ready: false, candidate: null, status: "Evidence hold", kind: "pending" };
  const ready = verifiedTemplates(id, "android").concat(verifiedTemplates(id, "ios")).length > 0;
  const candidate = UA_CANDIDATE_FORMATS[id] || null;
  const status = ready ? "Verified" : "";
  return { ready, candidate, status, kind: ready ? "verified" : candidate ? "candidate" : "pending" };
}
function appOsAvailable(id, os) {
  return (os === "android" || os === "ios") && SOCIAL_ACTIVE.has(id) && appCompletable(id, os);
}
function renderUaApps() {
  const all = Object.keys(apps());
  const ids = new Set([...all.filter(id => SOCIAL_ACTIVE.has(id) || SOCIAL_HOLD.has(id)), "whatsapp"]);
  const sectionDefs = [
    ["Real in-app User-Agent", ["whatsapp", "instagram", "facebook", "threads", "messenger"]],
    ["Candidate", ["tiktok", "wechat", "line"]],
    ["Evidence hold", ["kik", "pinterest", "viber", "weibo"]]
  ];
  const records = sectionDefs.map(([heading, members]) => [heading, members.filter(id => ids.has(id))]);
  const verified = templateRecords().filter(x => x.status === "verified" && SOCIAL_ACTIVE.has(x.app));
  $("uaTemplateSummary").textContent = `${verified.length} verified · ${records.reduce((n, x) => n + x[1].length, 0)} apps listed`;
  const countEl = $("uaAppSelectedCount");
  if (countEl) {
    const a = state.appSelection.android.length, i2 = state.appSelection.ios.length;
    countEl.textContent = `Android ${a} selected · iOS ${i2} selected · Total ${a + i2}`;
  }
  document.querySelectorAll("[data-app-version-mode]").forEach(b => b.classList.toggle("active", b.dataset.appVersionMode === versionSettings(b.dataset.versionOs).mode));
  const q = ($("uaAppSearch")?.value || "").trim().toLowerCase();
  const checkSvg = '<svg class="os-toggle-check" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="m3 8 3.1 3.1L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const cells = records.map(([heading, members]) => {
    const sectionCells = members.map(id => {
      const label = UA_APP_NAMES[id] || id;
      if (q && !(label + " " + id).toLowerCase().includes(q)) return "";
      const info = appStatusInfo(id);
      const focused = state.focusedApp === id;
      const disabledReason = id === "threads" ? "OBSERVED PAIRS · ANDROID ONLY" : SOCIAL_HOLD.has(id) ? "EVIDENCE HOLD" : "";
      const tgl = os => {
        const specialDisabled = (id === "threads" && os === "ios") || SOCIAL_HOLD.has(id) || (id === "whatsapp" && os === "ios");
        const on = !specialDisabled && state.appSelection[os].includes(id);
        const avail = !specialDisabled && SOCIAL_ACTIVE.has(id) && (on || appOsAvailable(id, os));
        return `<button type="button" class="os-toggle ${on ? "on" : ""}" data-app-toggle="${os}" data-app="${esc(id)}" ${avail ? "" : "disabled"} aria-pressed="${on ? "true" : "false"}">${on ? checkSvg : ""}<span>${os === "android" ? "Android" : "iOS"}</span></button>`;
      };
      return `<div class="drawer-app ${focused ? "focused" : ""} ${disabledReason ? "pending" : ""}" data-app-cell="${esc(id)}">
        <button type="button" class="drawer-app-main" data-app-focus="${esc(id)}" title="${esc(label)} - ${esc(info.status)}">
          <span class="drawer-icon">${brandLogo(id, label, "app-logo")}<i class="dot dot-${info.kind}"></i></span>
          <span class="drawer-name">${esc(label)}</span>
        </button>
        <span class="drawer-app-toggles">${tgl("android")}${tgl("ios")}</span>
        ${disabledReason ? `<span class="drawer-pending-label">${disabledReason}</span>` : ""}
      </div>`;
    }).join("");
    return sectionCells ? `<section class="drawer-app-section"><h4 class="drawer-app-section-title">${heading}</h4><div class="drawer-app-section-grid">${sectionCells}</div></section>` : "";
  }).join("");
  $("uaAppGrid").innerHTML = cells || '<div class="device-list-empty">No matching applications.</div>';
  renderAppDetails();
}
function renderAppVersionPanel(id, os) {
  if (id === "threads" || ((id === "whatsapp" || id === "messenger") && os === "ios")) return "";
  const app = apps()[id];
  if (!app || typeof app !== "object") return "";
  const settings = versionSettings(os);
  const mode = appVersionMode(os, id);
  const current = { version: app.version || "", build: app.build ?? "" };
  const versionSource = Array.isArray(app.generationVersions) ? app.generationVersions : app.versions;
  const versions = Array.isArray(versionSource) ? versionSource.filter(v => v && v.version) : [];
  const selectPairs = [];
  const seen = new Set();
  for (const pair of [current, ...versions]) {
    const key = `${pair.version}::${pair.build ?? ""}`;
    if (!pair.version || seen.has(key)) continue;
    seen.add(key); selectPairs.push(pair);
  }
  const requestedPick = settings.picks[id];
  const active = requestedPick && selectPairs.some(pair => String(pair.version) === String(requestedPick.version) && String(pair.build ?? "") === String(requestedPick.build ?? "")) ? requestedPick : current;
  const locked = id === "wechat";
  const pairList = mode === "select" && !locked && selectPairs.length
    ? `<div class="drawer-pairs"><strong>Choose ${os === "android" ? "Android" : "iOS"} version</strong>${selectPairs.map(v => `<button type="button" class="pair-row ${String(v.version) === String(active.version) && String(v.build ?? "") === String(active.build ?? "") ? "active" : ""}" data-pair-pick="${esc(id)}" data-pair-os="${os}" data-version="${esc(v.version)}" data-build="${esc(v.build ?? "")}"><span>${esc(v.version)}</span><small>build ${esc(v.build ?? "not published")}</small></button>`).join("")}</div>`
    : "";
  const label = mode === "latest" ? `Current · ${esc(current.version)} · build ${esc(current.build || "not published")}`
    : mode === "random" ? (Array.isArray(app.generationVersions) ? `Random · ${versions.length} evidence-approved version${versions.length === 1 ? "" : "s"}` : "Random · sample one of the last 10 stored version/build pairs")
    : `Selected · ${esc(active.version)} · build ${esc(active.build || "not published")}`;
  const randomLabel = Array.isArray(app.generationVersions) ? `Random · ${versions.length} approved` : "Random · last 10";
  return `<div class="drawer-app-version-settings"><div class="drawer-seg" role="group" aria-label="${esc(UA_APP_NAMES[id] || id)} ${os} version mode">
    <button type="button" data-app-version-mode="latest" data-version-os="${os}" data-version-app="${esc(id)}" class="${mode === "latest" ? "active" : ""}">Latest</button>
    <button type="button" data-app-version-mode="random" data-version-os="${os}" data-version-app="${esc(id)}" class="${mode === "random" ? "active" : ""}" ${locked ? "disabled" : ""}>${randomLabel}</button>
    <button type="button" data-app-version-mode="select" data-version-os="${os}" data-version-app="${esc(id)}" class="${mode === "select" ? "active" : ""}" ${locked ? "disabled" : ""}>Select</button>
  </div><p class="drawer-details-pair">${label}${locked ? " · current-only (build token unproven)" : ""}</p>${pairList}</div>`;
}
function renderAppDetails() {
  const host = $("uaAppDetails");
  if (!host) return;
  const id = (SOCIAL_ACTIVE.has(state.focusedApp) || SOCIAL_HOLD.has(state.focusedApp) || state.focusedApp === "whatsapp") ? state.focusedApp : "facebook";
  if (id === "threads") {
    const rows = (state.threadsObservedPairs?.records || []).filter(row => row.generationEligible);
    const devices = new Set(rows.map(row => row.uaModel)).size;
    host.innerHTML = `<div class="drawer-details-head">${brandLogo(id, "Threads", "app-logo")}<span class="drawer-details-name">Threads</span></div><p>Unverified Android candidate. Generation is limited to ${devices} exact catalog device variants and ${rows.length} observed Barcelona version/trailing-number pairs. Each pair stays indivisible; unsupported devices are skipped. iOS is blocked.</p><p class="drawer-details-reason">OBSERVED PAIRS · ANDROID ONLY</p>`;
    return;
  }
  if (id === "whatsapp") {
    const versions = (apps().whatsapp?.versions || []).map(x => x.version).filter(Boolean);
    host.innerHTML = `<div class="drawer-details-head">${brandLogo(id, "WhatsApp", "app-logo")}<span class="drawer-details-name">WhatsApp</span></div><p>Android candidate generation enabled using ${versions.length} collected stable APKMirror versions. The observed owner capture is retained as evidence (${esc(WHATSAPP_OBSERVED.source)}, ${esc(WHATSAPP_OBSERVED.device)}). iOS remains blocked pending evidence.</p>${renderAppVersionPanel(id, "android")}<pre class="candidate-format">${esc(WHATSAPP_OBSERVED.format)}</pre>`;
    return;
  }
  if (SOCIAL_HOLD.has(id)) {
    host.textContent = `${UA_APP_NAMES[id]} - evidence hold. No Social output on Android or iOS.`;
    return;
  }
  const label = UA_APP_NAMES[id] || id;
  const info = appStatusInfo(id);
  const app = apps()[id] || {};
  const current = { version: app.version || "", build: app.build || "" };
  const osBlock = os => {
    const osName = os === "android" ? "Android" : "iOS";
    const mode = appVersionMode(os, id);
    const has = id === "instagram" && os === "android" ? "Verified · 2 exact device variants" : verifiedTemplates(id, os).length ? "Verified format" : candidateFormsFor(id, os).length ? "Candidate format" : "No format";
    const probeReason = !verifiedTemplates(id, os).length && candidateFormsFor(id, os).length ? probeCandidateApp(id, os) : null;
    const probeLine = probeReason ? `<p class="drawer-preview-note">Preview only on ${osName} - the catalog cannot complete this app's values yet (${esc(probeReason)}). Selecting it will not generate an app User-Agent.</p>` : "";
    return `<div class="drawer-os-block"><div class="drawer-os-head"><strong>${osName}</strong><span>${has}</span></div>${renderAppVersionPanel(id, os)}${probeLine}</div>`;
  };
  let formats = "";
  if (info.ready) {
    formats = ["android", "ios"].map(os => verifiedTemplates(id, os).map(r => `<div class="candidate-format"><strong>Verified format · ${os === "android" ? "Android" : "iOS"}</strong><pre>${esc(r.template || r.source_format || "")}</pre></div>`).join("")).join("");
  } else if (info.candidate) {
    formats = ["android", "ios"].map(os => {
      const entries = Object.entries(UA_CANDIDATE_FORMATS[id] || {}).filter(([k]) => k.toLowerCase().startsWith(os));
      return entries.map(([k, pattern]) => `<div class="candidate-format"><strong>${candidateFormLabel(k)}</strong><pre>${esc(pattern)}</pre></div>`).join("");
    }).join("");
  }
  host.innerHTML = `
    <div class="drawer-details-head">${brandLogo(id, label, "app-logo")}<span class="drawer-details-name">${esc(label)}</span>${info.kind === "verified" ? `<span class="app-template-status ready">Verified</span>` : ""}</div>
    ${id === "instagram" ? '<p class="drawer-note-sm">Verified Android scope is limited to Galaxy A35 (SM-A356B) and Pixel 10a. Other device variants are blocked from verified output; POCO F3 remains evidence-only.</p>' : ""}
    ${id === "messenger" ? '<p class="drawer-note-sm">Verified Android output is restricted to FBAV/589.0.0.118.98. Older catalog versions remain historical-only until Messenger-specific evidence is available. This markerless format has no app build/trailing token and no IABMV/1.</p>' : ""}
    ${osBlock("android")}
    ${osBlock("ios")}
    ${formats ? `<div class="candidate-format-list">${formats}</div>` : ""}
    ${info.candidate ? '<p class="drawer-note-sm">Unverified candidate format - not observed traffic. Generated strings from candidate formats are marked UNVERIFIED CANDIDATE.</p>' : ""}`;
}
let activeAppPairs = null;
function probeCandidateApp(appId, platform) {
  let pool = [];
  try { pool = platformDevices(platform) || []; } catch (e) { pool = []; }
  if (!pool.length) return null;
  // One random device is not a reliable test - some forms only complete on
  // certain brands. Try a spread of devices (first per brand, up to 8).
  const seenBrands = new Set();
  const tries = [];
  for (const d of pool) {
    const brand = (d.brand || d.manufacturer || "").toLowerCase();
    if (seenBrands.has(brand)) continue;
    seenBrands.add(brand);
    tries.push(d);
    if (tries.length >= 8) break;
  }
  let lastError = null;
  for (const device of tries) {
    try {
      buildCandidateAppUa(appId, platform, device, chooseOsVersion(device, platform));
      return null;
    } catch (e) { lastError = e.message || "unresolved values"; }
  }
  return lastError;
}
function computeActiveAppPairs(platform) {
  const map = {};
  if (!$("uaIncludeApps")?.checked) return map;
  const settings = versionSettings(platform);
  for (const id of selectedAppsFor(platform)) {
    if (!SOCIAL_ACTIVE.has(id) || id === "threads") continue;
    const app = apps()[id];
    if (!app || typeof app !== "object") continue;
    const versionSource = Array.isArray(app.generationVersions) ? app.generationVersions : app.versions;
    const allVersions = Array.isArray(versionSource) ? versionSource.filter(v => v && v.version) : [];
    const current = { version: app.version || "", build: app.build || "" };
    const mode = appVersionMode(platform, id);
    if (id === "wechat" || mode === "latest") {
      map[id] = current;
    } else if (mode === "random") {
      // The per-UA loop draws a fresh indivisible version/build pair for every candidate output.
      map[id] = current;
    } else if (mode === "select" && settings.picks[id]) {
      const selected = allVersions.find(v => String(v.version) === String(settings.picks[id].version) && String(v.build ?? "") === String(settings.picks[id].build ?? ""));
      map[id] = selected ? { version: selected.version, build: selected.build ?? "" } : current;
    } else {
      map[id] = current;
    }
  }
  return map;
}
function applyPerUaRandomAppPair(platform, appId) {
  if (!appId || appId === "threads" || appId === "wechat") return null;
  if (appVersionMode(platform, appId) !== "random") return null;
  if (verifiedTemplates(appId, platform).length > 0) return null;
  const app = apps()[appId];
  const pool = Array.isArray(app?.versions) ? app.versions.filter(v => v && v.version).slice(0, 10) : [];
  if (!pool.length) return null;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  activeAppPairs = activeAppPairs || { android: {}, ios: {} };
  activeAppPairs[platform] = activeAppPairs[platform] || {};
  activeAppPairs[platform][appId] = { version: chosen.version, build: chosen.build ?? "" };
  return activeAppPairs[platform][appId];
}
let appsModeAnimToken = 0;
function setAppsMode(on) {
  const panel = $("uaInAppPanel");
  const toggle = $("uaIncludeApps");
  const section = toggle?.closest("section");
  const reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const token = ++appsModeAnimToken;
  const blocks = section ? [...section.querySelectorAll(".browser-platform-block")] : [];
  if (on) {
    panel?.classList.remove("hidden");
    renderUaApps();
    if (!reduce && typeof panel?.animate === "function") panel.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    const visible = blocks.filter(b => !b.classList.contains("hidden"));
    if (reduce || !visible.length) { section?.classList.add("apps-mode"); return; }
    const anims = visible.filter(b => typeof b.animate === "function").map(b => b.animate([{ height: b.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }));
    if (!anims.length) { section?.classList.add("apps-mode"); return; }
    Promise.all(anims.map(a => a.finished.catch(() => {}))).then(() => {
      if (token !== appsModeAnimToken) return;
      anims.forEach(a => a.cancel());
      section?.classList.add("apps-mode");
    });
  } else {
    panel?.classList.add("hidden");
    section?.classList.remove("apps-mode");
    updatePlatformCards();
    if (!reduce) blocks.filter(b => !b.classList.contains("hidden") && typeof b.animate === "function").forEach(b => b.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }));
  }
}


function wireLogoFallbacks() {
  document.querySelectorAll('img[src*="cdn.simpleicons.org"]').forEach(img => {
    if (img.dataset.fallbackBound) return;
    img.dataset.fallbackBound = "1";
    const iconName = (img.getAttribute("src") || "").match(/simpleicons\.org\/([^/]+)/)?.[1] || "";
    const iconFallbacks = { android: "A", apple: "A", windows: "W", linux: "L", googlechrome: "C", firefoxbrowser: "F", safari: "S", opera: "O", microsoftedge: "E", brave: "B", vivaldi: "V", samsunginternet: "S", googlepixel: "P", xiaomi: "X", motorola: "M", oneplus: "1", oppo: "O", vivo: "V", realme: "R", honor: "H", huawei: "H", sony: "S", asus: "A" };
    let fallback = img.nextElementSibling?.classList.contains("logo-fallback") ? img.nextElementSibling : null;
    const showFallback = () => {
      if (img.naturalWidth > 0 || img.dataset.fallbackDone) return;
      img.dataset.fallbackDone = "1";
      img.hidden = true;
      if (!fallback) {
        fallback = document.createElement("span");
        fallback.className = "logo-fallback";
        fallback.setAttribute("aria-hidden", "true");
        fallback.textContent = iconFallbacks[iconName] || (img.alt || "N").trim().slice(0,1).toUpperCase();
        img.parentElement?.insertBefore(fallback, img.nextSibling);
      } else fallback.hidden = false;
    };
    const restoreIcon = () => {
      if (!img.naturalWidth) return;
      img.hidden = false;
      if (fallback) fallback.hidden = true;
      delete img.dataset.fallbackDone;
    };
    img.addEventListener("error", showFallback, { once: true });
    img.addEventListener("load", restoreIcon);
    if (img.complete && img.naturalWidth === 0) showFallback();
    else setTimeout(showFallback, 1600);
  });
}

function currentPlatformQuantities() {
  return {
    android: Math.max(0, Number($("uaAndroidQty")?.value) || 0),
    ios: Math.max(0, Number($("uaIosQty")?.value) || 0),
    windows: Math.max(0, Number($("uaWindowsQty")?.value) || 0),
    macos: Math.max(0, Number($("uaMacosQty")?.value) || 0),
    linux: Math.max(0, Number($("uaLinuxQty")?.value) || 0)
  };
}
function platformKeysForScope() {
  const scopes = {
    android: ["android"],
    ios: ["ios"],
    mixed: ["android", "ios"],
    windows: ["windows"],
    macos: ["macos"],
    linux: ["linux"],
    desktop: ["windows", "macos", "linux"],
    all: ["android", "ios", "windows", "macos", "linux"]
  };
  return scopes[state.platformMode] || Object.keys(currentPlatformQuantities());
}
function platformQuantitySummary(qty = currentPlatformQuantities()) {
  const labels = { android: "Android", ios: "iOS", windows: "Windows", macos: "macOS", linux: "Linux" };
  return platformKeysForScope().map(platform => `${labels[platform]} ${qty[platform]}`).join(" · ");
}
function updatePlatformCards() {
  const qty = currentPlatformQuantities();
  const visiblePlatforms = new Set(platformKeysForScope());
  document.querySelectorAll("[data-platform-mode]").forEach(button => {
    button.classList.toggle("active", button.dataset.platformMode === state.platformMode);
    button.setAttribute("aria-pressed", button.dataset.platformMode === state.platformMode ? "true" : "false");
  });
  document.querySelectorAll("[data-platform-card]").forEach(card => {
    card.classList.toggle("hidden", !visiblePlatforms.has(card.dataset.platformCard));
  });
  const hasAndroid = qty.android > 0;
  const hasIos = qty.ios > 0;
  const hasMobile = hasAndroid || hasIos;
  const hasWindows = qty.windows > 0;
  const hasMacos = qty.macos > 0;
  const hasLinux = qty.linux > 0;
  const hasDesktop = hasWindows || hasMacos || hasLinux;
  $("uaMobileDeviceCard")?.classList.toggle("hidden", !hasMobile);
  $("uaIncludeAppsToggle")?.classList.toggle("hidden", !hasMobile);
  $("uaInAppPanel")?.classList.toggle("hidden", !hasMobile || !$("uaIncludeApps")?.checked);
  $("uaDesktopOsCard")?.classList.toggle("hidden", !hasDesktop);
  $("uaWindowsOsField")?.classList.toggle("hidden", !hasWindows);
  $("uaMacosOsField")?.classList.toggle("hidden", !hasMacos);
  $("uaLinuxOsField")?.classList.toggle("hidden", !hasLinux);
  document.querySelectorAll("[data-mobile-browser-platform]").forEach(block => {
    const show = block.dataset.mobileBrowserPlatform === "android" ? hasAndroid : hasIos;
    block.classList.toggle("hidden", !show);
  });
  document.querySelectorAll("[data-desktop-browser-platform]").forEach(block => {
    const platform = block.dataset.desktopBrowserPlatform;
    const show = platform === "windows" ? hasWindows : platform === "macos" ? hasMacos : hasLinux;
    block.classList.toggle("hidden", !show);
  });
}
function setPlatformMode(mode) {
  const qty = currentPlatformQuantities();
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0) || 10;
  if (["android","ios","windows","macos","linux"].includes(mode)) {
    qty[mode] = qty[mode] || 10;
    for (const platform of Object.keys(qty)) if (platform !== mode) qty[platform] = 0;
  } else if (mode === "mixed") {
    qty.android = Math.ceil(total / 2);
    qty.ios = Math.floor(total / 2);
    qty.windows = 0; qty.macos = 0; qty.linux = 0;
  } else if (mode === "desktop") {
    qty.android = 0; qty.ios = 0;
    qty.windows = Math.ceil(total / 3);
    qty.macos = Math.floor(total / 3);
    qty.linux = total - qty.windows - qty.macos;
  } else if (mode === "all") {
    qty.android = Math.ceil(total / 5);
    qty.ios = Math.floor(total / 5);
    qty.windows = Math.floor(total / 5);
    qty.macos = Math.floor(total / 5);
    qty.linux = total - qty.android - qty.ios - qty.windows - qty.macos;
  }
  state.platformMode = mode;
  $("uaAndroidQty").value = qty.android; $("uaIosQty").value = qty.ios;
  $("uaWindowsQty").value = qty.windows; $("uaMacosQty").value = qty.macos; $("uaLinuxQty").value = qty.linux;
  updateUaTotals();
}
function applyBatchPreset(total) {
  const qty = {android:0,ios:0,windows:0,macos:0,linux:0};
  if (["android","ios","windows","macos","linux"].includes(state.platformMode)) qty[state.platformMode] = total;
  else if (state.platformMode === "mixed") {
    qty.android = Math.ceil(total / 2); qty.ios = Math.floor(total / 2);
  } else if (state.platformMode === "desktop") {
    qty.windows = Math.ceil(total / 3);
    qty.macos = Math.floor(total / 3);
    qty.linux = total - qty.windows - qty.macos;
  } else {
    qty.android = Math.ceil(total / 5);
    qty.ios = Math.floor(total / 5);
    qty.windows = Math.floor(total / 5);
    qty.macos = Math.floor(total / 5);
    qty.linux = total - qty.android - qty.ios - qty.windows - qty.macos;
  }
  $("uaAndroidQty").value = qty.android; $("uaIosQty").value = qty.ios;
  $("uaWindowsQty").value = qty.windows; $("uaMacosQty").value = qty.macos; $("uaLinuxQty").value = qty.linux;
  document.querySelectorAll("[data-batch-preset]").forEach(button => button.classList.toggle("active", Number(button.dataset.batchPreset) === total));
  updateUaTotals();
}
function syncPlatformModeFromQuantities() {
  const qty = currentPlatformQuantities();
  const active = Object.keys(qty).filter(platform => qty[platform] > 0);
  if (active.length === 1) state.platformMode = active[0];
  else if (active.length === 2 && active.includes("android") && active.includes("ios")) state.platformMode = "mixed";
  else if (active.length > 1 && active.every(platform => ["windows","macos","linux"].includes(platform))) state.platformMode = "desktop";
  else if (active.length > 1) state.platformMode = "all";
  updatePlatformCards();
}

function updateUaTotals() {
  const qty = currentPlatformQuantities();
  for (const platform of ["android","ios","windows","macos","linux"]) {
    const capped = Math.max(0, Math.min(500, qty[platform]));
    const title = platform[0].toUpperCase() + platform.slice(1);
    $(`ua${title}Qty`).value = capped;
    $(`ua${title}Range`).value = capped;
    qty[platform] = capped;
  }
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0);
  const summary = platformQuantitySummary(qty);
  $("uaTotal").textContent = total;
  $("uaReadySummary").textContent = summary;
  if ($("uaBatchSummary")) $("uaBatchSummary").textContent = summary;
  $("generateButtonCount").textContent = total;
  $("generateButton").disabled = state.catalogLoading || !state.data || total < 1 || total > 500;
  $("batchLimitNote").textContent = total > 500 ? "Reduce one or more platform quantities." : `${500 - total} slots remaining in this batch.`;
  document.querySelectorAll("[data-batch-preset]").forEach(button => button.classList.toggle("active", Number(button.dataset.batchPreset) === total));
  updatePlatformCards();
  updateUaFlowSummary();
}

function localeMeta() {
  const code = $("uaCountry").value;
  const entry = UA_COUNTRIES.find(x => x[0] === code);
  const automaticLanguage = entry?.[2] && entry[2] !== "auto" ? entry[2] : "en-US";
  const language = $("uaLanguage").value === "auto" ? automaticLanguage : $("uaLanguage").value;
  return { country: code || null, language, acceptLanguage: `${language},${language.split("-")[0]};q=0.9` };
}

function getSelectedBrowsers(platform) {
  return [...document.querySelectorAll(`[data-browser][data-platform="${platform}"]:checked`)].map(x => x.dataset.browser);
}
const BROWSER_LABELS = { chrome:"Chrome", safari:"Safari", firefox:"Firefox", edge:"Edge", opera:"Opera", webview:"WebView", yandex:"Yandex", headless:"Headless Chrome" };
function browserVersionInputId(platform, browser) {
  const ids = {
    android: { chrome:"uaChromeVersion", firefox:"uaFirefoxAndroidVersion", edge:"uaEdgeAndroidVersion", opera:"uaOperaVersion", webview:"uaChromiumEngineVersion", yandex:"uaYandexAndroidVersion" },
    ios: { safari:"uaSafariVersion", chrome:"uaChromeIosVersion", firefox:"uaFirefoxIosVersion", edge:"uaEdgeIosVersion", opera:"uaOperaIosVersion", yandex:"uaYandexIosVersion" },
    windows: { chrome:"uaChromeWindowsVersion", firefox:"uaFirefoxWindowsVersion", edge:"uaEdgeWindowsVersion", opera:"uaOperaWindowsVersion", yandex:"uaYandexWindowsVersion" },
    macos: { safari:"uaSafariMacosVersion", chrome:"uaChromeMacosVersion", firefox:"uaFirefoxMacosVersion", edge:"uaEdgeMacosVersion", opera:"uaOperaMacosVersion", yandex:"uaYandexMacosVersion" },
    linux: { chrome:"uaChromeLinuxVersion", firefox:"uaFirefoxLinuxVersion", edge:"uaEdgeLinuxVersion", opera:"uaOperaLinuxVersion", headless:"uaChromeLinuxVersion" }
  };
  return ids[platform]?.[browser] || "";
}
function browserUsable(platform, browser) {
  if (browser === "yandex" && !["android", "ios"].includes(platform)) return false;
  return Boolean(browserVersion(platform, browser));
}
let activeYandexPairs = {};
function yandexObservedPairs(platform) {
  const record = state.browserVersionCatalog?.records?.find(item => item.platform === platform && item.browser === "yandex");
  return Array.isArray(record?.observedPairs) ? record.observedPairs : [];
}
function activeYandexPairFor(platform, productVersion) {
  const active = activeYandexPairs?.[platform];
  if (active && String(active.productVersion) === String(productVersion)) return active;
  return yandexObservedPairs(platform).find(pair => String(pair.productVersion) === String(productVersion)) || null;
}
function browserVersion(platform, browser) {
  if (platform === "ios" && browser === "opera") {
    return $("uaVersionMode")?.value === "manual" ? ($(browserVersionInputId(platform, browser))?.value.trim() || "") : "";
  }
  if (["android", "ios", "windows", "macos", "linux"].includes(platform) && browser === "yandex") {
    const record = state.browserVersionCatalog?.records?.find(item => item.platform === platform && item.browser === "yandex");
    const mode = $("uaVersionMode")?.value || "latest";
    if (record?.status === "candidate" && Array.isArray(record.observedPairs) && record.observedPairs.length) {
      const pool = record.observedPairs;
      const pair = mode === "random10"
        ? pool[Math.floor(Math.random() * Math.min(10, pool.length))]
        : pool.find(item => item.id === record.latestObservedPairId) || null;
      if (!pair) return "";
      activeYandexPairs[platform] = pair;
      return String(pair.productVersion || "");
    }
    if (record?.status === "verified" && record.productVersion && record.engineVersion) {
      if (mode === "manual") return $(browserVersionInputId(platform, browser))?.value.trim() || String(record.productVersion);
      if (mode === "latest") return String(record.productVersion);
    }
    return "";
  }
  if (browser !== "webview" && $("uaVersionMode")?.value === "random10") {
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
    if (list.length) return list[Math.floor(Math.random() * Math.min(10, list.length))];
  }
  const id = browserVersionInputId(platform, browser);
  return id ? $(id)?.value.trim() || "" : "";
}

function buildBrowserUa(platform, device, osVersion, browser, versionOverride = null) {
  if (browser === "headless" && platform !== "linux") throw new Error("Headless Chrome is only available for Linux.");
  const version = versionOverride ?? browserVersion(platform, browser);
  if (platform === "android" && browser === "yandex") {
    const pair = activeYandexPairFor("android", version);
    if (!pair?.engineVersion) throw new Error(`Yandex Android product version ${version || "(missing)"} has no exact observed Chromium pair.`);
    const androidModel = device.uaModel || device.id;
    return `Mozilla/5.0 (Linux; arm_64; Android ${osVersion}; ${androidModel}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${pair.engineVersion} YaBrowser/${pair.productVersion} Mobile Safari/537.36`;
  }
  if (platform === "ios" && browser === "yandex") {
    const pair = activeYandexPairFor("ios", version);
    if (!pair?.engineVersion) throw new Error(`Yandex iOS product version ${version || "(missing)"} has no exact observed CriOS pair.`);
    const iosToken = String(osVersion).replace(/\./g, "_");
    const yaApp = pair.yaAppIos ? ` YaApp_iOS/${pair.yaAppIos} YaApp_iOS_Browser/${pair.yaAppIos}` : "";
    return `Mozilla/5.0 (iPhone; CPU iPhone OS ${iosToken} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${pair.versionToken} CriOS/${pair.engineVersion} YaBrowser/${pair.productVersion}${yaApp} SA/3 Mobile/15E148 Safari/604.1`;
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
      const linuxPreset = LINUX_OS_PRESETS.find(item => item.id === ($("uaLinuxOs")?.value || "generic-linux"));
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
      const chromiumInput = platform === "windows" ? "uaChromeWindowsVersion" : "uaChromeMacosVersion";
      const chromiumVersion = $("uaVersionMode")?.value === "manual"
        ? ($(chromiumInput)?.value.trim() || "")
        : String(record?.engineVersion ?? "").trim();
      if (!chromiumVersion) throw new Error("Yandex Chromium engine version is required.");
      if (!version) throw new Error("Yandex product version is required.");
      if (platform === "windows") {
        return `Mozilla/5.0 (${chromiumPlatform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromiumVersion} YaBrowser/${version} Safari/537.36`;
      }
      const selectedOs = state.desktopCatalog?.platforms?.macos?.osVersions?.find(item => item.version === osVersion);
      const macToken = String(osVersion).match(/^\d+(?:\.\d+){2}$/)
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
  const engineVersion = $("uaChromiumEngineVersion")?.value.trim() || "";
  if (platform === "android") {
    if (browser === "chrome") {
      const v = version;
      if (!v) throw new Error("Chrome version is required. Enter a version or select a catalog version.");
      return `Mozilla/5.0 (Linux; Android ${osVersion}; ${model}${build ? ` Build/${build}` : ""}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v} Mobile Safari/537.36`;
    }
    if (browser === "webview") {
      if (!engineVersion) throw new Error("Chromium engine version is required. Enter a version or select a catalog version.");
      return `Mozilla/5.0 (Linux; Android ${osVersion}; ${model}${build ? ` Build/${build}` : ""}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/${engineVersion} Mobile Safari/537.36`;
    }
    if (!version) throw new Error(`${BROWSER_LABELS[browser] || browser} Android version is required. Open Advanced options.`);
    if (browser === "firefox") return `Mozilla/5.0 (Android ${osVersion}; Mobile; rv:${version}) Gecko/${version} Firefox/${version}`;
    if (!engineVersion) throw new Error("Chromium engine version is required for Edge and Opera. Enter a version or select a catalog version.");
    const base = `Mozilla/5.0 (Linux; Android ${osVersion}; ${model}${build ? ` Build/${build}` : ""}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${engineVersion} Mobile Safari/537.36`;
    if (browser === "edge") return `${base} EdgA/${version}`;
    if (browser === "opera") return `${base} OPR/${version}`;
  }
  const ios = String(osVersion).replace(/\./g, "_");
  const mobileBuild = build || "15E148";
  const head = `Mozilla/5.0 (iPhone; CPU iPhone OS ${ios} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) `;
  if (browser === "opera") {
    const compatibilityVersion = $("uaOperaIosCompatVersion")?.value.trim() || "";
    if (!version) throw new Error("iPhone Opera OPT version is required.");
    if (!compatibilityVersion) throw new Error("iPhone Opera Version token is required.");
    return `${head}Version/${compatibilityVersion} Mobile/15E148 Safari/604.1 OPT/${version}`;
  }
  if (browser === "yandex") {
    const compatibilityVersion = $("uaYandexIosCompatVersion")?.value.trim() || "";
    if (!version) throw new Error("Yandex product version is required.");
    if (!compatibilityVersion) throw new Error("Yandex iOS compatibility Version token is required.");
    return `${head}Version/${compatibilityVersion} YaBrowser/${version} Mobile/15E148 Safari/604.1`;
  }
  if (!version) throw new Error(`${BROWSER_LABELS[browser] || browser} iOS version is required. Open Advanced options.`);
  if (browser === "safari") return `${head}Version/${version} Mobile/${mobileBuild} Safari/604.1`;
  if (browser === "chrome") return `${head}CriOS/${version} Mobile/${mobileBuild} Safari/604.1`;
  if (browser === "firefox") return `${head}FxiOS/${version} Mobile/${mobileBuild} Safari/604.1`;
  if (browser === "edge") {
    const compatibilityVersion = $("uaEdgeIosCompatVersion")?.value.trim() || "";
    if (!compatibilityVersion) throw new Error("iPhone Edge compatibility Version token is required.");
    return `${head}EdgiOS/${version} Version/${compatibilityVersion} Mobile/${mobileBuild} Safari/604.1`;
  }
  throw new Error(`Unsupported ${platform} browser: ${browser}`);
}

function buildVerifiedAppUa(appId, platform, device, osVersion) {
  if (!SOCIAL_ACTIVE.has(appId)) throw new Error(socialPolicyReason(appId));
  const row = verifiedTemplates(appId, platform, device)[0];
  if (!row) throw new Error(`${UA_APP_NAMES[appId] || appId} has no verified ${platform} template for exact device variant ${device?.uaModel || device?.model || "unknown"}.`);
  const context = uaSlotContext(device, osVersion, appId, platform);
  if (appId === "messenger" && platform === "android" && row.appVersion && context.appVersion !== row.appVersion) {
    throw new Error(`Messenger verified template blocked: only FBAV/${row.appVersion} is evidence-approved.`);
  }
  if (appId === "instagram" && platform === "android") {
    if (!context.instagramVendor || !context.instagramChipset) {
      throw new Error("Instagram verified template blocked: exact instagramVendor/instagramChipset evidence is missing for this device.");
    }
    if (!row.instagramVersion || context.appVersion !== row.instagramVersion) {
      throw new Error(`Instagram verified template blocked: no verified trailing/install number is recorded for app version ${context.appVersion || "(missing)"}.`);
    }
    if (!/^\d+$/.test(String(row.instagramInstallId || ""))) {
      throw new Error("Instagram verified template blocked: immutable instagramInstallId is missing from the verified template record.");
    }
    context.instagramInstallId = String(row.instagramInstallId);
  }
  const ua = fillUaTemplate(row.template || "", context, appId, platform);
  if (!socialTokenValid(appId, ua)) throw new Error("Missing app-specific UA token");
  return { ua, appVersion: context.appVersion, appBuild: context.appBuild, templateId: row.id || `${appId}-${platform}`, evidence: row.evidence || [] };
}
function chooseOsVersion(device, platform) {
  const select = $(platform === "android" ? "uaAndroidOs" : "uaIosOs");
  const value = select.value;
  const supported = device.osVersions || [];
  if (!supported.length) throw new Error(`${device.model} has no supported OS versions in the catalog.`);
  if (platform === "android" && supported.some(v => !/^\d+(?:\.\d+)*$/.test(String(v)))) throw new Error(`${device.model} has no verified Android UA OS-version token; its source OS label is not an Android version.`);
  if (value === "latest") return numericVersionSort(supported).at(-1);
  if (value === "random") return supported[Math.floor(Math.random() * supported.length)];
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
  const selected = $("uaLinuxOs")?.value || "generic-linux";
  return LINUX_OS_PRESETS.find(record => record.id === selected) || LINUX_OS_PRESETS[0];
}
function chooseDesktopOs(platform) {
  const select = $(platform === "windows" ? "uaWindowsOs" : "uaMacosOs");
  const records = desktopOsVersions(platform);
  if (!records.length) throw new Error(`${platform} OS release catalog is unavailable.`);
  const value = select?.value || "latest";
  if (value === "latest") return records[0];
  if (value === "random") return records[Math.floor(Math.random() * records.length)];
  const selected = records.find(record => record.id === value);
  if (!selected) throw new Error(`Selected ${platform} release is not in the desktop catalog.`);
  return selected;
}

function deviceSchedule(platform, quantity, mode) {
  const all = platformDevices(platform);
  const chosenIds = state.selectedDevices[platform] || [];
  let pool = ["random", "balanced"].includes(mode) ? all.filter(d => !d._nexoraResearch && !d.generationBlockReason) : all.filter(d => chosenIds.includes(d.id));
  const held = pool.filter(d => d.generationBlockReason && Number(state.customQuantities[d.id] || 0) > 0);
  if (held.length) throw new Error(`${held.map(d => d.model).join(", ")}: ${held[0].generationBlockReason}`);
  pool = pool.filter(d => !d.generationBlockReason);
  const osSelect = $(platform === "android" ? "uaAndroidOs" : "uaIosOs");
  const requestedOs = osSelect?.value || "latest";
  if (requestedOs !== "latest" && requestedOs !== "random") {
    // Exact-UA research candidates are not synthesized against the fixture OS selector.
    if (mode === "custom") {
      const invalid = pool.filter(d => !d._nexoraResearch && Number(state.customQuantities[d.id] || 0) > 0 && !(d.osVersions || []).includes(requestedOs));
      if (invalid.length) throw new Error(`${invalid.map(d => d.model).join(", ")} do not support OS ${requestedOs}.`);
    } else {
      pool = pool.filter(d => d._nexoraResearch || (d.osVersions || []).includes(requestedOs));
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
  return Array.from({length:quantity}, () => pool[Math.floor(Math.random()*pool.length)]);
}

function generateUaBatch() {
  if (state.catalogLoading || !state.data || state.devices.length !== state.expectedFixtureCount) throw new Error("Verified fixture catalog is not ready.");
  activeYandexPairs = {};
  activeAppPairs = { android: computeActiveAppPairs("android"), ios: computeActiveAppPairs("ios") };
  try { return generateUaBatchInner(); } finally { activeAppPairs = null; activeYandexPairs = {}; }
}
function generateUaBatchInner() {
  const social = state.genMode === "social";
  const qty = currentPlatformQuantities();
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0);
  if (!total || total > 500) throw new Error("Choose a total between 1 and 500.");
  if ($("uaIncludeApps")?.checked || social) {
    for (const p of ["android", "ios"]) {
      if (!qty[p]) continue;
      const appCount = selectedAppsFor(p).filter(id => social ? appCompletable(id, p) : appGeneratable(id, p)).length;
      if (appCount > qty[p]) throw new Error(`${p === "android" ? "Android" : "iOS"}: ${appCount} apps are selected for generation but the ${p === "android" ? "Android" : "iOS"} quantity is ${qty[p]}. Increase the quantity or remove some apps.`);
    }
  }
  const mode = document.querySelector('input[name="uaDistribution"]:checked')?.value || "random";
  const locale = localeMeta();
  const dedupe = $("uaDeduplicate").checked;
  const output = [], seen = new Set();
  const warnings = [];
  let duplicatesBlocked = 0;
  for (const platform of ["android","ios","windows","macos","linux"]) {
    if (!qty[platform]) continue;
    const isDesktop = ["windows","macos","linux"].includes(platform);
    if (social && isDesktop) continue;
    const platformLabel = platform === "android" ? "Android" : platform === "ios" ? "iOS" : platform === "windows" ? "Windows" : platform === "macos" ? "macOS" : "Linux";
    const selectedBrowsers = getSelectedBrowsers(platform);
    const browsers = selectedBrowsers.filter(b => browserUsable(platform, b));
    const skippedBrowsers = selectedBrowsers.filter(b => !browserUsable(platform, b));
    if (!social && browsers.includes("yandex")) {
      warnings.push(`Yandex ${platformLabel} - UNVERIFIED OBSERVED-PAIR CANDIDATE; output uses only recorded product/engine pairs, not the current unevidenced train.`);
    }
    const selectedAppIds = !isDesktop && $("uaIncludeApps").checked
      ? selectedAppsFor(platform).filter(id => appGeneratable(id, platform))
      : [];
    let appSequence = null;
    if (social && !isDesktop) {
      const selected = selectedAppsFor(platform);
      const gen = selected.filter(id => appCompletable(id, platform));
      for (const id of selected) if (!gen.includes(id)) warnings.push(`${UA_APP_NAMES[id] || id} - ${SOCIAL_ACTIVE.has(id) ? "no completable format" : socialPolicyReason(id)} for ${platformLabel}.`);
      appSequence = [];
      if (gen.length) {
        const base = Math.floor(qty[platform] / gen.length), rem = qty[platform] % gen.length;
        const counts = gen.map((_, ix) => base + (ix < rem ? 1 : 0));
        let remaining = qty[platform];
        while (remaining > 0) for (let ix = 0; ix < gen.length && remaining > 0; ix++) { if (counts[ix] > 0) { appSequence.push(gen[ix]); counts[ix]--; remaining--; } }
      }
    }
    if (social && !isDesktop) {
      if (!appSequence.length) {
        if (!selectedAppsFor(platform).length) warnings.push(`No apps selected for ${platformLabel} - select at least one app to generate app User-Agents.`);
        continue;
      }
    } else if (!browsers.length && !selectedAppIds.length) {
      if (skippedBrowsers.length) warnings.push(...skippedBrowsers.map(b => b === "yandex" && isDesktop ? `Yandex ${platformLabel} unavailable - no observed User-Agent evidence yet; generation is blocked.` : `${BROWSER_LABELS[b] || b} ${platformLabel} version is required. Open Advanced options.`));
      else warnings.push(`Choose a compatible ${platformLabel} browser${isDesktop ? "" : " or an in-app app"}.`);
      continue;
    }
    if (!social && skippedBrowsers.length) warnings.push(...skippedBrowsers.map(b => b === "yandex" && isDesktop ? `Yandex ${platformLabel} unavailable - no observed User-Agent evidence yet; generation is blocked.` : `${BROWSER_LABELS[b] || b} skipped - no version set in Advanced options.`));
    const schedule = isDesktop
      ? Array.from({length: qty[platform]}, () => null)
      : deviceSchedule(platform, qty[platform], mode);
    let browserCursor = 0;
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
        // Research candidates reproduce a complete observed UA verbatim; OS selection is metadata-only.
        // Do not block them on fixture OS support or a user-selected OS filter.
        osVersion = device?._nexoraResearch ? (device.osVersions?.[0] || "observed") : chooseOsVersion(device, platform);
      }
      const useApp = !isDesktop && (appSequence ? i < appSequence.length : i < selectedAppIds.length);
      let ua, browser, selectedBrowserVersion = null, appId = null, appVersion = null, appBuild = null, templateId = null, templateEvidence = [], appSource = null;
      const researchCandidate = Boolean(device?._nexoraResearch);
      if (researchCandidate) {
        const evidence = device._nexoraResearch;
        if (social) {
          warnings.push(`${device.brand} ${device.model} research records are Browser-only observed-UA previews; Social generation is blocked.`);
          continue;
        }
        if (evidence.grade !== "B2" || !evidence.selectable || !evidence.fullUa ||
            window.NEXORA_CONFIG?.researchActivationEnabled !== false ||
            !window.NEXORA_CONFIG?.researchCandidatePreviewEnabled) {
          warnings.push(`${device.brand} ${device.model} is ${evidence.status || "research-only"}; no generation output is authorized.`);
          continue;
        }
        appSource = "research-observed-candidate";
        ua = evidence.fullUa;
        browser = "Observed UA";
        templateId = `research-observed-${device.id}`;
        templateEvidence = [{ sourceUrl: evidence.sourceUrl, evidenceGrade: evidence.grade, sourceBatch: evidence.sourceBatch, note: "Verbatim observed User-Agent; no synthesis or slot substitution." }];
        if (!warnings.includes("B2 observed-UA candidates are unverified staging previews. Their source User-Agent strings are reproduced exactly.")) {
          warnings.push("B2 observed-UA candidates are unverified staging previews. Their source User-Agent strings are reproduced exactly.");
        }
      } else if (useApp) {
        appId = appSequence ? appSequence[i] : selectedAppIds[i];
        applyPerUaRandomAppPair(platform, appId);
        if (verifiedTemplates(appId, platform).length > 0) {
          try {
            const built = buildVerifiedAppUa(appId, platform, device, osVersion);
            appSource = "verified-app-template";
            ua = built.ua; appVersion = built.appVersion; appBuild = built.appBuild; templateId = built.templateId; templateEvidence = built.evidence; browser = "In-app";
          } catch (e) {
            const failedApp = appId;
            warnings.push(`${UA_APP_NAMES[failedApp] || failedApp} verified output blocked for ${device.uaModel || device.model}: ${e.message || "verified template could not be completed"}.`);
            appId = null; appSource = null; appVersion = null; appBuild = null; templateId = null; templateEvidence = [];
            if (social || !browsers.length) continue;
            browser = browsers[browserCursor++ % browsers.length];
            selectedBrowserVersion = browserVersion(platform, browser);
            ua = buildBrowserUa(platform, device, osVersion, browser, selectedBrowserVersion);
          }
        } else {
          try {
            appSource = "candidate-app-template";
            const built = buildCandidateAppUa(appId, platform, device, osVersion);
            ua = built.ua; appVersion = built.appVersion; appBuild = built.appBuild; templateId = built.templateId; templateEvidence = built.evidence; if (built.osVersion) osVersion = built.osVersion; browser = "In-app";
          } catch (e) {
            warnings.push(appId === "threads" ? `Threads - no observed Barcelona pair for exact device variant ${device.uaModel || device.model} on Android; skipped.` : `${UA_APP_NAMES[appId] || appId} - no completable format for ${platformLabel}.`);
            appId = null; appSource = null;
            if (social || !browsers.length) continue;
            browser = browsers[browserCursor++ % browsers.length];
            selectedBrowserVersion = browserVersion(platform, browser);
            ua = buildBrowserUa(platform, device, osVersion, browser, selectedBrowserVersion);
          }
        }
      } else {
        if (!browsers.length) continue;
        browser = browsers[browserCursor++ % browsers.length];
        selectedBrowserVersion = browserVersion(platform, browser);
        ua = buildBrowserUa(platform, device, osVersion, browser, selectedBrowserVersion);
      }
      if (social && !socialTokenValid(appId, ua)) { warnings.push("Social output blocked: missing eligible app token."); continue; }
      if (dedupe && seen.has(ua)) { duplicatesBlocked++; continue; }
      seen.add(ua);
      const buildId = (isDesktop || researchCandidate) ? null : (device.builds?.[osVersion] || device.buildsRecent?.find(x => String(x.version) === String(osVersion))?.build || null);
      const resolvedBrowserVersion = (appId || researchCandidate) ? null : selectedBrowserVersion;
      const yandexPair = !appId && browser === "yandex" ? activeYandexPairFor(platform, selectedBrowserVersion) : null;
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
        browserVersionSource: researchCandidate ? "observed-source" : yandexPair ? "observed-pair-candidate" : appId ? (appSource === "candidate-app-template" ? "candidate-template" : "verified-template") : (isDesktop ? (desktopBrowser ? "desktop-catalog" : "manual") : (platform === "android" && ["chrome","webview"].includes(browser) && !$(versionInputId)?.dataset.manual ? "database" : "manual")),
        appId, appVersion, appBuild, templateId: yandexPair ? `observed-yandex-${yandexPair.id}` : templateId, templateEvidence: yandexPair ? [{sourceUrl:yandexPair.sourceUrl,crawledAt:yandexPair.crawledAt,channel:yandexPair.channel || "stable",productVersion:yandexPair.productVersion,engineVersion:yandexPair.engineVersion}] : templateEvidence, templateStatus: researchCandidate || (appId && appSource === "candidate-app-template") ? "candidate" : appId ? "verified" : yandexPair ? "candidate" : null, userAgent: ua,
        country: locale.country, language: locale.language, acceptLanguage: locale.acceptLanguage,
        catalogDataVersion: meta().dataVersion || null,
        desktopCatalogDate: isDesktop ? state.desktopCatalog?.collectedAt || null : null,
        sourceType: researchCandidate ? "research-observed-candidate" : yandexPair ? "observed-pair-candidate" : appId ? appSource : "browser-template",
        note: researchCandidate ? "Verbatim observed User-Agent candidate. No UA fields were synthesized." : platformNote
      });
    }
  }
  state.duplicatesBlocked = duplicatesBlocked;
  state.uaWarnings = [...new Set(warnings)];
  if (!output.length && warnings.length) throw new Error(warnings.join(" "));
  return output;
}

function getFilteredUaRows() {
  return (state.dataset || []).map((record, index) => ({ record, index })).filter(({ record }) => {
    if (state.resultFilter === "android") return record.platform === "Android";
    if (state.resultFilter === "ios") return record.platform === "iOS";
    if (state.resultFilter === "windows") return record.platform === "Windows";
    if (state.resultFilter === "macos") return record.platform === "macOS";
    if (state.resultFilter === "linux") return record.platform === "Linux";
    if (state.resultFilter === "apps") return Boolean(record.appId);
    return true;
  });
}

function fitUaResultEditors(root = $("uaResultsList")) {
  if (!root) return;
  root.querySelectorAll(".ua-result-editor").forEach(editor => {
    editor.style.height = "auto";
    editor.style.height = `${Math.max(editor.scrollHeight, 32)}px`;
  });
}

let uaVirtualScrollFrame = 0;
const uaVirtualHeights = new Map();
let uaVirtualFilter = "all";
function parsedUaBreakdown(record) {
  const browserNames = { chrome:"Chrome", safari:"Safari", firefox:"Firefox", edge:"Edge", opera:"Opera", webview:"WebView", yandex:"Yandex", headless:"Headless Chrome" };
  const browser = record.appId ? (UA_APP_NAMES[record.appId] || record.appId) : (browserNames[record.browser] || record.browser || "Unknown");
  const version = record.appVersion || record.browserVersion || "Not recorded";
  const os = `${record.platform || "Unknown"}${record.osVersion ? ` ${record.osVersion}` : ""}`;
  const device = record.deviceModel || record.brand || (record.platform && ["Windows","macOS","Linux"].includes(record.platform) ? `${record.platform} desktop` : "Not recorded");
  return `<div class="ua-result-breakdown" aria-label="Parsed User-Agent details"><span><b>Browser</b> ${esc(browser)}</span><span><b>Version</b> ${esc(version)}</span><span><b>OS</b> ${esc(os)}</span><span><b>Device</b> ${esc(device)}</span></div>`;
}
function virtualWindow(items, container, preserveScroll = false) {
  const estimate = 174, viewport = Math.max(container.clientHeight || 620, 420), scrollTop = container.scrollTop;
  let start = 0, offset = 0;
  while (start < items.length) { const h = uaVirtualHeights.get(items[start].index) || estimate; if (offset + h > scrollTop) break; offset += h; start++; }
  start = Math.max(0, start - 8);
  let top = 0; for (let i=0;i<start;i++) top += uaVirtualHeights.get(items[i].index) || estimate;
  let end = start, height = 0; const target = viewport + estimate * 16;
  while (end < items.length && height < target) { height += uaVirtualHeights.get(items[end].index) || estimate; end++; }
  return { start, end, top, bottom: items.slice(end).reduce((sum,item)=>sum+(uaVirtualHeights.get(item.index)||estimate),0), scrollTop };
}
function renderUaResultsView(options = {}) {
  const rows = state.dataset || [];
  const filtered = getFilteredUaRows();
  const copyAll = $("copyDataset");
  if (copyAll) { copyAll.textContent = state.resultFilter === "all" ? `Copy all (${filtered.length})` : `Copy filtered (${filtered.length})`; copyAll.disabled = !filtered.length; copyAll.setAttribute("aria-label", `Copy ${filtered.length} ${state.resultFilter === "all" ? "all" : "filtered"} User-Agents`); }
  const downloadAll = $("downloadDataset");
  if (downloadAll) downloadAll.disabled = !filtered.length;
  $("uaResultTotal").textContent = rows.length;
  $("uaResultAndroid").textContent = rows.filter(x => x.platform === "Android").length;
  $("uaResultIos").textContent = rows.filter(x => x.platform === "iOS").length;
  $("uaResultWindows").textContent = rows.filter(x => x.platform === "Windows").length;
  $("uaResultMacos").textContent = rows.filter(x => x.platform === "macOS").length;
  if ($("uaResultLinux")) $("uaResultLinux").textContent = rows.filter(x => x.platform === "Linux").length;
  const candidateRows = rows.filter(x => x.templateStatus === "candidate").length;
  const skippedCount = (state.uaWarnings || []).length;
  $("uaResultSubtitle").textContent = rows.length
    ? `${rows.length} generated · ${meta().dataVersion || "local catalog"}${candidateRows ? ` · ${candidateRows} unverified candidate` : ""}${state.duplicatesBlocked ? ` · ${state.duplicatesBlocked} duplicates skipped` : ""}${skippedCount ? ` · ${skippedCount} skipped` : ""}`
    : skippedCount ? `0 generated · ${meta().dataVersion || "local catalog"} · ${skippedCount} skipped` : "Your batch will appear here.";
  const modeContext = $("uaResultsModeContext");
  const shownMode = state.resultsDisplayMode || state.genMode;
  if (modeContext) modeContext.textContent = shownMode === "social" ? "Social Media · app User-Agent profiles only" : "Browser · browser User-Agent profiles";
  let warnEl = $("uaBatchWarnings");
  if (!warnEl && $("uaResultSubtitle")) {
    warnEl = document.createElement("div"); warnEl.id = "uaBatchWarnings";
    warnEl.className = "ua-batch-warnings hidden"; $("uaResultSubtitle").after(warnEl);
  }
  if (warnEl) {
    const warns = state.uaWarnings || [];
    warnEl.classList.toggle("hidden", !warns.length);
    warnEl.dataset.tier = "skipped";
    warnEl.setAttribute("aria-label", `${warns.length} skipped item${warns.length === 1 ? "" : "s"}`);
    warnEl.innerHTML = warns.map(w => `<p class="ua-skipped-item"><span class="ua-warning-tier">SKIPPED</span><span>${esc(w)}</span></p>`).join("");
  }
  const hasBatch = rows.length > 0;
  const emptyTitle = $("generatorPreview")?.querySelector("strong");
  const emptyCopy = $("generatorPreview")?.querySelector("p");
  if (emptyTitle) emptyTitle.textContent = `No ${shownMode === "social" ? "Social Media" : "Browser"} batch yet`;
  if (emptyCopy) emptyCopy.textContent = "Generate to create this mode's results.";
  $("generatorPreview").classList.toggle("hidden", hasBatch);
  $("uaResultsList").classList.toggle("hidden", !hasBatch);
  $("exportActions").classList.toggle("hidden", !hasBatch);
  $("resultsBatchActions")?.classList.toggle("hidden", !hasBatch || !filtered.length);
  const copyAllButton = $("copyDataset");
  if (copyAllButton) copyAllButton.textContent = state.resultFilter === "all" ? `Copy all (${filtered.length})` : `Copy filtered (${filtered.length})`;
  const downloadButton = $("downloadDataset");
  if (downloadButton) downloadButton.setAttribute("aria-label", state.resultFilter === "all" ? `Download all ${filtered.length} results` : `Download ${filtered.length} filtered results`);
  if (!hasBatch) return;

  const listNode = $("uaResultsList");
  if (uaVirtualFilter !== state.resultFilter) { uaVirtualFilter = state.resultFilter; if (!options.fromScroll) listNode.scrollTop = 0; }
  listNode.classList.add("virtualized");
  const windowed = virtualWindow(filtered, listNode, Boolean(options.fromScroll));
  const visible = filtered.slice(windowed.start, windowed.end);
  if (!filtered.length) {
    listNode.innerHTML = `<div class="ua-filter-empty" role="status"><strong>No results match this filter.</strong><span>Try another result category or return to all results.</span><button type="button" class="ua-filter-reset" data-reset-result-filter>Show all results</button></div>`;
    return;
  }
  listNode.innerHTML = `<div class="ua-virtual-spacer" aria-hidden="true" style="height:${windowed.top}px"></div>` + visible.map(({ record: r, index: i }) => {
    const title = r.appId ? (UA_APP_NAMES[r.appId] || r.appId) : ({ chrome:"Chrome", safari:"Safari", firefox:"Firefox", edge:"Edge", opera:"Opera", webview:"WebView", yandex:"Yandex" }[r.browser] || r.browser);
    const isSocial = Boolean(r.appId);
    const browserLabel = String(r.browser || "browser").toLowerCase();
    const platformKey = r.platform === "Android" ? "android"
      : r.platform === "iOS" ? "apple"
      : r.platform === "Windows" ? "windows"
      : r.platform === "Linux" ? "linux" : "macos";
    const iconLine = isSocial
      ? `<div class="ua-result-iconline" aria-label="Device, operating system and app icons">
          ${brandLogo(brandKey(r.brand), r.brand || r.deviceModel || "Device", "ua-card-icon")}
          ${brandLogo(platformKey, r.platform || "Operating system", "ua-card-icon")}
          ${brandLogo(r.appId, title, "ua-card-icon")}
        </div>`
      : `<div class="ua-result-iconline ua-result-browserline" aria-label="Device and browser">
          ${brandLogo((r.platform === "Windows" || r.platform === "macOS" || r.platform === "Linux") ? platformKey : brandKey(r.brand), r.platform === "Windows" || r.platform === "macOS" || r.platform === "Linux" ? r.platform : (r.brand || "Device"), "ua-card-icon")}
          <span class="ua-result-model">${esc(r.deviceModel || r.brand || r.platform || "Device")}</span>
          ${brandLogo(browserLabel, title, "ua-card-icon")}
        </div>`;
    const identity = isSocial ? title : (r.deviceModel || r.brand || title);
    const copyButton = `<button class="copy-one ua-result-copy" type="button" data-copy-ua="${i}" aria-label="Copy ${esc(identity)} User-Agent">Copy</button>`;
    const cardIconLine = iconLine.replace("</div>", `${copyButton}</div>`);
    return `<article class="ua-result-item ua-result-minimal ${isSocial ? "ua-result-social" : "ua-result-browser"}">
      ${cardIconLine}
      <div class="ua-result-box">
        <textarea rows="1" class="ua-result-string ua-result-editor" data-edit-ua="${i}" aria-label="${esc(identity)} User-Agent" spellcheck="false">${esc(r.userAgent || "")}</textarea>
      </div>
      ${parsedUaBreakdown(r)}
    </article>`;  }).join("") + `<div class="ua-virtual-spacer" aria-hidden="true" style="height:${windowed.bottom}px"></div>`;
  fitUaResultEditors();
  listNode.querySelectorAll(".ua-result-item").forEach((node, offset) => {
    const recordIndex = visible[offset]?.index;
    if (recordIndex != null) uaVirtualHeights.set(recordIndex, Math.max(130, Math.ceil(node.getBoundingClientRect().height + 14)));
  });
  const topSpacer = listNode.querySelector(".ua-virtual-spacer");
  if (topSpacer && windowed.start) topSpacer.style.height = `${windowed.top}px`;
  if (options.fromScroll && listNode.scrollTop !== windowed.scrollTop) listNode.scrollTop = windowed.scrollTop;
  document.querySelectorAll("[data-result-filter]").forEach(button => {
    const active = button.dataset.resultFilter === state.resultFilter;
    button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active));
  });
  wireLogoFallbacks(); updateUaFlowUi();
}


function renderGeneratorFilters() { setupUaGenerator(); }

function makeDataset() { return generateUaBatch(); }

function renderDatasetPreview() { renderUaResultsView(); }

function downloadText(name, content, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = name; link.style.display = "none";
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function csvValue(value) { const text = typeof value === "object" ? JSON.stringify(value) : String(value ?? ""); return `"${text.replace(/"/g, '""')}"`; }
function exportDataset() {
  const records = getFilteredUaRows().map(x => x.record);
  if (!records.length) { showToast("Nothing to download: this result filter is empty.", "error"); return; }
  const filtered = state.resultFilter !== "all", suffix = filtered ? `-${state.resultFilter}` : "";
  const format = $("uaExportFormat").value;
  const filename = `nexora-user-agents${suffix}.${format}`;
  if (format === "json") downloadText(filename, JSON.stringify({meta:{dataVersion:meta().dataVersion,generatedAt:new Date().toISOString(),count:records.length,filter:state.resultFilter},records},null,2), "application/json");
  else if (format === "csv") { const keys=Object.keys(records[0]); const csv=[keys.map(csvValue).join(","),...records.map(row=>keys.map(key=>csvValue(row[key])).join(","))].join("\n"); downloadText(filename,csv,"text/csv;charset=utf-8"); }
  else downloadText(filename,records.map(row=>row.userAgent).join("\n"),"text/plain;charset=utf-8");
  showToast(`Download started: ${filename} · ${records.length} ${records.length === 1 ? "result" : "results"}.`);
}

function showToast(message, type = "") {
  const toast = document.createElement("div"); toast.className = `toast ${type}`; toast.textContent = message;
  $("toastRegion").appendChild(toast); setTimeout(() => toast.remove(), 3800);
}


const WORKBENCH_SETTINGS_KEY = "nexora_ua_workbench_settings_v1";
function persistWorkbenchSettings() {
  const root = $("uaGenerator"); if (!root) return;
  const values = {};
  root.querySelectorAll("input[id], select[id]").forEach(el => {
    if (el.classList.contains("ua-result-editor")) return;
    values[el.id] = el.type === "checkbox" || el.type === "radio" ? el.checked : el.value;
  });
  values.__state = {
    selectedDevices: state.selectedDevices, customQuantities: state.customQuantities,
    appSelection: state.appSelection, appVersionSettings: state.appVersionSettings,
    platformMode: state.platformMode, appMode: state.appMode, genMode: state.genMode,
    deviceTab: state.deviceTab, drawerOs: state.drawerOs, focusedApp: state.focusedApp
  };
  try { localStorage.setItem(WORKBENCH_SETTINGS_KEY, JSON.stringify(values)); } catch {}
}
function restoreWorkbenchSettings() {
  const root = $("uaGenerator"); if (!root) return;
  let values = null;
  try { values = JSON.parse(localStorage.getItem(WORKBENCH_SETTINGS_KEY) || "null"); } catch {}
  if (!values || typeof values !== "object") return;
  if (values.__state && typeof values.__state === "object") {
    Object.assign(state, values.__state);
    delete values.__state;
  }
  Object.entries(values).forEach(([id,value]) => {
    const el = $(id); if (!el || el.type === "file") return;
    if (el.type === "checkbox" || el.type === "radio") el.checked = Boolean(value);
    else if ([...el.options || []].some(o => o.value === String(value))) el.value = String(value);
    else if (el.tagName === "INPUT") el.value = String(value);
  });
}
function resetWorkbenchSettings() {
  try { localStorage.removeItem(WORKBENCH_SETTINGS_KEY); } catch {}
  location.reload();
}

function bindEvents() {
  restoreWorkbenchSettings();
  let savedTheme = "dark";
  try { savedTheme = localStorage.getItem("nexora_theme") || "dark"; } catch {}
  document.body.classList.toggle("theme-light", savedTheme !== "dark");
  syncKarnIconTheme();
  const themeToggle = $("themeToggle");
  if (themeToggle) {
    const syncThemeToggle = () => {
      syncKarnIconTheme();
      const light = document.body.classList.contains("theme-light");
      themeToggle.setAttribute("aria-pressed", light ? "true" : "false");
      themeToggle.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
      themeToggle.title = light ? "Switch to dark theme" : "Switch to light theme";
      const themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) themeColor.content = light ? "#E9F0EF" : "#101C27";
    };
    syncThemeToggle();
    themeToggle.addEventListener("click", () => {
      document.body.classList.toggle("theme-light");
      try { localStorage.setItem("nexora_theme", document.body.classList.contains("theme-light") ? "light" : "dark"); } catch {}
      syncThemeToggle();
    });
  }
  const setSidebarOpen = open => {
    $("sidebar")?.classList.toggle("open", open);
    $("sidebar")?.setAttribute("aria-hidden", String(getUaExperience() === "phone" && !open));
    $("mobileMenu")?.setAttribute("aria-expanded", String(open));
    $("mobileMenu")?.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    $("sidebarScrim")?.setAttribute("aria-hidden", String(!open));
    document.body.classList.toggle("nav-open", open);
  };
  setSidebarOpen(false);
  $("mobileMenu")?.addEventListener("click", () => setSidebarOpen(!$ ("sidebar")?.classList.contains("open")));
  $("sidebarScrim")?.addEventListener("click", () => setSidebarOpen(false));
  const uaRoot = $("uaGenerator");
  function saveActiveModeResults() {
    // resultsDisplayMode is the authoritative owner of the currently visible
    // batch; do not let a stale transition marker save it under the next mode.
    const key = state.resultsDisplayMode;
    if (key !== "browser" && key !== "social") return;
    state.modeResults[key] = {
      dataset: state.dataset || [], uaWarnings: state.uaWarnings || [],
      duplicatesBlocked: state.duplicatesBlocked || 0,
      resultFilter: state.resultFilter || "all", showAllResults: Boolean(state.showAllResults)
    };
  }
  function restoreModeResults(mode) {
    const saved = state.modeResults[mode];
    // A mode with no saved batch owns an explicit empty result state. Never
    // inherit the currently displayed dataset from the mode being left.
    if (!saved || !Array.isArray(saved.dataset)) {
      state.dataset = [];
      state.uaWarnings = [];
      state.duplicatesBlocked = 0;
      state.resultFilter = "all";
      state.showAllResults = false;
    } else {
      state.dataset = saved.dataset;
      state.uaWarnings = Array.isArray(saved.uaWarnings) ? saved.uaWarnings : [];
      state.duplicatesBlocked = Number(saved.duplicatesBlocked) || 0;
      state.resultFilter = saved.resultFilter || "all";
      state.showAllResults = Boolean(saved.showAllResults);
    }
    state.resultsDisplayMode = mode;
    state._resultsMode = mode;
  }
  function setGenMode(mode) {
    const nextMode = mode === "social" ? "social" : "browser";
    if (state._resultsMode) saveActiveModeResults();
    state.genMode = nextMode;
    restoreModeResults(nextMode);
    try { localStorage.setItem("nexora-gen-mode", state.genMode); } catch (e) {}
    document.querySelectorAll("[data-gen-mode]").forEach(b => {
      const selected = b.dataset.genMode === state.genMode;
      b.classList.toggle("active", selected);
      if (selected) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    const breadcrumb = $("breadcrumbCurrent");
    if (breadcrumb) breadcrumb.textContent = state.genMode === "social" ? "Social Media" : "Browser";
    if (uaRoot) { uaRoot.classList.toggle("mode-social", state.genMode === "social"); uaRoot.classList.toggle("mode-browser", state.genMode !== "social"); }
    const toggle = $("uaIncludeApps");
    if (toggle) toggle.checked = state.genMode === "social";
    const panel = $("uaInAppPanel");
    if (panel) panel.classList.toggle("hidden", state.genMode !== "social");
    const head = document.querySelector('[data-ua-step="browsers"] .ua-section-title h2');
    if (head) head.textContent = state.genMode === "social" ? "Social Media apps" : "Browser selection";
    const sub = document.querySelector('[data-ua-step="browsers"] .ua-section-title p');
    if (sub) sub.textContent = state.genMode === "social" ? "Choose the apps for your Android and iOS User-Agents." : "Choose the browsers you want represented in your generated batch.";
    const totalBreakdown = platformQuantitySummary();
    if ($("uaBatchSummary")) $("uaBatchSummary").textContent = totalBreakdown;
    if ($("uaReadySummary")) $("uaReadySummary").textContent = totalBreakdown;
    if (state.genMode === "social" && ["windows", "macos", "linux"].includes(state.resultFilter)) state.resultFilter = "all";
    if (state.genMode !== "social" && state.resultFilter === "apps") state.resultFilter = "all";
    document.querySelectorAll("[data-result-filter]").forEach(b => b.classList.toggle("active", b.dataset.resultFilter === state.resultFilter));
    if (state.genMode === "social") renderUaApps();
    renderUaResultsView();
    updateUaFlowSummary();
  }
  document.querySelectorAll("[data-gen-mode]").forEach(b => b.addEventListener("click", () => setGenMode(b.dataset.genMode)));
  let savedGenMode = "browser";
  try { savedGenMode = localStorage.getItem("nexora-gen-mode") || "browser"; } catch (e) {}
  try {
    const savedSel = JSON.parse(localStorage.getItem("nexora-app-selection") || "null");
    if (savedSel && Array.isArray(savedSel.android) && Array.isArray(savedSel.ios)) {
      state.appSelection = { android: savedSel.android.filter(id => SOCIAL_ACTIVE.has(id)), ios: savedSel.ios.filter(id => SOCIAL_ACTIVE.has(id)) };
      localStorage.setItem("nexora-app-selection", JSON.stringify(state.appSelection));
    }
  } catch (e) {}
  setGenMode(savedGenMode);
  if (uaRoot) {
    uaRoot.addEventListener("click", event => {
      const nav = event.target.closest("[data-ua-nav-step]");
      if (nav) { navigateUaFlow(nav.dataset.uaNavStep); return; }
      const reset = event.target.closest("[data-reset-ua]");
      if (reset) {
        const record = state.dataset[Number(reset.dataset.resetUa)];
        if (record) { record.userAgent = record.originalUserAgent || record.userAgent; record.modified = false; renderUaResultsView(); }
        return;
      }
    });
    $("uaWizardBack")?.addEventListener("click", () => {
      const index = UA_FLOW_STEPS.findIndex(step => step.id === uaFlowStep);
      if (index > 0) setUaFlowStep(UA_FLOW_STEPS[index - 1].id);
    });
    $("uaWizardNext")?.addEventListener("click", advanceUaFlow);
    $("uaWizardGenerate")?.addEventListener("click", () => $("generateButton")?.click());
    $("uaWizardEdit")?.addEventListener("click", () => setUaFlowStep("options"));
    $("editConfiguration")?.addEventListener("click", () => {
      setUaFlowStep("options", { scroll: false });
      requestAnimationFrame(() => $("uaConfigColumn")?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    });
    $("desktopSummaryAction")?.addEventListener("click", () => {
      if (uaFlowStep === "options") $("generateButton")?.click();
      else if (uaFlowStep === "results") setUaFlowStep("options");
      else advanceUaFlow();
    });
    window.addEventListener("resize", syncUaExperience, { passive: true });
    window.matchMedia?.("(max-width: 1199px)").addEventListener?.("change", syncUaExperience);
    window.matchMedia?.("(max-width: 767px)").addEventListener?.("change", syncUaExperience);
    uaRoot.addEventListener("input", event => {
      const t = event.target;
      const qtyPlatform = ["android","ios","windows","macos","linux"].find(platform => t.id === `ua${platform[0].toUpperCase()+platform.slice(1)}Qty`);
      if (qtyPlatform) { syncPlatformModeFromQuantities(); updateUaTotals(); }
      const rangePlatform = ["android","ios","windows","macos","linux"].find(platform => t.id === `ua${platform[0].toUpperCase()+platform.slice(1)}Range`);
      if (rangePlatform) { $(`ua${rangePlatform[0].toUpperCase()+rangePlatform.slice(1)}Qty`).value = t.value; syncPlatformModeFromQuantities(); updateUaTotals(); }
      if (t.hasAttribute("data-edit-ua")) {
        t.style.height = "auto"; t.style.height = `${Math.max(t.scrollHeight, 32)}px`;
        const record = state.dataset[Number(t.dataset.editUa)];
        if (record) {
          if (!Object.prototype.hasOwnProperty.call(record, "originalUserAgent")) record.originalUserAgent = record.userAgent;
          record.userAgent = t.value;
          record.modified = t.value !== record.originalUserAgent;
          const item = t.closest(".ua-result-item");
          const chip = item?.querySelector(".ua-result-provenance");
          if (chip) chip.innerHTML = `${record.modified ? '<span class="ua-modified-chip">Modified</span>' : '<span class="ua-original-chip">Generated</span>'}<button class="ua-reset-record ${record.modified ? "" : "hidden"}" type="button" data-reset-ua="${Number(t.dataset.editUa)}">Restore original</button>`;
        }
      }
      if (t.id === "uaDeviceSearch") renderUaDevicePicker();
      if (t.id === "uaAppSearch") renderUaApps();
      if (t.id === "uaChromeVersion" || t.id === "uaChromiumEngineVersion") t.dataset.manual = "1";
      if (t.hasAttribute("data-custom-qty")) state.customQuantities[t.dataset.customQty] = Math.max(0, Math.min(500, Number(t.value) || 0));
      updateUaFlowSummary();
    });
    uaRoot.addEventListener("change", event => {
      const t = event.target;
      if (t.name === "uaDistribution") {
        if (t.value === "custom") {
          for (const platform of ["android","ios"]) for (const id of state.selectedDevices[platform]) {
            if (!state.customQuantities[id]) state.customQuantities[id] = 1;
          }
        }
        renderUaDevicePicker();
      }
      if (t.hasAttribute("data-device-id")) {
        const platform = t.dataset.devicePlatform, id = t.dataset.deviceId;
        const list = new Set(state.selectedDevices[platform] || []);
        if (t.checked) { list.add(id); if (!state.customQuantities[id]) state.customQuantities[id] = 1; }
        else list.delete(id);
        state.selectedDevices[platform] = [...list];
        renderUaDevicePicker();
      }
      if (t.id === "uaIncludeApps") setAppsMode(t.checked);
      if (t.id === "uaCountry") { $("uaLanguage").value = "auto"; renderGeneratorFilters(); }
      updateUaFlowSummary();
    });
    uaRoot.addEventListener("click", event => {
      const appToggle = event.target.closest("[data-app-toggle]");
      if (appToggle && !appToggle.disabled && ["android", "ios"].includes(appToggle.dataset.appToggle) && SOCIAL_ACTIVE.has(appToggle.dataset.app) && (selectedAppsFor(appToggle.dataset.appToggle).includes(appToggle.dataset.app) || appOsAvailable(appToggle.dataset.app, appToggle.dataset.appToggle))) {
        const id = appToggle.dataset.app;
        const list = new Set(selectedAppsFor(appToggle.dataset.appToggle));
        if (list.has(id)) list.delete(id); else list.add(id);
        state.appSelection[appToggle.dataset.appToggle] = [...list];
        try { localStorage.setItem("nexora-app-selection", JSON.stringify(state.appSelection)); } catch (e) {}
        state.focusedApp = id;
        renderUaApps(); updateUaFlowSummary(); return;
      }
      const appFocus = event.target.closest("[data-app-focus]");
      if (appFocus && (SOCIAL_ACTIVE.has(appFocus.dataset.appFocus) || SOCIAL_HOLD.has(appFocus.dataset.appFocus) || appFocus.dataset.appFocus === "whatsapp")) { state.focusedApp = appFocus.dataset.appFocus; renderUaApps(); return; }
      const vmButton = event.target.closest("[data-app-version-mode]");
      if (vmButton) {
        const settings = versionSettings(vmButton.dataset.versionOs);
        const appId = vmButton.dataset.versionApp;
        if (appId) {
          settings.modes = settings.modes || {};
          settings.modes[appId] = vmButton.dataset.appVersionMode;
        } else {
          settings.mode = vmButton.dataset.appVersionMode;
          settings.modes = {};
        }
        renderUaApps(); return;
      }
      const pairButton = event.target.closest("[data-pair-pick]");
      if (pairButton && appOsAvailable(pairButton.dataset.pairPick, pairButton.dataset.pairOs)) {
        versionSettings(pairButton.dataset.pairOs).picks[pairButton.dataset.pairPick] = { version: pairButton.dataset.version, build: pairButton.dataset.build };
        renderUaApps(); return;
      }
      const platformButton = event.target.closest("[data-platform-mode]");
      if (platformButton) { setPlatformMode(platformButton.dataset.platformMode); return; }
      const preset = event.target.closest("[data-batch-preset]");
      if (preset) { applyBatchPreset(Number(preset.dataset.batchPreset)); return; }
      const qtyButton = event.target.closest("[data-qty-step]");
      if (qtyButton) {
        const platform = qtyButton.dataset.qtyStep;
        const title = platform[0].toUpperCase() + platform.slice(1);
        const input = $(`ua${title}Qty`);
        input.value = Math.max(0, Math.min(500, Number(input.value || 0) + Number(qtyButton.dataset.step)));
        syncPlatformModeFromQuantities(); updateUaTotals(); return;
      }
      const deviceAction = event.target.closest("[data-device-action]");
      if (deviceAction) {
        const platform = state.deviceTab, query = ($("uaDeviceSearch").value || "").trim().toLowerCase();
        const visible = platformDevices(platform).filter(d =>
          !d.generationBlockReason &&
          (!d._nexoraResearch || (d._nexoraResearch.selectable && window.NEXORA_CONFIG?.researchCandidatePreviewEnabled)) &&
          (!query || [d.brand,d.model,d.id,d.uaModel].join(" ").toLowerCase().includes(query))
        ).map(d => d.id);
        const selected = new Set(state.selectedDevices[platform] || []);
        if (deviceAction.dataset.deviceAction === "select-visible") visible.forEach(id => selected.add(id));
        else visible.forEach(id => selected.delete(id));
        state.selectedDevices[platform] = [...selected];
        renderUaDevicePicker(); return;
      }
      const tab = event.target.closest("[data-device-tab]");
      if (tab) { state.deviceTab = tab.dataset.deviceTab; renderUaDevicePicker(); return; }
      const filter = event.target.closest("[data-result-filter]");
      if (filter) { state.resultFilter = filter.dataset.resultFilter; state.showAllResults = false; renderUaResultsView(); return; }
      if (event.target.closest("[data-reset-result-filter]")) { state.resultFilter = "all"; state.showAllResults = false; renderUaResultsView(); return; }
      if (event.target.closest("[data-show-all-results]")) { state.showAllResults = !state.showAllResults; renderUaResultsView(); return; }
      const copy = event.target.closest("[data-copy-ua]");
      if (copy) {
        const record = state.dataset[Number(copy.dataset.copyUa)];
        if (record) {
          const label = record.appId ? (UA_APP_NAMES[record.appId] || record.appId) : (record.deviceModel || record.browser);
          const copyFallback = () => { const editor = document.querySelector(`[data-edit-ua="${Number(copy.dataset.copyUa)}"]`); editor?.focus(); editor?.select(); showToast(`Clipboard unavailable. ${label}'s User-Agent is selected; use Copy to copy it manually.`, "error"); };
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(record.userAgent).then(() => { showToast(`${label} copied.`); }, copyFallback);
          else copyFallback();
        }
      }
    });
  }

  $("generateButton")?.addEventListener("click", async () => {
    const validation = ["target", "coverage", "browsers"].map(validateUaStep).find(Boolean);
    const button = $("generateButton"), actionStatus = $("generateActionStatus");
    if (validation) { showUaFlowMessage(""); if (actionStatus) { actionStatus.textContent = `Not generated: ${validation}`; actionStatus.dataset.state = "blocked"; } button?.classList.add("is-blocked"); return; }
    showUaFlowMessage("");
    if (actionStatus) { actionStatus.textContent = "Generating your batch…"; actionStatus.dataset.state = "generating"; }
    button?.classList.remove("is-blocked", "is-complete");
    button.disabled = true; button.classList.add("is-loading");
    const original = button.innerHTML;
    button.innerHTML = '<span class="button-spinner"></span><span>Generating…</span>';
    try {
      await new Promise(resolve => requestAnimationFrame(() => resolve()));
      state.dataset = generateUaBatch().map(record => ({ ...record, originalUserAgent: record.userAgent, modified: false }));
      uaVirtualHeights.clear();
      state.resultsDisplayMode = state.genMode; state._resultsMode = state.genMode;
      state.resultFilter = "all"; state.showAllResults = false;
      renderDatasetPreview();
      saveActiveModeResults();
      if (!state.dataset.length) {
        const blockedPlatforms = state.genMode === "social"
          ? ["android", "ios"].filter(platform => currentPlatformQuantities()[platform] > 0 && selectedAppsFor(platform).length > 0 && !selectedAppsFor(platform).some(id => appCompletable(id, platform)))
          : [];
        if (blockedPlatforms.length) {
          const names = blockedPlatforms.map(platform => platform === "android" ? "Android" : "iOS");
          const subject = names.length === 1 ? `selected ${names[0]} apps` : "selected Android or iOS apps";
          if (actionStatus) {
            actionStatus.textContent = `Not generated - no ${subject} are completable yet.`;
            actionStatus.dataset.state = "blocked";
          }
          button?.classList.add("is-blocked");
          showToast("No selected app formats can be completed yet.", "error");
        } else {
          if (actionStatus) { actionStatus.textContent = "Not generated - check your selections and try again."; actionStatus.dataset.state = "blocked"; }
          button?.classList.add("is-blocked");
          showToast("No unique User-Agent strings matched this configuration.", "error");
        }
      } else {
        const requested = ["android","ios","windows","macos","linux"].reduce((sum, platform) => sum + (Number($(`ua${platform[0].toUpperCase()+platform.slice(1)}Qty`).value) || 0), 0);
        showToast(state.duplicatesBlocked
          ? `Generated ${state.dataset.length} of ${requested} User-Agents; ${state.duplicatesBlocked} duplicates skipped.`
          : `Generated ${state.dataset.length} User-Agents.`);
        if (actionStatus) { actionStatus.textContent = `${state.dataset.length} results generated successfully.`; actionStatus.dataset.state = "complete"; }
        button?.classList.add("is-complete");
        setUaFlowStep("results", { scroll: false });
        requestAnimationFrame(() => $("uaResultsHeading")?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
      }
    } catch (error) {
      showUaFlowMessage("");
      const fullyBlockedSocialPlatforms = state.genMode === "social"
        ? ["android", "ios"].filter(platform => currentPlatformQuantities()[platform] > 0 && selectedAppsFor(platform).length > 0 && !selectedAppsFor(platform).some(id => appCompletable(id, platform)))
        : [];
      if (fullyBlockedSocialPlatforms.length) {
        // The generator has already collected the per-app skip messages in state.uaWarnings.
        // Render those through the standard SKIPPED block; keep the previous batch intact.
        renderDatasetPreview();
        const labels = fullyBlockedSocialPlatforms.map(platform => platform === "android" ? "Android" : "iOS");
        const subject = labels.length === 1 ? `selected ${labels[0]} apps` : "selected Android or iOS apps";
        if (actionStatus) { actionStatus.textContent = `Not generated - none of the ${subject} can be completed from the catalog yet.`; actionStatus.dataset.state = "blocked"; }
      } else if (actionStatus) {
        actionStatus.textContent = `Not generated: ${error.message}`;
        actionStatus.dataset.state = "blocked";
      }
      button?.classList.add("is-blocked");
    }
    finally { button.innerHTML = original; button.classList.remove("is-loading"); button.disabled = false; updateUaTotals(); }
  });
  $("downloadDataset")?.addEventListener("click", exportDataset);
  $("copyDataset")?.addEventListener("click", async () => {
    const records = getFilteredUaRows().map(x => x.record);
    const text = records.map(x => x.userAgent).join("\n");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard-unavailable");
      await navigator.clipboard.writeText(text);
      showToast(`${records.length} ${state.resultFilter === "all" ? "User-Agents" : `${state.resultFilter} results`} copied.`);
    } catch {
      const firstEditor = document.querySelector("[data-edit-ua]");
      firstEditor?.focus(); firstEditor?.select();
      showToast("Clipboard access was denied or unavailable. The first User-Agent is selected; use manual copy, or download the batch.", "error");
    }
  });
  $("uaGenerator")?.addEventListener("change", event => { if (event.target.matches("input[id], select[id]")) persistWorkbenchSettings(); });
  $("uaGenerator")?.addEventListener("input", event => { if (event.target.matches("input[id]")) persistWorkbenchSettings(); });
  $("uaGenerator")?.addEventListener("click", event => { if (!event.target.closest("#uaResetSettings")) persistWorkbenchSettings(); });
  document.querySelectorAll("[data-gen-mode]").forEach(button => button.addEventListener("click", persistWorkbenchSettings));
  $("uaResetSettings")?.addEventListener("click", resetWorkbenchSettings);
  $("uaResultsList")?.addEventListener("scroll", () => {
    if (uaVirtualScrollFrame) return;
    uaVirtualScrollFrame = requestAnimationFrame(() => { uaVirtualScrollFrame = 0; renderUaResultsView({ fromScroll: true }); });
  }, { passive: true });
  $("retryAppLoad")?.addEventListener("click", async () => {
    $("appFatal")?.classList.add("hidden");
    try { await loadData(); syncUaExperience(); }
    catch (error) { showAppFatal(error); }
  });
}

function showAppFatal(error) {
  state.catalogLoading = false;
  state.data = null;
  state.devices = [];
  state.researchInventory = null;
  setText("uaDeviceMeta", "Fixtures unavailable");
  setText("uaStudioStatus", "CATALOG UNAVAILABLE");
  setText("uaResearchStatus", "Research unavailable · Fixtures unavailable");
  setText("topStatusText", "CATALOG UNAVAILABLE");
  $("generateButton")?.setAttribute("disabled", "");
  $("topStatusDot")?.classList.remove("good");
  $("catalogStatusDot")?.classList.remove("good");
  const fatal = $("appFatal");
  if (!fatal) return;
  setText("appFatalMessage", error?.message || "The catalog could not be loaded. Check the local data files and try again.");
  fatal.classList.remove("hidden");
  document.body.classList.add("has-fatal-error");
}

async function init() {
  bindEvents();
  wireLogoFallbacks();
  try {
    await loadData();
    document.querySelector(`[data-gen-mode="${state.genMode}"]`)?.click();
    document.querySelectorAll("#uaGenerator input[id], #uaGenerator select[id]").forEach(el => {
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    syncUaExperience();
    // P11.1: page load prepares the selected mode's empty results state only.
    // A batch is created exclusively by the user's Generate action.
    state.dataset = [];
    state.uaWarnings = [];
    state.duplicatesBlocked = 0;
    state.resultsDisplayMode = state.genMode;
    state._resultsMode = state.genMode;
    state.resultFilter = "all";
    state.showAllResults = false;
    state.modeResults[state.genMode] = null;
    renderDatasetPreview();
    const actionStatus = $("generateActionStatus");
    if (actionStatus) { actionStatus.textContent = "Ready - Generate is available."; actionStatus.dataset.state = "idle"; }
    $("generateButton")?.classList.remove("is-complete", "is-blocked", "is-loading");
    wireLogoFallbacks();
  } catch (error) {
    showAppFatal(error);
  }
}

init();

