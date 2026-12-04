/* v4 feature tests (dependency-free): node tests/v4-tests.cjs
   Covers hints, error diagnosis, learning record, migration, export/import,
   practice selection, teacher-preview isolation and the journey controller. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
for(const f of ['config','math-engine','triangle','question-engine','validator','scoring','storage','achievements','route-data','defense-engine','learning','hints'])require('../js/'+f+'.js');
const {MathEngine:M,Triangle:G,Questions:Q,Validator:V,Learning:L,Hints:H}=Trig;
let passed=0,failed=0;const results=[];
function test(name,fn){try{fn();passed++;results.push({name,passed:true});}catch(e){failed++;results.push({name,passed:false,error:e.message});console.error('FAIL',name,e.stack);}}
const bank=V.validateBank(Q.generateBank()).valid,root=path.join(__dirname,'..');
const memoryReset=()=>{const m=L._memory();for(const k of Object.keys(m))delete m[k];};

/* ---------- protected core unchanged ---------- */
test('Core maths modules and bank still match SHA-256 baseline',()=>{const b=JSON.parse(fs.readFileSync(path.join(root,'data/question-baseline.json'),'utf8'));for(const [f,h] of Object.entries(b.files))assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex'),h,f);assert.equal(bank.length,228);});
test('Five skill groups cover every question; map 6 keeps 3 phases × 5',()=>{const c=[0,0,0,0,0];bank.forEach(q=>c[L.skillOf(q)-1]++);assert.deepEqual(c,[42,52,42,48,44]);assert.equal(c.reduce((a,b)=>a+b),228);});

/* ---------- hints ---------- */
test('Every question has four non-empty hint levels; level 4 is the bank explanation',()=>{for(const q of bank){const h=H.levels(q);assert.equal(h.length,4,q.id);h.forEach(x=>assert(x.text&&x.text.length>8,q.id+' L'+x.level));assert.equal(h[3].text,q.explanation);assert(!/undefined|NaN|null/.test(h.map(x=>x.text).join(' ')),q.id);}});
test('Level-3 side hints describe the true answer (no invented facts)',()=>{for(const q of bank.filter(q=>q.type==='identify-side'||q.type==='drag-side')){const t=q.mathData.triangle,r=G.roles(t),v=t.targetAngleVertex,L3=H.levels(q)[2].text;
  if(q.mathData.role==='opposite'){const cand=G.sides(t).filter(s=>s!==r.hypotenuse&&!s.includes(v));assert.deepEqual(cand,[q.answer]);assert(L3.includes('KHÔNG có chữ '+v));}
  if(q.mathData.role==='adjacent'){const cand=G.sides(t).filter(s=>s!==r.hypotenuse&&s.includes(v));assert.deepEqual(cand,[q.answer]);}
  if(q.mathData.role==='hypotenuse'){assert.equal(G.sides(t).filter(s=>!s.includes(t.rightAngleVertex))[0],q.answer);}}});
test('Level-3 ratio hints name the correct roles for every build/calculate question',()=>{for(const q of bank.filter(q=>q.type==='build-ratio'||q.type==='calculate-ratio')){const r=G.roles(q.mathData.triangle),L3=H.levels(q)[2].text;for(const k of M.RATIO[q.mathData.fn])assert(L3.includes(r[k]),q.id+' missing '+k);}});
test('Hints.check equals the original journey checker for correct and wrong answers',()=>{for(const q of bank){assert(H.check(q,q.answer),q.id);}const q3=bank.find(q=>q.type==='calculate-ratio');assert(H.check(q3,M.parseAnswer(String(M.numeric(q3.answer).toFixed(8)))));assert(!H.check(q3,M.rational(99)));});

/* ---------- diagnosis is only claimed when provable ---------- */
test('Side diagnosis: every wrong side gets a true statement about that side',()=>{for(const q of bank.filter(q=>q.type==='identify-side'||q.type==='drag-side')){const r=G.roles(q.mathData.triangle);for(const s of G.sides(q.mathData.triangle)){if(s===q.answer)continue;const msg=H.diagnose(q,s),role=Object.entries(r).find(([,x])=>x===s)[0];assert(msg&&msg.includes(s),q.id);if(role==='hypotenuse')assert(msg.includes('cạnh huyền'));else if(q.mathData.role!=='hypotenuse')assert(msg.includes(M.ROLES[role]),q.id+' '+msg);}}});
test('Build-ratio diagnosis detects swapped numerator/denominator and wrong function exactly',()=>{let swaps=0,fns=0;for(const q of bank.filter(q=>q.type==='build-ratio')){const a=q.answer;assert(/đổi chỗ/.test(H.diagnose(q,[a[1],a[0]])));swaps++;
  const t=q.mathData.triangle,r=G.roles(t);for(const fn of M.FUNCTIONS){if(fn===q.mathData.fn)continue;const pair=M.RATIO[fn].map(k=>q.mathData.named?r[k]:k);if(pair[0]===a[1]&&pair[1]===a[0])continue;const msg=H.diagnose(q,pair);assert(msg.includes(fn),q.id+' '+fn+' '+msg);fns++;}}assert(swaps>20&&fns>40);});
test('Calculate diagnosis: reciprocal and other-angle errors are recognised, never on the right value',()=>{for(const q of bank.filter(q=>q.type==='calculate-ratio')){const a=q.answer;if(a.n!==a.d||a.r!==1){const recip=M.rational(a.d,a.n*a.r,a.r);if(!M.near(M.numeric(recip),M.numeric(a)))assert(/nghịch đảo/.test(H.diagnose(q,recip)),q.id);}}});
test('Special-angle and complementary diagnosis messages are mathematically true',()=>{for(const q of bank.filter(q=>q.type==='special-angle')){for(const v of M.VALUE_POOL){if(M.equal(v,q.answer))continue;const msg=H.diagnose(q,v);if(!msg)continue;const m=msg.match(/(sin|cos|tan|cot) (\d+)°/);assert(m,msg);assert(M.equal(M.TABLE[+m[2]][m[1]],v),q.id+' '+msg);}}
  for(const q of bank.filter(q=>q.type==='complementary')){const d=q.mathData;assert(/đổi thành/.test(H.diagnose(q,{fn:d.fn,angle:90-d.angle})));assert(/90°/.test(H.diagnose(q,{fn:q.answer.fn,angle:d.angle===45?35:d.angle})));}});

/* ---------- learning record ---------- */
function freshLearning(save=Trig.Storage.fresh()){memoryReset();return new L(save);}
test('Fresh learning profile reports no data instead of invented percentages',()=>{const l=freshLearning(),p=l.profile();assert.equal(p.items,0);assert.equal(p.accuracy,null);assert.equal(p.firstTryRate,null);p.skills.forEach(s=>{assert.equal(s.accuracy,null);assert.equal(s.firstTryRate,null);});assert.deepEqual(l.recommendations(p),[]);});
test('First-try vs after-retry, hints, solution view and review list are recorded separately',()=>{const l=freshLearning(),sid=l.start('support',{skills:[1]}),[a,b,c]=bank.filter(q=>q.map===1);
  l.solve(sid,a);l.wrong(sid,b);l.wrong(sid,b);l.solve(sid,b);l.hint(sid,c,2);l.hint(sid,c,4);l.solve(sid,c);const p=l.profile();
  assert.equal(p.items,3);assert.equal(p.firstTry,2);assert.equal(p.afterRetry,1);assert.equal(p.wrong,2);assert.equal(p.tries,5);assert.equal(p.solved,3);assert(Math.abs(p.accuracy-.6)<1e-9);assert.equal(p.hints,4);assert.equal(p.solutionViews,1);
  assert.deepEqual(new Set(l.reviewIds()),new Set([b.id,c.id]));assert.equal(p.skills[0].items,3);});
test('Solving twice in one session does not double count',()=>{const l=freshLearning(),sid=l.start('journey'),q=bank[0];l.solve(sid,q);l.solve(sid,q);l.wrong(sid,q);assert.equal(l.profile().tries,1);assert.equal(l.profile().wrong,0);});
test('Review item clears only after a clean first-try solve in review mode',()=>{const l=freshLearning(),q=bank[5];let s=l.start('support');l.wrong(s,q);l.solve(s,q);assert(l.isMarked(q.id));s=l.start('review');l.hint(s,q,3);l.solve(s,q);assert(l.isMarked(q.id),'hint≥2 keeps it');s=l.start('review');l.solve(s,q);assert(!l.isMarked(q.id));assert.equal(l.profile().reviewCleared,1);});
test('Manual mark/unmark works',()=>{const l=freshLearning();l.mark('M3-Q001',true);assert(l.isMarked('M3-Q001'));l.mark('M3-Q001',false);assert(!l.isMarked('M3-Q001'));});
test('Persistence round-trip and corrupted data recovery',()=>{const l=freshLearning(),s=l.start('quick');l.solve(s,bank[0]);const again=new L(Trig.Storage.fresh());assert.equal(again.profile().items,1);assert.equal(again.data.learnerId,l.data.learnerId);
  L._memory()[L.KEY]='{broken json';const c=new L(Trig.Storage.fresh());assert(c.corrupt);assert.equal(c.profile().items,0);});
test('Migration from v3.1.0 keeps old totals as labelled legacy figures only',()=>{memoryReset();const old=Trig.Storage.fresh();old.totals={score:3000,seconds:500,correct:20,attempts:25,maxCombo:6};old.maps={1:{stars:2,accuracy:.8,plays:1,bestScore:1500}};const l=new L(old);
  assert.equal(l.data.legacy.fromVersion,'3.1.0');assert.equal(l.data.legacy.correct,20);assert.equal(l.data.items.length,0,'no fake per-question rows');assert.equal(old.totals.correct,20,'old save untouched');});
test('Old v3.1 save still loads with new defaults and its session',()=>{memoryReset();const v3={version:1,maps:{1:{stars:3,bestScore:1,bestTime:1,accuracy:1,bestCombo:1,plays:1}},unlocked:2,bossClear:false,achievements:['perfect'],settings:{master:.5,music:.4,sfx:.6,muted:true,reducedMotion:false},session:{map:2,index:4},totals:{score:5,seconds:1,correct:1,attempts:1,maxCombo:1}};
  globalThis.localStorage={getItem:k=>k===Trig.CONFIG.SAVE_KEY?JSON.stringify(v3):null,setItem(){}};const d=Trig.Storage.load();delete globalThis.localStorage;assert.equal(d.unlocked,2);assert.equal(d.session.index,4);assert.equal(d.settings.muted,true);assert.equal(d.settings.classroom,false);assert.equal(d.tutorialDone,false);assert.deepEqual(d.achievements,['perfect']);});

/* ---------- export / import ---------- */
test('CSV export has UTF-8 BOM, Vietnamese headers and escapes commas/quotes',()=>{const l=freshLearning(),s=l.start('support');l.wrong(s,bank[0]);l.solve(s,bank[0]);const rows=l.rows();rows[0].mode='a,"b"';const csv=L.toCSV(rows);
  assert(csv.startsWith('﻿'));assert(csv.includes('Mã học sinh ẩn danh'));assert(csv.includes('"a,""b"""'));const parsed=L.parseCSV(csv);assert.equal(parsed.length,2);assert.equal(parsed[1][3],'a,"b"');});
test('Export rows contain no personal-name fields',()=>{const l=freshLearning(),s=l.start('quick');l.solve(s,bank[1]);const keys=Object.keys(l.rows()[0]);assert(!keys.some(k=>/name|phone|email/i.test(k)&&k!=='skillName'));assert(/^HS-/.test(l.rows()[0].learnerId));});
test('Import validates structure, rejects bad rows and de-duplicates sessions',()=>{const ids=new Set(bank.map(q=>q.id)),l=freshLearning(),s=l.start('support');l.solve(s,bank[0]);l.wrong(s,bank[1]);l.solve(s,bank[1]);
  const csv=L.toCSV(l.rows()),json=l.exportJSON();const r1=L.importText('a.csv',csv,ids),r2=L.importText('b.json',json,ids);assert.equal(r1.rows.length,2);assert.equal(r2.rows.length,2);
  const bad=L.importText('x.csv','﻿a,b\n1,2',ids);assert(bad.error);const bad2=L.importText('y.json','{"format":"other"}',ids);assert(bad2.error);
  const tampered=csv.replace(bank[0].id,'ZZ-Q999');const r3=L.importText('c.csv',tampered,ids);assert.equal(r3.rejected,1);
  const td=new L.TeacherData();td.clear();const res=td.add([r1,r2,r3]);assert.equal(res.added,2);assert.equal(res.dup,3);const st=L.stats(td.d.rows);assert.equal(st.rows,2);assert.equal(st.learners,1);assert.equal(st.firstTry,1);});
test('Teacher stats over empty data are empty, not fabricated',()=>{const st=L.stats([]);assert.equal(st.rows,0);assert.equal(st.hard.length,0);});

/* ---------- learning achievements ---------- */
test('Learning achievements unlock from real profile thresholds only',()=>{const l=freshLearning(),save=Trig.Storage.fresh();assert.equal(Trig.LearningAchievements.check(save,l.profile()).length,0);const s=l.start('support');bank.filter(q=>q.map===1).slice(0,10).forEach(q=>l.solve(s,q));l.end(s,true);const got=Trig.LearningAchievements.check(save,l.profile()).map(a=>a.id);assert(got.includes('l-novice'));assert(got.includes('l-skill1'));assert(!got.includes('l-skill2'));assert(!got.includes('l-active'));});
test('Original six result achievements unchanged',()=>{assert.equal(Trig.Achievements.definitions.length,6);});

/* ---------- controller integration ---------- */
const elements={challenge:{classList:{add(){}}},feedback:{className:'',innerHTML:'',querySelector(){return {};}}};
global.document={hidden:false,getElementById:id=>elements[id]||null,querySelector:()=>null,removeEventListener(){},addEventListener(){},body:{classList:{toggle(){},remove(){},add(){}}}};global.cancelAnimationFrame=()=>{};global.requestAnimationFrame=()=>0;
Trig.UI={icon:()=>'',e:M.escape,toast:()=>{},closeModal:()=>{},modal:()=>{}};require('../js/game.js');require('../js/practice.js');
function app(){memoryReset();const save=Trig.Storage.fresh();return {bank,save,learning:new L(save),root:{removeEventListener(){},querySelector:()=>null},audio:{sfx(){},pause(){},resume(){},setScene(){}},persist(){},scenery:{set(){}},result(r){this.lastResult=r;}};}
test('Journey records learning items, hint ladder keeps the original one-time −10 point rule',()=>{const a=app(),g=new Trig.Game(a,3);g.renderer={ingest(){return[]},draw(){}};g.questionOpen=true;g.onHint(1);g.onHint(3);g.answer({n:99,d:1,r:1});g.answer(g.q.answer);
  assert.equal(g.run.lastGain,Trig.Scoring.points({streak:1,wrong:true,hint:true,seconds:0}));const p=a.learning.profile();assert.equal(p.items,1);assert.equal(p.afterRetry,1);assert.equal(p.hints,3);assert.equal(g.run.qWrong,1);});
test('Teacher preview never writes to the learning record',()=>{const a=app(),g=new Trig.Game(a,1,false,true);g.questionOpen=true;g.answer('XX');g.answer(g.q.answer);g.onHint(4);g.finish();assert.equal(a.learning.profile().items,0);assert.equal(Object.keys(a.learning.data.sessions).length,0);});
test('Finishing a zone ends the session and attaches a learning summary to the result',()=>{const a=app(),g=new Trig.Game(a,1);g.questionOpen=true;g.answer(g.q.answer);g.finish();const s=Object.values(a.learning.data.sessions)[0];assert(s.completed);assert.equal(a.lastResult.learning.items,1);assert.equal(a.lastResult.learning.firstTry,1);});
test('Resumed journey keeps the same learning session id (no duplicate rows on reload)',()=>{const a=app(),g=new Trig.Game(a,2);g.renderer={ingest(){return[]},draw(){}};g.questionOpen=true;g.answer(g.q.answer);g.checkpoint();const again=new Trig.Game({...a,save:a.save},2,true);assert.equal(again.run.learnSid,g.run.learnSid);again.questionOpen=true;again.busy=false;again.answer(again.q.answer);assert.equal(a.learning.profile().items,1);});
test('Practice selection: right skills, requested count, no duplicates, easy first',()=>{for(const skills of [[1],[2,4],[1,2,3,4,5]])for(const n of [3,5,10]){const ids=Trig.Practice.pick(bank,skills,n,null);assert.equal(ids.length,n);assert.equal(new Set(ids).size,n);const qs=ids.map(id=>bank.find(q=>q.id===id));qs.forEach(q=>{assert(skills.includes(L.skillOf(q)));assert(q.map<=5);});const order={easy:0,normal:1,challenge:2};for(let i=1;i<qs.length;i++)assert(order[qs[i].difficulty]>=order[qs[i-1].difficulty]);}});
test('Practice session from teacher (record:false) writes nothing',()=>{const a=app(),p=new Trig.Practice(a,{mode:'quick',skills:[1],count:3,record:false,fromTeacher:true});p.busy=false;assert(p.L===null);assert.equal(Object.keys(a.learning.data.sessions).length,0);});

/* ---------- files ---------- */
test('All new modules and stylesheets are referenced locally by index.html',()=>{const html=fs.readFileSync(path.join(root,'index.html'),'utf8');for(const f of ['js/learning.js','js/hints.js','js/blueprint.js','js/practice.js','js/tutorial.js','js/sprites.js','js/battle-renderer.js','css/theme.css'])assert(html.includes(f),f);assert(!/https?:\/\//.test(html.replace(/<meta[^>]*>/g,'')));});
/* v5 (justified change): the game core stays network-free, but the new online layer must talk to the
   project's own Supabase backend. Those files are an explicit allow-list and may only reference the
   configured Supabase/site URLs (and XML namespace strings for the XLSX writer). No CDN, no AI API. */
test('No network, CDN or AI API used by any script',()=>{const ONLINE=new Set(['online-config.js','cloud.js','portal.js','student-center.js','dashboard.js','export-lite.js']);
  for(const f of fs.readdirSync(path.join(root,'js')).filter(f=>f.endsWith('.js'))){const s=fs.readFileSync(path.join(root,'js',f),'utf8');assert(!/openai|anthropic|generativelanguage|cdn\.|unpkg|jsdelivr/i.test(s),f);
    if(!ONLINE.has(f)){assert(!/fetch\(|XMLHttpRequest|https?:\/\//.test(s),f);continue;}
    for(const m of s.matchAll(/https?:\/\/[^'"`\s)<]+/g))assert(/^https:\/\/hzdsznrovquxpogdqchm\.supabase\.co$|^https:\/\/minigame-tslgcgn-phao-dai-co-khi\.vercel\.app$|^http:\/\/schemas\.openxmlformats\.org\//.test(m[0]),f+': '+m[0]);}});

const report={date:new Date().toISOString(),passed,failed,total:passed+failed,results};fs.writeFileSync(path.join(__dirname,'v4-results.json'),JSON.stringify(report,null,2));
console.log(`V4 ${failed?'FAIL':'PASS'}: ${passed}/${passed+failed}`);if(failed)process.exitCode=1;
