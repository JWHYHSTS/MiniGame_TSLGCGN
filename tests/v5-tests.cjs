/* Pháo đài Cơ Khí v5 Online — unit tests for the client-side online layer
   (per-account storage, sync queue, merge, exports, security hygiene).
   Server-side authorisation is tested separately by supabase/tests/rls_test.sql. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.join(__dirname,'..');
const store={};globalThis.localStorage={getItem:k=>k in store?store[k]:null,setItem:(k,v)=>{store[k]=String(v);},removeItem:k=>{delete store[k];},key:i=>Object.keys(store)[i],get length(){return Object.keys(store).length;}};
Object.defineProperty(globalThis.localStorage,'keys',{value:()=>Object.keys(store)});
globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
for(const n of ['config','online-config','math-engine','triangle','question-engine','validator','scoring','storage','achievements','learning','cloud'])require('../js/'+n+'.js');
const X=require('../js/export-lite.js');
const T=globalThis.Trig;let pass=0,fail=0;
function test(name,fn){try{fn();pass++;}catch(e){fail++;console.error('FAIL',name,'\n ',e.message);}}
const reset=()=>{for(const k of Object.keys(store))delete store[k];T.Account=null;};

test('No client-side teacher password remains in config',()=>{assert.equal(T.CONFIG.TEACHER_PASSWORD,undefined);assert.equal(T.CONFIG.VERSION,'5.0.0');});
test('Guest keys stay unchanged (old offline progress is kept as guest progress)',()=>{reset();assert.equal(T.ns('k'),'k');});
test('Signed-in accounts get their own storage namespace',()=>{reset();T.Account={ns:'u1'};assert.equal(T.ns('k'),'k::u1');});
test('Two students on one computer never share a save',()=>{reset();
  T.Account={ns:'A'};const a=T.Storage.load();a.unlocked=4;a.maps[1]={stars:3};T.Storage.save(a);
  T.Account={ns:'B'};const b=T.Storage.load();assert.equal(b.unlocked,1);assert.deepEqual(b.maps,{});
  T.Account=null;assert.equal(T.Storage.load().unlocked,1);
  T.Account={ns:'A'};assert.equal(T.Storage.load().unlocked,4);});
test('Learning records are namespaced too',()=>{reset();T.Account={ns:'A'};const L=new T.Learning(T.Storage.load());const sid=L.start('support');L.solve(sid,{id:'M1-Q001',map:1},'BC');
  T.Account={ns:'B'};const L2=new T.Learning(T.Storage.load());assert.equal(L2.data.items.length,0);});
test('solve() keeps the submitted answer for server verification',()=>{reset();T.Account={ns:'A'};const L=new T.Learning(T.Storage.load());const sid=L.start('support');
  const q={id:'M3-Q001',map:3};L.wrong(sid,q);L.solve(sid,q,{n:8,d:10,r:1});const it=L.data.items[0];assert.deepEqual(it.answer,{n:8,d:10,r:1});assert.equal(it.firstTry,false);assert.equal(it.tries,2);});
test('Changes mark records dirty (v > sv) for the sync queue',()=>{reset();T.Account={ns:'A'};const L=new T.Learning(T.Storage.load());T.app={learning:L};
  const sid=L.start('quick');const q={id:'M1-Q001',map:1};L.item(sid,q);let p=T.Cloud.pending();assert.equal(p.sessions.length,1);assert.equal(p.items.length,0);
  L.hint(sid,q,2);p=T.Cloud.pending();assert.equal(p.items.length,1);
  for(const o of [...p.items,...p.sessions])o.sv=o.v;assert.equal(T.Cloud.pending().items.length,0);assert.equal(T.Cloud.pending().sessions.length,0);
  L.solve(sid,q,'BC');p=T.Cloud.pending();assert.equal(p.items.length,1);assert.equal(p.sessions.length,1,'session of a dirty item is always re-sent');T.app=null;});
test('Assignment sessions carry the assignment id',()=>{reset();const L=new T.Learning(T.Storage.load());const sid=L.start('assignment',{assignmentId:'00000000-0000-0000-0000-000000000001'});assert.equal(L.data.sessions[sid].assignmentId,'00000000-0000-0000-0000-000000000001');assert.match(sid,/^PH-[A-Z0-9-]{4,40}$/);});
test('Progress merge never loses stars, unlocks or achievements',()=>{const m=T.Cloud.merge({maps:{1:{stars:3,bestScore:900,bestTime:120}},unlocked:2,achievements:['a'],totals:{score:900,attempts:10}},{maps:{1:{stars:1,bestScore:1200,bestTime:90},2:{stars:2}},unlocked:3,achievements:['b'],bossClear:false,totals:{score:500,attempts:30}});
  assert.equal(m.maps[1].stars,3);assert.equal(m.maps[1].bestScore,1200);assert.equal(m.maps[1].bestTime,90);assert.equal(m.maps[2].stars,2);assert.equal(m.unlocked,3);assert.deepEqual(m.achievements.sort(),['a','b']);assert.equal(m.totals.score,900);assert.equal(m.totals.attempts,30);});
test('Merge is idempotent (conflict retry does not inflate totals)',()=>{const a={maps:{1:{stars:2,plays:3}},unlocked:2,achievements:['x'],totals:{score:100}};const once=T.Cloud.merge(a,a);assert.equal(T.Cloud.merge(once,a).totals.score,100);assert.equal(once.maps[1].plays,3);});
test('Cloud save excludes in-progress session and teacher-only flags',()=>{const s=T.Storage.fresh();s.session={map:1};s.teacherUnlockAll=true;s.maps[1]={stars:2,last:{big:'x'}};const c=T.Cloud.cloudSave(s);assert.equal(c.session,undefined);assert.equal(c.teacherUnlockAll,undefined);assert.equal(c.settings,undefined);assert.equal(c.maps[1].last,undefined);assert.equal(c.maps[1].stars,2);});
test('Student usernames map to the reserved internal namespace only',()=>{assert.equal(T.Cloud.studentEmail(' An_9a '),'an_9a@student.phaodaicokhi.invalid');assert.throws(()=>T.Cloud.studentEmail('gv@truong.edu.vn'));assert.throws(()=>T.Cloud.studentEmail('ab'));assert.throws(()=>T.Cloud.studentEmail('Nguyễn'));});
test('Teaching tools need a fresh server profile, not a cached/offline one',()=>{const C=T.Cloud;C.profile={role:'teacher',status:'active'};C.offline=false;assert.equal(C.canTeach(),true);C.offline=true;assert.equal(C.canTeach(),false);C.offline=false;C.profile={role:'teacher',status:'pending'};assert.equal(C.canTeach(),false);C.profile={role:'student',status:'active'};assert.equal(C.canTeach(),false);C.profile=null;});
test('Error messages are friendly and never echo raw server text',()=>{const f=T.Cloud.friendly;assert.match(f({message:'Invalid login credentials'}).message,/Sai tên đăng nhập/);assert.match(f({code:'42501',message:'not authorized'}).message,/không có quyền/);assert.match(f({message:'TypeError: Failed to fetch'}).message,/Không kết nối/);
  assert.doesNotMatch(f({message:'duplicate key value violates unique constraint "profiles_username_key"'}).message,/profiles_username_key/);});
test('Logout wipe removes only the leaving account\'s keys',()=>{reset();store['a::U1']='1';store['b::U1']='1';store['a::U2']='2';store['mechanical-fortress-v3']='guest';T.Cloud.wipePrivate('U1');
  assert.equal(store['a::U1'],undefined);assert.equal(store['b::U1'],undefined);assert.equal(store['a::U2'],'2');assert.equal(store['mechanical-fortress-v3'],'guest');});
test('After logout starts, autosaves cannot re-create the wiped keys',()=>{reset();T.Account={ns:'Z'};T.noPersist=true;T.Storage.save(T.Storage.fresh());const L=new T.Learning(T.Storage.load());L.start('quick');assert.equal(Object.keys(store).filter(k=>k.endsWith('::Z')).length,0);T.noPersist=false;});
test('CSV export: BOM, quoting and formula-injection guard',()=>{const s=X.csv(['Tên','Ghi chú'],[['=HYPERLINK("x")','a,b'],['+1','@cmd'],['-2',3]]);assert(s.startsWith('﻿'));assert(s.includes(`"'=HYPERLINK(""x"")"`));assert(s.includes('"a,b"'));assert(s.includes("'+1"));assert(s.includes("'@cmd"));assert(s.includes("'-2,3"));});
(async()=>{
  const blob=X.xlsx('Ket qua',['A','B'],[['=1+1',2],['Tiếng Việt',true]]);const buf=Buffer.from(await blob.arrayBuffer());
  test('XLSX: zip structure and CRC32 of every entry',()=>{assert.equal(buf.readUInt32LE(0),0x04034b50);let off=0,n=0;while(buf.readUInt32LE(off)===0x04034b50){const crc=buf.readUInt32LE(off+14),size=buf.readUInt32LE(off+18),nl=buf.readUInt16LE(off+26);const data=buf.subarray(off+30+nl,off+30+nl+size);assert.equal(X.crc32(data),crc);off+=30+nl+size;n++;}assert.equal(n,6);
    const sheet=buf.toString('utf8');assert(sheet.includes('<t xml:space="preserve">=1+1</t>'),'formula-like text stays an inline string, never a formula');assert(!sheet.includes('<f>'));});
  test('Repository holds no secret keys',()=>{const bad=/sb_secret_[A-Za-z0-9]|eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.|SERVICE_ROLE_KEY\s*=\s*['"][^'"]+/;
    const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(f=>{if(['node_modules','.git','dist','screenshots'].includes(f.name))return [];const p=path.join(d,f.name);return f.isDirectory()?walk(p):[p];});
    for(const f of walk(ROOT)){if(!/\.(js|cjs|ts|html|json|md|sql|toml|example)$/.test(f))continue;const s=fs.readFileSync(f,'utf8');assert(!bad.test(s),'possible secret in '+path.relative(ROOT,f));}
    assert.match(fs.readFileSync(path.join(ROOT,'js/online-config.js'),'utf8'),/sb_publishable_/);});
  test('Every SECURITY DEFINER function pins search_path',()=>{const dir=path.join(ROOT,'supabase/migrations');for(const f of fs.readdirSync(dir)){const s=fs.readFileSync(path.join(dir,f),'utf8');
    const re=/create or replace function[\s\S]*?\$\$/gi;let m;while((m=re.exec(s))){const head=m[0];if(/security definer/i.test(head))assert(/set search_path\s*=\s*''/i.test(head),f+': '+head.slice(0,90));}}});
  test('No migration grants admin from user_metadata',()=>{const dir=path.join(ROOT,'supabase/migrations');for(const f of fs.readdirSync(dir)){const s=fs.readFileSync(path.join(dir,f),'utf8');assert(!/raw_user_meta_data'?\s*->>\s*'role'/.test(s),f);}});
  test('Pages load scripts only from this origin (CSP friendly)',()=>{for(const p of ['index.html','dashboard.html']){const s=fs.readFileSync(path.join(ROOT,p),'utf8');assert(!/<script[^>]+src="https?:/.test(s),p);assert(!/<script>(?!\s*<\/script>)/.test(s),p+' has inline script');}
    const v=JSON.parse(fs.readFileSync(path.join(ROOT,'vercel.json'),'utf8'));const csp=v.headers[0].headers.find(x=>x.key==='Content-Security-Policy').value;assert.match(csp,/script-src 'self';/);assert.match(csp,/frame-ancestors 'none'/);});
  test('index.html loads the online layer in a safe order',()=>{const s=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const i=n=>s.indexOf(n);
    assert(i('vendor/supabase.js')<i('js/config.js'));assert(i('js/config.js')<i('js/storage.js'));assert(i('js/cloud.js')<i('js/app.js'));assert(i('js/portal.js')<i('js/app.js'));assert(i('js/student-center.js')<i('js/app.js'));});
  test('Edge functions use only injected env secrets and never log passwords',()=>{for(const f of ['student-signup','admin-users']){const s=fs.readFileSync(path.join(ROOT,'supabase/functions',f,'index.ts'),'utf8');assert(/Deno\.env\.get\("SUPABASE_SERVICE_ROLE_KEY"\)/.test(s));assert(!/console\.\w+\([^)]*(\bpw\b|\.password\b|temporary_password|body\b)/.test(s),f);}});
  console.log(`V5 PASS: ${pass}/${pass+fail}`);if(fail)process.exit(1);
})();
