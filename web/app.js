"use strict";

/* NEXORA Next public workspace + private admin control plane. */
function safeSessionGet(key) { try { return window.sessionStorage.getItem(key); } catch { return null; } }
function safeSessionSet(key, value) { try { window.sessionStorage.setItem(key, value); } catch {} }
function safeSessionRemove(key) { try { window.sessionStorage.removeItem(key); } catch {} }
const API_BASE = String(window.NEXORA_CONFIG?.apiBase || "").replace(/\/$/, "");
const APP_NAMES = {
  facebook: "Facebook", fblite: "Facebook Lite", instagram: "Instagram", tiktok: "TikTok",
  x: "X", threads: "Threads", linkedin: "LinkedIn", pinterest: "Pinterest", reddit: "Reddit",
  snapchat: "Snapchat", weibo: "Weibo", telegram: "Telegram", messenger: "Messenger",
  wechat: "WeChat", line: "LINE", kik: "Kik", discord: "Discord", viber: "Viber"
};
const state = {
  data: null, devices: [], desktopCatalog: null, desktopCatalogError: "", browserVersionCatalog: null, browserVersionCatalogError: "", apiOnline: false, apiError: "", token: safeSessionGet("nexora_admin_token") || "",
  isAdmin: false, dataset: [], appFilter: "all", uaTemplates: null, uaTemplateError: "",
  uaResults: [], modeResults: { browser: null, social: null }, resultsDisplayMode: "browser", _resultsMode: null, uaWarnings: [], selectedDevices: { android: [], ios: [] }, customQuantities: {}, appSelection: { android: [], ios: [] }, platformMode: "android", appMode: false, genMode: "browser", drawerOs: "android", focusedApp: "facebook", appVersionSettings: { android: { mode: "latest", picks: {} }, ios: { mode: "latest", picks: {} } }, resultFilter: "all", showAllResults: false, duplicatesBlocked: 0,
  deviceTab: "android", adminOverview: null, adminSources: [], adminRuns: [], adminAudit: []
};
let uaFlowStep = "target";
let uaExperience = "desktop";
let modalReturnFocus = null;
let activeModal = null;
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
  chrome:["googlechrome","4285F4"], webview:["googlechrome","4285F4"],
  safari:["safari","0A84FF"], firefox:["firefoxbrowser","FF7139"],
  edge:["microsoftedge","0A84FF"], opera:["opera","FF1B2D"],
  brave:["brave","FB542B"], vivaldi:["vivaldi","EF3939"],
  duckduckgo:["duckduckgo","DE5833"], samsunginternet:["samsunginternet","1428A0"],
  torbrowser:["torbrowser","7D4698"],
  facebook:["facebook","0866FF"], fb_lite:["facebook","0866FF"],
  instagram:["instagram","E4405F"], tiktok:["tiktok","FFFFFF"], x:["x","FFFFFF"],
  threads:["threads","FFFFFF"], linkedin:["linkedin","0A66C2"], pinterest:["pinterest","E60023"],
  reddit:["reddit","FF4500"], snapchat:["snapchat","FFFC00"], weibo:["sinaweibo","E6162D"],
  telegram:["telegram","26A5E4"], messenger:["messenger","0866FF"],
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
const LOCAL_ICONS = { android: "./icons/android.svg", apple: "./icons/apple.svg", archlinux: "./icons/archlinux.svg", asus: "./icons/asus.svg", brave: "./icons/brave.svg", debian: "./icons/debian.svg", discord: "./icons/discord.svg", duckduckgo: "./icons/duckduckgo.svg", facebook: "./icons/facebook.svg", fedora: "./icons/fedora.svg", firefoxbrowser: "./icons/firefoxbrowser.svg", finder: "./icons/finder.svg", googlechrome: "./icons/googlechrome.svg", googlepixel: "./icons/googlepixel.svg", honor: "./icons/honor.svg", huawei: "./icons/huawei.svg", instagram: "./icons/instagram.svg", kik: "./icons/kik.svg", line: "./icons/line.svg", linkedin: "./icons/linkedin.svg", linux: "./icons/linux.svg", messenger: "./icons/messenger.svg", microsoftedge: "./icons/microsoftedge.svg", motorola: "./icons/motorola.svg", oneplus: "./icons/oneplus.svg", oppo: "./icons/oppo.svg", opera: "./icons/opera.svg", pinterest: "./icons/pinterest.svg", reddit: "./icons/reddit.svg", safari: "./icons/safari.svg", samsung: "./icons/samsung.svg", samsunginternet: "./icons/samsunginternet.svg", snapchat: "./icons/snapchat.svg", sinaweibo: "./icons/sinaweibo.svg", sony: "./icons/sony.svg", telegram: "./icons/telegram.svg", threads: "./icons/threads.svg", tiktok: "./icons/tiktok.svg", torbrowser: "./icons/torbrowser.svg", ubuntu: "./icons/ubuntu.svg", vivaldi: "./icons/vivaldi.svg", viber: "./icons/viber.svg", vivo: "./icons/vivo.svg", wechat: "./icons/wechat.svg", windows11: "./icons/windows11.svg", x: "./icons/x.svg", xiaomi: "./icons/xiaomi.svg" };
function brandLogo(name, label, extraClass = "") {
  const key = String(name || "").toLowerCase();
  const brand = BRAND_ICON_MAP[key] || BRAND_ICON_MAP[brandKey(label)] || null;
  const fallback = String(label || name || "N").trim().slice(0,1).toUpperCase();
  if (!brand) return `<span class="brand-logo ${extraClass}"><span>${esc(fallback)}</span></span>`;
  const src = LOCAL_ICONS[brand[0]] || `https://cdn.simpleicons.org/${brand[0]}/${brand[1]}`;
  return `<span class="brand-logo ${extraClass}"><img src="${src}" alt="" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="logo-fallback" hidden>${esc(fallback)}</span></span>`;
}
const UA_CANDIDATE_FORMATS = {
  facebook: {
    android: "Mozilla/5.0 (Linux; Android {osVersion}; {model} Build/{buildId}; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/{chromeVersion} Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/{appVersion};IABMV/1;]",
    ios: "Mozilla/5.0 (iPhone; CPU iPhone OS {iosVersion} like Mac OS X) AppleWebKit/{webkitVersion} (KHTML, like Gecko) Mobile/{iosBuild} Safari/604.1 [FBAN/FBIOS;FBAV/{appVersion};FBBV/{appBuild};FBDV/{deviceModel};FBMD/iPhone;FBSN/iOS;FBSV/{iosVersion};FBSS/{scale};FBID/phone;FBLC/{locale};FBOP/5;FBRV/{runtimeVersion};IABMV/1]"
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


const dateText = (value) => value ? new Date(value).toLocaleString() : "Not checked";
const numberText = (value) => Number(value || 0).toLocaleString();

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  let body = {};
  const text = await response.text();
  try { body = text ? JSON.parse(text) : {}; } catch { body = { detail: text || response.statusText }; }
  if (!response.ok) {
    if (response.status === 401 && state.token) clearAdmin();
    const detail = body.detail;
    throw new Error(typeof detail === "string" ? detail : detail?.message || JSON.stringify(detail) || `Request failed (${response.status})`);
  }
  return body;
}

async function loadData() {
  try {
    state.data = await api("/api/v1/data");
    state.apiOnline = true; state.apiError = "";
  } catch (error) {
    state.apiOnline = false; state.apiError = error.message;
    const response = await fetch("./devices.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load the local catalog or connect to the NEXORA API.");
    state.data = await response.json();
  }
  state.devices = [
    ...(state.data.android || []).map(record => ({ platform: "android", record, sourceStatus: record.sourceStatus || "bundled" })),
    ...(state.data.ios_emulation || []).map(record => ({ platform: "ios_emulation", record, sourceStatus: record.sourceStatus || "bundled" }))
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
  state.browserVersionCatalog = null; state.browserVersionCatalogError = "";
  try {
    const browserVersionResponse = await fetch("./browser-version-catalog.json", { cache: "no-store" });
    if (!browserVersionResponse.ok) throw new Error(`Browser version catalog unavailable (${browserVersionResponse.status}).`);
    state.browserVersionCatalog = await browserVersionResponse.json();
  } catch (error) {
    state.browserVersionCatalogError = error.message || "Browser version catalog unavailable.";
  }
  renderAll();
  updateHealth();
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
  const browserLabels = { chrome: "Chrome", safari: "Safari", firefox: "Firefox", edge: "Edge", opera: "Opera", webview: "WebView" };
  const browserText = browsers.map(browser => browserLabels[browser] || browser);
  const total = Object.values(qty).reduce((sum, value) => sum + value, 0);
  const platformSummary = platforms.join(", ") || "Choose a platform";
  const browserSummary = browserText.join(", ") || "Choose browsers";
  const distribution = document.querySelector('input[name="uaDistribution"]:checked')?.value || "random";
  const coverageLabels = { random: "Random eligible", specific: "Selected models", balanced: "Balanced mix", custom: "Custom allocation" };
  const country = $("uaCountry")?.value || "";
  const locale = $("uaLanguage")?.value || "auto";
  const localeSummary = locale !== "auto" ? locale : country || "Automatic";
  const versionMode = $("uaVersionMode")?.value === "random5" ? "Random last 5" : "Latest available";
  const sourceSummary = state.apiOnline ? "Live catalog" : state.data ? "Bundled data" : "Checking…";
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
    button.classList.toggle("complete", index >= 0 && index < stepIndex);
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
  setText("uaWizardStepCount", uaFlowStep === "results" ? `Step 5 of 5 · ${state.dataset.length} generated` : `Step ${Math.max(1, stepIndex + 1)} of 4`);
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
    }
  }
  setUaFlowStep(target);
}

