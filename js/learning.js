/* Pháo đài Cơ Khí v4 — learning record (hồ sơ học tập).
   Stores only real events from this device/browser. No names, no network.
   Teacher preview never writes here. */
(function(T){
  'use strict';
  const KEY='mechanical-fortress-learning-v4',TEACHER_KEY='mechanical-fortress-teacher-v4',MAX_ITEMS=6000;
  const SKILLS=[
    {id:1,name:'Nhận diện cạnh',short:'Cạnh',zone:'Xưởng Đúc',color:'#E0843A'},
    {id:2,name:'Nhận biết công thức',short:'Công thức',zone:'Tháp Đồng Hồ',color:'#C9A15A'},
    {id:3,name:'Tính giá trị tỉ số lượng giác',short:'Tính tỉ số',zone:'Mạng Đường Ống',color:'#7FB08A'},
    {id:4,name:'Giá trị góc đặc biệt',short:'Góc đặc biệt',zone:'Đường Ray Thép',color:'#9C86D8'},
    {id:5,name:'Tỉ số lượng giác của hai góc phụ nhau',short:'Góc phụ',zone:'Xưởng Trên Không',color:'#6FB4E0'}
  ];
  const MODES={journey:'Hành trình',support:'Luyện tập hỗ trợ',quick:'Luyện tập nhanh',review:'Ôn tập lỗi sai',assignment:'Nhiệm vụ được giao'};
  const skillOf=q=>q?.phase||Math.min(5,q?.map||1);
  const nowISO=()=>new Date().toISOString();
  const rid=(p)=>p+'-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
  let memory={};
  const read=k=>{try{return localStorage.getItem(k);}catch(_){return memory[k]??null;}};
  const write=(k,v)=>{memory[k]=v;try{localStorage.setItem(k,v);return true;}catch(_){return false;}};
  function fresh(){return {schema:4,learnerId:'HS-'+(Date.now().toString(36).slice(-4)+Math.random().toString(36).slice(2,6)).toUpperCase(),createdAt:nowISO(),sessions:{},items:[],review:{},reviewCleared:0,activeSeconds:0,legacy:null};}
  function sane(d){const f=fresh();if(!d||typeof d!=='object'||d.schema!==4)return null;
    d.sessions=d.sessions&&typeof d.sessions==='object'?d.sessions:{};d.items=Array.isArray(d.items)?d.items.filter(i=>i&&typeof i.qid==='string'&&typeof i.sid==='string'):[];
    d.review=d.review&&typeof d.review==='object'?d.review:{};d.reviewCleared=Number(d.reviewCleared)||0;d.activeSeconds=Number(d.activeSeconds)||0;
    d.learnerId=typeof d.learnerId==='string'&&/^HS-[A-Z0-9-]{3,}$/.test(d.learnerId)?d.learnerId:f.learnerId;return {...f,...d};}
  /* Migration from v3.1.0: the old save only kept totals per map, so they are
     carried over as clearly-labelled legacy figures, never turned into fake per-question rows. */
  function migrate(save){const d=fresh();const t=save?.totals;if(t&&(t.attempts>0||Object.keys(save.maps||{}).length)){d.legacy={fromVersion:'3.1.0',migratedAt:nowISO(),correct:t.correct||0,attempts:t.attempts||0,score:t.score||0,seconds:t.seconds||0,maps:Object.fromEntries(Object.entries(save.maps||{}).map(([k,m])=>[k,{stars:m.stars,accuracy:m.accuracy,plays:m.plays}]))};}return d;}
  class Learning{
    constructor(save){this.saveRef=save;let parsed=null;try{parsed=sane(JSON.parse(read(T.ns(KEY))));}catch(_){parsed=null;}this.corrupt=!parsed&&read(T.ns(KEY))!==null;this.d=parsed||migrate(save);if(!parsed)this.persist();this.live={};}
    persist(){if(T.noPersist)return true;if(this.d.items.length>MAX_ITEMS)this.d.items=this.d.items.slice(-MAX_ITEMS);const ok=write(T.ns(KEY),JSON.stringify(this.d));try{Learning.onPersist?.(this);}catch(_){}return ok;}
    /* v5 cloud sync: every change bumps .v; the sync queue sends records whose v > sv (synced version). */
    touch(o){if(o)o.v=(o.v||0)+1;return o;}
    get data(){return this.d;}
    start(mode,meta={}){const id=rid('PH');this.d.sessions[id]=this.touch({id,mode,map:meta.map??null,skills:meta.skills||null,startedAt:nowISO(),endedAt:null,completed:false,planned:meta.planned||null,assignmentId:meta.assignmentId||null});this.persist();return id;}
    ensureSession(sid,mode,meta){if(sid&&this.d.sessions[sid])return sid;return this.start(mode,meta);}
    end(sid,completed=false,extra={}){const s=this.d.sessions[sid];if(!s)return;s.endedAt=nowISO();s.completed=!!completed;Object.assign(s,extra);this.touch(s);this.persist();}
    item(sid,q){if(!sid||!q)return null;const key=sid+'|'+q.id;let it=this.live[key]||this.d.items.find(i=>i.sid===sid&&i.qid===q.id);
      if(!it){const s=this.d.sessions[sid];it={sid,qid:q.id,skill:skillOf(q),map:q.map,mode:s?.mode||'journey',at:nowISO(),tries:0,wrong:0,firstTry:null,solved:false,hintLevel:0,hintsUsed:0,solutionViewed:false,seconds:0};this.d.items.push(it);}
      this.live[key]=it;return it;}
    tick(sid,q,sec=1){const it=this.item(sid,q);if(it&&!it.solved){it.seconds+=sec;}this.d.activeSeconds+=sec;}
    wrong(sid,q){const it=this.item(sid,q);if(!it||it.solved)return it;it.tries++;it.wrong++;this.touch(it);if(it.firstTry===null)it.firstTry=false;this.flag(q.id,'wrong');this.persist();return it;}
    hint(sid,q,level){const it=this.item(sid,q);if(!it)return it;if(level>it.hintLevel){it.hintsUsed+=level-it.hintLevel;it.hintLevel=level;this.touch(it);}if(level>=4)it.solutionViewed=true;if(level>=2)this.flag(q.id,level>=4?'solution':'hints');this.persist();return it;}
    solve(sid,q,given){const it=this.item(sid,q);if(!it||it.solved)return it;it.tries++;it.solved=true;if(it.firstTry===null)it.firstTry=true;it.solvedAt=nowISO();
      /* the submitted final answer travels with the record so the server can verify it */
      if(given!==undefined){try{it.answer=JSON.parse(JSON.stringify(given));}catch(_){}}this.touch(it);
      const s=this.d.sessions[sid];if(s?.mode==='review'&&it.firstTry&&it.hintLevel<2&&this.d.review[q.id]&&!this.d.review[q.id].cleared){this.d.review[q.id].cleared=nowISO();this.d.reviewCleared++;it.reviewCleared=true;}
      this.persist();return it;}
    flag(qid,reason){const r=this.d.review[qid]||{reasons:[],added:nowISO(),cleared:null,times:0};if(!r.reasons.includes(reason))r.reasons.push(reason);if(r.cleared){r.cleared=null;r.added=nowISO();}r.times++;this.d.review[qid]=r;}
    mark(qid,on=true){if(on)this.flag(qid,'manual');else if(this.d.review[qid]&&!this.d.review[qid].cleared){this.d.review[qid].cleared=nowISO();}this.persist();}
    isMarked(qid){const r=this.d.review[qid];return !!r&&!r.cleared;}
    reviewIds(){return Object.entries(this.d.review).filter(([,r])=>!r.cleared).sort((a,b)=>b[1].times-a[1].times).map(([id])=>id);}
    profile(){return Learning.summarize(this.d.items,this.d);}
    sessionSummary(sid){const items=this.d.items.filter(i=>i.sid===sid);return Learning.summarize(items,null);}
    static summarize(items,d){const by=SKILLS.map(s=>({...s,items:0,solved:0,firstTry:0,tries:0,wrong:0,hints:0,qids:new Set()}));let tries=0,solved=0,firstTry=0,wrong=0,hints=0,hintItems=0,seconds=0,solutionViews=0,afterRetry=0;const qids=new Set();
      for(const i of items){const b=by[(i.skill||1)-1];if(!b)continue;b.items++;b.tries+=i.tries;b.wrong+=i.wrong;b.hints+=i.hintsUsed;b.qids.add(i.qid);if(i.solved){b.solved++;solved++;if(i.firstTry)b.firstTry++;else afterRetry++;}if(i.firstTry&&i.solved)firstTry++;tries+=i.tries;wrong+=i.wrong;hints+=i.hintsUsed;if(i.hintsUsed)hintItems++;if(i.solutionViewed)solutionViews++;seconds+=i.seconds||0;qids.add(i.qid);}
      const skills=by.map(b=>({id:b.id,name:b.name,short:b.short,color:b.color,zone:b.zone,items:b.items,distinct:b.qids.size,solved:b.solved,firstTry:b.firstTry,tries:b.tries,wrong:b.wrong,hints:b.hints,accuracy:b.tries?b.solved/b.tries:null,firstTryRate:b.solved?b.firstTry/b.items:null}));
      const sessions=d?Object.values(d.sessions):[];
      return {items:items.length,distinct:qids.size,tries,solved,firstTry,afterRetry,wrong,hints,hintItems,solutionViews,seconds:d?d.activeSeconds:seconds,accuracy:tries?solved/tries:null,firstTryRate:items.length?firstTry/items.length:null,skills,
        reviewOpen:d?Object.values(d.review).filter(r=>!r.cleared).length:0,reviewCleared:d?d.reviewCleared:0,
        practiceSessions:sessions.filter(s=>s.mode!=='journey'&&s.completed).length,sessions:sessions.length};}
    recommendations(p=this.profile()){const out=[];if(!p.items)return out;
      const tested=p.skills.filter(s=>s.items>=3);tested.sort((a,b)=>(a.firstTryRate??1)-(b.firstTryRate??1));
      for(const s of tested.slice(0,2))if(s.firstTryRate<.7)out.push({skill:s.id,text:`Củng cố “${s.name}”: đúng ngay lần đầu ${s.firstTry}/${s.items} câu đã làm.`});
      const untouched=p.skills.filter(s=>s.items===0);if(untouched.length)out.push({skill:untouched[0].id,text:`Chưa luyện “${untouched[0].name}”. Thử 5 câu luyện tập hỗ trợ.`});
      if(p.reviewOpen)out.push({review:true,text:`Có ${p.reviewOpen} câu đang chờ ôn tập lỗi sai.`});
      const few=p.skills.filter(s=>s.items>0&&s.items<3);if(few.length&&!out.length)out.push({skill:few[0].id,text:`Mới làm ${few[0].items} câu “${few[0].name}”. Cần thêm dữ liệu để nhận xét.`});
      return out;}
    /* ----- export ----- */
    rows(){return Learning.rowsFrom(this.d);}
    static rowsFrom(d,source='Thiết bị này'){const ses=d.sessions||{};return (d.items||[]).map(i=>{const s=ses[i.sid]||{};return {learnerId:d.learnerId,sessionId:i.sid,date:(i.at||'').slice(0,10),mode:MODES[s.mode||i.mode]||i.mode,map:i.map??'',skill:i.skill,skillName:SKILLS[(i.skill||1)-1]?.name||'',questionId:i.qid,tries:i.tries,wrong:i.wrong,firstTry:i.solved&&i.firstTry?1:0,correctAfterRetry:i.solved&&!i.firstTry?1:0,solved:i.solved?1:0,hintsUsed:i.hintsUsed,maxHintLevel:i.hintLevel,solutionViewed:i.solutionViewed?1:0,seconds:i.seconds||0,sessionCompleted:s.completed?1:0,source};});}
    static toCSV(rows){const head=['Mã học sinh ẩn danh','Mã phiên','Ngày','Chế độ','Khu vực','Nhóm kỹ năng','Tên nhóm kỹ năng','ID câu hỏi','Số lần thử','Số lần sai','Đúng ngay lần đầu','Đúng sau sửa lỗi','Đã giải','Số lần dùng gợi ý','Mức gợi ý cao nhất','Đã xem lời giải','Thời gian (giây)','Hoàn thành phiên','Nguồn dữ liệu'];
      const keys=['learnerId','sessionId','date','mode','map','skill','skillName','questionId','tries','wrong','firstTry','correctAfterRetry','solved','hintsUsed','maxHintLevel','solutionViewed','seconds','sessionCompleted','source'];
      const esc=v=>{const s=String(v??'');return /[",;\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
      return '﻿'+[head.map(esc).join(','),...rows.map(r=>keys.map(k=>esc(r[k])).join(','))].join('\r\n');}
    exportJSON(){return JSON.stringify({format:'phao-dai-co-khi-learning',version:T.CONFIG.VERSION,exportedAt:nowISO(),scope:'Một trình duyệt trên một thiết bị',learnerId:this.d.learnerId,sessions:this.d.sessions,items:this.d.items,review:this.d.review,reviewCleared:this.d.reviewCleared,activeSeconds:this.d.activeSeconds,legacy:this.d.legacy},null,2);}
    resetAll(){this.d=fresh();this.live={};this.persist();}
  }
  /* ----- teacher import (aggregate files from several devices) ----- */
  const CSV_KEYS=['learnerId','sessionId','date','mode','map','skill','skillName','questionId','tries','wrong','firstTry','correctAfterRetry','solved','hintsUsed','maxHintLevel','solutionViewed','seconds','sessionCompleted','source'];
  function parseCSV(text){text=text.replace(/^﻿/,'');const rows=[];let row=[],cell='',q=false;for(let i=0;i<text.length;i++){const ch=text[i];if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;}else if(ch==='"')q=true;else if(ch===','){row.push(cell);cell='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=ch;}if(cell!==''||row.length){row.push(cell);rows.push(row);}return rows.filter(r=>r.some(c=>c!==''));}
  function validRow(r,bankIds){const num=k=>Number.isFinite(Number(r[k]))&&Number(r[k])>=0;return typeof r.learnerId==='string'&&/^HS-[A-Z0-9-]{3,}$/.test(r.learnerId)&&typeof r.sessionId==='string'&&r.sessionId.length>3&&bankIds.has(r.questionId)&&[1,2,3,4,5].includes(Number(r.skill))&&['tries','wrong','hintsUsed','seconds'].every(num)&&['0','1',0,1].includes(r.solved);}
  function importText(name,text,bankIds){const out={file:name,rows:[],rejected:0,error:null};try{
      if(/^\s*\{/.test(text)){const j=JSON.parse(text);if(j.format!=='phao-dai-co-khi-learning'||!Array.isArray(j.items))throw Error('Không phải tệp kết quả của Pháo đài Cơ Khí.');out.rows=Learning.rowsFrom({learnerId:j.learnerId,sessions:j.sessions||{},items:j.items},name);}
      else{const rows=parseCSV(text);if(rows.length<1||rows[0].length!==CSV_KEYS.length)throw Error('Cấu trúc cột CSV không khớp tệp xuất của game.');out.rows=rows.slice(1).map(r=>Object.fromEntries(CSV_KEYS.map((k,i)=>[k,r[i]])));out.rows.forEach(r=>r.source=name);}
      const ok=[];for(const r of out.rows){if(validRow(r,bankIds))ok.push(r);else out.rejected++;}out.rows=ok;}catch(e){out.error=e.message||'Không đọc được tệp.';out.rows=[];}return out;}
  class TeacherData{
    constructor(){try{this.d=JSON.parse(read(T.ns(TEACHER_KEY)))||null;}catch(_){this.d=null;}if(!this.d||!Array.isArray(this.d.rows))this.d={rows:[],files:[]};}
    persist(){return write(T.ns(TEACHER_KEY),JSON.stringify(this.d));}
    add(results){let added=0,dup=0;const seen=new Set(this.d.rows.map(r=>r.sessionId+'|'+r.questionId+'|'+r.learnerId));for(const res of results){if(res.error)continue;for(const r of res.rows){const k=r.sessionId+'|'+r.questionId+'|'+r.learnerId;if(seen.has(k)){dup++;continue;}seen.add(k);this.d.rows.push({...r,tries:+r.tries,wrong:+r.wrong,firstTry:+r.firstTry,correctAfterRetry:+r.correctAfterRetry,solved:+r.solved,hintsUsed:+r.hintsUsed,maxHintLevel:+r.maxHintLevel||0,solutionViewed:+r.solutionViewed||0,seconds:+r.seconds,skill:+r.skill,sessionCompleted:+r.sessionCompleted||0});added++;}this.d.files.push({file:res.file,at:nowISO(),rows:res.rows.length,rejected:res.rejected});}this.persist();return {added,dup};}
    clear(){this.d={rows:[],files:[]};this.persist();}
  }
  /* rows (export format) -> aggregate stats for teacher dashboard */
  function stats(rows){const s={rows:rows.length,learners:new Set(rows.map(r=>r.learnerId)).size,sessions:new Set(rows.map(r=>r.sessionId)).size,tries:0,solved:0,firstTry:0,hints:0,hintRows:0,seconds:0,skills:SKILLS.map(k=>({...k,items:0,firstTry:0,solved:0,tries:0,hints:0})),questions:{}};
    for(const r of rows){const t=+r.tries||0,sol=+r.solved?1:0;s.tries+=t;s.solved+=sol;s.firstTry+=+r.firstTry?1:0;s.hints+=+r.hintsUsed||0;if(+r.hintsUsed>0)s.hintRows++;s.seconds+=+r.seconds||0;const k=s.skills[(+r.skill||1)-1];if(k){k.items++;k.firstTry+=+r.firstTry?1:0;k.solved+=sol;k.tries+=t;k.hints+=+r.hintsUsed||0;}
      const q=s.questions[r.questionId]||(s.questions[r.questionId]={id:r.questionId,skill:+r.skill,items:0,wrong:0,firstTry:0});q.items++;q.wrong+=+r.wrong||0;q.firstTry+=+r.firstTry?1:0;}
    s.hard=Object.values(s.questions).filter(q=>q.wrong>0).sort((a,b)=>b.wrong/b.items-a.wrong/a.items||b.items-a.items).slice(0,10);return s;}
  T.Learning=Learning;T.Learning.SKILLS=SKILLS;T.Learning.MODES=MODES;T.Learning.skillOf=skillOf;T.Learning.KEY=KEY;T.Learning.migrate=migrate;T.Learning.parseCSV=parseCSV;T.Learning.importText=importText;T.Learning.stats=stats;T.Learning.TeacherData=TeacherData;T.Learning._memory=()=>memory;

  /* learning-based achievements (separate from the six result achievements) */
  const LA=[
    {id:'l-novice',name:'KỸ SƯ TẬP SỰ',detail:'Giải đúng 5 bản vẽ đầu tiên.',icon:'compass',test:p=>p.solved>=5},
    ...SKILLS.map((s,i)=>({id:'l-skill'+s.id,name:['CHUYÊN GIA NHẬN DIỆN CẠNH','BẬC THẦY CÔNG THỨC','KỸ SƯ TÍNH TOÁN','CHUYÊN GIA GÓC ĐẶC BIỆT','BẬC THẦY GÓC PHỤ'][i],detail:`Giải 10 câu “${s.name}”, trong đó ít nhất 8 câu đúng ngay lần đầu.`,icon:'star',test:p=>p.skills[i].solved>=10&&p.skills[i].firstTry>=8})),
    {id:'l-persist',name:'KỸ SƯ KIÊN TRÌ',detail:'Giải đúng 10 câu sau khi đã thử lại.',icon:'reset',test:p=>p.afterRetry>=10},
    {id:'l-fixer',name:'CHUYÊN GIA SỬA LỖI',detail:'Ôn tập và sửa xong 5 câu trong danh sách lỗi sai.',icon:'check',test:p=>p.reviewCleared>=5},
    {id:'l-active',name:'NHÀ LUYỆN TẬP CHỦ ĐỘNG',detail:'Hoàn thành 3 phiên luyện tập (hỗ trợ, nhanh hoặc ôn tập).',icon:'hint',test:p=>p.practiceSessions>=3},
    {id:'l-five',name:'KỸ SƯ NĂM KỸ NĂNG',detail:'Giải đúng ít nhất 5 câu ở mỗi nhóm trong năm nhóm kỹ năng.',icon:'shield',test:p=>p.skills.every(s=>s.solved>=5)}
  ];
  T.LearningAchievements={definitions:LA,check(save,profile){const added=LA.filter(a=>!save.achievements.includes(a.id)&&a.test(profile));save.achievements.push(...added.map(a=>a.id));return added;}};
})(Trig);
