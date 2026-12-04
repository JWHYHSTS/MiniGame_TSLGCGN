/* Pháo đài Cơ Khí Online — Teacher & Admin dashboard.
   Every action goes through Supabase RPCs / RLS; this page holds no privileges of its own. */
(function(){
  'use strict';
  const O=(globalThis.Trig||{}).ONLINE||{};
  const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
  const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const SKILLS=[{id:1,name:'Nhận diện cạnh',short:'Cạnh',color:'#E0843A'},{id:2,name:'Nhận biết công thức',short:'Công thức',color:'#C9A15A'},{id:3,name:'Tính giá trị tỉ số lượng giác',short:'Tính tỉ số',color:'#7FB08A'},{id:4,name:'Giá trị góc đặc biệt',short:'Góc đặc biệt',color:'#9C86D8'},{id:5,name:'Tỉ số lượng giác của hai góc phụ nhau',short:'Góc phụ',color:'#6FB4E0'}];
  const MODES={journey:'Hành trình',support:'Luyện tập hỗ trợ',quick:'Luyện tập nhanh',review:'Ôn tập lỗi sai',assignment:'Nhiệm vụ'};
  const STATUS={active:'Hoạt động',pending:'Chờ duyệt',info_requested:'Cần bổ sung',rejected:'Đã từ chối',revoked:'Đã thu hồi',locked:'Đã khóa'};
  const ROLE={student:'Học sinh',teacher:'Giáo viên',admin:'Quản trị',none:'Chưa có vai trò'};
  const dt=d=>d?new Date(d).toLocaleString('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
  const day=d=>d?new Date(d).toLocaleDateString('vi-VN'):'—';
  const pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
  const isoLocal=d=>{if(!d)return '';const x=new Date(d);x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString().slice(0,16);};
  let sb=null,me=null,dash=null;const main=()=>$('#main');

  /* ---------- feedback ---------- */
  function toast(t,kind=''){const host=$('#toasts');const el=document.createElement('div');el.className='toast '+kind;el.textContent=t;host.append(el);setTimeout(()=>{el.classList.add('out');setTimeout(()=>el.remove(),300);},4200);}
  function friendly(err){const m=String(err?.message||err||''),c=String(err?.code||'');
    if(/failed to fetch|network|timeout/i.test(m))return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
    if(c==='42501'||/not authorized/i.test(m))return 'Bạn không có quyền thực hiện thao tác này.';
    if(c==='54000'||/too many/i.test(m))return 'Thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
    if(/not enough questions/i.test(m))return 'Không đủ câu hỏi cho lựa chọn này. Chọn thêm nhóm kỹ năng hoặc giảm số câu.';
    if(/question count/i.test(m))return 'Số câu phải từ 1 đến 30.';
    if(/already in this state|already locked|not locked|already handled/i.test(m))return 'Tài khoản/yêu cầu đã ở trạng thái này. Hãy tải lại danh sách.';
    if(/unlock first/i.test(m))return 'Tài khoản đang bị khóa. Hãy mở khóa trước.';
    if(/cannot lock yourself/i.test(m))return 'Không thể tự khóa tài khoản của chính mình.';
    if(/reason required/i.test(m))return 'Cần nhập lý do.';
    if(/new owner must be/i.test(m))return 'Chủ lớp mới phải là giáo viên đã được duyệt.';
    if(c==='P0002'||/not found/i.test(m))return 'Không tìm thấy dữ liệu.';
    if(c==='23514'||c==='22023'||c==='22P02'||c==='22007')return 'Dữ liệu nhập chưa hợp lệ.';
    return 'Máy chủ chưa xử lý được yêu cầu. Vui lòng thử lại.';}
  async function rpc(name,args){const {data,error}=await sb.rpc(name,args||{});if(error)throw Object.assign(new Error(friendly(error)),{raw:error});return data;}
  /* modal with optional reason field. Resolves {reason} or null. */
  function ask({title,body='',confirm='XÁC NHẬN',danger=false,reason=null,html=null}){return new Promise(res=>{const d=$('#dlg');
    d.innerHTML=`<form method="dialog" class="dlg"><h2>${h(title)}</h2>${body?`<p>${body}</p>`:''}${html||''}${reason?`<label for="dlg-r">${h(reason.label||'Lý do')}${reason.required?' *':''}</label><textarea id="dlg-r" rows="3" maxlength="500" ${reason.required?'required':''}></textarea>`:''}<p class="err" role="alert"></p><div class="row end"><button value="cancel" class="ghost" type="button" data-x>Hủy</button><button value="ok" class="${danger?'danger':'primary'}" type="submit">${h(confirm)}</button></div></form>`;
    const f=d.querySelector('form');d.showModal();(d.querySelector('textarea,input')||d.querySelector('[type=submit]')).focus();
    d.querySelector('[data-x]').onclick=()=>{d.close();res(null);};d.oncancel=()=>res(null);
    f.onsubmit=ev=>{ev.preventDefault();const r=d.querySelector('#dlg-r')?.value.trim()||null;if(reason?.required&&!r){d.querySelector('.err').textContent='Cần nhập lý do.';return;}const extra={};$$('[data-field]',d).forEach(i=>extra[i.dataset.field]=i.type==='checkbox'?i.checked:i.value);d.close();res({reason:r,...extra});};});}
  function info(title,html){const d=$('#dlg');d.innerHTML=`<div class="dlg wide"><div class="row between"><h2>${h(title)}</h2><button class="ghost" data-x aria-label="Đóng">✕</button></div>${html}</div>`;d.showModal();d.querySelector('[data-x]').onclick=()=>d.close();return d;}
  const busyBtn=async(btn,fn)=>{btn.disabled=true;const t=btn.innerHTML;btn.innerHTML='<span class="spin"></span>';try{await fn();}catch(e){toast(e.message||friendly(e),'bad');}finally{btn.disabled=false;btn.innerHTML=t;}};
  const loading=()=>{main().innerHTML='<div class="db-loading"><span class="spin" aria-hidden="true"></span> Đang tải…</div>';};
  const fail=(e,retry)=>{main().innerHTML=`<div class="empty bad"><p>${h(e.message||friendly(e))}</p><button class="ghost" data-retry>Thử lại</button></div>`;$('[data-retry]').onclick=retry;};
  const empty=(t,s='')=>`<div class="empty"><p><b>${t}</b>${s?`<br><span>${s}</span>`:''}</p></div>`;
  const card=(v,l,s='',cls='')=>`<div class="kpi ${cls}"><b>${v}</b><span>${l}</span>${s?`<small>${s}</small>`:''}</div>`;
  const pill=(s)=>`<span class="pill s-${h(s)}">${h(STATUS[s]||s)}</span>`;
  const bars=(rows,label,val,max)=>{max=max||Math.max(1,...rows.map(val));return `<div class="bars">${rows.map(r=>`<div class="bar"><span class="bl">${h(label(r))}</span><span class="bt"><i style="width:${Math.round(val(r)/max*100)}%"></i></span><b>${val(r)}</b></div>`).join('')}</div>`;};

  /* ---------- boot ---------- */
  function gate(title,text,actions=''){ $('#nav').innerHTML='';main().innerHTML=`<section class="gate"><div class="gate-gear" aria-hidden="true">⚙</div><h1>${h(title)}</h1><p>${text}</p><div class="row center">${actions||'<a class="primary" href="index.html">VỀ CỔNG ĐĂNG NHẬP</a>'}</div></section>`;}
  async function init(){
    if(!globalThis.supabase||!O.SUPABASE_URL){gate('Chưa kết nối được máy chủ','Trang quản lý cần bản online (thư viện kết nối chưa tải được). Kiểm tra mạng rồi tải lại trang.');return;}
    sb=globalThis.supabase.createClient(O.SUPABASE_URL,O.SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'pdk-auth',flowType:'pkce',detectSessionInUrl:false}});
    sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')location.href='index.html';});
    const {data:{session}}=await sb.auth.getSession();
    if(!session){gate('Cần đăng nhập','Hãy đăng nhập bằng tài khoản <b>giáo viên đã được duyệt</b> hoặc <b>quản trị viên</b> ở cổng game, rồi mở lại trang này.');return;}
    const {data:p,error}=await sb.from('profiles').select('id,role,status,display_name,email,school,status_note').eq('id',session.user.id).maybeSingle();
    if(error||!p){gate('Không tải được hồ sơ',h(friendly(error||{}))+'');return;}
    me=p;
    if(p.status==='locked'){gate('Tài khoản đang bị khóa','Liên hệ quản trị viên.',logoutBtn());wireLogout();return;}
    if(p.role==='admin'){const {data:aal}=await sb.auth.mfa.getAuthenticatorAssuranceLevel();if(aal&&aal.nextLevel==='aal2'&&aal.currentLevel!=='aal2'){mfaChallenge();return;}}
    if(!(p.role==='admin'||(p.role==='teacher'&&p.status==='active'))){
      gate(p.role==='teacher'?'Tài khoản giáo viên chưa được duyệt':'Trang này dành cho giáo viên và quản trị viên',p.role==='teacher'?`Trạng thái: <b>${h(STATUS[p.status]||p.status)}</b>${p.status_note?`. Ghi chú: ${h(p.status_note)}`:''}. Khi quản trị viên duyệt, bạn sẽ dùng được trang này.`:'Tài khoản của bạn không có quyền truy cập.',`<a class="primary" href="index.html">VỀ GAME</a>${logoutBtn()}`);wireLogout();return;}
    $('#me').innerHTML=`<div><b>${h(p.display_name)}</b><small>${h(ROLE[p.role])} · ${h(p.email||'')}</small></div><div class="row"><a class="ghost sm" href="index.html">Về game</a>${logoutBtn('sm')}</div>`;wireLogout();
    window.addEventListener('hashchange',route);route();}
  const logoutBtn=(c='')=>`<button class="ghost ${c}" data-logout>Đăng xuất</button>`;
  function wireLogout(){$$('[data-logout]').forEach(b=>b.onclick=async()=>{await sb.auth.signOut({scope:'local'});for(const k of Object.keys(localStorage))if(me&&k.endsWith('::'+me.id))localStorage.removeItem(k);location.href='index.html';});}

  function nav(items,active){$('#nav').innerHTML=items.map(([id,label,badge])=>`<a href="#/${id}" class="${active===id?'active':''}" ${active===id?'aria-current="page"':''}>${h(label)}${badge?`<b class="badge">${badge}</b>`:''}</a>`).join('');}
  async function route(){
    const [page,id,tab]=(location.hash.replace(/^#\/?/,'')||'overview').split('/');
    if(me.role==='admin'){
      const pend=await rpc('admin_list_users',{p_role:'teacher',p_status:'pending',p_limit:1}).then(r=>r.total).catch(()=>0);
      nav([['overview','Tổng quan'],['approvals','Duyệt giáo viên',pend||''],['users','Tài khoản'],['classes','Lớp học'],['recovery','Khôi phục mật khẩu'],['audit','Nhật ký hệ thống'],['security','Bảo mật (MFA)']],page);
      const A={overview:adminOverview,approvals:adminApprovals,users:adminUsers,classes:adminClasses,recovery:adminRecovery,audit:adminAudit,security:security};
      (A[page]||adminOverview)();}
    else{nav([['overview','Tổng quan'],['classes','Lớp học'],['security','Bảo mật (MFA)']],page==='class'?'classes':page);
      if(page==='class')return classPage(id,tab||'students');({classes:teacherClasses,security:security}[page]||teacherOverview)();}
    main().focus({preventScroll:true});}

  /* ================= ADMIN ================= */
  async function adminOverview(){loading();try{const d=await rpc('admin_overview');
    main().innerHTML=`<header class="ph"><h1>Tổng quan hệ thống</h1><p>Số liệu thật từ cơ sở dữ liệu, cập nhật mỗi lần mở trang.</p></header>
      <div class="kpis">${card(d.accounts,'Tài khoản')}${card(d.students,'Học sinh')}${card(d.teachers,'Giáo viên đã duyệt')}${card(`<a href="#/approvals">${d.pending_teachers}</a>`,'Giáo viên chờ duyệt','',d.pending_teachers?'warn':'')}${card(d.locked,'Tài khoản bị khóa')}${card(d.classes,'Lớp đang hoạt động')}${card(d.attempts,'Lượt câu đã đồng bộ')}${card(d.active_7d,'Học sinh hoạt động 7 ngày')}${card(`<a href="#/recovery">${d.open_recovery}</a>`,'Yêu cầu khôi phục mở','',d.open_recovery?'warn':'')}</div>
      <section class="panel"><h2>Lượt câu theo ngày (14 ngày)</h2>${d.daily.length?bars(d.daily,r=>day(r.day),r=>r.attempts):empty('Chưa có dữ liệu luyện tập.')}</section>`;}catch(e){fail(e,adminOverview);}}

  async function adminApprovals(){loading();try{
    const [p,i,r]=await Promise.all([rpc('admin_list_users',{p_role:'teacher',p_status:'pending',p_limit:100}),rpc('admin_list_users',{p_role:'teacher',p_status:'info_requested',p_limit:100}),rpc('admin_list_users',{p_role:'teacher',p_status:'rejected',p_limit:20})]);
    const rows=[...p.rows,...i.rows];
    const tbl=(list,acts)=>`<div class="tw"><table><thead><tr><th>Giáo viên</th><th>Email</th><th>Trường</th><th>Đăng ký</th><th>Trạng thái</th><th></th></tr></thead><tbody>${list.map(u=>`<tr><td><b>${h(u.display_name)}</b>${u.status_note?`<small>Ghi chú: ${h(u.status_note)}</small>`:''}</td><td>${h(u.email)}</td><td>${h(u.school||'—')}</td><td>${dt(u.created_at)}</td><td>${pill(u.status)}</td><td class="acts">${acts(u)}</td></tr>`).join('')}</tbody></table></div>`;
    main().innerHTML=`<header class="ph"><h1>Duyệt giáo viên</h1><p>Chỉ duyệt khi đã xác minh người đăng ký là giáo viên của trường. Mọi thao tác được ghi vào nhật ký.</p></header>
      <section class="panel"><h2>Đang chờ (${rows.length})</h2>${rows.length?tbl(rows,u=>`<button class="primary sm" data-act="approve" data-id="${u.id}" data-n="${h(u.display_name)}">Duyệt</button><button class="ghost sm" data-act="request_info" data-id="${u.id}" data-n="${h(u.display_name)}">Yêu cầu bổ sung</button><button class="danger sm" data-act="reject" data-id="${u.id}" data-n="${h(u.display_name)}">Từ chối</button>`):empty('Không có yêu cầu nào đang chờ.')}</section>
      ${r.rows.length?`<section class="panel"><h2>Đã từ chối gần đây</h2>${tbl(r.rows,u=>`<button class="ghost sm" data-act="approve" data-id="${u.id}" data-n="${h(u.display_name)}">Duyệt lại</button>`)}</section>`:''}`;
    $$('[data-act]').forEach(b=>b.onclick=async()=>{const a=b.dataset.act;const L={approve:['Duyệt giáo viên',`Cấp quyền giáo viên cho <b>${b.dataset.n}</b>? Giáo viên sẽ tạo được lớp và xem dữ liệu học sinh trong lớp của mình.`,'DUYỆT',false,{label:'Ghi chú (không bắt buộc)'}],
      reject:['Từ chối đăng ký',`Từ chối đăng ký của <b>${b.dataset.n}</b>.`,'TỪ CHỐI',true,{label:'Lý do (giáo viên sẽ thấy)',required:true}],request_info:['Yêu cầu bổ sung thông tin',`Gửi yêu cầu bổ sung cho <b>${b.dataset.n}</b>.`,'GỬI YÊU CẦU',false,{label:'Cần bổ sung gì?',required:true}]}[a];
      const r=await ask({title:L[0],body:L[1],confirm:L[2],danger:L[3],reason:L[4]});if(!r)return;
      await busyBtn(b,async()=>{await rpc('admin_set_teacher_status',{p_user:b.dataset.id,p_action:a,p_reason:r.reason});toast('Đã cập nhật.','ok');adminApprovals();});});
  }catch(e){fail(e,adminApprovals);}}

  const userState={q:'',role:'',status:'',page:0};
  async function adminUsers(){loading();try{const s=userState;const d=await rpc('admin_list_users',{p_search:s.q||null,p_role:s.role||null,p_status:s.status||null,p_limit:25,p_offset:s.page*25});
    main().innerHTML=`<header class="ph"><h1>Tài khoản</h1><p>${d.total} tài khoản phù hợp. Mật khẩu không bao giờ hiển thị hay lưu trong bảng hồ sơ.</p></header>
      <form class="filters" id="uf"><input id="uq" placeholder="Tìm tên, tên đăng nhập, email…" value="${h(s.q)}" aria-label="Tìm"><select id="ur" aria-label="Vai trò"><option value="">Mọi vai trò</option>${Object.entries(ROLE).map(([k,v])=>`<option value="${k}" ${s.role===k?'selected':''}>${v}</option>`).join('')}</select><select id="us" aria-label="Trạng thái"><option value="">Mọi trạng thái</option>${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${s.status===k?'selected':''}>${v}</option>`).join('')}</select><button class="primary sm">Lọc</button></form>
      <section class="panel">${d.rows.length?`<div class="tw"><table><thead><tr><th>Tên</th><th>Đăng nhập</th><th>Vai trò</th><th>Trạng thái</th><th>Lớp sở hữu</th><th>Lượt câu</th><th>Tạo</th><th></th></tr></thead><tbody>${d.rows.map(u=>`<tr><td><b>${h(u.display_name)}</b>${u.school?`<small>${h(u.school)}</small>`:''}${u.self_class?`<small>Lớp ${h(u.self_class)}</small>`:''}</td><td>${h(u.username||u.email||'')}</td><td>${h(ROLE[u.role]||u.role)}</td><td>${pill(u.status)}</td><td>${u.classes}</td><td>${u.attempts}</td><td>${day(u.created_at)}</td>
        <td class="acts">${u.id===me.id?'<small>(bạn)</small>':u.status==='locked'?`<button class="ghost sm" data-unlock="${u.id}" data-n="${h(u.display_name)}">Mở khóa</button>`:`<button class="danger sm" data-lock="${u.id}" data-n="${h(u.display_name)}">Khóa</button>`}${u.role==='teacher'&&u.status==='active'&&u.id!==me.id?`<button class="ghost sm" data-revoke="${u.id}" data-n="${h(u.display_name)}">Thu hồi GV</button>`:''}${u.role==='teacher'&&['pending','info_requested','rejected','revoked'].includes(u.status)?`<button class="primary sm" data-approve="${u.id}" data-n="${h(u.display_name)}">Duyệt</button>`:''}</td></tr>`).join('')}</tbody></table></div>
        <div class="row between pager"><button class="ghost sm" data-prev ${s.page?'':'disabled'}>← Trước</button><span>Trang ${s.page+1}/${Math.max(1,Math.ceil(d.total/25))}</span><button class="ghost sm" data-next ${(s.page+1)*25<d.total?'':'disabled'}>Sau →</button></div>`:empty('Không có tài khoản phù hợp.')}</section>`;
    $('#uf').onsubmit=ev=>{ev.preventDefault();Object.assign(s,{q:$('#uq').value.trim(),role:$('#ur').value,status:$('#us').value,page:0});adminUsers();};
    $('[data-prev]')?.addEventListener('click',()=>{s.page--;adminUsers();});$('[data-next]')?.addEventListener('click',()=>{s.page++;adminUsers();});
    $$('[data-lock],[data-unlock]').forEach(b=>b.onclick=async()=>{const lock=!!b.dataset.lock;const r=await ask({title:lock?'Khóa tài khoản':'Mở khóa tài khoản',body:`${lock?'Khóa':'Mở khóa'} <b>${b.dataset.n}</b>?${lock?' Mọi phiên đăng nhập hiện tại sẽ bị đăng xuất, dữ liệu không bị xóa.':''}`,confirm:lock?'KHÓA':'MỞ KHÓA',danger:lock,reason:{label:'Lý do',required:lock}});if(!r)return;
      await busyBtn(b,async()=>{await rpc('admin_set_lock',{p_user:b.dataset.lock||b.dataset.unlock,p_lock:lock,p_reason:r.reason});toast('Đã cập nhật.','ok');adminUsers();});});
    $$('[data-revoke],[data-approve]').forEach(b=>b.onclick=async()=>{const rv=!!b.dataset.revoke;const r=await ask({title:rv?'Thu hồi quyền giáo viên':'Duyệt giáo viên',body:`${rv?'Thu hồi quyền giáo viên của':'Duyệt'} <b>${b.dataset.n}</b>?${rv?' Lớp và dữ liệu vẫn giữ nguyên; giáo viên không truy cập được nữa.':''}`,confirm:rv?'THU HỒI':'DUYỆT',danger:rv,reason:{label:'Lý do',required:rv}});if(!r)return;
      await busyBtn(b,async()=>{await rpc('admin_set_teacher_status',{p_user:b.dataset.revoke||b.dataset.approve,p_action:rv?'revoke':'approve',p_reason:r.reason});toast('Đã cập nhật.','ok');adminUsers();});});
  }catch(e){fail(e,adminUsers);}}

  async function adminClasses(){loading();try{const list=await rpc('admin_list_classes',{p_search:null});
    main().innerHTML=`<header class="ph"><h1>Lớp học</h1><p>${list.length} lớp. Quản trị viên có thể chuyển lớp sang giáo viên khác (ví dụ khi giáo viên chuyển công tác).</p></header>
      <section class="panel">${list.length?`<div class="tw"><table><thead><tr><th>Lớp</th><th>Giáo viên</th><th>Học sinh</th><th>Nhiệm vụ</th><th>Trạng thái</th><th>Tạo</th><th></th></tr></thead><tbody>${list.map(c=>`<tr><td><b>${h(c.name)}</b><small>${h(c.school_year||'')}</small></td><td>${h(c.owner_name)}<small>${h(c.owner_email||'')}</small></td><td>${c.students}</td><td>${c.assignments}</td><td>${c.status==='active'?'Hoạt động':'Lưu trữ'}</td><td>${day(c.created_at)}</td><td class="acts"><button class="ghost sm" data-transfer="${c.id}" data-n="${h(c.name)}">Chuyển chủ lớp</button></td></tr>`).join('')}</tbody></table></div>`:empty('Chưa có lớp nào.')}</section>`;
    $$('[data-transfer]').forEach(b=>b.onclick=async()=>{const t=await rpc('admin_list_users',{p_role:'teacher',p_status:'active',p_limit:100});if(!t.rows.length)return toast('Chưa có giáo viên đã duyệt.','bad');
      const r=await ask({title:'Chuyển chủ lớp',body:`Chuyển lớp <b>${b.dataset.n}</b> cho giáo viên:`,html:`<label for="nt">Giáo viên nhận lớp</label><select id="nt" data-field="owner">${t.rows.map(u=>`<option value="${u.id}">${h(u.display_name)} · ${h(u.email)}</option>`).join('')}</select>`,confirm:'CHUYỂN',reason:{label:'Lý do',required:true}});if(!r)return;
      await busyBtn(b,async()=>{await rpc('admin_transfer_class',{p_class:b.dataset.transfer,p_new_owner:r.owner,p_reason:r.reason});toast('Đã chuyển lớp.','ok');adminClasses();});});
  }catch(e){fail(e,adminClasses);}}

  async function adminRecovery(){loading();try{const {data,error}=await sb.from('recovery_requests').select('*').order('status',{ascending:false}).order('created_at',{ascending:false}).limit(100);if(error)throw new Error(friendly(error));
    const open=data.filter(r=>r.status==='open'),rest=data.filter(r=>r.status!=='open');
    const S={open:'Đang mở',verified_reset:'Đã cấp MK tạm',rejected:'Từ chối',closed:'Đã đóng'};
    const tbl=(l,act)=>`<div class="tw"><table><thead><tr><th>Tên đăng nhập</th><th>Lời nhắn</th><th>Gửi lúc</th><th>Trạng thái</th><th></th></tr></thead><tbody>${l.map(r=>`<tr><td><b>${h(r.username)}</b></td><td>${h(r.contact_note)}${r.admin_note?`<small>Ghi chú QT: ${h(r.admin_note)}</small>`:''}</td><td>${dt(r.created_at)}</td><td>${h(S[r.status]||r.status)}</td><td class="acts">${act?`<button class="primary sm" data-reset="${r.id}" data-n="${h(r.username)}">Đã xác minh · cấp MK tạm</button><button class="ghost sm" data-rej="${r.id}">Từ chối</button>`:''}</td></tr>`).join('')}</tbody></table></div>`;
    main().innerHTML=`<header class="ph"><h1>Khôi phục mật khẩu học sinh</h1><p>Học sinh không có email. <b>Chỉ cấp mật khẩu tạm sau khi đã xác minh trực tiếp</b> (gặp mặt hoặc qua giáo viên chủ nhiệm). Mật khẩu tạm chỉ hiện một lần.</p></header>
      <section class="panel"><h2>Đang mở (${open.length})</h2>${open.length?tbl(open,true):empty('Không có yêu cầu nào.')}</section>${rest.length?`<section class="panel"><h2>Đã xử lý</h2>${tbl(rest,false)}</section>`:''}`;
    $$('[data-reset]').forEach(b=>b.onclick=async()=>{const r=await ask({title:'Cấp mật khẩu tạm',body:`Bạn xác nhận đã xác minh danh tính của <b>${b.dataset.n}</b>? Mật khẩu cũ sẽ ngừng hoạt động và các phiên đăng nhập cũ bị đăng xuất.`,confirm:'CẤP MẬT KHẨU TẠM',reason:{label:'Cách đã xác minh',required:true}});if(!r)return;
      await busyBtn(b,async()=>{const {data,error}=await sb.functions.invoke('admin-users',{body:{action:'reset_password',request_id:b.dataset.reset,note:r.reason}});
        if(error){let m='Không cấp được mật khẩu tạm.';try{const j=await error.context.json();if(j.error==='forbidden')m='Bạn không có quyền (cần MFA nếu đã bật).';else if(j.detail)m=friendly({message:j.detail});}catch(_){}throw new Error(m);}
        const d=info('Mật khẩu tạm',`<p>Tên đăng nhập: <b>${h(b.dataset.n)}</b></p><p class="secret"><code id="tmp">${h(data.temporary_password)}</code> <button class="ghost sm" data-copy>Sao chép</button></p><p class="warn">Đưa trực tiếp cho học sinh, dặn đổi mật khẩu ngay trong mục Hồ sơ. Không gửi qua nhóm chat chung. Mật khẩu này sẽ không hiển thị lại.</p>`);
        d.querySelector('[data-copy]').onclick=()=>navigator.clipboard?.writeText(data.temporary_password).then(()=>toast('Đã sao chép.','ok'));d.addEventListener('close',()=>adminRecovery(),{once:true});});});
    $$('[data-rej]').forEach(b=>b.onclick=async()=>{const r=await ask({title:'Từ chối yêu cầu',confirm:'TỪ CHỐI',danger:true,reason:{label:'Lý do',required:true}});if(!r)return;await busyBtn(b,async()=>{await rpc('admin_handle_recovery',{p_id:b.dataset.rej,p_status:'rejected',p_note:r.reason});adminRecovery();});});
  }catch(e){fail(e,adminRecovery);}}

  const auditState={page:0,action:''};
  const ACTIONS={'teacher.approve':'Duyệt giáo viên','teacher.reject':'Từ chối giáo viên','teacher.request_info':'Yêu cầu bổ sung','teacher.revoke':'Thu hồi giáo viên','account.lock':'Khóa tài khoản','account.unlock':'Mở khóa','class.transfer':'Chuyển chủ lớp','recovery.password_reset':'Cấp mật khẩu tạm','recovery.rejected':'Từ chối khôi phục','recovery.closed':'Đóng yêu cầu khôi phục','recovery.verified_reset':'Xử lý khôi phục'};
  async function adminAudit(){loading();try{const s=auditState;const d=await rpc('admin_list_audit',{p_limit:50,p_offset:s.page*50,p_action:s.action||null});
    main().innerHTML=`<header class="ph"><h1>Nhật ký hệ thống</h1><p>Ghi lại mọi thao tác quản trị. Nhật ký không thể sửa hay xóa từ giao diện/API.</p></header>
      <div class="filters"><select id="af" aria-label="Lọc thao tác"><option value="">Mọi thao tác</option>${['teacher','account','class','recovery'].map(k=>`<option value="${k}" ${s.action===k?'selected':''}>${{teacher:'Giáo viên',account:'Khóa/mở khóa',class:'Lớp học',recovery:'Khôi phục mật khẩu'}[k]}</option>`).join('')}</select></div>
      <section class="panel">${d.rows.length?`<div class="tw"><table><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Thao tác</th><th>Đối tượng</th><th>Thay đổi</th><th>Lý do</th></tr></thead><tbody>${d.rows.map(r=>`<tr><td>${dt(r.created_at)}</td><td>${h(r.actor_name)}</td><td>${h(ACTIONS[r.action]||r.action)}</td><td><small>${h(r.target_type)} · ${h(String(r.target_id||'').slice(0,8))}</small></td><td><small>${h(JSON.stringify(r.before_state||{}))} → ${h(JSON.stringify(r.after_state||{}))}</small></td><td>${h(r.reason||'')}</td></tr>`).join('')}</tbody></table></div>
      <div class="row between pager"><button class="ghost sm" data-prev ${s.page?'':'disabled'}>← Trước</button><span>${d.total} mục</span><button class="ghost sm" data-next ${(s.page+1)*50<d.total?'':'disabled'}>Sau →</button></div>`:empty('Chưa có mục nhật ký.')}</section>`;
    $('#af').onchange=ev=>{s.action=ev.target.value;s.page=0;adminAudit();};$('[data-prev]')?.addEventListener('click',()=>{s.page--;adminAudit();});$('[data-next]')?.addEventListener('click',()=>{s.page++;adminAudit();});
  }catch(e){fail(e,adminAudit);}}

  /* ---------- MFA ---------- */
  async function mfaChallenge(){$('#nav').innerHTML='';const {data}=await sb.auth.mfa.listFactors();const f=(data?.totp||[]).find(x=>x.status==='verified');
    main().innerHTML=`<section class="gate"><div class="gate-gear">⚙</div><h1>Xác thực hai lớp</h1><p>Nhập mã 6 số trong ứng dụng xác thực (Google Authenticator, Microsoft Authenticator…).</p><form id="mf" class="stack narrow"><input id="mc" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" required aria-label="Mã xác thực"><p class="err" role="alert"></p><button class="primary">XÁC NHẬN</button></form><div class="row center">${logoutBtn()}</div></section>`;wireLogout();
    $('#mf').onsubmit=async ev=>{ev.preventDefault();const {error}=await sb.auth.mfa.challengeAndVerify({factorId:f.id,code:$('#mc').value.trim()});if(error){$('#mf .err').textContent='Mã chưa đúng hoặc đã hết hạn.';return;}location.reload();};}
  async function security(){loading();try{const {data,error}=await sb.auth.mfa.listFactors();if(error)throw error;const fs=(data.all||data.totp||[]).filter(f=>f.factor_type==='totp');const verified=fs.filter(f=>f.status==='verified');
    main().innerHTML=`<header class="ph"><h1>Bảo mật tài khoản</h1><p>Xác thực hai lớp (TOTP) giúp tài khoản ${me.role==='admin'?'quản trị':'giáo viên'} an toàn hơn. ${me.role==='admin'?'<b>Khi đã bật, mọi thao tác quản trị đều yêu cầu đăng nhập kèm mã (máy chủ kiểm tra mức xác thực aal2).</b>':''}</p></header>
      <section class="panel">${verified.length?`<p class="okline">✓ Đã bật xác thực hai lớp (${verified.length} thiết bị).</p><ul class="plain">${verified.map(f=>`<li>${h(f.friendly_name||'Ứng dụng xác thực')} · thêm ngày ${day(f.created_at)}</li>`).join('')}</ul>`:`<p>Chưa bật xác thực hai lớp.</p><button class="primary" data-enroll>BẬT XÁC THỰC HAI LỚP</button>`}<div id="enroll"></div></section>`;
    $('[data-enroll]')?.addEventListener('click',async ev=>{for(const f of fs.filter(x=>x.status!=='verified'))await sb.auth.mfa.unenroll({factorId:f.id});
      const {data:en,error:er}=await sb.auth.mfa.enroll({factorType:'totp',friendlyName:'PDK '+new Date().toISOString().slice(0,10)});if(er){toast(friendly(er),'bad');return;}ev.target.remove();
      $('#enroll').innerHTML=`<div class="mfa"><img alt="Mã QR để quét bằng ứng dụng xác thực" src="${h(en.totp.qr_code)}" width="180" height="180"><div><p>1. Quét mã QR bằng ứng dụng xác thực.<br>Hoặc nhập khóa: <code>${h(en.totp.secret)}</code></p><form id="vf" class="stack"><label for="vc">2. Nhập mã 6 số đang hiển thị</label><input id="vc" inputmode="numeric" maxlength="6" required><p class="err" role="alert"></p><button class="primary">KÍCH HOẠT</button></form></div></div>`;
      $('#vf').onsubmit=async e2=>{e2.preventDefault();const {error:ve}=await sb.auth.mfa.challengeAndVerify({factorId:en.id,code:$('#vc').value.trim()});if(ve){$('#vf .err').textContent='Mã chưa đúng. Thử lại với mã mới.';return;}toast('Đã bật xác thực hai lớp.','ok');security();};});
  }catch(e){fail({message:friendly(e)},security);}}

  /* ================= TEACHER ================= */
  async function loadDash(){dash=await rpc('teacher_dashboard');return dash;}
  async function teacherOverview(){loading();try{const d=await loadDash(),t=d.totals||{};
    main().innerHTML=`<header class="ph"><h1>Xin chào, ${h(me.display_name)}</h1><p>${h(me.school||'')} · Tổng quan các lớp của bạn.</p></header>
      <div class="kpis">${card(d.classes.length,'Lớp')}${card(t.students||0,'Học sinh')}${card(t.items||0,'Lượt câu đã làm')}${card(pct(t.first_try||0,t.items||0),'Đúng ngay lần đầu','đã xác minh')}${card(t.assignments_active||0,'Nhiệm vụ đang mở')}${card(pct(t.results_completed||0,t.results_expected||0),'Tỉ lệ hoàn thành nhiệm vụ',`${t.results_completed||0}/${t.results_expected||0}`)}</div>
      <section class="panel"><div class="row between"><h2>Lớp của bạn</h2><a class="primary sm" href="#/classes">+ Tạo lớp</a></div>${classCards(d.classes)}</section>`;}catch(e){fail(e,teacherOverview);}}
  const classCards=list=>list.length?`<div class="cards">${list.map(c=>`<a class="ccard ${c.status}" href="#/class/${c.id}/students"><b>${h(c.name)}</b><small>${h(c.school_year||'')}${c.status==='archived'?' · Lưu trữ':''}</small><span>${c.students} học sinh · ${c.active_assignments} nhiệm vụ mở</span><code>${c.code?.enabled?h(c.code.code):'Mã đang tắt'}</code></a>`).join('')}</div>`:empty('Chưa có lớp nào.','Tạo lớp đầu tiên rồi gửi mã lớp cho học sinh.');
  async function teacherClasses(){loading();try{const d=await loadDash();
    main().innerHTML=`<header class="ph"><h1>Lớp học</h1><p>Mỗi lớp có mã 8 ký tự để học sinh tự tham gia, hoặc bạn mời theo đúng tên đăng nhập.</p></header>
      <section class="panel"><h2>Tạo lớp mới</h2><form id="cf" class="grid3"><label>Tên lớp *<input id="cn" required maxlength="80" placeholder="VD: 9A"></label><label>Năm học<input id="cy" maxlength="20" placeholder="2026-2027"></label><label>Mô tả<input id="cd" maxlength="300"></label><button class="primary">TẠO LỚP</button></form></section>
      <section class="panel"><h2>Danh sách lớp (${d.classes.length})</h2>${classCards(d.classes)}</section>`;
    $('#cf').onsubmit=async ev=>{ev.preventDefault();const b=ev.submitter||$('#cf button');await busyBtn(b,async()=>{const id=await rpc('teacher_create_class',{p_name:$('#cn').value.trim(),p_school_year:$('#cy').value.trim()||null,p_description:$('#cd').value.trim()||null});toast('Đã tạo lớp.','ok');location.hash='#/class/'+id+'/settings';});};
  }catch(e){fail(e,teacherClasses);}}

  async function classPage(id,tab){loading();try{if(!dash||!dash.classes.some(c=>c.id===id))await loadDash();const c=dash.classes.find(x=>x.id===id);if(!c){main().innerHTML=empty('Không tìm thấy lớp.');return;}
    const tabs=[['students','Học sinh'],['invites','Mời học sinh'],['assignments','Nhiệm vụ'],['stats','Thống kê'],['export','Xuất dữ liệu'],['settings','Cài đặt & mã lớp']];
    main().innerHTML=`<header class="ph"><a class="back" href="#/classes">← Lớp học</a><h1>${h(c.name)}</h1><p>${h(c.school_year||'')} · ${c.students} học sinh · Mã lớp: <code class="big">${c.code?.enabled?h(c.code.code):'đang tắt'}</code>${c.code?.enabled?` <button class="ghost sm" data-copycode>Sao chép</button>`:''}</p></header>
      <nav class="tabs" role="tablist">${tabs.map(([k,l])=>`<a role="tab" href="#/class/${id}/${k}" aria-selected="${tab===k}" class="${tab===k?'active':''}">${l}</a>`).join('')}</nav><div id="cb"><div class="db-loading"><span class="spin"></span> Đang tải…</div></div>`;
    $('[data-copycode]')?.addEventListener('click',()=>navigator.clipboard?.writeText(c.code.code).then(()=>toast('Đã sao chép mã lớp.','ok')));
    const T={students:cStudents,invites:cInvites,assignments:cAssignments,stats:cStats,export:cExport,settings:cSettings};await (T[tab]||cStudents)($('#cb'),c);
  }catch(e){fail(e,()=>classPage(id,tab));}}

  async function cStudents(el,c){const s=await rpc('teacher_class_stats',{p_class:c.id});const ps=s.per_student||[];
    el.innerHTML=ps.length?`<div class="tw"><table><thead><tr><th>Học sinh</th><th>Lượt câu</th><th>Đúng ngay</th><th>Sửa lỗi</th><th>Gợi ý</th><th>5 nhóm kỹ năng (đúng ngay/làm)</th><th>Hoạt động gần nhất</th><th></th></tr></thead><tbody>${ps.map(p=>`<tr><td><b>${h(p.name)}</b><small>@${h(p.username)}</small></td><td>${p.items}</td><td>${pct(p.first_try,p.items)}</td><td>${p.after_retry}</td><td>${p.hints}</td>
      <td><div class="mini">${SKILLS.map(k=>{const v=(p.skills||{})[k.id];return `<span title="${h(k.name)}: ${v?v.first_try+'/'+v.items:'chưa làm'}" style="--c:${k.color}"><i style="height:${v&&v.items?Math.max(8,Math.round(v.first_try/v.items*100)):0}%"></i></span>`;}).join('')}</div></td><td>${p.last_at?dt(p.last_at):'—'}</td>
      <td class="acts"><button class="ghost sm" data-rec="${p.student_id}" data-n="${h(p.username)}">Yêu cầu cấp lại MK</button><button class="danger sm" data-rm="${p.student_id}" data-n="${h(p.name)}">Xóa khỏi lớp</button></td></tr>`).join('')}</tbody></table></div><p class="muted">“Đúng ngay” chỉ tính câu máy chủ đã xác minh đáp án. Rê chuột lên cột kỹ năng để xem chi tiết.</p>`:empty('Lớp chưa có học sinh.','Gửi mã lớp hoặc mời theo tên đăng nhập.');
    $$('[data-rm]',el).forEach(b=>b.onclick=async()=>{const r=await ask({title:'Xóa học sinh khỏi lớp',body:`Xóa <b>${b.dataset.n}</b> khỏi lớp? Tài khoản và kết quả đã nộp của học sinh vẫn được giữ.`,confirm:'XÓA KHỎI LỚP',danger:true});if(!r)return;
      await busyBtn(b,async()=>{const {error}=await sb.from('class_members').delete().eq('class_id',c.id).eq('student_id',b.dataset.rm);if(error)throw new Error(friendly(error));toast('Đã xóa khỏi lớp.','ok');dash=null;classPage(c.id,'students');});});
    $$('[data-rec]',el).forEach(b=>b.onclick=async()=>{const r=await ask({title:'Gửi yêu cầu cấp lại mật khẩu',body:`Gửi yêu cầu tới quản trị viên để cấp mật khẩu tạm cho <b>@${b.dataset.n}</b>. Bạn xác nhận đã gặp và xác minh học sinh?`,confirm:'GỬI YÊU CẦU',reason:{label:'Ghi chú cho quản trị viên',required:true}});if(!r)return;
      await busyBtn(b,async()=>{await rpc('teacher_request_recovery',{p_student:b.dataset.rec,p_note:r.reason});toast('Đã gửi yêu cầu tới quản trị viên.','ok');});});}

  async function cInvites(el,c){const list=await rpc('teacher_list_invitations',{p_class:c.id});
    const S={pending:'Đang chờ',accepted:'Đã nhận',declined:'Từ chối',cancelled:'Đã hủy'};
    el.innerHTML=`<section class="panel"><h2>Mời theo tên đăng nhập</h2><p class="muted">Nhập <b>chính xác</b> tên đăng nhập học sinh cung cấp. Hệ thống không cho tìm kiếm/duyệt danh sách học sinh để bảo vệ quyền riêng tư.</p><form id="if" class="row"><input id="iu" required maxlength="24" autocapitalize="none" placeholder="vd: an_9a" aria-label="Tên đăng nhập"><button class="primary">GỬI LỜI MỜI</button></form><p class="err" role="alert" id="ie"></p></section>
      <section class="panel"><h2>Lời mời đã gửi</h2>${list.length?`<div class="tw"><table><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Gửi</th><th>Phản hồi</th><th></th></tr></thead><tbody>${list.map(i=>`<tr><td><b>@${h(i.username)}</b><small>${h(i.display_name)}</small></td><td>${h(S[i.status]||i.status)}</td><td>${dt(i.created_at)}</td><td>${dt(i.responded_at)}</td><td class="acts">${i.status==='pending'?`<button class="ghost sm" data-cancel="${i.id}">Hủy</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:empty('Chưa gửi lời mời nào.')}</section>`;
    $('#if').onsubmit=async ev=>{ev.preventDefault();const b=$('#if button');$('#ie').textContent='';await busyBtn(b,async()=>{const r=await rpc('teacher_invite_student',{p_class:c.id,p_username:$('#iu').value.trim().toLowerCase()});
      const M={invited:['Đã gửi lời mời.','ok'],not_found:['Không có học sinh nào với tên đăng nhập này (hoặc tài khoản không hoạt động).','bad'],already_member:['Học sinh đã ở trong lớp.',''],already_invited:['Đã có lời mời đang chờ.','']}[r]||['Đã xử lý.',''];
      if(M[1]==='bad')$('#ie').textContent=M[0];else{toast(M[0],M[1]);cInvites(el,c);}});};
    $$('[data-cancel]',el).forEach(b=>b.onclick=()=>busyBtn(b,async()=>{await rpc('teacher_cancel_invitation',{p_invitation:b.dataset.cancel});cInvites(el,c);}));}

  async function cAssignments(el,c){const s=await rpc('teacher_class_stats',{p_class:c.id});const list=s.assignments||[];
    const SA={active:'Đang mở',closed:'Đã đóng',archived:'Lưu trữ'};
    el.innerHTML=`<section class="panel"><h2>Giao nhiệm vụ mới</h2><form id="af" class="stack">
        <div class="grid3"><label>Tiêu đề *<input id="at" required maxlength="120" placeholder="VD: Ôn góc đặc biệt"></label><label>Số câu (1–30) *<input id="an" type="number" min="1" max="30" value="5" required></label><label>Mục tiêu đúng ngay (%)<input id="ag" type="number" min="0" max="100" value="70"></label></div>
        <fieldset><legend>Nhóm kỹ năng *</legend><div class="chips">${SKILLS.map(k=>`<label class="chip" style="--c:${k.color}"><input type="checkbox" name="sk" value="${k.id}" ${k.id===1?'checked':''}><span>${k.id}. ${h(k.short)}</span></label>`).join('')}</div></fieldset>
        <div class="grid3"><label>Bắt đầu<input id="as" type="datetime-local" value="${isoLocal(new Date())}"></label><label>Hạn nộp<input id="ad" type="datetime-local"></label><label>Mục tiêu học tập<input id="ao" maxlength="300"></label></div>
        <label>Hướng dẫn cho học sinh<textarea id="ai" rows="2" maxlength="1000"></textarea></label><p class="muted">Máy chủ chọn ngẫu nhiên câu hỏi đã kiểm định theo nhóm kỹ năng và chốt lại danh sách câu (không đổi khi ngân hàng cập nhật).</p><div class="row end"><button class="primary">GIAO NHIỆM VỤ</button></div></form></section>
      <section class="panel"><h2>Nhiệm vụ của lớp (${list.length})</h2>${list.length?`<div class="tw"><table><thead><tr><th>Nhiệm vụ</th><th>Hạn</th><th>Đã bắt đầu</th><th>Hoàn thành</th><th>Đúng hạn</th><th>Đạt mục tiêu</th><th>Trạng thái</th><th></th></tr></thead><tbody>${list.map(a=>`<tr><td><b>${h(a.title)}</b><small>${a.total} câu · nhóm ${(a.skills||[]).join(', ')} · mục tiêu ${Math.round(a.goal*100)}%</small></td><td>${a.due_at?dt(a.due_at):'—'}</td><td>${a.started}/${s.students}</td><td><b>${a.completed}/${s.students}</b></td><td>${a.on_time}</td><td>${a.goal_met}</td><td>${h(SA[a.status]||a.status)}</td>
        <td class="acts"><button class="ghost sm" data-res="${a.id}" data-n="${h(a.title)}">Kết quả</button><button class="ghost sm" data-edit="${a.id}">Sửa</button></td></tr>`).join('')}</tbody></table></div>`:empty('Chưa có nhiệm vụ.')}</section>`;
    $('#af').onsubmit=async ev=>{ev.preventDefault();const sk=$$('input[name=sk]:checked',el).map(i=>+i.value);if(!sk.length)return toast('Chọn ít nhất một nhóm kỹ năng.','bad');
      const due=$('#ad').value?new Date($('#ad').value).toISOString():null,st=$('#as').value?new Date($('#as').value).toISOString():null;
      if(due&&st&&new Date(due)<=new Date(st))return toast('Hạn nộp phải sau thời điểm bắt đầu.','bad');
      await busyBtn($('#af button.primary'),async()=>{await rpc('teacher_create_assignment',{p_class:c.id,p_title:$('#at').value.trim(),p_skills:sk,p_map:null,p_count:+$('#an').value,p_starts_at:st,p_due_at:due,p_goal:Math.min(1,Math.max(0,(+$('#ag').value||0)/100)),p_objective:$('#ao').value.trim()||null,p_instructions:$('#ai').value.trim()||null});toast('Đã giao nhiệm vụ. Học sinh trong lớp nhận được thông báo.','ok');cAssignments(el,c);});};
    $$('[data-res]',el).forEach(b=>b.onclick=()=>busyBtn(b,async()=>{const r=await rpc('teacher_assignment_results',{p_assignment:b.dataset.res});const S={completed:'Hoàn thành',in_progress:'Đang làm',not_started:'Chưa bắt đầu'};
      info('Kết quả: '+b.dataset.n,r.length?`<div class="tw"><table><thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Đúng</th><th>Đúng ngay</th><th>Sửa lỗi</th><th>Gợi ý</th><th>Hoàn thành lúc</th><th>Đúng hạn</th></tr></thead><tbody>${r.map(x=>{const q=x.result||{};return `<tr><td>${h(x.name)}<small>@${h(x.username)}</small></td><td><span class="pill s-${x.status}">${S[x.status]}</span></td><td>${q.solved??0}/${q.total??'—'}</td><td>${q.first_try??0}</td><td>${q.after_retry??0}</td><td>${q.hints_used??0}</td><td>${dt(q.completed_at)}</td><td>${q.completed_at?(q.on_time?'✓':'Trễ'):'—'}</td></tr>`;}).join('')}</tbody></table></div>`:empty('Lớp chưa có học sinh.'));}));
    $$('[data-edit]',el).forEach(b=>b.onclick=async()=>{const a=list.find(x=>x.id===b.dataset.edit);
      const r=await ask({title:'Sửa nhiệm vụ',confirm:'LƯU',html:`<label>Tiêu đề<input data-field="title" value="${h(a.title)}" maxlength="120" required></label><label>Hạn nộp<input data-field="due" type="datetime-local" value="${isoLocal(a.due_at)}"></label><label>Mục tiêu đúng ngay (%)<input data-field="goal" type="number" min="0" max="100" value="${Math.round(a.goal*100)}"></label><label>Trạng thái<select data-field="status">${Object.entries(SA).map(([k,v])=>`<option value="${k}" ${a.status===k?'selected':''}>${v}</option>`).join('')}</select></label><label>Hướng dẫn<textarea data-field="instr" rows="2" maxlength="1000"></textarea></label><p class="muted">Danh sách câu hỏi đã chốt không thay đổi.</p>`});if(!r)return;
      await busyBtn(b,async()=>{await rpc('teacher_update_assignment',{p_assignment:a.id,p_title:r.title.trim()||a.title,p_due_at:r.due?new Date(r.due).toISOString():null,p_goal:Math.min(1,Math.max(0,(+r.goal||0)/100)),p_instructions:r.instr.trim()||null,p_status:r.status});toast('Đã lưu.','ok');cAssignments(el,c);});});}

  const statF={};
  async function cStats(el,c){const f=statF[c.id]||(statF[c.id]={from:'',to:'',skill:'',assignment:''});
    const s=await rpc('teacher_class_stats',{p_class:c.id,p_from:f.from?new Date(f.from).toISOString():null,p_to:f.to?new Date(new Date(f.to).getTime()+864e5).toISOString():null,p_assignment:f.assignment||null,p_skill:f.skill?+f.skill:null});
    const asg=(await rpc('teacher_class_stats',{p_class:c.id})).assignments||[];
    el.innerHTML=`<form class="filters" id="sf"><label>Từ ngày<input type="date" id="f1" value="${h(f.from)}"></label><label>Đến ngày<input type="date" id="f2" value="${h(f.to)}"></label><label>Nhóm kỹ năng<select id="f3"><option value="">Tất cả</option>${SKILLS.map(k=>`<option value="${k.id}" ${f.skill==k.id?'selected':''}>${k.id}. ${h(k.short)}</option>`).join('')}</select></label><label>Nhiệm vụ<select id="f4"><option value="">Tất cả</option>${asg.map(a=>`<option value="${a.id}" ${f.assignment===a.id?'selected':''}>${h(a.title)}</option>`).join('')}</select></label><button class="primary sm">Áp dụng</button></form>
      ${s.items?`<div class="kpis">${card(s.students,'Học sinh trong lớp')}${card(s.items,'Lượt câu')}${card(pct(s.first_try,s.items),'Đúng ngay lần đầu',`${s.first_try} câu`)}${card(s.after_retry,'Đúng sau khi sửa lỗi')}${card(pct(s.solved,s.tries),'Độ chính xác theo lượt trả lời',`${s.solved}/${s.tries}`)}${card(pct(s.hint_items,s.items),'Câu có dùng gợi ý',`${s.hints} lần gợi ý`)}</div>
      <div class="two"><section class="panel"><h2>Năm nhóm kỹ năng · tỉ lệ đúng ngay</h2><div class="bars">${SKILLS.map(k=>{const x=(s.skills||[]).find(y=>+y.skill===k.id);const r=x&&x.items?Math.round(x.first_try/x.items*100):0;return `<div class="bar" style="--c:${k.color}"><span class="bl">${k.id}. ${h(k.short)}</span><span class="bt"><i style="width:${r}%"></i></span><b>${x?r+'%':'—'}</b><small>${x?`${x.first_try}/${x.items}`:'chưa có'}</small></div>`;}).join('')}</div></section>
      <section class="panel"><h2>Theo tuần</h2>${(s.weekly||[]).length?bars(s.weekly,r=>'Tuần '+day(r.week),r=>r.items):empty('—')}</section></div>
      <section class="panel"><h2>Câu hỏi nhiều lỗi nhất</h2>${(s.hard||[]).length?`<div class="tw"><table><thead><tr><th>Mã</th><th>Câu hỏi</th><th>Nhóm</th><th>Lượt làm</th><th>Lần sai</th><th>Số HS</th></tr></thead><tbody>${s.hard.map(q=>`<tr><td><code>${h(q.question_id)}</code></td><td>${h(q.prompt)}</td><td>${q.skill}</td><td>${q.items}</td><td>${q.wrong}</td><td>${q.students}</td></tr>`).join('')}</tbody></table></div>`:empty('Chưa có câu nào bị làm sai.')}</section>`:empty('Chưa có dữ liệu trong khoảng lọc.','Số liệu chỉ xuất hiện khi học sinh đã đăng nhập và đồng bộ kết quả.')}`;
    $('#sf').onsubmit=ev=>{ev.preventDefault();Object.assign(f,{from:$('#f1').value,to:$('#f2').value,skill:$('#f3').value,assignment:$('#f4').value});cStats(el,c);};}

  function cExport(el,c){
    el.innerHTML=`<section class="panel"><h2>Xuất dữ liệu học tập</h2><form id="xf" class="stack"><div class="grid3"><label>Từ ngày<input type="date" id="x1"></label><label>Đến ngày<input type="date" id="x2"></label><label class="checkline"><input type="checkbox" id="x3"> Ẩn danh (mã học sinh giả, không có tên)</label></div>
      <div class="row"><button class="primary" data-fmt="xlsx">Tải Excel (.xlsx)</button><button class="ghost" data-fmt="csv">Tải CSV (UTF-8)</button></div></form>
      <p class="muted">Mỗi dòng là một câu hỏi trong một phiên. Cột “Đúng ngay”, “Đúng sau sửa lỗi”, “Đã giải” chỉ tính đáp án đã được máy chủ xác minh. Tệp CSV có BOM để Excel hiển thị đúng tiếng Việt và được chống chèn công thức. Hãy bảo quản tệp như hồ sơ học sinh.</p></section>`;
    $$('[data-fmt]',el).forEach(b=>b.onclick=ev=>{ev.preventDefault();busyBtn(b,async()=>{const anon=$('#x3').checked,from=$('#x1').value,to=$('#x2').value;
      const rows=await rpc('teacher_export_rows',{p_class:c.id,p_from:from?new Date(from).toISOString():null,p_to:to?new Date(new Date(to).getTime()+864e5).toISOString():null,p_anonymous:anon});
      if(!rows.length)return toast('Không có dữ liệu trong khoảng đã chọn.','bad');
      const head=[anon?'Mã học sinh ẩn danh':'Tên đăng nhập',...(anon?[]:['Họ tên']),'Lớp','Mã phiên','Thời gian','Chế độ','Khu vực','Nhóm kỹ năng','Tên nhóm kỹ năng','Mã câu hỏi','Nhiệm vụ','Số lần thử','Số lần sai','Đúng ngay lần đầu','Đúng sau sửa lỗi','Đã giải (xác minh)','Số lần gợi ý','Mức gợi ý cao nhất','Đã xem lời giải','Thời gian (giây)'];
      const data=rows.map(r=>[r.student,...(anon?[]:[r.name]),r.class,r.session,r.date,MODES[r.mode]||r.mode,r.map??'',r.skill,SKILLS[r.skill-1]?.name||'',r.question,r.assignment?'Có':'',r.tries,r.wrong,r.first_try?1:0,r.after_retry?1:0,r.solved?1:0,r.hints,r.max_hint,r.solution?1:0,r.seconds]);
      const base=`phao-dai-co-khi_${c.name.replace(/[^\p{L}\p{N}]+/gu,'-')}_${new Date().toISOString().slice(0,10)}${anon?'_an-danh':''}`;
      const blob=b.dataset.fmt==='csv'?new Blob([PDKExport.csv(head,data)],{type:'text/csv;charset=utf-8'}):PDKExport.xlsx('Ket qua',head,data);
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=base+'.'+b.dataset.fmt;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);toast(`Đã xuất ${rows.length} dòng.`,'ok');});});}

  function cSettings(el,c){const code=c.code||{};
    el.innerHTML=`<div class="two"><section class="panel"><h2>Thông tin lớp</h2><form id="ef" class="stack"><label>Tên lớp<input id="en" value="${h(c.name)}" required maxlength="80"></label><label>Năm học<input id="ey" value="${h(c.school_year||'')}" maxlength="20"></label><label>Mô tả<textarea id="ed" rows="2" maxlength="300">${h(c.description||'')}</textarea></label>
        <label>Trạng thái<select id="es"><option value="active" ${c.status==='active'?'selected':''}>Hoạt động</option><option value="archived" ${c.status==='archived'?'selected':''}>Lưu trữ (ẩn khỏi học sinh tham gia mới)</option></select></label>
        <label class="checkline"><input type="checkbox" id="el" ${c.leaderboard_enabled?'checked':''}> Bật bảng xếp hạng trong lớp (chỉ biệt danh, học sinh có thể tự ẩn)</label><div class="row end"><button class="primary">LƯU</button></div></form></section>
      <section class="panel"><h2>Mã lớp</h2><p class="codebox"><code class="huge">${code.enabled?h(code.code):'— TẮT —'}</code></p><p class="muted">${code.expires_at?'Hết hạn: '+dt(code.expires_at):'Không đặt hạn.'} Học sinh nhập mã trong “Trung tâm học sinh → Lớp học”.</p>
        <div class="row wrap"><button class="primary sm" data-code="regenerate">Tạo mã mới</button>${code.enabled?'<button class="ghost sm" data-code="disable">Tắt mã</button>':'<button class="ghost sm" data-code="enable">Bật lại mã</button>'}</div><label>Hạn dùng mã (tùy chọn, áp dụng khi tạo/bật lại)<input type="datetime-local" id="cx"></label></section></div>`;
    $('#ef').onsubmit=async ev=>{ev.preventDefault();await busyBtn($('#ef button'),async()=>{await rpc('teacher_update_class',{p_class:c.id,p_name:$('#en').value.trim(),p_school_year:$('#ey').value.trim(),p_description:$('#ed').value.trim(),p_status:$('#es').value,p_leaderboard:$('#el').checked});toast('Đã lưu.','ok');dash=null;classPage(c.id,'settings');});};
    $$('[data-code]',el).forEach(b=>b.onclick=async()=>{if(b.dataset.code==='regenerate'&&!(await ask({title:'Tạo mã lớp mới',body:'Mã cũ sẽ ngừng hoạt động ngay. Học sinh đã trong lớp không bị ảnh hưởng.',confirm:'TẠO MÃ MỚI'})))return;
      await busyBtn(b,async()=>{await rpc('teacher_set_join_code',{p_class:c.id,p_action:b.dataset.code,p_expires_at:$('#cx').value?new Date($('#cx').value).toISOString():null});toast('Đã cập nhật mã lớp.','ok');dash=null;classPage(c.id,'settings');});});}

  document.addEventListener('DOMContentLoaded',()=>{init().catch(e=>{console.error(e);gate('Đã có lỗi',h(friendly(e)));});});
})();