function updateHealth() {
  const dot = $("healthDot"), topDot = $("topStatusDot");
  if (state.apiOnline) {
    dot?.classList.add("good"); topDot?.classList.add("good");
    $("healthText").textContent = "API connected"; $("healthSub").textContent = "Live central database";
    $("topStatusText").textContent = "LIVE DATA";
  } else {
    dot?.classList.remove("good"); topDot?.classList.remove("good");
    $("healthText").textContent = "Offline fallback"; $("healthSub").textContent = "Using bundled read-only data";
    $("topStatusText").textContent = "BUNDLED DATA";
  }
  $("catalogStatusDot")?.classList.toggle("good", Boolean(state.data));
  $("sidebarCatalogDot")?.classList.toggle("good", Boolean(state.data));
  setText("sidebarCatalogText", state.data ? `DATA ${meta().dataVersion || "LOCAL"}` : "Waiting for catalog");
  $("activityHealth").textContent = state.apiOnline ? "Central data service connected" : "Local catalog loaded";
  $("activityHealthDetail").textContent = state.apiOnline ? "API is responding normally" : "Admin editing and source automation require the API";
  updateCatalogNotice();
}

function renderAll() {
  renderOverview(); renderDeviceFilters(); renderDevices(); renderApplications(); renderCompatibility(); renderGeneratorFilters();
  $("dataVersionTag").textContent = meta().dataVersion || "Unversioned";
  $("activityVersion").textContent = meta().dataVersion || "—";
  $("activityDate").textContent = meta().updatedAt ? `Updated ${meta().updatedAt}` : "No update date";
  $("activitySource").textContent = meta().source || "NEXORA catalog";
  if (state.isAdmin) refreshAdminViews();
}

function renderOverview() {
  const list = allRecords();
  const appList = Object.entries(apps());
  const known = appList.filter(([, value]) => Boolean(value)).length;
  $("statDevices").textContent = numberText(list.length);
  $("statAndroid").textContent = numberText(list.filter(x => x.platform === "android").length);
  $("statIos").textContent = numberText(list.filter(x => x.platform === "ios_emulation").length);
  $("statCoverage").textContent = `${known}/${appList.length}`;
  $("statDeviceFoot").textContent = `${list.length} records in current catalog`;
  $("statCoverageFoot").textContent = `${appList.length - known} version fields need verification`;
}

function renderDeviceFilters() {
  const brands = [...new Set(allRecords().map(d => d.brand).filter(Boolean))].sort();
  const options = '<option value="all">All manufacturers</option>' + brands.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
  const deviceBrand = $("deviceBrand");
  if (deviceBrand) { const old = deviceBrand.value; deviceBrand.innerHTML = options; if (brands.includes(old)) deviceBrand.value = old; }
}

function filteredDevices() {
  const query = ($("deviceSearch")?.value || "").trim().toLowerCase();
  const platform = $("devicePlatform")?.value || "all";
  const brand = $("deviceBrand")?.value || "all";
  return state.devices.filter(item => {
    const d = item.record;
    if (platform !== "all" && item.platform !== platform) return false;
    if (brand !== "all" && d.brand !== brand) return false;
    if (query && ![d.id, d.brand, d.model, d.uaModel, d.soc].join(" ").toLowerCase().includes(query)) return false;
    return true;
  });
}

function renderDevices() {
  const rows = filteredDevices();
  $("deviceCount").textContent = `${rows.length} records`;
  $("deviceTableFoot").textContent = `Showing ${rows.length} of ${state.devices.length} catalog records`;
  const tbody = $("deviceTable");
  if (!rows.length) { tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No matching device records.</td></tr>'; return; }
  tbody.innerHTML = rows.map(item => {
    const d = item.record, display = d.display || {};
    const status = item.sourceStatus === "admin_verified" ? '<span class="tag">ADMIN VERIFIED</span>' : item.sourceStatus === "ai_verified" ? '<span class="tag">AI REVIEWED</span>' : '<span class="tag neutral">LEGACY RECORD</span>';
    const action = state.isAdmin ? `<td class="admin-column"><button class="action-link" data-edit-device="${esc(d.id)}">Edit</button> <button class="action-link" data-delete-device="${esc(d.id)}">Delete</button></td>` : "";
    return `<tr><td><div class="device-cell"><span class="device-glyph">▯</span><span><strong>${esc(d.brand)} ${esc(d.model)}</strong><small>${esc(d.id)}</small></span></div></td><td><span class="tag neutral">${item.platform === "android" ? "ANDROID" : "IOS"}</span></td><td>${esc(d.uaModel || "—")}</td><td>${esc((d.osVersions || []).join(", "))}</td><td>${numberText(display.w)} × ${numberText(display.h)} · ${esc(display.dpr || "—")}x</td><td>${status}</td>${action}</tr>`;
  }).join("");
  tbody.querySelectorAll("[data-edit-device]").forEach(button => button.addEventListener("click", () => openDeviceEditor(button.dataset.editDevice)));
  tbody.querySelectorAll("[data-delete-device]").forEach(button => button.addEventListener("click", () => deleteDevice(button.dataset.deleteDevice)));
}

function renderApplications() {
  const entries = Object.entries(apps());
  const filtered = entries.filter(([id, value]) => state.appFilter === "all" || (state.appFilter === "known" ? Boolean(value) : !value));
  $("applicationGrid").innerHTML = filtered.map(([id, raw]) => {
    const version = typeof raw === "string" ? raw : raw?.version || "";
    const known = Boolean(version);
    const label = APP_NAMES[id] || id;
    const token = typeof raw === "object" && raw ? raw.token : "";
    const sourceUrl = typeof raw === "object" && raw ? raw.sourceUrl || "" : "";
    return `<article class="application-card"><div class="app-card-top"><div class="app-logo">${esc(label.slice(0, 2).toUpperCase())}</div><div><strong>${esc(label)}</strong><small>${esc(id)}</small></div></div><div class="app-card-release"><span>Version metadata</span><strong>${known ? esc(version) : "Not verified"}</strong></div><div class="app-card-link">${known ? "Version value stored" : "No verified version stored"}${token ? ` · token: ${esc(token)}` : ""}${sourceUrl ? `<br><a href="${esc(sourceUrl)}" target="_blank" rel="noopener noreferrer">Open official source ↗</a>` : ""}</div>${state.isAdmin ? `<div style="margin-top:auto;padding-top:12px"><button class="action-link" data-edit-app="${esc(id)}">Edit metadata</button></div>` : ""}</article>`;
  }).join("") || '<div class="panel output-empty"><strong>No applications match this filter.</strong></div>';
  $("applicationGrid").querySelectorAll("[data-edit-app]").forEach(button => button.addEventListener("click", () => openAppEditor(button.dataset.editApp)));
}

function renderCompatibility() {
  const rows = allRecords();
  const android = new Set(rows.filter(x => x.platform === "android").flatMap(x => x.osVersions || []));
  const ios = new Set(rows.filter(x => x.platform === "ios_emulation").flatMap(x => x.osVersions || []));
  const withBuild = rows.filter(x => Object.keys(x.builds || {}).length).length;
  $("compatAndroid").textContent = android.size; $("compatIos").textContent = ios.size;
  $("compatBuilds").textContent = withBuild; $("compatMissing").textContent = rows.length - withBuild;
  $("compatTable").innerHTML = rows.map(d => `<tr><td><div class="device-cell"><span class="device-glyph">▯</span><span><strong>${esc(d.brand)} ${esc(d.model)}</strong><small>${esc(d.id)}</small></span></div></td><td>${esc(d.platform === "android" ? "Android" : "iOS")}</td><td>${esc((d.osVersions || []).join(", "))}</td><td>${Object.keys(d.builds || {}).length ? esc(Object.keys(d.builds).join(", ")) : '<span class="tag warn">Not supplied</span>'}</td><td>${esc((d.ramGb || []).join(", "))} GB</td><td>${esc((d.storageGb || []).join(", "))} GB</td></tr>`).join("");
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
  return verifiedTemplates(appId, platform).length > 0 || candidateFormsFor(appId, platform).length > 0;
}
function appCompletable(appId, platform) {
  if (verifiedTemplates(appId, platform).length > 0) return true;
  if (!candidateFormsFor(appId, platform).length) return false;
  return probeCandidateApp(appId, platform) === null;
}
function buildCandidateAppUa(appId, platform, device, osVersion) {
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
  return allRecords().filter(d => d.platform === expected && (!country || !Array.isArray(d.markets) || d.markets.includes(country)));
}
function numericVersionSort(values) {
  return [...new Set(values)].sort((a,b) => {
    const aa = String(a).split(/[._-]/).map(x => Number(x) || 0), bb = String(b).split(/[._-]/).map(x => Number(x) || 0);
    for (let i=0;i<Math.max(aa.length,bb.length);i++) { const diff=(aa[i]||0)-(bb[i]||0); if(diff) return diff; }
    return String(a).localeCompare(String(b));
  });
}
function setupUaGenerator() {
  const androidVersions = numericVersionSort(platformDevices("android").flatMap(d => d.osVersions || []));
  const iosVersions = numericVersionSort(platformDevices("ios").flatMap(d => d.osVersions || []));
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
  $("chromeCatalogVersion").textContent = chromeVersion ? `Catalog · ${chromeVersion}` : "Version not in catalog";
  $("uaCatalogVersion").textContent = `DATA ${meta().dataVersion || "LOCAL"}`;
  $("uaDeviceMeta").textContent = `${platformDevices("android").length} Android · ${platformDevices("ios").length} iOS · 3 desktop platforms`;
  if ($("uaStudioStatus")) $("uaStudioStatus").textContent = state.apiOnline ? "LIVE CATALOG" : "LOCAL CATALOG";
  setText("uaDataVersion", meta().dataVersion || "Unversioned");
  setText("uaDataDevices", allRecords().length);
  setText("uaDataApps", Object.keys(apps()).length);
  setText("uaDataSource", state.apiOnline ? "Live API" : "Bundled fallback");
  const verified = templateRecords().filter(x => x.status === "verified").length;
  setText("uaDataTemplates", verified);
  renderUaDevicePicker();
  renderUaApps();
  updateUaTotals();
  renderSavedBatches();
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
    const records = platformDevices(platform).filter(d => !query || [d.brand,d.model,d.id,d.uaModel].join(" ").toLowerCase().includes(query));
    const selected = state.selectedDevices[platform] || [];
    target.innerHTML = records.map(d => {
      const checked = selected.includes(d.id);
      const checkId = `ua-device-${platform}-${d.id}`;
      const custom = mode === "custom" && checked
        ? `<input class="device-quantity" type="number" min="0" max="500" value="${esc(state.customQuantities[d.id] ?? 1)}" data-custom-qty="${esc(d.id)}" aria-label="Quantity for ${esc(d.model)}">`
        : "";
      return `<div class="device-option">
        <input id="${esc(checkId)}" type="checkbox" data-device-id="${esc(d.id)}" data-device-platform="${platform}" ${checked ? "checked" : ""}>
        <label for="${esc(checkId)}" class="device-option-label">
          ${brandLogo(brandKey(d.brand), d.brand, "device-logo")}
          <span class="device-option-copy"><b>${esc(d.brand)} ${esc(d.model)}</b><small>${esc(d.uaModel || d.id)} · ${(d.osVersions || []).length} OS versions</small></span>
        </label>${custom}
      </div>`;
    }).join("") || '<div class="device-list-empty">No matching devices.</div>';
  };
  renderList("android"); renderList("ios");
  $("uaAndroidDeviceList").classList.toggle("hidden", state.deviceTab !== "android");
  $("uaIosDeviceList").classList.toggle("hidden", state.deviceTab !== "ios");
  document.querySelectorAll("[data-device-tab]").forEach(button => button.classList.toggle("active", button.dataset.deviceTab === state.deviceTab));
  $("uaAndroidDeviceCount").textContent = platformDevices("android").length;
  $("uaIosDeviceCount").textContent = platformDevices("ios").length;
  const totalSelected = state.selectedDevices.android.length + state.selectedDevices.ios.length;
  $("uaSelectedCount").textContent = `${totalSelected} selected`;
  $("uaDeviceMeta").textContent = `${platformDevices("android").length} Android · ${platformDevices("ios").length} iOS`;
  $("uaDistributionHint").textContent = mode === "custom"
    ? "Set quantities beside selected models. Their sum must equal that platform's batch quantity."
    : mode === "balanced"
      ? "Selected models receive an even distribution. Any remainder starts from the first selected model."
      : "Only selected models are used. Standard iPhone User-Agent strings do not expose the exact iPhone model.";
}

