/* D4.1 staging-only catalog gate. Research data never supplies fixture fields. */
(function (root) {
  'use strict';
  const SCHEMA = 'nexora-device-catalog-staging/1';
  const RELEASE = '1000-staging-2026.12.15.2';
  const BASE_HASH = 'a6bf665fa6e6fbff0ba93581263ea6d4f21abc508b399d1f960f17e4aca3640e';
  // Release trust anchor: the previously reviewed nexora-catalog-1 key.
  // Never select a key from the manifest or detached signature envelope.
  const KEY = 'rX3KuDDgiworoiYGN1zM8PxniW0KTaO763uatWBcLSk=';
  const KEY_ID = 'nexora-catalog-1';
  const DOMAIN = 'nexora-catalog-manifest-v1';
  const TIERS = Object.freeze({'live-tier1':360,manufacturer:60,'candidate-widened':1911,'candidate-unverified':207,'candidate-quarantined':223,carrier:4,'community-user':2,'third-party':15,'unverified-provenance':7});
  const utf8 = new TextEncoder();
  const decoder = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true});
  const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const check = (ok, reason) => { if (!ok) throw new Error(reason); };
  const bytes = x => x instanceof Uint8Array ? x : new Uint8Array(x);
  const parse = x => JSON.parse(decoder.decode(bytes(x)));
  const canonical = x => {
    if (Array.isArray(x)) return '[' + x.map(canonical).join(',') + ']';
    if (obj(x)) return '{' + Object.keys(x).sort().map(k => JSON.stringify(k)+':'+canonical(x[k])).join(',') + '}';
    return JSON.stringify(x);
  };
  const from64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const freeze = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
  const hash = async x => Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256', bytes(x))), b => b.toString(16).padStart(2,'0')).join('');
  function identify(data) {
    check(obj(data), 'Catalog root must be an object.');
    if (Object.hasOwn(data,'schemaVersion') || Object.hasOwn(data,'devices')) {
      check(data.schemaVersion === SCHEMA && Array.isArray(data.devices) && !Object.hasOwn(data,'android') && !Object.hasOwn(data,'ios_emulation'), 'Unknown or mixed research catalog schema.');
      return 'research';
    }
    check(Array.isArray(data.android) && Array.isArray(data.ios_emulation) && obj(data.meta) && data.meta.schemaVersion === 2, 'Unknown fixture catalog schema.');
    return 'fixture';
  }
  function fixtureIds(data) {
    check(identify(data)==='fixture', 'Expected fixture catalog.');
    check(data.android.length===44 && data.ios_emulation.length===15,'Fixture count mismatch.');
    const ids = new Map();
    for (const [platform,rows] of [['android',data.android],['ios',data.ios_emulation]]) for (const r of rows) {
      check(obj(r) && typeof r.id==='string' && r.id && !ids.has(r.id), 'Invalid or duplicate fixture ID.');
      ids.set(r.id,platform);
    }
    return ids;
  }
  async function verifyFixture(raw) {
    check(await hash(raw)===BASE_HASH,'Bundled fixture checksum mismatch.');
    const data=parse(raw); fixtureIds(data); return data;
  }
  async function verifyManifest(manifestBytes, sigBytes) {
    const m=parse(manifestBytes), s=parse(sigBytes);
    check(obj(m) && obj(s),'Invalid manifest or signature envelope.');
    check(decoder.decode(bytes(manifestBytes))===canonical(m),'Manifest is not canonical JSON.');
    check(m.schemaVersion===SCHEMA && m.catalogVersion===RELEASE && m.status==='staging-only-not-production','Unexpected manifest schema, release or status.');
    check(m.signing?.algorithm==='ed25519' && m.signing?.canonicalization==='RFC8785-JCS' && m.signing?.domainSeparator===DOMAIN && m.signing?.keyId===KEY_ID && m.signing?.publicKeyBase64===KEY && m.signing?.signatureFile==='manifest.sig' && m.signing?.signature===null,'Manifest signing contract mismatch.');
    check(s.algorithm==='ed25519' && s.canonicalization==='RFC8785-JCS' && s.domainSeparator===DOMAIN && s.key_id===KEY_ID && s.publicKeyBase64===KEY && s.signedFile==='manifest.json','Signature envelope mismatch.');
    const signature=from64(s.signature);
    check(signature.length===64,'Invalid signature length.');
    const key=await root.crypto.subtle.importKey('raw',from64(KEY),{name:'Ed25519'},false,['verify']);
    const prefix=utf8.encode(DOMAIN+'\0'); const msg=new Uint8Array(prefix.length+bytes(manifestBytes).length);
    msg.set(prefix);msg.set(bytes(manifestBytes),prefix.length);
    check(await root.crypto.subtle.verify({name:'Ed25519'},key,signature,msg),'Manifest signature verification failed.');
    check(m.baseLiveCatalog?.sha256===BASE_HASH && m.baseLiveCatalog?.schemaVersion===2 && m.baseLiveCatalog?.file==='devices.json','Manifest fixture baseline mismatch.');
    check(m.stagedCatalog?.file==='devices-1000-staging.json' && Number.isSafeInteger(m.stagedCatalog.bytes) && m.stagedCatalog.bytes>0 && m.stagedCatalog.bytes<=4*1024*1024 && /^[a-f0-9]{64}$/.test(m.stagedCatalog.sha256),'Invalid staged catalog descriptor.');
    const c=m.counts;
    check(c?.uniqueDevices===1000 && c.android===972 && c.ios===28 && c.preservedLiveDevices===59 && c.reviewPendingNewDevices===941 && c.generationEligibleNewDevices===0 && c.quarantinedUniqueDevices===70 && c.conflictGroups===38 && c.buildEvidence===2789 && canonical(c.buildTiers)===canonical(TIERS),'Manifest counts or tier policy mismatch.');
    return m;
  }
  function validateResearch(data, fixtures, manifest) {
    const ids=fixtureIds(fixtures);
    check(identify(data)==='research' && data.catalogVersion===RELEASE && data.catalogVersion===manifest.catalogVersion && data.production===false && data.status==='staging-research-catalog' && data.generationEligibleNewDevices===0,'Research schema, release or production policy mismatch.');
    check(data.devices.length===1000,'Research count mismatch.');
    const seen=new Set(), preserved=new Set(), tiers=Object.create(null);
    let android=0,ios=0,quarantined=0,builds=0;
    for (const r of data.devices) {
      check(obj(r) && typeof r.id==='string' && r.id.length>0 && !seen.has(r.id),'Invalid or duplicate research ID.'); seen.add(r.id);
      check(r.platform==='android'||r.platform==='ios','Invalid research platform.');
      r.platform==='android'?android++:ios++;
      check(typeof r.model==='string' && typeof r.brand==='string' && obj(r.display) && Array.isArray(r.modelCodes) && Array.isArray(r.osVersions) && Array.isArray(r.buildEvidence) && obj(r.quarantine) && typeof r.quarantine.conflictUnresolved==='boolean','Invalid research record shape.');
      check(r.generationEligibility==='preserved-live'||r.generationEligibility==='review-pending','Unknown research eligibility.');
      const live=r.generationEligibility==='preserved-live';
      if (live) {check(ids.get(r.id)===r.platform && !r.quarantine.conflictUnresolved,'Unauthorized preserved-live ID or quarantine conflict.'); preserved.add(r.id);}
      else check(!ids.has(r.id),'Live fixture unexpectedly downgraded.');
      if (r.quarantine.conflictUnresolved) quarantined++;
      for (const b of r.buildEvidence) {
        check(obj(b) && Object.hasOwn(TIERS,b.tier) && typeof b.generationEligible==='boolean' && typeof b.quarantined==='boolean','Unknown build evidence classification.');
        check(b.generationEligible===(live && b.tier==='live-tier1' && !b.quarantined) && (live || b.tier!=='live-tier1'),'Unauthorized build eligibility.');
        tiers[b.tier]=(tiers[b.tier]||0)+1; builds++;
      }
    }
    check(android===972 && ios===28 && preserved.size===59 && quarantined===70 && builds===2789 && canonical(tiers)===canonical(TIERS),'Research inventory reconciliation failed.');
    check(obj(data.counts) && data.counts.uniqueDevices===1000 && data.counts.android===972 && data.counts.ios===28 && data.counts.buildEvidence===2789 && canonical(data.counts.buildTiers)===canonical(TIERS),'Research declared counts mismatch.');
    check(Array.isArray(data.sharedModelCodeGroups) && data.sharedModelCodeGroups.filter(g=>g.classification==='conflict-unresolved').length===38,'Conflict group reconciliation failed.');
    // Projection stays in a distinct, read-only research namespace. No legacy
    // android/ios_emulation arrays, meta, synthetic build or hardware fields.
    const records=data.devices.map(r=>({
      id:r.id,platform:r.platform,model:r.model,brand:r.brand,
      uaModel:r.uaModel??null,hardwareIdentifier:r.hardwareIdentifier??null,
      codename:r.codename??null,modelCodes:r.modelCodes,markets:r.markets??null,
      display:{w:r.display.w??null,h:r.display.h??null,dpr:r.display.dpr??null,ppi:r.display.ppi??null,logicalDpi:r.display.logicalDpi??null,inches:r.display.inches??null},
      soc:r.soc??null,ramOptionsGb:r.ramOptionsGb??null,releaseDate:r.releaseDate??null,
      shippedOsVersion:r.shippedOsVersion??null,latestSupportedOsVersion:r.latestSupportedOsVersion??null,
      osVersions:r.osVersions,buildEvidence:r.buildEvidence,provenanceUrls:r.provenanceUrls??null,
      collectionStatus:r.collectionStatus??null,generationEligibility:r.generationEligibility,
      quarantine:r.quarantine,notes:r.notes??null
    }));
    return freeze({kind:'read-only-research',version:data.catalogVersion,counts:{total:records.length,android,ios,preserved:preserved.size,reviewPending:records.length-preserved.size,quarantined},records});
  }
  async function verifyResearch(raw, manifestBytes, sigBytes, fixtures) {
    const m=await verifyManifest(manifestBytes,sigBytes);
    check(bytes(raw).length===m.stagedCatalog.bytes && await hash(raw)===m.stagedCatalog.sha256,'Research payload checksum or length mismatch.');
    return validateResearch(parse(raw),fixtures,m);
  }
  async function get(url, max, fetcher) {
    const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const response=await fetcher(url,{cache:'no-store',signal:controller.signal});
      if (!response.ok) throw new Error('HTTP '+response.status);
      const declared=Number(response.headers?.get('content-length')||0);
      check(!declared || declared<=max,'Catalog response exceeds size limit.');
      const raw=new Uint8Array(await response.arrayBuffer());
      check(raw.length<=max,'Catalog response exceeds size limit.'); return raw;
    } finally {clearTimeout(timer);}
  }
  let lastVerifiedFixtureBytes=null;
  async function load({apiBase='',researchEnabled=false,fetcher=root.fetch.bind(root)}={}) {
    // Trusted bundled snapshot is authoritative even if an API supplies legacy data.
    let fixtures, fixtureWarning='';
    try {
      const raw=await get('./devices.json',1024*1024,fetcher);
      fixtures=await verifyFixture(raw); lastVerifiedFixtureBytes=raw.slice();
    } catch (e) {
      if (!lastVerifiedFixtureBytes) throw new Error('Trusted fixture catalog unavailable: '+e.message);
      fixtures=await verifyFixture(lastVerifiedFixtureBytes); fixtureWarning='Bundled fixture load rejected; using verified in-memory fixtures.';
    }
    let apiRaw=null, apiOnline=false, apiError='', rejection='', research=null, source='local';
    try {apiRaw=await get(apiBase+'/api/v1/data',4*1024*1024,fetcher);}
    catch(e) {apiError=e.message||'API unavailable';}
    if (apiRaw) {
      try {
        const data=parse(apiRaw), kind=identify(data);
        if(kind==='fixture') {fixtureIds(data);check(canonical(data)===canonical(fixtures),'API fixture catalog differs from the pinned baseline.');apiOnline=true;}
        else {
          check(researchEnabled && !fixtureWarning,'Research staging disabled or fixture source rejected.');
          const [m,s]=await Promise.all([get('./research/manifest.json',64*1024,fetcher),get('./research/manifest.sig',16*1024,fetcher)]);
          research=await verifyResearch(apiRaw,m,s,fixtures); source='api'; apiOnline=true;
        }
      } catch(e) {rejection='API catalog rejected: '+e.message;apiError=rejection;}
    }
    if(researchEnabled && !research && !rejection && !fixtureWarning) {
      try {
        const [raw,m,s]=await Promise.all([get('./research/devices-1000-staging.json',4*1024*1024,fetcher),get('./research/manifest.json',64*1024,fetcher),get('./research/manifest.sig',16*1024,fetcher)]);
        research=await verifyResearch(raw,m,s,fixtures);
      } catch(e) {rejection='Research catalog rejected or unavailable: '+e.message;}
    }
    return {fixtures,research,source,apiOnline,apiError,rejection,fixtureWarning,researchEnabled};
  }
  const gate=Object.freeze({load,verifyFixture,verifyManifest,verifyResearch,validateResearch,identify,canonical,hash});
  if(typeof module==='object' && module.exports) module.exports=gate;
  else Object.defineProperty(root,'NexoraCatalogGate',{value:Object.freeze({load,verifyFixture}),writable:false,configurable:false});
})(globalThis);
