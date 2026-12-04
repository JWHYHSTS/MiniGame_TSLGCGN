/* Pháo đài Cơ Khí Online — account portal (steampunk gate), status pages and account menu. */
(function(T){
  'use strict';
  const U=T.UI,C=()=>T.Cloud;
  const e=s=>U.e(String(s??''));
  let host=null;
  function overlay(html,cls=''){
    host?.remove();host=document.createElement('section');host.id='portal';host.className='portal '+cls;host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Cổng tài khoản Pháo đài Cơ Khí');
    host.innerHTML=`<div class="portal-bg" aria-hidden="true"><i class="pg1"></i><i class="pg2"></i><i class="pg3"></i><span class="portal-steam">${'<b></b>'.repeat(6)}</span></div><div class="portal-card">${html}</div>`;
    document.body.append(host);document.getElementById('loading')?.classList.add('done');document.body.classList.add('portal-open');
    setTimeout(()=>host?.querySelector('input:not([type=hidden]):not([tabindex="-1"]),button')?.focus(),60);return host;}
  function close(){host?.remove();host=null;document.body.classList.remove('portal-open');}
  const head=(sub)=>`<header class="portal-head"><div class="portal-gear" aria-hidden="true">${U.icon('settings')}</div><div><span class="eyebrow">TOÁN 9 · BÀI 11 · TỈ SỐ LƯỢNG GIÁC</span><h1>PHÁO ĐÀI CƠ KHÍ <span>ONLINE</span></h1>${sub?`<p>${sub}</p>`:''}</div></header>`;
  const pw=(id,label,ac='current-password')=>`<label for="${id}">${label}</label><div class="pw-field"><input id="${id}" name="${id}" type="password" autocomplete="${ac}" required minlength="${ac==='new-password'?8:1}" maxlength="72"><button type="button" class="pw-toggle" data-toggle="${id}" aria-label="Hiện mật khẩu" aria-pressed="false">${U.icon('eye')}</button></div>`;
  function wire(root){
    root.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>{const i=root.querySelector('#'+b.dataset.toggle);const show=i.type==='password';i.type=show?'text':'password';b.setAttribute('aria-pressed',String(show));b.setAttribute('aria-label',show?'Ẩn mật khẩu':'Hiện mật khẩu');});
    root.querySelectorAll('input').forEach(i=>i.addEventListener('keyup',ev=>{const w=root.querySelector(`[data-caps="${i.id}"]`);if(w&&ev.getModifierState)w.hidden=!ev.getModifierState('CapsLock');}));}
  async function busy(form,fn){const btn=form.querySelector('button[type=submit]'),msg=form.querySelector('.form-msg');msg.textContent='';msg.className='form-msg';btn.disabled=true;const old=btn.innerHTML;btn.innerHTML='<span class="spinner" aria-hidden="true"></span> ĐANG XỬ LÝ…';
    try{await fn(msg);}catch(err){msg.textContent=err.message||'Đã có lỗi xảy ra.';msg.className='form-msg error';}finally{btn.disabled=false;btn.innerHTML=old;}}
  const ok=(msg,t)=>{msg.textContent=t;msg.className='form-msg ok';};

  const Portal={
    /* main gate. Resolves when the visitor chooses guest mode; sign-in reloads the page. */
    show(opts={}){return new Promise(resolve=>{this.resolve=resolve;this.opts=opts;this.render(opts.tab||'student',opts.view||'login',opts.error);});},
    render(tab,view,error){
      const S=tab==='student';
      const forms={
        'student-login':`<form data-f="student-login" novalidate><label for="su">Tên đăng nhập</label><input id="su" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="20" placeholder="vd: an_9a">
          ${pw('sp','Mật khẩu')}<p class="caps" data-caps="sp" hidden>Đang bật Caps Lock</p><p class="form-msg" role="alert"></p>
          <button class="primary" type="submit">${U.icon('play')}VÀO PHÁO ĐÀI</button>
          <div class="portal-links"><button type="button" class="text-button" data-view="student-register">Chưa có tài khoản? <b>Đăng ký học sinh</b></button><button type="button" class="text-button" data-view="student-forgot">Quên mật khẩu?</button></div></form>`,
        'student-register':`<form data-f="student-register" novalidate><div class="two"><div><label for="rn">Họ và tên</label><input id="rn" autocomplete="name" required maxlength="60"></div><div><label for="rc">Lớp <small>(không bắt buộc)</small></label><input id="rc" maxlength="40" placeholder="vd: 9A"></div></div>
          <label for="ru">Tên đăng nhập</label><input id="ru" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="20" placeholder="3–20 ký tự: chữ thường không dấu, số, _"><p class="hint" id="ru-hint"></p>
          <div class="two"><div>${pw('rp','Mật khẩu','new-password')}</div><div>${pw('rp2','Nhập lại mật khẩu','new-password')}</div></div><p class="caps" data-caps="rp" hidden>Đang bật Caps Lock</p>
          <input class="hp" id="rw" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <label class="check"><input type="checkbox" id="rk" required><span>Em đã đọc: game chỉ lưu tên, tên đăng nhập, lớp và kết quả luyện tập để thầy cô theo dõi việc học. Không cần email.</span></label>
          <p class="form-msg" role="alert"></p><button class="primary" type="submit">${U.icon('check')}TẠO TÀI KHOẢN</button>
          <div class="portal-links"><button type="button" class="text-button" data-view="student-login">Đã có tài khoản? <b>Đăng nhập</b></button></div></form>`,
        'student-forgot':`<form data-f="student-forgot" novalidate><p>Tài khoản học sinh không dùng email. Hãy gửi yêu cầu, sau đó <b>gặp trực tiếp thầy cô</b> để được xác minh và cấp mật khẩu tạm.</p>
          <label for="fu">Tên đăng nhập</label><input id="fu" autocapitalize="none" required maxlength="20"><label for="fn">Lời nhắn cho thầy cô (họ tên, lớp)</label><textarea id="fn" required minlength="5" maxlength="300" rows="3"></textarea>
          <p class="form-msg" role="alert"></p><button class="primary" type="submit">${U.icon('flag')}GỬI YÊU CẦU</button><div class="portal-links"><button type="button" class="text-button" data-view="student-login">Quay lại đăng nhập</button></div></form>`,
        'teacher-login':`<form data-f="teacher-login" novalidate><label for="te">Email</label><input id="te" type="email" autocomplete="email" required maxlength="120">${pw('tp','Mật khẩu')}<p class="caps" data-caps="tp" hidden>Đang bật Caps Lock</p><p class="form-msg" role="alert"></p>
          <button class="primary" type="submit">${U.icon('teacher')}ĐĂNG NHẬP GIÁO VIÊN</button>
          <div class="portal-links"><button type="button" class="text-button" data-view="teacher-register">Chưa có tài khoản? <b>Đăng ký giáo viên</b></button><button type="button" class="text-button" data-view="teacher-forgot">Quên mật khẩu?</button></div></form>`,
        'teacher-register':`<form data-f="teacher-register" novalidate><div class="two"><div><label for="tn">Họ và tên</label><input id="tn" autocomplete="name" required maxlength="80"></div><div><label for="ts">Trường</label><input id="ts" autocomplete="organization" required maxlength="120"></div></div>
          <label for="tr">Email công việc</label><input id="tr" type="email" autocomplete="email" required maxlength="120">
          <div class="two"><div>${pw('tq','Mật khẩu','new-password')}</div><div>${pw('tq2','Nhập lại mật khẩu','new-password')}</div></div>
          <p class="muted small">Sau khi xác nhận email, tài khoản ở trạng thái <b>CHỜ DUYỆT</b>. Quản trị viên duyệt xong bạn mới tạo được lớp và xem dữ liệu học sinh.</p>
          <p class="form-msg" role="alert"></p><button class="primary" type="submit">${U.icon('check')}GỬI ĐĂNG KÝ</button><div class="portal-links"><button type="button" class="text-button" data-view="teacher-login">Đã có tài khoản? <b>Đăng nhập</b></button></div></form>`,
        'teacher-forgot':`<form data-f="teacher-forgot" novalidate><p>Nhập email đã đăng ký. Nếu email tồn tại, hệ thống gửi liên kết đặt lại mật khẩu.</p><label for="tf">Email</label><input id="tf" type="email" required maxlength="120"><p class="form-msg" role="alert"></p>
          <button class="primary" type="submit">${U.icon('flag')}GỬI LIÊN KẾT</button><div class="portal-links"><button type="button" class="text-button" data-view="teacher-login">Quay lại đăng nhập</button></div></form>`
      };
      const key=(S?'student-':'teacher-')+view;
      const root=overlay(`${head('Đăng nhập để lưu tiến trình lên đám mây, nhận nhiệm vụ từ thầy cô và tham gia lớp học.')}
        ${error?`<p class="portal-alert" role="alert">${e(error)}</p>`:''}
        <div class="portal-tabs" role="tablist"><button role="tab" data-tab="student" aria-selected="${S}" class="${S?'active':''}">${U.icon('user')}HỌC SINH</button><button role="tab" data-tab="teacher" aria-selected="${!S}" class="${S?'':'active'}">${U.icon('teacher')}GIÁO VIÊN</button></div>
        <div class="portal-form">${forms[key]||forms[(S?'student':'teacher')+'-login']}</div>
        <div class="portal-guest"><button class="secondary" data-guest>${U.icon('compass')}CHƠI NGAY KHÔNG CẦN TÀI KHOẢN</button><p class="muted small">Chế độ khách: tiến trình chỉ lưu trên trình duyệt này, không gửi cho thầy cô.</p></div>
        ${this.opts?.allowClose?`<button class="icon-button portal-close" data-close aria-label="Đóng">${U.icon('close')}</button>`:''}`);
      wire(root);
      root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>this.render(b.dataset.tab,'login'));
      root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>this.render(tab,b.dataset.view.split('-')[1]));
      root.querySelector('[data-guest]').onclick=()=>{if(this.opts?.allowClose){close();return;}C().chooseGuest();close();this.resolve?.('guest');};
      root.querySelector('[data-close]')?.addEventListener('click',close);
      root.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&this.opts?.allowClose)close();});
      const f=root.querySelector('form');const v=id=>root.querySelector('#'+id)?.value??'';
      const ru=root.querySelector('#ru');if(ru)ru.addEventListener('input',()=>{const x=ru.value.trim().toLowerCase();root.querySelector('#ru-hint').textContent=!x?'':/^[a-z0-9][a-z0-9_]{2,19}$/.test(x)&&!x.endsWith('_')?'✓ Hợp lệ':'Chỉ dùng chữ thường không dấu, số, dấu gạch dưới; 3–20 ký tự.';});
      const strong=(p,user)=>{if(p.length<8)return 'Mật khẩu cần ít nhất 8 ký tự.';if(!/[a-zA-Z]/.test(p)||!/\d/.test(p))return 'Mật khẩu cần có cả chữ và số.';if(user&&p.toLowerCase().includes(user.toLowerCase()))return 'Mật khẩu không được chứa tên đăng nhập.';return '';};
      f.onsubmit=ev=>{ev.preventDefault();busy(f,async msg=>{
        switch(f.dataset.f){
          case 'student-login':await C().signIn('student',v('su'),v('sp'));location.reload();break;
          case 'teacher-login':await C().signIn('teacher',v('te'),v('tp'));location.reload();break;
          case 'student-register':{const u=v('ru').trim().toLowerCase(),p=v('rp');
            if(v('rn').trim().length<2)throw new Error('Nhập họ và tên (ít nhất 2 ký tự).');
            if(!/^[a-z0-9][a-z0-9_]{2,19}$/.test(u)||u.endsWith('_'))throw new Error('Tên đăng nhập chưa hợp lệ.');
            const bad=strong(p,u);if(bad)throw new Error(bad);if(p!==v('rp2'))throw new Error('Hai mật khẩu chưa khớp.');
            if(!root.querySelector('#rk').checked)throw new Error('Hãy đánh dấu ô xác nhận.');
            await C().signUpStudent({username:u,password:p,name:v('rn').trim(),className:v('rc').trim(),website:v('rw')});location.reload();break;}
          case 'student-forgot':await C().requestRecovery(v('fu').trim().toLowerCase(),v('fn').trim());ok(msg,'Đã ghi nhận. Hãy gặp thầy cô để được xác minh và cấp mật khẩu tạm.');break;
          case 'teacher-register':{const p=v('tq');if(v('tn').trim().length<2)throw new Error('Nhập họ và tên.');if(!v('ts').trim())throw new Error('Nhập tên trường.');
            const bad=strong(p);if(bad)throw new Error(bad);if(p!==v('tq2'))throw new Error('Hai mật khẩu chưa khớp.');
            const r=await C().signUpTeacher({email:v('tr'),password:p,name:v('tn').trim(),school:v('ts').trim()});
            if(!r.needsConfirm){location.reload();return;}
            ok(msg,'Đã gửi đăng ký. Hãy mở email để xác nhận địa chỉ (kiểm tra cả mục Spam), sau đó đăng nhập và chờ quản trị viên duyệt.');break;}
          case 'teacher-forgot':await C().resetEmail(v('tf'));ok(msg,'Nếu email đã đăng ký, liên kết đặt lại mật khẩu đã được gửi.');break;
        }});};
    },
    /* status pages for signed-in accounts that cannot play normally */
    status(mode){
      const p=C().profile||{};const name=e(p.display_name||p.email||'');
      const S={pending:{t:'TÀI KHOẢN GIÁO VIÊN ĐANG CHỜ DUYỆT',b:p.status==='info_requested'?`Quản trị viên cần thêm thông tin: <q>${e(p.status_note||'')}</q>. Hãy liên hệ quản trị viên của trường.`:p.status==='rejected'?`Đăng ký chưa được chấp nhận.${p.status_note?` Lý do: <q>${e(p.status_note)}</q>`:''}`:p.status==='revoked'?'Quyền giáo viên đã bị thu hồi. Liên hệ quản trị viên nếu cần.':'Quản trị viên sẽ kiểm tra thông tin của bạn. Khi được duyệt, bạn sẽ nhận thông báo và có thể tạo lớp, giao nhiệm vụ.'},
        blocked:{t:'TÀI KHOẢN ĐANG BỊ KHÓA',b:'Tài khoản này tạm thời bị khóa nên không thể dùng dữ liệu đám mây. Hãy liên hệ thầy cô hoặc quản trị viên.'},
        norole:{t:'TÀI KHOẢN CHƯA CÓ VAI TRÒ',b:'Tài khoản đã đăng nhập nhưng chưa được gán vai trò. Nếu bạn là quản trị viên mới, hãy làm theo ADMIN_GUIDE để được cấp quyền.'}}[mode];
      return new Promise(resolve=>{const root=overlay(`${head()}<div class="portal-status"><div class="status-lamp ${mode}" aria-hidden="true"></div><h2>${S.t}</h2><p>Xin chào <b>${name}</b>.</p><p>${S.b}</p></div>
        <div class="portal-actions">${mode==='pending'?`<button class="primary" data-reload>${U.icon('reset')}KIỂM TRA LẠI TRẠNG THÁI</button><button class="secondary" data-play>${U.icon('play')}VÀO GAME (KHÔNG ĐỒNG BỘ)</button>`:''}<button class="text-button" data-out>${U.icon('back')}ĐĂNG XUẤT</button></div>`,'status');
        root.querySelector('[data-reload]')?.addEventListener('click',()=>location.reload());root.querySelector('[data-play]')?.addEventListener('click',()=>{close();resolve('play');});
        root.querySelector('[data-out]').onclick=()=>C().logout();});
    },
    recovery(){return new Promise(()=>{const root=overlay(`${head('Đặt mật khẩu mới cho tài khoản của bạn.')}<form data-f="newpw" novalidate>${pw('np','Mật khẩu mới','new-password')}${pw('np2','Nhập lại mật khẩu mới','new-password')}<p class="form-msg" role="alert"></p><button class="primary" type="submit">${U.icon('check')}LƯU MẬT KHẨU MỚI</button></form>`);
      wire(root);const f=root.querySelector('form');f.onsubmit=ev=>{ev.preventDefault();busy(f,async msg=>{const a=root.querySelector('#np').value;if(a.length<8||!/[a-zA-Z]/.test(a)||!/\d/.test(a))throw new Error('Mật khẩu cần ít nhất 8 ký tự, có cả chữ và số.');if(a!==root.querySelector('#np2').value)throw new Error('Hai mật khẩu chưa khớp.');
        await C().setNewPassword(a);ok(msg,'Đã đổi mật khẩu. Đang vào game…');setTimeout(()=>location.replace(location.pathname),900);});};});},
    offerImport(app){
      U.modal('Nhập tiến trình chơi khách?',`<p>Trình duyệt này có tiến trình đã chơi ở <b>chế độ khách</b>. Em có muốn gộp vào tài khoản <b>${e(C().profile?.username)}</b> không?</p>
        <p class="muted small">Chỉ chọn “Gộp” nếu đó là tiến trình của chính em. Kết quả cũ không có đáp án đã nộp nên được đánh dấu “chưa xác minh” và không tính vào nhiệm vụ.</p>
        <div class="dialog-actions"><button class="secondary" data-no>KHÔNG, GIỮ RIÊNG</button><button class="primary" data-yes>${U.icon('upload')}GỘP VÀO TÀI KHOẢN</button></div>`,{close:false});
      document.querySelector('[data-no]').onclick=()=>{C().markImportAsked();U.closeModal();};
      document.querySelector('[data-yes]').onclick=()=>{C().importGuest();U.toast('Đã gộp tiến trình khách. Đang tải lại…');setTimeout(()=>location.reload(),700);};
    },
    /* top-bar account button + menu */
    mountAccount(app){
      const tools=document.querySelector('.topbar-tools');if(!tools||document.getElementById('account-button'))return;
      const b=document.createElement('button');b.id='account-button';b.className='account-button';tools.prepend(b);
      const paint=()=>{const c=C(),p=c?.profile;const st={guest:['Khách','idle'],'offline-build':['Ngoại tuyến','idle'],local:['Không đồng bộ','idle'],synced:['Đã đồng bộ','ok'],syncing:['Đang đồng bộ…','busy'],offline:['Mất mạng · sẽ thử lại','warn'],error:['Lỗi đồng bộ · sẽ thử lại','bad']}[c?.status||'guest']||['','idle'];
        const label=p?(p.role==='student'?(p.nickname||p.username):(p.display_name||p.email)):'Đăng nhập';
        b.innerHTML=`${U.icon('user')}<span class="acc-name">${e(label)}</span><i class="sync-dot ${st[1]}" title="${st[0]}"></i>${c?.unread?`<b class="badge" aria-label="${c.unread} thông báo chưa đọc">${c.unread>99?'99+':c.unread}</b>`:''}`;
        b.setAttribute('aria-label',`${p?'Tài khoản '+label:'Đăng nhập'} · ${st[0]}${c?.unread?` · ${c.unread} thông báo chưa đọc`:''}`);b.title=st[0];};
      C()?.on(paint);paint();b.onclick=()=>this.accountMenu(app);},
    accountMenu(app){
      const c=C(),p=c?.profile;app.game?.setPause?.(true);const resume=()=>app.game?.setPause?.(false);
      if(!c?.available){U.modal('Tài khoản','<p>Bản đang chạy là <b>bản ngoại tuyến</b> (mở trực tiếp từ máy) nên không có tài khoản và đồng bộ. Tiến trình lưu trên trình duyệt này.</p><p class="muted small">Muốn lưu lên đám mây và nhận nhiệm vụ, hãy mở game từ địa chỉ online của trường.</p>',{afterClose:resume});return;}
      if(!p){U.closeModal();this.show({allowClose:true});return;}
      const role={student:'Học sinh',teacher:'Giáo viên',admin:'Quản trị viên'}[p.role]||p.role;
      const st={synced:'Đã đồng bộ',syncing:'Đang đồng bộ…',offline:'Đang mất mạng — dữ liệu được giữ trên máy và tự gửi lại khi có mạng.',error:'Đồng bộ gặp lỗi — sẽ tự thử lại.',local:'Tài khoản giáo viên/quản trị không đồng bộ dữ liệu chơi.'}[c.status]||'';
      const pend=c.isStudent()?c.unsyncedCount():0;
      U.modal('Tài khoản',`<div class="acc-card"><div class="acc-avatar">${U.icon(p.role==='student'?'user':'teacher')}</div><div><b>${e(p.display_name)}</b><span>${role} · ${e(p.username||p.email)}</span>${p.self_class?`<span>Lớp ${e(p.self_class)}</span>`:''}</div></div>
        <p class="acc-sync"><i class="sync-dot ${c.status==='synced'?'ok':c.status==='syncing'?'busy':'warn'}"></i>${st}${c.lastSync?` <small>Lần cuối: ${new Date(c.lastSync).toLocaleTimeString('vi-VN')}</small>`:''}${pend?` <small>${pend} mục chờ gửi.</small>`:''}${c.lastError?` <small>${e(c.lastError)}</small>`:''}</p>
        <div class="acc-actions">${c.isStudent()?`<button class="primary" data-center>${U.icon('grid')}TRUNG TÂM HỌC SINH${c.unread?` <b class="badge">${c.unread}</b>`:''}</button><button class="secondary" data-sync>${U.icon('upload')}ĐỒNG BỘ NGAY</button>`:''}
        ${c.canTeach()?`<a class="primary" href="dashboard.html">${U.icon('grid')}TRUNG TÂM QUẢN LÝ LỚP</a>`:''}<button class="text-button danger-text" data-out>${U.icon('back')}ĐĂNG XUẤT</button></div>
        <p class="muted small">Đăng xuất sẽ xóa dữ liệu riêng của tài khoản khỏi trình duyệt này (dữ liệu đã đồng bộ vẫn an toàn trên máy chủ).</p>`,{afterClose:resume});
      document.querySelector('[data-center]')?.addEventListener('click',()=>{U.closeModal();T.StudentCenter.open(app,'assignments');});
      document.querySelector('[data-sync]')?.addEventListener('click',async ev=>{ev.target.disabled=true;await c.flush();U.closeModal();U.toast(c.status==='synced'?'Đã đồng bộ xong.':'Chưa đồng bộ được — sẽ tự thử lại.');});
      document.querySelector('[data-out]').onclick=()=>{const n=c.isStudent()?c.unsyncedCount():0;
        if(n&&!(navigator.onLine)){U.modal('Đăng xuất khi chưa đồng bộ?',`<p>Còn <b>${n}</b> mục chưa gửi lên máy chủ vì đang mất mạng. Nếu đăng xuất bây giờ, các mục này sẽ <b>mất</b>.</p><div class="dialog-actions"><button class="secondary" data-stay>Ở LẠI</button><button class="primary" data-force>VẪN ĐĂNG XUẤT</button></div>`);document.querySelector('[data-stay]').onclick=()=>U.closeModal();document.querySelector('[data-force]').onclick=()=>c.logout();return;}
        U.toast('Đang đăng xuất…');c.logout();};
    },
    close
  };
  T.Portal=Portal;
})(Trig);
