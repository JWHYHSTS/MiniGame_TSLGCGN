/* Pháo đài Cơ Khí Online — cloud layer (Supabase).
   - Auth: students sign in with a username (mapped to an internal, non-deliverable address),
     teachers/admins with e-mail. Roles come ONLY from the server profile (RLS-protected).
   - Storage: every signed-in account gets its own local namespace (Trig.ns), guests keep the
     plain keys. Logging out wipes the account's local cache on this browser.
   - Sync: learning records are queued locally and sent idempotently to sync_attempts();
     progress is saved with optimistic versioning and merged on conflict. Works offline,
     retries automatically. Without the SDK (offline .bat build) the game stays a guest game. */
(function(T){
  'use strict';
  const O=T.ONLINE||{};
  const store=(s)=>({get(k){try{return s().getItem(k);}catch(_){return null;}},set(k,v){try{s().setItem(k,v);}catch(_){}},del(k){try{s().removeItem(k);}catch(_){}},keys(){try{const o=s(),out=[];for(let i=0;i<o.length;i++)out.push(o.key(i));return out;}catch(_){return [];}}});
  const LS=store(()=>localStorage),SS=store(()=>sessionStorage);
  const PROFILE_COLS='id,role,status,username,email,display_name,nickname,self_class,school,leaderboard_opt_out,status_note,created_at';
  const timeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(Object.assign(new Error('timeout'),{network:true})),ms))]);
  const stable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.keys(x).sort().reduce((o,key)=>(o[key]=x[key],o),{}):x);
  const USERNAME_RE=/^[a-z0-9][a-z0-9_]{2,19}$/;

  /* ---------- error messages (never echo tokens or passwords) ---------- */
  function friendly(err){
    if(!err)return new Error('Đã có lỗi xảy ra.');
    const msg=String(err.message||err.error_description||err||''),code=String(err.code||''),status=err.status||0;
    const out=(t,extra={})=>Object.assign(new Error(t),{code,status,...extra});
    if(err.network||/failed to fetch|networkerror|load failed|timeout|fetch/i.test(msg))return out('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.',{network:true});
    if(/invalid login credentials/i.test(msg))return out('Sai tên đăng nhập/email hoặc mật khẩu.');
    if(/email not confirmed/i.test(msg))return out('Email chưa được xác nhận. Hãy mở thư xác nhận trong hộp thư (kể cả mục Spam).');
    if(/user already registered|already been registered/i.test(msg))return out('Email này đã có tài khoản. Hãy đăng nhập hoặc dùng “Quên mật khẩu”.');
    if(/rate limit|too many|over_email_send_rate_limit/i.test(msg)||code==='54000'||status===429)return out('Thao tác quá nhanh hoặc vượt giới hạn gửi email. Vui lòng thử lại sau ít phút.');
    if(/password should be|weak password|password is known/i.test(msg))return out('Mật khẩu quá yếu: tối thiểu 8 ký tự, có cả chữ và số, không trùng mật khẩu phổ biến.');
    if(code==='42501'||/not authorized/i.test(msg))return out('Bạn không có quyền thực hiện thao tác này (hoặc tài khoản đang bị khóa).');
    if(code==='P0002'||/not found/i.test(msg))return out('Không tìm thấy dữ liệu yêu cầu.');
    if(/not enough questions/i.test(msg))return out('Không đủ câu hỏi cho lựa chọn này. Hãy chọn thêm nhóm kỹ năng hoặc giảm số câu.');
    if(/question count/i.test(msg))return out('Số câu của nhiệm vụ phải từ 1 đến 30.');
    if(/already handled|teacher not found|invalid status|invalid action|cannot/i.test(msg))return out('Thao tác không hợp lệ với trạng thái hiện tại. Hãy tải lại danh sách.');
    if(code==='23514'||code==='22023'||code==='22P02')return out('Dữ liệu nhập chưa hợp lệ. Kiểm tra lại các ô.');
    return out('Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.');
  }

  /* ---------- progress merge: never lose stars, unlocks or achievements ---------- */
  const SAVE_FIELDS=['maps','unlocked','bossClear','achievements','totals','tutorialDone'];
  function cloudSave(save){const o={};for(const k of SAVE_FIELDS)o[k]=save[k];o.maps={};
    for(const [id,m] of Object.entries(save.maps||{})){const {last,...rest}=m||{};o.maps[id]=rest;}return JSON.parse(JSON.stringify(o));}
  function merge(local,cloud){
    const a=local||{},b=cloud||{},out={...a};out.maps={...(a.maps||{})};
    for(const [id,m] of Object.entries(b.maps||{})){const l=out.maps[id]||{};
      const bt=[l.bestTime,m.bestTime].filter(Number.isFinite);
      out.maps[id]={...m,...l,stars:Math.max(l.stars||0,m.stars||0),bestScore:Math.max(l.bestScore||0,m.bestScore||0),bestTime:bt.length?Math.min(...bt):(l.bestTime??m.bestTime),
        accuracy:Math.max(l.accuracy||0,m.accuracy||0),bestCombo:Math.max(l.bestCombo||0,m.bestCombo||0),plays:Math.max(l.plays||0,m.plays||0)};}
    out.unlocked=Math.max(1,Math.min(6,Math.max(Number(a.unlocked)||1,Number(b.unlocked)||1)));
    out.bossClear=!!(a.bossClear||b.bossClear);out.tutorialDone=!!(a.tutorialDone||b.tutorialDone);
    out.achievements=[...new Set([...(a.achievements||[]),...(b.achievements||[])])];
    const ta=a.totals||{},tb=b.totals||{};out.totals={...ta};for(const k of ['score','seconds','correct','attempts','maxCombo'])out.totals[k]=Math.max(Number(ta[k])||0,Number(tb[k])||0);
    return out;}

  const Cloud={
    available:false,client:null,user:null,profile:null,offline:false,status:'guest',unread:0,ver:0,saveDirty:false,
    listeners:new Set(),timer:null,flushing:null,lastSync:null,lastError:null,
    on(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);},
    emit(){for(const fn of this.listeners){try{fn(this);}catch(_){}}},
    setStatus(s,err){this.status=s;this.lastError=err||null;this.emit();},
    isStudent(){return !!this.profile&&this.profile.role==='student'&&this.profile.status==='active';},
    /* teaching tools need a FRESH server answer: a cached profile while offline is not enough */
    canTeach(){const p=this.profile;return !!p&&!this.offline&&p.status==='active'&&(p.role==='teacher'||p.role==='admin');},
    uid(){return this.user?.id||null;},
    k(name){return 'pdk-'+name+'::'+this.uid();},

    /* ---------- start-up ---------- */
    async boot(){
      T.Account={role:'guest',ns:null};
      this.available=!!(globalThis.supabase&&typeof globalThis.supabase.createClient==='function'&&O.SUPABASE_URL&&O.SUPABASE_KEY);
      if(!this.available){this.setStatus('offline-build');return {mode:'guest',offlineBuild:true};}
      this.client=globalThis.supabase.createClient(O.SUPABASE_URL,O.SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'pdk-auth',flowType:'pkce'}});
      this.client.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY')this.recoveryMode=true;if(ev==='SIGNED_OUT'&&this.user&&!this.loggingOut){T.noPersist=true;this.wipePrivate(this.user.id);location.replace(location.pathname);}});
      let session=null;
      try{session=(await timeout(this.client.auth.getSession(),8000)).data.session;}catch(_){session=null;}
      if(!session){this.setStatus('guest');return {mode:SS.get('pdk-guest')?'guest':'portal'};}
      this.user=session.user;
      try{const {data,error}=await timeout(this.client.from('profiles').select(PROFILE_COLS).eq('id',this.user.id).maybeSingle(),9000);if(error)throw error;
        this.profile=data;if(data)LS.set(this.k('profile'),JSON.stringify(data));}
      catch(e){const cached=LS.get(this.k('profile'));if(cached){try{this.profile=JSON.parse(cached);this.offline=true;}catch(_){}}
        if(!this.profile){this.user=null;return {mode:'portal',error:'Không tải được hồ sơ tài khoản. Kiểm tra mạng rồi thử lại.'};}}
      const p=this.profile;if(!p){await this.client.auth.signOut({scope:'local'}).catch(()=>{});this.user=null;return {mode:'portal',error:'Tài khoản chưa có hồ sơ. Liên hệ quản trị viên.'};}
      T.Account={role:p.role,status:p.status,ns:p.id,id:p.id};
      if(this.recoveryMode)return {mode:'recovery'};
      if(p.status==='locked')return {mode:'blocked'};
      if(p.role==='teacher'&&p.status!=='active')return {mode:'pending'};
      if(p.role==='none')return {mode:'norole'};
      if(p.role==='student'){
        this.saveDirty=LS.get(this.k('save-dirty'))==='1';this.ver=Number(LS.get(this.k('ver')))||0;
        if(!this.offline)await this.pullProgress().catch(()=>{});
        this.startSyncLoop();this.setStatus(this.offline?'offline':'synced');
        return {mode:'student',offerImport:this.guestDataExists()&&!LS.get(this.k('import-asked'))};
      }
      this.setStatus('local');return {mode:p.role};
    },

    /* ---------- auth ---------- */
    studentEmail(username){const u=String(username||'').trim().toLowerCase();
      if(u.includes('@'))throw new Error('Học sinh đăng nhập bằng tên đăng nhập (không phải email). Giáo viên hãy chọn thẻ “Giáo viên”.');
      if(!USERNAME_RE.test(u))throw new Error('Tên đăng nhập gồm 3–20 ký tự: chữ thường không dấu, số hoặc dấu gạch dưới.');return u+'@'+O.STUDENT_DOMAIN;},
    async signIn(kind,id,password){
      const email=kind==='student'?this.studentEmail(id):String(id||'').trim().toLowerCase();
      if(!password)throw new Error('Nhập mật khẩu.');
      const {error}=await this.client.auth.signInWithPassword({email,password});if(error)throw friendly(error);SS.del('pdk-guest');},
    async signUpStudent(f){
      const {data,error}=await this.client.functions.invoke('student-signup',{body:{username:f.username,password:f.password,name:f.name,className:f.className||'',website:f.website||''}});
      if(error){let body=null;try{body=await error.context?.json?.();}catch(_){}
        const e=body?.error,fields=body?.fields||[];
        if(e==='username_taken')throw new Error('Tên đăng nhập này đã có người dùng. Hãy chọn tên khác.');
        if(e==='rate_limited')throw new Error('Có quá nhiều lượt đăng ký từ mạng này. Vui lòng thử lại sau.');
        if(e==='invalid_input'){const m={username:'tên đăng nhập 3–20 ký tự (chữ thường không dấu, số, _)',username_reserved:'tên đăng nhập này được hệ thống giữ lại',password:'mật khẩu 8–72 ký tự, có cả chữ và số',password_contains_username:'mật khẩu không được chứa tên đăng nhập',name:'họ tên ít nhất 2 ký tự'};
          throw new Error('Kiểm tra lại: '+(fields.map(x=>m[x]||x).join('; ')||'thông tin đăng ký')+'.');}
        throw friendly(error.context?{message:'server'}:error);}
      if(!data?.ok)throw new Error('Chưa tạo được tài khoản. Vui lòng thử lại.');
      await this.signIn('student',f.username,f.password);},
    async signUpTeacher(f){
      const {data,error}=await this.client.auth.signUp({email:String(f.email).trim().toLowerCase(),password:f.password,
        options:{data:{account_type:'teacher',display_name:f.name,school:f.school||''},emailRedirectTo:location.origin+location.pathname}});
      if(error)throw friendly(error);
      /* Supabase returns a user without identities when the address already exists (anti-enumeration) */
      return {needsConfirm:!data.session,maybeExisting:!!data.user&&Array.isArray(data.user.identities)&&data.user.identities.length===0};},
    async resetEmail(email){const {error}=await this.client.auth.resetPasswordForEmail(String(email).trim().toLowerCase(),{redirectTo:location.origin+location.pathname});if(error)throw friendly(error);},
    async setNewPassword(pw){const {error}=await this.client.auth.updateUser({password:pw});if(error)throw friendly(error);},
    async requestRecovery(username,note){const {error}=await this.client.rpc('request_account_recovery',{p_username:username,p_note:note});if(error)throw friendly(error);},
    async changePassword(current,next){
      const email=this.user?.email;const r=await this.client.auth.signInWithPassword({email,password:current});if(r.error)throw new Error('Mật khẩu hiện tại chưa đúng.');
      await this.setNewPassword(next);},
    unsyncedCount(){const p=this.pending();return p.items.length+(this.saveDirty?1:0);},
    async logout(){
      this.loggingOut=true;try{if(this.isStudent())await timeout(this.flush(),8000).catch(()=>{});}catch(_){}
      const id=this.uid();try{await this.client?.auth.signOut({scope:'local'});}catch(_){}
      /* block the game's final autosave on unload from re-creating the wiped keys */T.noPersist=true;
      if(id)this.wipePrivate(id);SS.del('pdk-guest');location.replace(location.pathname);},
    /* remove every local key that belongs to this account (shared computers) */
    wipePrivate(id){for(const k of LS.keys())if(k.endsWith('::'+id))LS.del(k);LS.del('pdk-auth');},
    chooseGuest(){SS.set('pdk-guest','1');},

    /* ---------- guest progress import (only with the owner's confirmation) ---------- */
    guestDataExists(){try{const s=JSON.parse(LS.get(T.CONFIG.SAVE_KEY)||'null');const l=JSON.parse(LS.get(T.Learning?.KEY||'mechanical-fortress-learning-v4')||'null');
      return !!((s&&(Object.keys(s.maps||{}).length||(s.totals?.attempts>0)))||(l&&Array.isArray(l.items)&&l.items.length));}catch(_){return false;}},
    markImportAsked(){LS.set(this.k('import-asked'),'1');},
    importGuest(){
      const KEY=T.Learning.KEY,SK=T.CONFIG.SAVE_KEY;
      const gs=JSON.parse(LS.get(SK)||'null'),gl=JSON.parse(LS.get(KEY)||'null');
      if(gs){const mine=T.Storage.load();const merged=merge(mine,cloudSave(gs));T.Storage.save({...mine,...merged});}
      if(gl&&Array.isArray(gl.items)){let mine=null;try{mine=JSON.parse(LS.get(T.ns(KEY))||'null');}catch(_){}
        if(!mine||mine.schema!==4){mine={...gl,items:[],sessions:{},review:{}};}
        const seen=new Set(mine.items.map(i=>i.sid+'|'+i.qid));
        for(const [id,s] of Object.entries(gl.sessions||{}))if(!mine.sessions[id])mine.sessions[id]={...s,v:1,sv:0,imported:true};
        for(const it of gl.items)if(!seen.has(it.sid+'|'+it.qid))mine.items.push({...it,v:1,sv:0,imported:true});
        mine.review={...(gl.review||{}),...(mine.review||{})};LS.set(T.ns(KEY),JSON.stringify(mine));}
      this.markImportAsked();},

    /* ---------- sync queue ---------- */
    pending(){const L=T.app?.learning;if(!L)return {sessions:[],items:[]};const d=L.data;
      const items=d.items.filter(i=>(i.v||0)>(i.sv||0));const sids=new Set(items.map(i=>i.sid));
      const sessions=Object.values(d.sessions).filter(s=>(s.v||0)>(s.sv||0)||sids.has(s.id));return {sessions,items};},
    startSyncLoop(){
      T.Storage.onSave=()=>{if(!this.isStudent())return;this.saveDirty=true;LS.set(this.k('save-dirty'),'1');this.flushSoon();};
      if(T.Learning)T.Learning.onPersist=()=>{if(this.isStudent())this.flushSoon();};
      addEventListener('online',()=>this.flushSoon(500));
      document.addEventListener('visibilitychange',()=>{if(document.hidden)this.flush();});
      setInterval(()=>{if(this.status!=='syncing')this.flush();},60000);
      setInterval(()=>this.refreshUnread(),120000);setTimeout(()=>{this.flush();this.refreshUnread();this.rpcQuiet('refresh_due_reminders');},1500);},
    flushSoon(ms=4000){clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush(),ms);},
    flush(){if(this.flushing)return this.flushing;this.flushing=this._flush().finally(()=>{this.flushing=null;});return this.flushing;},
    async _flush(){
      if(!this.isStudent()||!this.client)return;
      if(typeof navigator!=='undefined'&&navigator.onLine===false){this.setStatus('offline');return;}
      try{
        const {sessions,items}=this.pending();
        if(sessions.length||items.length){this.setStatus('syncing');
          const sessJSON=s=>({id:s.id,mode:s.mode,map:s.map??null,started_at:s.startedAt,ended_at:s.endedAt,completed:!!s.completed,assignment_id:s.assignmentId||null});
          const itemJSON=i=>({session_id:i.sid,question_id:i.qid,tries:i.tries|0,wrong:i.wrong|0,solved:!!i.solved,answer:i.answer===undefined?null:i.answer,hints_used:i.hintsUsed|0,max_hint:i.hintLevel|0,solution_viewed:!!i.solutionViewed,seconds:Math.round(i.seconds||0),at:i.at});
          for(let off=0;off<Math.max(items.length,1);off+=250){
            const chunk=items.slice(off,off+250),need=new Set(chunk.map(i=>i.sid));
            const ss=sessions.filter(s=>need.has(s.id)||(off===0&&(s.v||0)>(s.sv||0))).slice(0,100);
            const snapI=chunk.map(i=>[i,i.v||0]),snapS=ss.map(s=>[s,s.v||0]);
            const {error}=await timeout(this.client.rpc('sync_attempts',{p_sessions:ss.map(sessJSON),p_items:chunk.map(itemJSON)}),20000);
            if(error)throw error;
            for(const [o,v] of snapI)o.sv=v;for(const [o,v] of snapS)o.sv=v;
          }
          const L=T.app?.learning;if(L){const fn=T.Learning.onPersist;T.Learning.onPersist=null;L.persist();T.Learning.onPersist=fn;}
        }
        await this.pushProgress();
        this.lastSync=Date.now();this.setStatus('synced');
      }catch(e){const f=friendly(e);this.setStatus(f.network?'offline':'error',f.message);this.flushSoon(30000);}
    },
    async pullProgress(){
      const {data,error}=await timeout(this.client.from('game_progress').select('save,version').eq('user_id',this.uid()).maybeSingle(),9000);if(error)throw error;
      if(!data)return;const local=T.Storage.load();const merged={...local,...merge(local,data.save)};
      const fn=T.Storage.onSave;T.Storage.onSave=null;T.Storage.save(merged);T.Storage.onSave=fn;
      this.ver=data.version;LS.set(this.k('ver'),String(this.ver));
      if(stable(cloudSave(merged))!==stable(data.save)){this.saveDirty=true;LS.set(this.k('save-dirty'),'1');}},
    async pushProgress(){
      const app=T.app;if(!app||!this.saveDirty)return;
      for(let attempt=0;attempt<3;attempt++){
        const {data,error}=await timeout(this.client.rpc('save_progress',{p_save:cloudSave(app.save),p_base_version:this.ver||0,p_device:('Trình duyệt '+(navigator.platform||'')).slice(0,60)}),15000);
        if(error)throw error;
        if(data?.status==='saved'){this.ver=data.version;LS.set(this.k('ver'),String(this.ver));this.saveDirty=false;LS.del(this.k('save-dirty'));break;}
        if(data?.status==='conflict'){const m=merge(app.save,data.save);Object.assign(app.save,m);const fn=T.Storage.onSave;T.Storage.onSave=null;T.Storage.save(app.save);T.Storage.onSave=fn;this.ver=data.version;this.conflicts=(this.conflicts||0)+1;continue;}
        break;}
      const ach=(app.save.achievements||[]).filter(a=>/^[a-z0-9-]{2,32}$/.test(a));const sent=new Set(JSON.parse(LS.get(this.k('ach'))||'[]'));const fresh=ach.filter(a=>!sent.has(a));
      if(fresh.length){const {error}=await this.client.rpc('record_achievements',{p_ids:fresh.slice(0,40)});if(!error){fresh.forEach(a=>sent.add(a));LS.set(this.k('ach'),JSON.stringify([...sent]));this.refreshUnread();}}
    },

    /* ---------- data helpers ---------- */
    async rpc(name,args){if(!this.client)throw new Error('Chưa kết nối máy chủ.');const {data,error}=await timeout(this.client.rpc(name,args||{}),20000).catch(e=>({error:e}));if(error)throw friendly(error);return data;},
    async rpcQuiet(name,args){try{return await this.rpc(name,args);}catch(_){return null;}},
    async refreshUnread(){if(!this.client||!this.profile)return;try{const {count,error}=await this.client.from('notifications').select('id',{count:'exact',head:true}).is('read_at',null);if(!error){this.unread=count||0;this.emit();}}catch(_){}},
    async notifications(){const {data,error}=await this.client.from('notifications').select('id,kind,title,body,link,read_at,created_at').order('created_at',{ascending:false}).limit(60);if(error)throw friendly(error);return data||[];},
    async markRead(id){await this.client.from('notifications').update({read_at:new Date().toISOString()}).eq('id',id);this.refreshUnread();},
    async updateProfile(patch){const {error}=await this.client.from('profiles').update(patch).eq('id',this.uid());if(error)throw friendly(error);Object.assign(this.profile,patch);LS.set(this.k('profile'),JSON.stringify(this.profile));this.emit();},
    friendly,merge,cloudSave,LS,SS
  };
  T.Cloud=Cloud;
})(Trig);
