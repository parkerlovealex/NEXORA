/* Run from any directory: node --test web/tests/d41-catalog-gate.test.cjs
   No network, dependencies, new UA generation, or signing key required. */
'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const gatePath=path.join(__dirname,'..','catalog-gate.js');
const gate=require(gatePath);
const web=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(web,p));
const fixtureRaw=read('devices.json');
const raw=read('research/devices-1000-staging.json');
const manifestRaw=read('research/manifest.json');
const sigRaw=read('research/manifest.sig');
const manifest=JSON.parse(manifestRaw);
const original=JSON.parse(raw);
const schema=()=>structuredClone(original);
const expectedFixtures=JSON.parse(fixtureRaw);
let fixtures;
before(async()=>{fixtures=await gate.verifyFixture(fixtureRaw);});
function fakeFetch(overrides={}) {
  const files={'./devices.json':fixtureRaw,'./research/devices-1000-staging.json':raw,'./research/manifest.json':manifestRaw,'./research/manifest.sig':sigRaw,'/api/v1/data':404};
  const hits=[];
  const fetcher=async url=>{
    hits.push(url);const item=Object.hasOwn(overrides,url)?overrides[url]:files[url];
    if(item instanceof Error) throw item;
    if(typeof item==='number' || item===undefined) return new Response(null,{status:item||404});
    return new Response(item,{status:200});
  };
  return {fetcher,hits};
}
const local=opts=>gate.load({researchEnabled:true,...opts});
function preserved(loaded){assert.deepEqual(loaded.fixtures,expectedFixtures);assert.equal(loaded.fixtures.android.length,44);assert.equal(loaded.fixtures.ios_emulation.length,15);}
function rejected(loaded){preserved(loaded);assert.equal(loaded.research,null);assert.ok(loaded.rejection);}
function changeSignature(){const s=JSON.parse(sigRaw);const b=Buffer.from(s.signature,'base64');b[0]^=1;s.signature=b.toString('base64');return JSON.stringify(s);}
function mutateManifest(fn){const m=JSON.parse(manifestRaw);fn(m);return Buffer.from(gate.canonical(m));}