function selectedAppsFor(platform) { return state.appSelection[platform] || []; }
function versionSettings(platform) { return state.appVersionSettings[platform] || state.appVersionSettings.android; }
function appStatusInfo(id) {
  const ready = verifiedTemplates(id, "android").concat(verifiedTemplates(id, "ios")).length > 0;
  const candidate = UA_CANDIDATE_FORMATS[id] || null;
  const status = ready ? "READY" : candidate ? candidateKind(id) : "TEMPLATE PENDING";
  return { ready, candidate, status, kind: ready ? "verified" : candidate ? "candidate" : "pending" };
}
function appOsAvailable(id, os) {
  return verifiedTemplates(id, os).length > 0 || candidateFormsFor(id, os).length > 0;
}
function renderUaApps() {
  const records = Object.entries(apps()).sort((a,b) => (UA_APP_NAMES[a[0]] || a[0]).localeCompare(UA_APP_NAMES[b[0]] || b[0]));
  const verified = templateRecords().filter(x => x.status === "verified");
  const candidateCount = Object.keys(UA_CANDIDATE_FORMATS).length;
  $("uaTemplateSummary").textContent = `${verified.length} verified · ${candidateCount} candidate apps · ${records.length} apps`;
  const countEl = $("uaAppSelectedCount");
  if (countEl) {
    const a = state.appSelection.android.length, i2 = state.appSelection.ios.length;
    countEl.textContent = `Android ${a} selected · iOS ${i2} selected · Total ${a + i2}`;
  }
  document.querySelectorAll("[data-app-version-mode]").forEach(b => b.classList.toggle("active", b.dataset.appVersionMode === versionSettings(b.dataset.versionOs).mode));
  const q = ($("uaAppSearch")?.value || "").trim().toLowerCase();
  const cells = records.map(([id]) => {
    const label = UA_APP_NAMES[id] || id;
    if (q && !(label + " " + id).toLowerCase().includes(q)) return "";
    const info = appStatusInfo(id);
    const pending = info.kind === "pending";
    const focused = state.focusedApp === id;
    const tgl = os => {
      const avail = appOsAvailable(id, os);
      const on = state.appSelection[os].includes(id);
      return `<button type="button" class="os-toggle ${on ? "on" : ""}" data-app-toggle="${os}" data-app="${esc(id)}" ${avail ? "" : "disabled"} aria-pressed="${on ? "true" : "false"}">${os === "android" ? "Android" : "iOS"}</button>`;
    };
    return `<div class="drawer-app ${focused ? "focused" : ""} ${pending ? "pending" : ""}" data-app-cell="${esc(id)}">
      <button type="button" class="drawer-app-main" data-app-focus="${esc(id)}" title="${esc(label)} — ${esc(info.status)}">
        <span class="drawer-icon">${brandLogo(id, label, "app-logo")}<i class="dot dot-${info.kind}"></i></span>
        <span class="drawer-name">${esc(label)}</span>
      </button>
      <span class="drawer-app-toggles">${tgl("android")}${tgl("ios")}</span>
      ${pending ? '<span class="drawer-pending-label">Pending</span>' : ""}
    </div>`;
  }).join("");
  $("uaAppGrid").innerHTML = cells || '<div class="device-list-empty">No matching applications.</div>';
  renderAppDetails();
}
function renderAppDetails() {
  const host = $("uaAppDetails");
  if (!host) return;
  const id = state.focusedApp && apps()[state.focusedApp] ? state.focusedApp : (selectedAppsFor("android")[0] || selectedAppsFor("ios")[0] || "facebook");
  const label = UA_APP_NAMES[id] || id;
  const info = appStatusInfo(id);
  const app = apps()[id] || {};
  const current = { version: app.version || "", build: app.build || "" };
  const osBlock = os => {
    const osName = os === "android" ? "Android" : "iOS";
    const settings = versionSettings(os);
    const mode = settings.mode;
    const pick = settings.picks[id];
    const has = verifiedTemplates(id, os).length ? "Verified format" : candidateFormsFor(id, os).length ? "Candidate format" : "No format";
    const pairLine = mode === "random"
      ? "Random version — one real collected pair in each batch"
      : `Version ${esc((pick || current).version)} · build ${esc((pick || current).build)}${mode === "select" && pick ? " (your pick)" : ""}`;
    const probeReason = !verifiedTemplates(id, os).length && candidateFormsFor(id, os).length ? probeCandidateApp(id, os) : null;
    const probeLine = probeReason ? `<p class="drawer-preview-note">Preview only on ${osName} — the catalog cannot complete this app's values yet (${esc(probeReason)}). Selecting it will not generate an app User-Agent.</p>` : "";
    let pairList = "";
    if (mode === "select" && Array.isArray(app.versions) && app.versions.length) {
      const active = pick || current;
      pairList = `<div class="drawer-pairs"><strong>Choose ${osName} version</strong>${app.versions.map(v => `<button type="button" class="pair-row ${v.version === active.version && String(v.build) === String(active.build) ? "active" : ""}" data-pair-pick="${esc(id)}" data-pair-os="${os}" data-version="${esc(v.version)}" data-build="${esc(v.build || "")}"><span>${esc(v.version)}</span><small>build ${esc(v.build || "")}</small></button>`).join("")}</div>`;
    }
    return `<div class="drawer-os-block"><div class="drawer-os-head"><strong>${osName}</strong><span>${has}</span></div><p class="drawer-details-pair">${pairLine}</p>${probeLine}${pairList}</div>`;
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
    <div class="drawer-details-head">${brandLogo(id, label, "app-logo")}<span class="drawer-details-name">${esc(label)}</span><span class="app-template-status ${info.kind === "verified" ? "ready" : info.kind}">${info.status}</span></div>
    ${osBlock("android")}
    ${osBlock("ios")}
    ${formats ? `<div class="candidate-format-list">${formats}</div>` : ""}
    ${info.candidate ? '<p class="drawer-note-sm">Unverified candidate format — not observed traffic. Generated strings from candidate formats are marked UNVERIFIED CANDIDATE.</p>' : ""}`;
}
let activeAppPairs = null;
function probeCandidateApp(appId, platform) {
  let pool = [];
  try { pool = platformDevices(platform) || []; } catch (e) { pool = []; }
  if (!pool.length) return null;
  // One random device is not a reliable test — some forms only complete on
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
    const app = apps()[id];
    if (!app || typeof app !== "object") continue;
    const history = Array.isArray(app.versions) ? app.versions.filter(v => v && v.version) : [];
    const current = { version: app.version || "", build: app.build || "" };
    if (settings.mode === "random" && history.length) {
      const chosen = history[Math.floor(Math.random() * history.length)];
      map[id] = { version: chosen.version, build: chosen.build || "" };
    } else if (settings.mode === "select" && settings.picks[id]) {
      map[id] = settings.picks[id];
    } else {
      map[id] = current;
    }
  }
  return map;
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
function updatePlatformCards() {
  const qty = currentPlatformQuantities();
  document.querySelectorAll("[data-platform-mode]").forEach(button => {
    button.classList.toggle("active", button.dataset.platformMode === state.platformMode);
    button.setAttribute("aria-pressed", button.dataset.platformMode === state.platformMode ? "true" : "false");
  });
  document.querySelectorAll("[data-platform-card]").forEach(card => {
    const platform = card.dataset.platformCard;
    const show = state.platformMode === "all"
      || (state.platformMode === "mixed" && ["android","ios"].includes(platform))
      || (state.platformMode === "desktop" && ["windows","macos","linux"].includes(platform))
      || state.platformMode === platform;
    card.classList.toggle("hidden", !show);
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
  updateUaTotals(); playUiSound("tap");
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
  updateUaTotals(); playUiSound("tap");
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
  const summary = state.genMode === "social" ? `Android ${qty.android} · iOS ${qty.ios}` : `Android ${qty.android} · iOS ${qty.ios} · Windows ${qty.windows} · macOS ${qty.macos} · Linux ${qty.linux}`;
  $("uaTotal").textContent = total;
  $("uaReadySummary").textContent = summary;
  if ($("uaBatchSummary")) $("uaBatchSummary").textContent = summary;
  $("generateButtonCount").textContent = total;
  $("generateButton").disabled = total < 1 || total > 500;
  $("batchLimitNote").textContent = total > 500 ? "Batch limit is 500. Reduce one or more platform quantities." : `${500 - total} slots remaining in this batch.`;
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

function renderSavedBatches() {
  let batches = [];
  try { batches = JSON.parse(localStorage.getItem("nexora_ua_batches") || "[]"); } catch {}
  if (!Array.isArray(batches)) batches = [];
  $("savedBatchCount").textContent = `${batches.length} saved`;
  $("uaSavedBatches").innerHTML = `<option value="">${batches.length ? "Open a saved set…" : "No saved sets yet"}</option>` + batches.map(b => `<option value="${esc(b.id)}">${esc(b.name)} · ${Array.isArray(b.records) ? b.records.length : 0} records</option>`).join("");
  const savedPanel = document.querySelector(".saved-batches");
  savedPanel?.classList.toggle("is-empty", batches.length === 0);
  const emptyNote = $("savedSetsEmptyNote");
  if (emptyNote) emptyNote.classList.toggle("hidden", batches.length > 0);
  $("deleteSavedBatch")?.classList.toggle("hidden", !$("uaSavedBatches")?.value);
}
function getSelectedBrowsers(platform) {
  return [...document.querySelectorAll(`[data-browser][data-platform="${platform}"]:checked`)].map(x => x.dataset.browser);
}
const BROWSER_LABELS = { chrome:"Chrome", safari:"Safari", firefox:"Firefox", edge:"Edge", opera:"Opera", webview:"Android WebView", headless:"Headless Chrome" };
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
  return Boolean(browserVersion(platform, browser));
}
function browserVersion(platform, browser) {
  if (platform === "ios" && browser === "opera") {
    return $("uaVersionMode")?.value === "manual" ? ($(browserVersionInputId(platform, browser))?.value.trim() || "") : "";
  }
  if (["android", "ios", "windows", "macos"].includes(platform) && browser === "yandex") {
    const record = state.browserVersionCatalog?.records?.find(item => item.platform === platform && item.browser === "yandex");
    const mode = $("uaVersionMode")?.value;
    if (mode === "manual") return $(browserVersionInputId(platform, browser))?.value.trim() || "";
    if (mode === "latest" && record?.status === "verified" && record.productVersion && record.engineVersion) return String(record.productVersion);
    // Yandex has no approved Random-five feed. Unverified records stay unavailable.
    return "";
  }
  if (browser !== "webview" && $("uaVersionMode")?.value === "random5") {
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
    if (list.length) return list[Math.floor(Math.random() * Math.min(5, list.length))];
  }
  const id = browserVersionInputId(platform, browser);
  return id ? $(id)?.value.trim() || "" : "";
}

function buildBrowserUa(platform, device, osVersion, browser, versionOverride = null) {
  if (browser === "headless" && platform !== "linux") throw new Error("Headless Chrome is only available for Linux.");
  const version = versionOverride ?? browserVersion(platform, browser);
  if (platform === "android" && browser === "yandex") {
    const record = state.browserVersionCatalog?.records?.find(item => item.platform === "android" && item.browser === "yandex");
    const chromiumVersion = $("uaVersionMode")?.value === "manual"
      ? ($("uaChromiumEngineVersion")?.value.trim() || "")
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
  const row = verifiedTemplates(appId, platform)[0];
  if (!row) throw new Error(`${UA_APP_NAMES[appId] || appId} has no verified ${platform} template.`);
  const context = uaSlotContext(device, osVersion, appId, platform);
  const ua = fillUaTemplate(row.template || "", context, appId, platform);
  return { ua, appVersion: context.appVersion, appBuild: context.appBuild, templateId: row.id || `${appId}-${platform}`, evidence: row.evidence || [] };
}
function chooseOsVersion(device, platform) {
  const select = $(platform === "android" ? "uaAndroidOs" : "uaIosOs");
  const value = select.value;
  const supported = device.osVersions || [];
  if (!supported.length) throw new Error(`${device.model} has no supported OS versions in the catalog.`);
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
  let pool = ["random", "balanced"].includes(mode) ? all : all.filter(d => chosenIds.includes(d.id));
  const osSelect = $(platform === "android" ? "uaAndroidOs" : "uaIosOs");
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
  return Array.from({length:quantity}, () => pool[Math.floor(Math.random()*pool.length)]);
}

function generateUaBatch() {
  activeAppPairs = { android: computeActiveAppPairs("android"), ios: computeActiveAppPairs("ios") };
  try { return generateUaBatchInner(); } finally { activeAppPairs = null; }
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
    const selectedAppIds = !isDesktop && $("uaIncludeApps").checked
      ? selectedAppsFor(platform).filter(id => appGeneratable(id, platform))
      : [];
    let appSequence = null;
    if (social && !isDesktop) {
      const selected = selectedAppsFor(platform);
      const gen = selected.filter(id => appCompletable(id, platform));
      for (const id of selected) if (!gen.includes(id)) warnings.push(`${UA_APP_NAMES[id] || id} — no completable format for ${platformLabel}.`);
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
        if (!selectedAppsFor(platform).length) warnings.push(`No apps selected for ${platformLabel} — select at least one app to generate app User-Agents.`);
        continue;
      }
    } else if (!browsers.length && !selectedAppIds.length) {
      if (skippedBrowsers.length) warnings.push(...skippedBrowsers.map(b => `${BROWSER_LABELS[b] || b} ${platformLabel} version is required. Open Advanced options.`));
      else warnings.push(`Choose a compatible ${platformLabel} browser${isDesktop ? "" : " or an in-app app"}.`);
      continue;
    }
    if (!social && skippedBrowsers.length) warnings.push(...skippedBrowsers.map(b => `${BROWSER_LABELS[b] || b} skipped — no version set in Advanced options.`));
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
        osVersion = chooseOsVersion(device, platform);
      }
      const useApp = !isDesktop && (appSequence ? i < appSequence.length : i < selectedAppIds.length);
      let ua, browser, selectedBrowserVersion = null, appId = null, appVersion = null, appBuild = null, templateId = null, templateEvidence = [], appSource = null;
      if (useApp) {
        appId = appSequence ? appSequence[i] : selectedAppIds[i];
        if (verifiedTemplates(appId, platform).length > 0) {
          appSource = "verified-app-template";
          const built = buildVerifiedAppUa(appId, platform, device, osVersion);
          ua = built.ua; appVersion = built.appVersion; appBuild = built.appBuild; templateId = built.templateId; templateEvidence = built.evidence; browser = "In-app";
        } else {
          try {
            appSource = "candidate-app-template";
            const built = buildCandidateAppUa(appId, platform, device, osVersion);
            ua = built.ua; appVersion = built.appVersion; appBuild = built.appBuild; templateId = built.templateId; templateEvidence = built.evidence; browser = "In-app";
          } catch (e) {
            warnings.push(`${UA_APP_NAMES[appId] || appId} — no completable format for ${platformLabel}.`);
            appId = null; appSource = null;
            if (!browsers.length) continue;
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
        browserVersionSource: appId ? (appSource === "candidate-app-template" ? "candidate-template" : "verified-template") : (isDesktop ? (desktopBrowser ? "desktop-catalog" : "manual") : (platform === "android" && ["chrome","webview"].includes(browser) && !$(versionInputId)?.dataset.manual ? "database" : "manual")),
        appId, appVersion, appBuild, templateId, templateEvidence, templateStatus: appId ? (appSource === "candidate-app-template" ? "candidate" : "verified") : null, userAgent: ua,
        country: locale.country, language: locale.language, acceptLanguage: locale.acceptLanguage,
        catalogDataVersion: meta().dataVersion || null,
        desktopCatalogDate: isDesktop ? state.desktopCatalog?.collectedAt || null : null,
        sourceType: appId ? appSource : "browser-template",
        note: platformNote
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
    editor.style.height = `${Math.max(editor.scrollHeight, 72)}px`;
  });
}

function renderUaResultsView() {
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

  const visible = state.showAllResults ? filtered : filtered.slice(0, 30);
  $("uaResultsList").innerHTML = visible.map(({ record: r, index: i }) => {
    const title = r.appId ? (UA_APP_NAMES[r.appId] || r.appId) : ({ chrome:"Chrome", safari:"Safari", firefox:"Firefox", edge:"Edge", opera:"Opera", webview:"Android WebView" }[r.browser] || r.browser);
    const iconKey = r.appId || r.browser;
    const platformLogo = r.platform === "Android" ? brandLogo("android","Android","result-platform-logo")
      : r.platform === "iOS" ? brandLogo("apple","Apple","result-platform-logo")
      : r.platform === "Windows" ? brandLogo("windows","Windows","result-platform-logo")
      : r.platform === "Linux" ? brandLogo("linux","Linux","result-platform-logo") : brandLogo("macos","macOS","result-platform-logo");
    const tileLogo = r.platform === "Windows" ? brandLogo("windows","Windows","result-brand-logo")
      : (r.platform !== "Android" && r.platform !== "iOS" && r.platform !== "Linux") ? brandLogo("macos","macOS","result-brand-logo")
      : brandLogo(brandKey(r.brand), r.brand || title, "result-brand-logo");
    const osLabel = r.osReleaseName || r.osVersion || "OS version not recorded";
    const buildLabel = r.osBuild ? ` · OS build ${esc(r.osBuild)}${r.osBuildChannel ? ` (${esc(r.osBuildChannel)})` : ""}` : r.buildId ? ` · device build ${esc(r.buildId)}` : "";
    const versionLine = r.appId
      ? `App ${esc(r.appVersion || "—")}${r.appBuild ? ` · build ${esc(r.appBuild)}` : ""}`
      : `${esc(r.browserVersion || "Version not recorded")}${r.browserVersionToken && r.browserVersionToken !== r.browserVersion ? ` · UA token ${esc(r.browserVersionToken)}` : ""}`;
    const isCandidate = r.templateStatus === "candidate" || r.sourceType === "candidate-app-template";
    const statusLabel = isCandidate ? "UNVERIFIED CANDIDATE" : r.sourceType === "verified-app-template" ? "VERIFIED TEMPLATE" : "BROWSER PROFILE";
    const statusClass = isCandidate ? "candidate" : r.sourceType === "verified-app-template" ? "verified" : "browser-profile";
    const identity = r.appId ? title : (r.deviceModel || r.brand || title);
    const provenance = r.appId ? `${title} · ${r.platform} app profile` : `${r.platform} · ${title}`;
    const detailText = ([r.sourceType, r.templateId, r.templateFormat, r.formatPreview].filter(Boolean).map(esc).join(" · ") || "No additional template details recorded.")
      .replace(/\{([A-Za-z0-9_]+)\}/g, '<span class="template-placeholder">{$1}</span>');
    const lines = Math.max(3, Math.min(12, String(r.userAgent || "").split(/(?<=\\s)/).length));
    return `<article class="ua-result-item ${isCandidate ? "is-candidate" : "is-standard"}">
      <div class="ua-result-head">
        ${tileLogo}
        <div class="ua-result-title"><h3>${esc(identity)}</h3><small>${platformLogo}<span>${esc(provenance)} · OS ${esc(osLabel)}${buildLabel}</span></small></div>
        <button class="copy-one" type="button" data-copy-ua="${i}" aria-label="Copy ${esc(identity)} User-Agent">Copy</button>
      </div>
      <div class="ua-result-meta">${brandLogo(iconKey, title, "result-sub-logo")}<span><b>${esc(title)}</b> · ${versionLine}</span></div>
      <div class="ua-result-status ${statusClass}">${statusLabel}</div>
      <textarea rows="1" class="ua-result-string ua-result-editor" data-edit-ua="${i}" aria-label="Edit ${esc(identity)} User-Agent" spellcheck="false">${esc(r.userAgent)}</textarea>
      <details class="ua-result-details"><summary>Template details</summary><p>${detailText}</p></details>
      <div class="ua-result-foot"><span>${esc(r.modelIdentifier || r.osFamily || "")}</span><span>${r.modified ? '<span class="ua-modified-chip">Modified</span>' : ""}<button class="ua-reset-record ${r.modified ? "" : "hidden"}" type="button" data-reset-ua="${i}">Restore original</button></span></div>
    </article>`;
  }).join("") || `<div class="ua-filter-empty" role="status"><strong>No results match this filter.</strong><span>Try another result category or return to all results.</span><button type="button" class="ua-filter-reset" data-reset-result-filter>Show all results</button></div>`;
  fitUaResultEditors();
  if (filtered.length > visible.length) $("uaResultsList").insertAdjacentHTML("beforeend", `<button class="show-more-results" type="button" data-show-all-results>Show all ${filtered.length} results</button>`);
  else if (state.showAllResults && filtered.length > 30) $("uaResultsList").insertAdjacentHTML("beforeend", `<button class="show-more-results" type="button" data-show-all-results>Show first 30</button>`);
  document.querySelectorAll("[data-result-filter]").forEach(button => {
    const active = button.dataset.resultFilter === state.resultFilter;
    button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active));
  });
  setText("uaDataVersion", meta().dataVersion || "Unversioned");
  wireLogoFallbacks(); updateUaFlowUi();
}

function playUiSound(kind = "tap") {
  if (!$("uaSound")?.checked) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = kind === "success" ? 740 : kind === "error" ? 240 : 480;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.025, ctx.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.14);
    osc.connect(gain); gain.connect(ctx.destination);
    ctx.resume().catch(()=>{});
    osc.start(); osc.stop(ctx.currentTime + 0.15);
    osc.onended = () => ctx.close().catch(()=>{});
  } catch {}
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
function go(view) {
  const adminViews = ["devices","applications","overview","compatibility","automation","review","assistant","audit","settings","about"];
  if (adminViews.includes(view) && !state.isAdmin) { showToast("Sign in to access the system control center.", "error"); openModal("loginModal"); return; }
  document.querySelectorAll(".view").forEach(el => el.classList.toggle("active", el.id === `view-${view}`));
  document.querySelectorAll(".nav-item[data-view]").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  const active = document.querySelector(`.nav-item[data-view="${view}"]`);
  $("breadcrumbCurrent").textContent = active ? active.textContent.trim().replace(/\s+\d+$/, "") : view[0].toUpperCase() + view.slice(1);
  $("sidebar").classList.remove("open");
  if (view === "automation" && state.isAdmin) loadAutomation();
  if (view === "review" && state.isAdmin) loadReview();
  if (view === "audit" && state.isAdmin) loadAudit();
  if (view === "overview" && state.isAdmin) refreshAdminViews();
}

function setAdmin(token) {
  state.token = token; state.isAdmin = true; safeSessionSet("nexora_admin_token", token);
  document.body.classList.add("is-admin");
  document.querySelectorAll(".admin-only").forEach(el => el.classList.remove("hidden"));
  $("adminLabel").textContent = "Administrator"; $("adminAvatar").textContent = "A"; $("authButton").textContent = "Sign out";
  renderDevices(); renderApplications(); renderOverview(); refreshAdminViews();
}

function clearAdmin() {
  state.token = ""; state.isAdmin = false; safeSessionRemove("nexora_admin_token");
  document.body.classList.remove("is-admin"); document.querySelectorAll(".admin-only").forEach(el => el.classList.add("hidden"));
  $("adminLabel").textContent = "Guest access"; $("adminAvatar").textContent = "G"; $("authButton").textContent = "Sign in";
  if (["devices","applications","overview","compatibility","automation","review","assistant","audit","settings","about"].includes(currentView())) go("generator");
  renderDevices(); renderApplications(); renderOverview();
}

function currentView() { return document.querySelector(".view.active")?.id.replace("view-", "") || "overview"; }
async function verifyAdmin() {
  if (!state.token) return;
  try { await api("/api/v1/admin/overview"); setAdmin(state.token); }
  catch { clearAdmin(); }
}

function openModal(id) {
  const backdrop = $(id);
  if (!backdrop) return;
  modalReturnFocus = document.activeElement;
  activeModal = backdrop;
  const dialog = backdrop.querySelector(".modal");
  if (dialog) {
    const heading = dialog.querySelector("h2");
    if (heading && !heading.id) heading.id = `${id}Title`;
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    if (heading) dialog.setAttribute("aria-labelledby", heading.id);
    if (!dialog.hasAttribute("tabindex")) dialog.setAttribute("tabindex", "-1");
  }
  backdrop.classList.remove("hidden");
  requestAnimationFrame(() => {
    const first = backdrop.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])');
    (first || dialog)?.focus();
  });
}
function closeModal(id) {
  const backdrop = $(id);
  if (!backdrop) return;
  backdrop.classList.add("hidden");
  if (activeModal === backdrop) activeModal = null;
  if (modalReturnFocus && typeof modalReturnFocus.focus === "function") modalReturnFocus.focus();
  modalReturnFocus = null;
}
function findDevice(id) { return state.devices.find(item => item.record.id === id); }
function openDeviceEditor(id = "") {
  if (!state.isAdmin) return;
  const item = id ? findDevice(id) : null, d = item?.record || {};
  $("deviceModalTitle").textContent = id ? "Edit device record" : "Add device record";
  $("editOriginalId").value = id;
  $("editPlatform").value = item?.platform || "android";
  $("editId").value = d.id || ""; $("editBrand").value = d.brand || ""; $("editModel").value = d.model || "";
  $("editUaModel").value = d.uaModel || ""; $("editSoc").value = d.soc || ""; $("editGpu").value = d.gpu || "";
  $("editCores").value = d.cores || ""; $("editWidth").value = d.display?.w || ""; $("editHeight").value = d.display?.h || ""; $("editDpr").value = d.display?.dpr || "";
  $("editRam").value = (d.ramGb || []).join(", "); $("editStorage").value = (d.storageGb || []).join(", "); $("editOs").value = (d.osVersions || []).join(", ");
  $("editBuilds").value = JSON.stringify(d.builds || {}, null, 2); $("editMarkets").value = (d.markets || []).join(", "); $("editSourceUrl").value = d.sourceUrl || d.source_url || ""; $("deviceError").classList.add("hidden"); openModal("deviceModal");
}
function parseNumbers(value, allowFloat = false) {
  return value.split(",").map(x => allowFloat ? Number(x.trim()) : parseInt(x.trim(), 10)).filter(x => Number.isFinite(x) && x > 0);
}
async function saveDevice(event) {
  event.preventDefault();
  const originalId = $("editOriginalId").value;
  let builds;
  try { builds = JSON.parse($("editBuilds").value || "{}"); } catch { $("deviceError").textContent = "Build IDs must be valid JSON."; $("deviceError").classList.remove("hidden"); return; }
  const record = {
    id: $("editId").value.trim(), brand: $("editBrand").value.trim(), model: $("editModel").value.trim(),
    uaModel: $("editUaModel").value.trim(), soc: $("editSoc").value.trim(), gpu: $("editGpu").value.trim(), cores: Number($("editCores").value),
    display: { w: Number($("editWidth").value), h: Number($("editHeight").value), dpr: Number($("editDpr").value) },
    ramGb: parseNumbers($("editRam").value), storageGb: parseNumbers($("editStorage").value),
    osVersions: $("editOs").value.split(",").map(x => x.trim()).filter(Boolean), builds,
    markets: $("editMarkets").value.split(",").map(x => x.trim().toUpperCase()).filter(Boolean),
    source_url: $("editSourceUrl").value.trim()
  };
  const errors = [];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id)) errors.push("Record ID must use lowercase kebab-case.");
  ["brand", "model", "uaModel", "soc", "gpu"].forEach(k => { if (!record[k]) errors.push(`${k} is required.`); });
  if (!record.cores || record.cores < 1) errors.push("CPU cores must be positive.");
  if (!record.display.w || !record.display.h || !record.display.dpr) errors.push("Display width, height and DPR must be positive.");
  if (!record.ramGb.length || !record.storageGb.length || !record.osVersions.length) errors.push("RAM, storage and OS versions are required.");
  if (!originalId && !record.source_url) errors.push("An official source URL is required for new records.");
  if (record.source_url && !/^https:\/\//i.test(record.source_url)) errors.push("Source URL must use HTTPS.");
  if (Object.keys(builds).some(k => !record.osVersions.includes(k))) errors.push("Every build ID key must be a supported OS version.");
  if (errors.length) { $("deviceError").textContent = errors.join(" "); $("deviceError").classList.remove("hidden"); return; }
  try {
    const body = JSON.stringify({ platform: $("editPlatform").value, record });
    if (originalId) await api(`/api/v1/admin/devices/${encodeURIComponent(originalId)}`, { method: "PUT", body });
    else await api("/api/v1/admin/devices", { method: "POST", body });
    closeModal("deviceModal"); showToast(originalId ? "Device updated." : "Device added."); await loadData();
  } catch (error) { $("deviceError").textContent = error.message; $("deviceError").classList.remove("hidden"); }
}
async function deleteDevice(id) {
  if (!state.isAdmin || !confirm(`Delete ${id} from the shared catalog? This action will be recorded.`)) return;
  try { await api(`/api/v1/admin/devices/${encodeURIComponent(id)}`, { method: "DELETE" }); showToast("Device deleted."); await loadData(); }
  catch (error) { showToast(error.message, "error"); }
}

function openAppEditor(id = "") {
  if (!state.isAdmin) return;
  const select = $("editAppId"); select.innerHTML = Object.keys(apps()).map(key => `<option value="${esc(key)}">${esc(APP_NAMES[key] || key)}</option>`).join("");
  if (id) select.value = id;
  const value = apps()[select.value]; $("editAppVersion").value = typeof value === "string" ? value : value?.version || "";
  $("editAppToken").value = typeof value === "object" && value ? value.token || "" : "";
  $("editAppSourceUrl").value = typeof value === "object" && value ? value.sourceUrl || "" : "";
  $("appVersionError").classList.add("hidden"); openModal("appVersionModal");
}
async function saveAppVersion(event) {
  event.preventDefault();
  try {
    await api("/api/v1/admin/app-versions", { method: "POST", body: JSON.stringify({ app_id: $("editAppId").value, version: $("editAppVersion").value.trim(), token: $("editAppToken").value.trim(), source_url: $("editAppSourceUrl").value.trim() }) });
    closeModal("appVersionModal"); showToast("Application version metadata saved."); await loadData();
  } catch (error) { $("appVersionError").textContent = error.message; $("appVersionError").classList.remove("hidden"); }
}


function renderSystemOverview(overview = state.adminOverview) {
  const stats = overview?.stats || {};
  const appRows = Object.values(apps());
  const knownApps = appRows.filter(x => Boolean(typeof x === "string" ? x : x?.version)).length;
  const verified = templateRecords().filter(x => x.status === "verified").length;
  const pendingTemplates = Math.max(0, Object.keys(apps()).length - new Set(templateRecords().filter(x => x.status === "verified").map(x => x.app)).size);
  $("systemApiStatus").textContent = state.apiOnline ? "Online" : "Fallback";
  $("systemApiDetail").textContent = state.apiOnline ? "Live API responded" : "Bundled catalog in use";
  $("systemDatabaseVersion").textContent = meta().dataVersion || "—";
  $("systemDatabaseDate").textContent = meta().updatedAt || "No timestamp";
  $("systemDeviceCount").textContent = stats.devices ?? allRecords().length;
  $("systemPlatformCounts").textContent = `${stats.android ?? platformDevices("android").length} Android / ${stats.ios ?? platformDevices("ios").length} iOS`;
  $("systemAppCount").textContent = stats.applications ?? Object.keys(apps()).length;
  $("systemAppCoverage").textContent = `${stats.verifiedAppVersions ?? knownApps} app versions available`;
  $("systemUaCatalog").textContent = state.uaTemplates ? (state.uaTemplates.dataVersion || "Published") : "Not published";
  $("systemUaCoverage").textContent = `${verified} verified · ${pendingTemplates} pending`;
  $("systemPendingCount").textContent = overview?.pendingProposals ?? "—";
  const sourceCount = state.adminSources.length;
  const healthySources = state.adminSources.filter(s => s.status === "healthy").length;
  const lastRun = state.adminRuns[0];
  $("systemPipelineRows").innerHTML = [
    ["Device catalog", `${allRecords().length} records · ${meta().dataVersion || "unversioned"}`, "good"],
    ["UA template catalog", state.uaTemplates ? `${verified} verified templates` : "Not published · collection pending", state.uaTemplates ? "good" : "warn"],
    ["Source connectors", state.adminSources.length ? `${healthySources}/${sourceCount} healthy` : "Not loaded", state.adminSources.length && healthySources === sourceCount ? "good" : "warn"],
    ["Latest automation", lastRun ? `${lastRun.status} · ${dateText(lastRun.startedAt)}` : "No runs recorded", lastRun?.status === "completed" ? "good" : "warn"]
  ].map(([label,value,status]) => `<div class="system-status-row"><span>${esc(label)}</span><strong class="${status}">${esc(value)}</strong></div>`).join("");
  const events = state.adminAudit.slice(0,5);
  $("systemRecentEvents").innerHTML = events.map(e => `<div class="system-status-row"><span>${esc(e.action)} · ${esc(e.target)}</span><strong>${esc(dateText(e.createdAt))}</strong></div>`).join("") || '<div class="system-status-row"><span>No recent audit events</span><strong>—</strong></div>';
}

async function refreshAdminViews() {
  if (!state.isAdmin) return;
  try {
    const [overview, sources, runs, audit] = await Promise.all([
      api("/api/v1/admin/overview"), api("/api/v1/admin/sources"), api("/api/v1/admin/runs"), api("/api/v1/admin/audit?limit=8")
    ]);
    state.adminOverview = overview; state.adminSources = sources; state.adminRuns = runs; state.adminAudit = audit;
    $("reviewCount").textContent = overview.pendingProposals;
    $("reviewCount").classList.toggle("hidden", !overview.pendingProposals);
    renderSystemOverview(overview);
  } catch (error) {
    $("systemApiStatus").textContent = "Unavailable";
    $("systemApiDetail").textContent = error.message || "Admin API unavailable";
  }
}

async function loadAutomation() {
  try {
    const [sources, runs] = await Promise.all([api("/api/v1/admin/sources"), api("/api/v1/admin/runs")]);
    state.adminSources = sources; state.adminRuns = runs; renderSystemOverview();
    $("sourceCount").textContent = `${sources.length} sources`;
    $("sourceTable").innerHTML = sources.map(s => `<tr><td><strong>${esc(s.name)}</strong><br><small class="muted-cell">${esc(s.url)}</small></td><td>${esc(s.category.replaceAll("_", " "))}</td><td>${s.trusted ? '<span class="tag">OFFICIAL</span>' : '<span class="tag neutral">UNVERIFIED</span>'}</td><td><span class="tag ${s.status === "healthy" ? "" : s.status === "error" ? "bad" : "warn"}">${esc(s.status.toUpperCase())}</span></td><td>${esc(dateText(s.lastChecked))}</td><td>${esc(s.details?.latestVersion || s.details?.error || s.details?.note || (s.details?.aiExtraction === "not_configured" ? "AI key not configured" : s.details?.lastObservation || "—"))}</td><td><button class="action-link" data-toggle-source="${esc(s.id)}" data-enabled="${s.enabled ? "true" : "false"}">${s.enabled ? "Pause" : "Enable"}</button></td></tr>`).join("") || '<tr><td colspan="7" class="empty-cell">No sources configured.</td></tr>';
    $("sourceTable").querySelectorAll("[data-toggle-source]").forEach(button => button.addEventListener("click", () => toggleSource(button.dataset.toggleSource, button.dataset.enabled !== "true")));
    renderRuns(runs);
  } catch (error) { $("sourceTable").innerHTML = `<tr><td colspan="6" class="empty-cell">${esc(error.message)}</td></tr>`; }
}
function renderRuns(runs) {
  $("runsTable").innerHTML = runs.map(r => `<tr><td>#${r.id}</td><td>${esc(r.source)}</td><td><span class="tag ${r.status === "completed" ? "" : r.status === "failed" ? "bad" : "warn"}">${esc(r.status.toUpperCase())}</span></td><td>${esc(dateText(r.startedAt))}</td><td>${esc(r.summary)}</td></tr>`).join("") || '<tr><td colspan="5" class="empty-cell">No automation runs yet.</td></tr>';
}
async function toggleSource(id, enabled) {
  try { await api(`/api/v1/admin/sources/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ enabled }) }); showToast(enabled ? "Source connector enabled." : "Source connector paused."); await loadAutomation(); }
  catch (error) { showToast(error.message, "error"); }
}

async function runRefresh() {
  try { const result = await api("/api/v1/admin/refresh", { method: "POST" }); showToast(result.message || "Source check queued."); await loadAutomation(); }
  catch (error) { showToast(error.message, "error"); }
}
async function reloadRuns() { try { renderRuns(await api("/api/v1/admin/runs")); } catch (error) { showToast(error.message, "error"); } }

async function loadReview() {
  try {
    const [pending, approved, rejected] = await Promise.all(["pending", "approved", "rejected"].map(s => api(`/api/v1/admin/proposals?status=${s}`)));
    $("pendingTotal").textContent = pending.length; $("approvedTotal").textContent = approved.length; $("rejectedTotal").textContent = rejected.length;
    $("reviewCount").textContent = pending.length; $("reviewCount").classList.toggle("hidden", !pending.length);
    $("reviewList").innerHTML = pending.map(p => `<article class="proposal-card"><div class="proposal-top"><div><h3>${esc(p.title)}</h3><p>Proposal #${p.id} · ${esc(p.kind)} · ${esc(dateText(p.createdAt))}</p></div><span class="tag warn">PENDING</span></div><div class="proposal-meta"><span class="tag neutral">Confidence ${Math.round(p.confidence * 100)}%</span><span class="tag neutral">${p.evidence.length} evidence item(s)</span></div><pre class="proposal-payload">${esc(JSON.stringify(p.payload, null, 2))}</pre><details class="proposal-evidence"><summary>View source evidence</summary><pre class="proposal-payload">${esc(JSON.stringify(p.evidence, null, 2))}</pre></details><div class="proposal-actions"><button class="button button-secondary button-small" data-reject-proposal="${p.id}">Reject</button><button class="button button-primary button-small" data-approve-proposal="${p.id}">Approve and publish</button></div></article>`).join("") || '<div class="panel output-empty"><div class="empty-art">✓</div><strong>No pending changes</strong><span>New source findings and AI proposals will appear here.</span></div>';
    $("reviewList").querySelectorAll("[data-approve-proposal]").forEach(b => b.addEventListener("click", () => decideProposal(b.dataset.approveProposal, "approve")));
    $("reviewList").querySelectorAll("[data-reject-proposal]").forEach(b => b.addEventListener("click", () => decideProposal(b.dataset.rejectProposal, "reject")));
  } catch (error) { $("reviewList").innerHTML = `<div class="panel output-empty">${esc(error.message)}</div>`; }
}
async function decideProposal(id, decision) {
  const message = decision === "approve" ? "Approve this change and publish it to the public catalog?" : "Reject this proposal?";
  if (!confirm(message)) return;
  try { await api(`/api/v1/admin/proposals/${id}/decision?decision=${decision}`, { method: "POST" }); showToast(`Proposal ${decision}d.`); await loadReview(); await loadData(); }
  catch (error) { showToast(error.message, "error"); }
}
async function loadAudit() {
  try {
    const rows = await api("/api/v1/admin/audit");
    state.adminAudit = rows; renderSystemOverview();
    $("auditTable").innerHTML = rows.map(r => `<tr><td>${esc(dateText(r.createdAt))}</td><td>${esc(r.actor)}</td><td>${esc(r.action)}</td><td>${esc(r.target)}</td><td>${esc(JSON.stringify(r.details))}</td></tr>`).join("") || '<tr><td colspan="5" class="empty-cell">No administrative changes recorded yet.</td></tr>';
  } catch (error) { $("auditTable").innerHTML = `<tr><td colspan="5" class="empty-cell">${esc(error.message)}</td></tr>`; }
}

function appendAssistantMessage(text, who = "ai") {
  const row = document.createElement("div"); row.className = `assistant-message ${who === "user" ? "assistant-message-user" : ""}`;
  const avatar = document.createElement("div"); avatar.className = "message-avatar"; avatar.textContent = who === "user" ? "YOU" : "NX";
  const body = document.createElement("div"); const strong = document.createElement("strong"); strong.textContent = who === "user" ? "YOU" : "NEXORA AI";
  const p = document.createElement("p"); p.textContent = text; body.append(strong, p); row.append(avatar, body); $("assistantMessages").appendChild(row); $("assistantMessages").scrollTop = $("assistantMessages").scrollHeight;
}
async function askAssistant(event) {
  event.preventDefault(); const prompt = $("assistantPrompt").value.trim(); if (!prompt) return;
  appendAssistantMessage(prompt, "user"); $("assistantPrompt").value = "";
  try { const result = await api("/api/v1/admin/ai/assist", { method: "POST", body: JSON.stringify({ prompt }) }); appendAssistantMessage(result.answer); $("aiModelLabel").textContent = result.model.toUpperCase(); }
  catch (error) { appendAssistantMessage(`I could not process that request: ${error.message}. Configure AI_API_KEY on the backend and try again.`); }
}

function bindEvents() {
  let savedTheme = "dark";
  try { savedTheme = localStorage.getItem("nexora_theme") || "dark"; } catch {}
  document.body.classList.toggle("theme-light", savedTheme !== "dark");
  const themeToggle = $("themeToggle");
  if (themeToggle) {
    const syncThemeToggle = () => {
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
  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => go(button.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => go(button.dataset.go)));
  document.querySelectorAll("[data-close]").forEach(button => button.addEventListener("click", () => closeModal(button.dataset.close)));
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
  document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => setSidebarOpen(false)));
  document.addEventListener("click", event => {
    if (activeModal && event.target === activeModal) closeModal(activeModal.id);
  });
  document.addEventListener("keydown", event => {
    if (!activeModal) return;
    if (event.key === "Escape") { event.preventDefault(); closeModal(activeModal.id); return; }
    if (event.key !== "Tab") return;
    const focusable = [...activeModal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')].filter(node => !node.closest(".hidden"));
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  $("authButton")?.addEventListener("click", () => state.isAdmin ? (clearAdmin(), showToast("Signed out.")) : openModal("loginModal"));
  $("loginForm")?.addEventListener("submit", async event => {
    event.preventDefault(); $("loginError").classList.add("hidden");
    try {
      const result = await api("/api/v1/admin/login", { method: "POST", body: JSON.stringify({ password: $("adminPassword").value }) });
      setAdmin(result.accessToken); closeModal("loginModal"); $("adminPassword").value = "";
      go("overview"); showToast("Administrator session started.");
    } catch (error) { $("loginError").textContent = error.message; $("loginError").classList.remove("hidden"); }
  });
  $("deviceSearch")?.addEventListener("input", renderDevices);
  $("devicePlatform")?.addEventListener("change", renderDevices);
  $("deviceBrand")?.addEventListener("change", renderDevices);
  $("addDevice")?.addEventListener("click", () => openDeviceEditor());
  $("deviceForm")?.addEventListener("submit", saveDevice);
  $("exportDevices")?.addEventListener("click", () => downloadText("nexora-device-catalog.json", JSON.stringify(state.data, null, 2), "application/json"));
  $("appFilters")?.querySelectorAll("[data-app-filter]").forEach(button => button.addEventListener("click", () => { state.appFilter = button.dataset.appFilter; $("appFilters").querySelectorAll(".filter-pill").forEach(b => b.classList.toggle("active", b === button)); renderApplications(); }));
  $("editAppVersions")?.addEventListener("click", () => openAppEditor());
  $("appVersionForm")?.addEventListener("submit", saveAppVersion);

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
    const visibleQty = currentPlatformQuantities();
    const totalBreakdown = state.genMode === "social"
      ? `Android ${visibleQty.android} · iOS ${visibleQty.ios}`
      : `Android ${visibleQty.android} · iOS ${visibleQty.ios} · Windows ${visibleQty.windows} · macOS ${visibleQty.macos} · Linux ${visibleQty.linux}`;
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
      state.appSelection = { android: savedSel.android.filter(id => typeof id === "string"), ios: savedSel.ios.filter(id => typeof id === "string") };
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
        t.style.height = "auto"; t.style.height = `${Math.max(t.scrollHeight, 72)}px`;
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
      if (t.id === "uaSound") playUiSound("tap");
      updateUaFlowSummary();
    });
    uaRoot.addEventListener("click", event => {
      const appToggle = event.target.closest("[data-app-toggle]");
      if (appToggle && !appToggle.disabled) {
        const id = appToggle.dataset.app;
        const list = new Set(selectedAppsFor(appToggle.dataset.appToggle));
        if (list.has(id)) list.delete(id); else list.add(id);
        state.appSelection[appToggle.dataset.appToggle] = [...list];
        try { localStorage.setItem("nexora-app-selection", JSON.stringify(state.appSelection)); } catch (e) {}
        state.focusedApp = id;
        renderUaApps(); updateUaFlowSummary(); return;
      }
      const appFocus = event.target.closest("[data-app-focus]");
      if (appFocus) { state.focusedApp = appFocus.dataset.appFocus; renderUaApps(); return; }
      const vmButton = event.target.closest("[data-app-version-mode]");
      if (vmButton) { versionSettings(vmButton.dataset.versionOs).mode = vmButton.dataset.appVersionMode; renderUaApps(); return; }
      const pairButton = event.target.closest("[data-pair-pick]");
      if (pairButton) {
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
        syncPlatformModeFromQuantities(); updateUaTotals(); playUiSound("tap"); return;
      }
      const deviceAction = event.target.closest("[data-device-action]");
      if (deviceAction) {
        const platform = state.deviceTab, query = ($("uaDeviceSearch").value || "").trim().toLowerCase();
        const visible = platformDevices(platform).filter(d => !query || [d.brand,d.model,d.id,d.uaModel].join(" ").toLowerCase().includes(query)).map(d => d.id);
        const selected = new Set(state.selectedDevices[platform] || []);
        if (deviceAction.dataset.deviceAction === "select-visible") visible.forEach(id => selected.add(id));
        else visible.forEach(id => selected.delete(id));
        state.selectedDevices[platform] = [...selected];
        renderUaDevicePicker(); playUiSound("tap"); return;
      }
      const tab = event.target.closest("[data-device-tab]");
      if (tab) { state.deviceTab = tab.dataset.deviceTab; renderUaDevicePicker(); playUiSound("tap"); return; }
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
          if (navigator.clipboard?.writeText) navigator.clipboard.writeText(record.userAgent).then(() => { showToast(`${label} copied.`); playUiSound("success"); }, copyFallback);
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
            actionStatus.textContent = `Not generated — no ${subject} are completable yet.`;
            actionStatus.dataset.state = "blocked";
          }
          button?.classList.add("is-blocked");
          showToast("No selected app formats can be completed yet.", "error");
        } else {
          if (actionStatus) { actionStatus.textContent = "Not generated — check your selections and try again."; actionStatus.dataset.state = "blocked"; }
          button?.classList.add("is-blocked");
          showToast("No unique User-Agent strings matched this configuration.", "error");
        }
      } else {
        const requested = ["android","ios","windows","macos","linux"].reduce((sum, platform) => sum + (Number($(`ua${platform[0].toUpperCase()+platform.slice(1)}Qty`).value) || 0), 0);
        showToast(state.duplicatesBlocked
          ? `Generated ${state.dataset.length} of ${requested} User-Agents; ${state.duplicatesBlocked} duplicates skipped.`
          : `Generated ${state.dataset.length} User-Agents.`);
        playUiSound("success");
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
        if (actionStatus) { actionStatus.textContent = `Not generated — none of the ${subject} can be completed from the catalog yet.`; actionStatus.dataset.state = "blocked"; }
      } else if (actionStatus) {
        actionStatus.textContent = `Not generated: ${error.message}`;
        actionStatus.dataset.state = "blocked";
      }
      button?.classList.add("is-blocked");
      playUiSound("error");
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
      showToast(`${records.length} ${state.resultFilter === "all" ? "User-Agents" : `${state.resultFilter} results`} copied.`); playUiSound("success");
    } catch {
      const firstEditor = document.querySelector("[data-edit-ua]");
      firstEditor?.focus(); firstEditor?.select();
      showToast("Clipboard access was denied or unavailable. The first User-Agent is selected; use manual copy, or download the batch.", "error");
    }
  });
  $("saveUaBatch")?.addEventListener("click", () => {
    if (!state.dataset.length) return;
    let batches = []; try { const stored = JSON.parse(localStorage.getItem("nexora_ua_batches") || "[]"); if (Array.isArray(stored)) batches = stored; } catch {}
    const id = `ua-${Date.now()}`;
    batches.unshift({ id, name: `UA set ${new Date().toLocaleString()}`, records: state.dataset, savedAt: new Date().toISOString(), dataVersion: meta().dataVersion || null });
    try {
      localStorage.setItem("nexora_ua_batches", JSON.stringify(batches.slice(0,20)));
      renderSavedBatches(); $("uaSavedBatches").value = id;
      $("deleteSavedBatch")?.classList.remove("hidden");
      showToast("User-Agent set saved on this device."); playUiSound("success");
    } catch { showToast("This browser could not save the set. Check available site storage and try again.", "error"); }
  });
  $("uaSavedBatches")?.addEventListener("change", () => {
    const id = $("uaSavedBatches").value;
    $("deleteSavedBatch")?.classList.toggle("hidden", !id);
    if (!id) return;
    let batches = []; try { const stored = JSON.parse(localStorage.getItem("nexora_ua_batches") || "[]"); if (Array.isArray(stored)) batches = stored; } catch {}
    const batch = batches.find(x => x.id === id);
    if (batch) {
      state.dataset = (batch.records || []).map(record => ({ ...record, originalUserAgent: record.originalUserAgent || record.userAgent, modified: Boolean(record.modified) }));
      state.duplicatesBlocked = 0; state.resultFilter = "all"; state.resultsDisplayMode = state.genMode; state._resultsMode = state.genMode; renderDatasetPreview(); saveActiveModeResults();
      $("deleteSavedBatch")?.classList.remove("hidden");
      setUaFlowStep("results", { scroll: false });
      requestAnimationFrame(() => $("uaResultsHeading")?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
      showToast(batch.dataVersion && batch.dataVersion !== meta().dataVersion ? "Saved set loaded from an older catalog version." : "Saved User-Agent set loaded.");
    }
  });
  $("deleteSavedBatch")?.addEventListener("click", () => {
    const id = $("uaSavedBatches")?.value;
    if (!id) return;
    try {
      const batches = JSON.parse(localStorage.getItem("nexora_ua_batches") || "[]").filter(batch => batch.id !== id);
      localStorage.setItem("nexora_ua_batches", JSON.stringify(batches));
      renderSavedBatches(); showToast("Saved set deleted.");
    } catch { showToast("Saved sets could not be updated in this browser.", "error"); }
  });
  $("retryAppLoad")?.addEventListener("click", async () => {
    $("appFatal")?.classList.add("hidden");
    try { await loadData(); await verifyAdmin(); syncUaExperience(); }
    catch (error) { showAppFatal(error); }
  });
  $("runRefresh")?.addEventListener("click", runRefresh);
  $("reloadRuns")?.addEventListener("click", reloadRuns);
  $("reloadAudit")?.addEventListener("click", loadAudit);
  $("assistantForm")?.addEventListener("submit", askAssistant);
  document.querySelectorAll("[data-prompt]").forEach(button => button.addEventListener("click", () => { $("assistantPrompt").value = button.dataset.prompt; $("assistantPrompt").focus(); }));
}

function showAppFatal(error) {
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
    await verifyAdmin();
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
    if (actionStatus) { actionStatus.textContent = "Ready — Generate is available."; actionStatus.dataset.state = "idle"; }
    $("generateButton")?.classList.remove("is-complete", "is-blocked", "is-loading");
    wireLogoFallbacks();
  } catch (error) {
    showAppFatal(error);
  }
}

init();

// Admin entry: the sign-in chip stays hidden on public pages; it appears on
// /admin (and for a browser that already holds an admin session).
const adminPath = /\/admin\/?$/.test(location.pathname);
if (adminPath || safeSessionGet("nexora_admin_token")) document.body.classList.add("show-admin-chip");
if (adminPath) setTimeout(() => { if (!state.isAdmin) openModal("loginModal"); }, 900);
