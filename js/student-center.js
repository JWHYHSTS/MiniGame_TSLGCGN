/* Pháo đài Cơ Khí Online — Student Center (inside the game):
   assignments · classes & invitations · notifications · class leaderboard · profile. */
(function(T){
  'use strict';
  const U=T.UI,C=()=>T.Cloud,e=s=>U.e(String(s??''));
  const fmt=d=>d?new Date(d).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}):'';
  const ago=d=>{if(!d)return '';const s=(Date.now()-new Date(d))/1000;if(s<60)return 'vừa xong';if(s<3600)return Math.floor(s/60)+' phút trước';if(s<86400)return Math.floor(s/3600)+' giờ trước';return Math.floor(s/86400)+' ngày trước';};
  const SK=()=>T.Learning.SKILLS;
  const TABS=[['assignments','Nhiệm vụ','flag'],['classes','Lớp học','grid'],['notifications','Thông báo','spark'],['leaderboard','Bảng xếp hạng','trophy'],['profile','Hồ sơ','user']];
  const loading='<div class="sc-loading"><span class="spinner" aria-hidden="true"></span> Đang tải dữ liệu từ máy chủ…</div>';
  const fail=err=>`<div class="sc-empty error" role="alert">${U.icon('close')}<p>${e(err?.message||'Không tải được dữ liệu.')}</p><button class="secondary small" data-retry>THỬ LẠI</button></div>`;
  const empty=(icon,t,sub='')=>`<div class="sc-empty">${U.icon(icon)}<p><b>${t}</b>${sub?`<br><span class="muted">${sub}</span>`:''}</p></div>`;

  const SC={
    open(app,tab='assignments'){
      if(!C()?.isStudent()){U.toast('Trung tâm học sinh cần đăng nhập tài khoản học sinh.');return;}
      app.closeGame();app.scenery.set('practice');app.audio.setScene?.('menu');app.view='student-center';this.app=app;this.tab=tab;
      const unread=C().unread;
      app.root.innerHTML=`<section class="sc"><header class="sc-head"><div><span class="eyebrow">PHÁO ĐÀI CƠ KHÍ ONLINE · HỌC SINH</span><h1>Trung tâm học sinh</h1><p>Xin chào <b>${e(C().profile.display_name)}</b> · @${e(C().profile.username)}</p></div><button class="text-button" data-home>${U.icon('back')}VỀ MENU</button></header>
        <nav class="tc-tabs sc-tabs" role="tablist">${TABS.map(([id,l,i])=>`<button role="tab" data-tab="${id}" aria-selected="${tab===id}" class="${tab===id?'active':''}">${U.icon(i)}${l}${id==='notifications'&&unread?` <b class="badge">${unread}</b>`:''}</button>`).join('')}</nav><div class="sc-body" aria-live="polite"></div></section>`;
      app.transition?.();
      app.root.querySelector('[data-home]').onclick=()=>app.menu();
      app.root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>this.open(app,b.dataset.tab));
      this.body=app.root.querySelector('.sc-body');this.load();
    },
    async load(){const el=this.body;el.innerHTML=loading;
      try{await this['tab_'+this.tab](el);}catch(err){el.innerHTML=fail(err);el.querySelector('[data-retry]').onclick=()=>this.load();}},

    async tab_assignments(el){
      const list=await C().rpc('my_assignments')||[];
      if(!list.length){el.innerHTML=empty('flag','Chưa có nhiệm vụ nào.','Khi thầy cô giao nhiệm vụ cho lớp của em, nhiệm vụ sẽ xuất hiện ở đây.');return;}
      const now=Date.now(),bankIds=new Set(this.app.bank.map(q=>q.id));
      const state=a=>{const r=a.result;if(r?.completed_at)return ['done',r.on_time?'Đã hoàn thành đúng hạn':'Đã hoàn thành (trễ hạn)'];if(a.status!=='active')return ['closed','Đã đóng'];if(a.due_at&&new Date(a.due_at)<now)return ['late','Quá hạn — vẫn có thể làm'];if(r?.attempted)return ['progress',`Đang làm · ${r.solved}/${r.total} câu`];return ['todo','Chưa bắt đầu'];};
      el.innerHTML=`<p class="muted small">Kết quả nhiệm vụ được máy chủ chấm lại từ đáp án em nộp. Mỗi câu chỉ tính khi đáp án cuối cùng đúng.</p><div class="sc-grid">${list.map(a=>{const [k,label]=state(a),r=a.result||{},total=a.question_ids.length,solved=r.solved||0,missing=a.question_ids.filter(id=>!bankIds.has(id)).length;
        return `<article class="sc-card asg ${k}"><header><span class="pill ${k}">${label}</span><h3>${e(a.title)}</h3><small>Lớp ${e(a.class)}${a.due_at?` · Hạn ${fmt(a.due_at)}`:' · Không đặt hạn'}</small></header>
          ${a.objective?`<p><b>Mục tiêu:</b> ${e(a.objective)}</p>`:''}${a.instructions?`<p class="muted">${e(a.instructions)}</p>`:''}
          <div class="chips">${(a.skills||[]).map(s=>{const x=SK()[s-1];return x?`<span class="chip-sm" style="--c:${x.color}">${s}. ${e(x.short)}</span>`:'';}).join('')}<span class="chip-sm">${total} câu</span><span class="chip-sm">Mục tiêu đúng ngay ≥ ${Math.round((a.goal_accuracy||0)*100)}%</span></div>
          <div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${solved}" aria-label="Tiến độ"><i style="width:${total?Math.round(solved/total*100):0}%"></i></div>
          <footer><span>${solved}/${total} câu đúng${r.first_try!=null?` · ${r.first_try} đúng ngay`:''}${r.goal_met?' · đạt mục tiêu':''}</span>${a.status==='active'&&!missing?`<button class="${k==='done'?'secondary':'primary'} small" data-start="${a.id}">${U.icon('play')}${k==='done'?'LUYỆN LẠI':k==='progress'?'LÀM TIẾP':'LÀM NHIỆM VỤ'}</button>`:''}${missing?'<small class="warn-text">Phiên bản game cũ: tải lại trang để làm nhiệm vụ này.</small>':''}</footer></article>`;}).join('')}</div>`;
      el.querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{const a=list.find(x=>x.id===b.dataset.start);this.app.startPractice({mode:'assignment',ids:a.question_ids.slice(),count:a.question_ids.length,assignmentId:a.id,skills:a.skills});});
    },

    async tab_classes(el){
      const d=await C().rpc('my_classes')||{};const classes=d.classes||[],inv=d.invitations||[];
      el.innerHTML=`<div class="tc-two"><section class="tc-panel"><h2>${U.icon('grid')}Vào lớp bằng mã</h2><form class="sc-join" novalidate><label for="jc">Mã lớp (8 ký tự do thầy cô cung cấp)</label><div class="row"><input id="jc" maxlength="8" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="VD: K7P2M9QX" required><button class="primary" type="submit">THAM GIA</button></div><p class="form-msg" role="alert"></p></form>
          ${inv.length?`<h2>${U.icon('spark')}Lời mời đang chờ</h2><ul class="sc-list">${inv.map(i=>`<li><div><b>${e(i.class)}</b><small>Thầy/cô ${e(i.teacher)} · ${ago(i.created_at)}</small></div><div class="row"><button class="primary small" data-acc="${i.id}">CHẤP NHẬN</button><button class="text-button" data-dec="${i.id}">TỪ CHỐI</button></div></li>`).join('')}</ul>`:''}</section>
        <section class="tc-panel"><h2>${U.icon('user')}Lớp của em (${classes.length})</h2>${classes.length?`<ul class="sc-list">${classes.map(c=>`<li><div><b>${e(c.name)}</b><small>${c.school_year?e(c.school_year)+' · ':''}Thầy/cô ${e(c.teacher)} · vào lớp ${fmt(c.joined_at)}</small></div><button class="text-button danger-text" data-leave="${c.id}" data-name="${e(c.name)}">RỜI LỚP</button></li>`).join('')}</ul>`:empty('grid','Em chưa ở lớp nào.','Nhập mã lớp hoặc chấp nhận lời mời của thầy cô.')}</section></div>`;
      const f=el.querySelector('.sc-join'),msg=f.querySelector('.form-msg');
      f.onsubmit=async ev=>{ev.preventDefault();const code=f.querySelector('#jc').value.trim().toUpperCase();msg.className='form-msg';
        if(!/^[A-Z0-9]{8}$/.test(code)){msg.textContent='Mã lớp gồm đúng 8 ký tự chữ và số.';msg.className='form-msg error';return;}
        try{const r=await C().rpc('join_class_with_code',{p_code:code});
          if(r.result==='joined'){U.toast('Đã vào lớp '+r.class);this.load();}else if(r.result==='already_member'){msg.textContent='Em đã ở trong lớp '+r.class+'.';}else{msg.textContent='Mã lớp không đúng, đã tắt hoặc đã hết hạn.';msg.className='form-msg error';}}
        catch(err){msg.textContent=err.message;msg.className='form-msg error';}};
      el.querySelectorAll('[data-acc],[data-dec]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await C().rpc('respond_invitation',{p_invitation:b.dataset.acc||b.dataset.dec,p_accept:!!b.dataset.acc});U.toast(b.dataset.acc?'Đã tham gia lớp.':'Đã từ chối lời mời.');this.load();}catch(err){U.toast(err.message);b.disabled=false;}});
      el.querySelectorAll('[data-leave]').forEach(b=>b.onclick=()=>{U.modal('Rời lớp?',`<p>Em sẽ rời lớp <b>${b.dataset.name}</b>. Thầy cô sẽ không giao được nhiệm vụ mới cho em trong lớp này. Kết quả đã nộp vẫn được giữ.</p><div class="dialog-actions"><button class="secondary" data-no>Ở LẠI</button><button class="primary" data-yes>RỜI LỚP</button></div>`);
        document.querySelector('[data-no]').onclick=()=>U.closeModal();document.querySelector('[data-yes]').onclick=async()=>{const {error}=await C().client.from('class_members').delete().eq('class_id',b.dataset.leave).eq('student_id',C().uid());U.closeModal();if(error)U.toast(C().friendly(error).message);else{U.toast('Đã rời lớp.');this.load();}};});
    },

    async tab_notifications(el){
      const list=await C().notifications();C().refreshUnread();
      if(!list.length){el.innerHTML=empty('spark','Chưa có thông báo.');return;}
      el.innerHTML=`<div class="sc-toolbar"><span>${list.filter(n=>!n.read_at).length} chưa đọc</span><button class="secondary small" data-all>ĐÁNH DẤU ĐÃ ĐỌC TẤT CẢ</button></div><ul class="sc-notes">${list.map(n=>`<li class="${n.read_at?'':'unread'}"><button data-n="${n.id}" data-link="${e(n.link||'')}"><i class="kind ${e(n.kind)}" aria-hidden="true"></i><div><b>${e(n.title)}</b>${n.body?`<span>${e(n.body)}</span>`:''}<small>${ago(n.created_at)}</small></div>${n.read_at?'':'<em>MỚI</em>'}</button></li>`).join('')}</ul>`;
      el.querySelector('[data-all]').onclick=async()=>{await C().rpcQuiet('mark_all_notifications_read');await C().refreshUnread();this.open(this.app,'notifications');};
      el.querySelectorAll('[data-n]').forEach(b=>b.onclick=async()=>{await C().markRead(+b.dataset.n);const tab=({'#assignments':'assignments','#classes':'classes','#profile':'profile'})[b.dataset.link];if(tab)this.open(this.app,tab);else if(b.dataset.link==='#achievements')this.app.achievements();else b.closest('li').classList.remove('unread');});
    },

    async tab_leaderboard(el){
      const d=await C().rpc('my_classes')||{};const classes=d.classes||[];
      if(!classes.length){el.innerHTML=empty('trophy','Em chưa ở lớp nào.','Bảng xếp hạng chỉ so sánh trong cùng một lớp.');return;}
      const pick=this.lbClass&&classes.some(c=>c.id===this.lbClass)?this.lbClass:classes[0].id;this.lbClass=pick;
      const lb=await C().rpc('class_leaderboard',{p_class:pick});
      el.innerHTML=`<div class="sc-toolbar"><label>Lớp <select id="lbc">${classes.map(c=>`<option value="${c.id}" ${c.id===pick?'selected':''}>${e(c.name)}</option>`).join('')}</select></label></div>
        ${!lb.enabled?empty('lock','Thầy cô chưa bật bảng xếp hạng cho lớp này.','Bảng xếp hạng mặc định tắt để bảo vệ học sinh.'):!lb.rows.length?empty('trophy','Chưa có dữ liệu.'):`<table class="sc-table"><caption class="sr-only">Bảng xếp hạng lớp</caption><thead><tr><th>#</th><th>Biệt danh</th><th>Điểm</th><th title="Đúng ngay lần đầu (đã xác minh)">Đúng ngay</th><th title="Đúng sau khi sửa lỗi">Sửa lỗi</th><th>Nhiệm vụ</th></tr></thead><tbody>${lb.rows.map((r,i)=>`<tr class="${r.me?'me':''}"><td>${i+1}</td><td>${e(r.nickname)}${r.me?' <em>(em)</em>':''}</td><td><b>${r.points}</b></td><td>${r.first_try}</td><td>${r.corrected}</td><td>${r.assignments_done}</td></tr>`).join('')}</tbody></table>`}
        <p class="muted small">Điểm = 3 × câu đúng ngay + 2 × câu đúng sau khi sửa lỗi + 5 × nhiệm vụ hoàn thành (chỉ tính câu máy chủ đã xác minh, không tính tốc độ). Muốn ẩn tên khỏi bảng, vào thẻ Hồ sơ.</p>`;
      el.querySelector('#lbc').onchange=ev=>{this.lbClass=ev.target.value;this.load();};
    },

    async tab_profile(el){
      const p=C().profile,L=this.app.learning?.profile();
      el.innerHTML=`<div class="tc-two"><section class="tc-panel"><h2>${U.icon('user')}Thông tin</h2><form class="sc-form" data-f="info" novalidate>
          <label for="pd">Họ và tên</label><input id="pd" value="${e(p.display_name)}" maxlength="80" required>
          <label for="pn">Biệt danh trên bảng xếp hạng</label><input id="pn" value="${e(p.nickname||'')}" minlength="2" maxlength="24" required>
          <label for="pc">Lớp</label><input id="pc" value="${e(p.self_class||'')}" maxlength="40">
          <label class="check"><input type="checkbox" id="po" ${p.leaderboard_opt_out?'checked':''}><span>Ẩn tôi khỏi bảng xếp hạng lớp</span></label>
          <p class="muted small">Tên đăng nhập: <b>${e(p.username)}</b> (không đổi được).</p><p class="form-msg" role="alert"></p><button class="primary" type="submit">LƯU THÔNG TIN</button></form></section>
        <section class="tc-panel"><h2>${U.icon('lock')}Đổi mật khẩu</h2><form class="sc-form" data-f="pw" novalidate><label for="p0">Mật khẩu hiện tại</label><input id="p0" type="password" autocomplete="current-password" required>
          <label for="p1">Mật khẩu mới</label><input id="p1" type="password" autocomplete="new-password" minlength="8" maxlength="72" required><label for="p2">Nhập lại mật khẩu mới</label><input id="p2" type="password" autocomplete="new-password" required>
          <p class="form-msg" role="alert"></p><button class="primary" type="submit">ĐỔI MẬT KHẨU</button></form>
          <h2>${U.icon('chart')}Năm nhóm kỹ năng</h2>${L?.items?`<ul class="sc-skills">${L.skills.map(s=>`<li style="--c:${s.color}"><b>${s.id}. ${e(s.name)}</b><span>${s.items?`${s.firstTry}/${s.items} đúng ngay`:'chưa luyện'}</span><div class="meter"><i style="width:${s.items?Math.round(s.firstTry/s.items*100):0}%"></i></div></li>`).join('')}</ul><button class="text-button" data-prof>${U.icon('chart')}Xem hồ sơ học tập đầy đủ</button>`:'<p class="muted">Chưa có dữ liệu luyện tập trên trình duyệt này.</p>'}</section></div>`;
      const f1=el.querySelector('[data-f=info]'),f2=el.querySelector('[data-f=pw]');
      const say=(f,t,bad)=>{const m=f.querySelector('.form-msg');m.textContent=t;m.className='form-msg '+(bad?'error':'ok');};
      f1.onsubmit=async ev=>{ev.preventDefault();const d=f1.querySelector('#pd').value.trim(),n=f1.querySelector('#pn').value.trim();
        if(d.length<2)return say(f1,'Họ tên cần ít nhất 2 ký tự.',1);if(n.length<2||n.length>24)return say(f1,'Biệt danh 2–24 ký tự.',1);
        try{await C().updateProfile({display_name:d,nickname:n,self_class:f1.querySelector('#pc').value.trim()||null,leaderboard_opt_out:f1.querySelector('#po').checked});say(f1,'Đã lưu.');}catch(err){say(f1,err.message,1);}};
      f2.onsubmit=async ev=>{ev.preventDefault();const a=f2.querySelector('#p1').value;
        if(a.length<8||!/[a-zA-Z]/.test(a)||!/\d/.test(a))return say(f2,'Mật khẩu mới cần ít nhất 8 ký tự, có cả chữ và số.',1);if(a!==f2.querySelector('#p2').value)return say(f2,'Hai mật khẩu mới chưa khớp.',1);
        try{await C().changePassword(f2.querySelector('#p0').value,a);f2.reset();say(f2,'Đã đổi mật khẩu.');}catch(err){say(f2,err.message,1);}};
      el.querySelector('[data-prof]')?.addEventListener('click',()=>this.app.profile());
    }
  };
  T.StudentCenter=SC;
})(Trig);