test('pinned legacy fixture bytes and exact fixture structure',async()=>{assert.equal(await gate.hash(fixtureRaw),'a6bf665fa6e6fbff0ba93581263ea6d4f21abc508b399d1f960f17e4aca3640e');assert.deepEqual(fixtures,expectedFixtures);assert.equal(gate.identify(fixtures),'fixture');});
test('native WebCrypto signature, raw checksum, counts, all preserved IDs, read-only null-safe projection',async()=>{
  const r=await gate.verifyResearch(raw,manifestRaw,sigRaw,fixtures);
  assert.deepEqual(r.counts,{total:1000,android:972,ios:28,preserved:59,reviewPending:941,quarantined:70});
  assert.equal(r.version,manifest.catalogVersion);assert.equal(r.records.length,1000);
  const ids=expectedFixtures.android.concat(expectedFixtures.ios_emulation).map(x=>x.id).sort();
  assert.deepEqual(r.records.filter(x=>x.generationEligibility==='preserved-live').map(x=>x.id).sort(),ids);
  assert.ok(r.records.filter(x=>x.quarantine.conflictUnresolved).every(x=>x.generationEligibility==='review-pending'));
  assert.ok(r.records.every(x=>Object.isFrozen(x)&&Object.isFrozen(x.display)&&Object.isFrozen(x.buildEvidence)));
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.records));
  assert.equal(r.records[0].display.dpr,original.devices[0].display.dpr);assert.equal(r.records[0].uaModel,original.devices[0].uaModel);
  assert.equal(r.records[0].markets,original.devices[0].markets);assert.ok(!('builds' in r.records[0]));assert.ok(!('gpu' in r.records[0]));
  assert.throws(()=>{r.records[0].model='tampered';},TypeError);
});
test('payload tamper rejected by hash',async()=>{const bad=Buffer.from(raw);bad[100]^=1;await assert.rejects(gate.verifyResearch(bad,manifestRaw,sigRaw,fixtures),/checksum/);});
test('manifest tamper rejected by signature',async()=>{await assert.rejects(gate.verifyResearch(raw,mutateManifest(m=>m.createdAtUtc='2026-12-15T00:00:00Z'),sigRaw,fixtures),/signature verification failed/);});
test('detached signature tamper rejected',async()=>{await assert.rejects(gate.verifyResearch(raw,manifestRaw,Buffer.from(changeSignature()),fixtures),/signature verification failed/);});
test('manifest key substitution rejected independently of envelope',async()=>{await assert.rejects(gate.verifyResearch(raw,mutateManifest(m=>m.signing.publicKeyBase64=Buffer.alloc(32).toString('base64')),sigRaw,fixtures),/signing contract/);});
test('signature envelope key substitution rejected',async()=>{const s=JSON.parse(sigRaw);s.publicKeyBase64=Buffer.alloc(32).toString('base64');await assert.rejects(gate.verifyResearch(raw,manifestRaw,Buffer.from(JSON.stringify(s)),fixtures),/envelope/);});
test('noncanonical manifest with trailing newline rejected',async()=>{await assert.rejects(gate.verifyResearch(raw,Buffer.concat([manifestRaw,Buffer.from('\n')]),sigRaw,fixtures),/canonical/);});
test('unknown schema rejected at detection and manifest stages',async()=>{assert.throws(()=>gate.identify({schemaVersion:'future/99',devices:[]}),/schema/);await assert.rejects(gate.verifyResearch(raw,mutateManifest(m=>m.schemaVersion='future/99'),sigRaw,fixtures),/schema/);});
test('mixed schema, empty arrays, null, array and absent devices rejected',()=>{for(const x of [null,[],{}, {schemaVersion:original.schemaVersion,devices:{}} ,{...original,android:[]}]) assert.throws(()=>gate.identify(x));assert.throws(()=>gate.validateResearch({...original,devices:[]},fixtures,manifest),/count/);});
test('duplicate ID fails schema validation even after cryptographic stage',()=>{const d=schema();d.devices[1].id=d.devices[0].id;assert.throws(()=>gate.validateResearch(d,fixtures,manifest),/duplicate research ID/);});
test('unknown eligibility and unauthorized activation rejected by schema validator',()=>{let d=schema();d.devices[0].generationEligibility='verified';assert.throws(()=>gate.validateResearch(d,fixtures,manifest),/Unknown research eligibility/);d=schema();d.devices[0].generationEligibility='preserved-live';assert.throws(()=>gate.validateResearch(d,fixtures,manifest),/Unauthorized preserved-live/);});
test('quarantined preserved device blocked',()=>{const d=schema();d.devices.find(r=>r.generationEligibility==='preserved-live').quarantine.conflictUnresolved=true;assert.throws(()=>gate.validateResearch(d,fixtures,manifest),/quarantine conflict/);});
test('candidate build promotion blocked',()=>{const d=schema();d.devices.find(r=>r.generationEligibility==='review-pending'&&r.buildEvidence.length).buildEvidence[0].generationEligible=true;assert.throws(()=>gate.validateResearch(d,fixtures,manifest),/Unauthorized build eligibility/);});
test('production flag and missing research record shape rejected',()=>{assert.throws(()=>gate.validateResearch({...original,production:true},fixtures,manifest),/production policy/);const d=schema();d.devices[0].display=null;assert.throws(()=>gate.validateResearch(d,fixtures,manifest),/record shape/);});
test('local signed load on API 404',async()=>{const x=await local(fakeFetch());preserved(x);assert.equal(x.research.counts.total,1000);assert.equal(x.source,'local');assert.equal(x.apiOnline,false);});
test('API signed raw catalog receives the identical signature and schema gate',async()=>{const x=await local(fakeFetch({'/api/v1/data':raw}));preserved(x);assert.equal(x.research.counts.total,1000);assert.equal(x.source,'api');assert.equal(x.apiOnline,true);});
test('API legacy JSON with different whitespace but identical content accepted',async()=>{const x=await local(fakeFetch({'/api/v1/data':JSON.stringify(expectedFixtures)}));preserved(x);assert.equal(x.research.counts.total,1000);assert.equal(x.apiOnline,true);});
test('API fixture mutation with same IDs rejected',async()=>{const d=structuredClone(expectedFixtures);d.android[0].model='changed';rejected(await local(fakeFetch({'/api/v1/data':JSON.stringify(d)})));});
test('API unknown schema, HTML response, or duplicate IDs cannot silently empty fixture selector',async()=>{const d=schema();d.devices[1].id=d.devices[0].id;for(const value of [JSON.stringify({schemaVersion:'future/99',devices:[]}),'<html>not an API</html>',JSON.stringify(d)]) rejected(await local(fakeFetch({'/api/v1/data':value})));});
test('API tampered signed research and bundled tamper both fail closed to 59',async()=>{const d=schema();d.devices[0].model='changed';rejected(await local(fakeFetch({'/api/v1/data':JSON.stringify(d)})));const bad=Buffer.from(raw);bad[100]^=1;rejected(await local(fakeFetch({'./research/devices-1000-staging.json':bad})));});
test('API network failure falls back to independently verified bundled research and 59',async()=>{const x=await local(fakeFetch({'/api/v1/data':new Error('network unavailable')}));preserved(x);assert.equal(x.research.counts.total,1000);assert.equal(x.apiOnline,false);assert.match(x.apiError,/network unavailable/);});
test('missing research or signature retains 59 with explicit rejection',async()=>{for(const file of ['devices-1000-staging.json','manifest.json','manifest.sig']) rejected(await local(fakeFetch({['./research/'+file]:404})));});
test('rollback switch avoids research requests and preserves exact fixtures',async()=>{const f=fakeFetch();const x=await gate.load({researchEnabled:false,...f});preserved(x);assert.equal(x.research,null);assert.equal(x.rejection,'');assert.ok(!f.hits.some(x=>x.includes('/research/')));});
test('rollback rejects research-shaped API without loading it',async()=>{const f=fakeFetch({'/api/v1/data':raw});const x=await gate.load({researchEnabled:false,...f});rejected(x);assert.ok(!f.hits.some(x=>x.includes('/research/')));});
test('cold fixture failure rejects rather than accepting a research-shaped replacement or silent zero',async()=>{delete require.cache[require.resolve(gatePath)];const fresh=require(gatePath);await assert.rejects(fresh.load({researchEnabled:true,...fakeFetch({'./devices.json':raw})}),/Trusted fixture catalog unavailable/);await assert.rejects(fresh.load({researchEnabled:true,...fakeFetch({'./devices.json':new Error('offline')})}),/Trusted fixture catalog unavailable/);});
test('warm fixture failure uses private verified bytes, never caller-supplied records',async()=>{await local(fakeFetch());const x=await local(fakeFetch({'./devices.json':raw}));preserved(x);assert.equal(x.research,null);assert.match(x.fixtureWarning,/verified in-memory/);});
