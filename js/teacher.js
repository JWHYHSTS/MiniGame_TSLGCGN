(function(T){
  'use strict';
  const U=T.UI,M=T.MathEngine,G=T.Triangle;
  const TYPE_NAMES={'identify-side':'Chạm nhận diện cạnh','drag-side':'Kéo thả nhãn cạnh','build-ratio':'Lắp tỉ số','bound-ratio':'Giới hạn giá trị','reciprocal':'Nghịch đảo tan/cot','calculate-ratio':'Nhập phân số / căn','special-angle':'Giá trị góc đặc biệt','complementary':'Nối góc phụ nhau'};
  const DIFF={easy:'Khởi động',normal:'Luyện tập',challenge:'Thử thách'};
  function answerHTML(q){
    if(q.answer&&typeof q.answer==='object'&&'n' in q.answer)return M.valueHTML(q.answer);
    if(Array.isArray(q.answer))return U.fraction(q.answer[0]==='one'?'1':M.ROLES[q.answer[0]]||q.answer[0],q.answer[1]==='tan'?'tan α':M.ROLES[q.answer[1]]||q.answer[1]);
    if(q.type==='complementary')return M.trigHTML(q.answer.fn,q.answer.angle);
    if(q.type==='bound-ratio')return q.answer==='unit'?'0 < sin α < 1; 0 < cos α < 1':'tan α > 0; cot α > 0';
    return U.e(q.answer);
  }
  function questionExpression(q){
    if(q.type==='bound-ratio')return q.mathData.group==='sincos'?'sin α · cos α':'tan α · cot α';
    return M.trigHTML(q.mathData.fn||'cot',q.mathData.angle||'α');
  }
  function reviewHTML(q,debug=true){
    const t=q.mathData.triangle,v=T.Validator.validateQuestion(q),roles=t?G.roles(t):null;
    return `<div class="question-review" data-question-id="${q.id}"><span class="eyebrow">${q.id} · ${q.type}</span><h3>${U.e(q.prompt)}</h3>${t?G.renderTriangle(t,{showLengths:q.type==='calculate-ratio',hideHyp:q.mathData.hideHyp,id:'review-'+q.id}):`<div class="review-expression">${questionExpression(q)}</div>`}<div class="review-answer"><span>ĐÁP ÁN</span><strong>${answerHTML(q)}</strong></div><p class="review-explanation">${U.e(q.explanation)}</p>${debug?`<div class="validation-flags">${[['mathValidation','Dữ liệu'],['geometryValidation','Hình học'],['answerValidation','Đáp án'],['explanationValidation','Lời giải']].map(([k,label])=>`<span class="${v[k].passed?'pass':'fail'}">${v[k].passed?'✓':'✕'} ${label}</span>`).join('')}</div>${t?`<dl class="triangle-debug"><div><dt>rightAngleVertex</dt><dd>${t.rightAngleVertex}</dd></div><div><dt>targetAngleVertex</dt><dd>${t.targetAngleVertex}</dd></div>${Object.entries(roles).map(([k,val])=>`<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl>`:''}<details><summary>Dữ liệu câu hỏi & kiểm định</summary><pre>${U.e(JSON.stringify({id:q.id,status:q.status,mathData:q.mathData,answer:q.answer,validation:v},null,2))}</pre></details>`:''}</div>`;
  }
  class Teacher{
    constructor(app){this.app=app;this.authenticated=false;this.map=1;this.tab='overview';this.filters={q:'',map:'all',type:'all',diff:'all',skill:'all'};this.source='device';this.imported=T.Learning?new T.Learning.TeacherData():null;}
    /* v5: no password in JavaScript any more. The local teaching tools open only for an
       account the SERVER reports as an approved teacher or admin (profile read through RLS
       at start-up). Real class data lives in dashboard.html behind Supabase Auth + RLS. */
    open(){
      const C=T.Cloud,game=this.app.game;if(game)game.setPause(true);const resume=()=>game?.setPause(false);
      if(C?.canTeach?.()){
        const p=C.profile||{};
        U.modal('Chế độ giáo viên',`<p>Đang đăng nhập: <b>${U.e(p.display_name||p.email||'')}</b> · ${p.role==='admin'?'Quản trị viên':'Giáo viên'}</p>
          <div class="dialog-actions"><a class="primary" href="dashboard.html">${U.icon('grid')}TRUNG TÂM QUẢN LÝ LỚP</a><button class="secondary" data-local>${U.icon('book')}CÔNG CỤ DẠY HỌC TRÊN MÁY NÀY</button></div>
          <p class="muted small">Trung tâm quản lý: lớp học, mã lớp, nhiệm vụ, thống kê, xuất Excel/CSV — dữ liệu thật trên máy chủ, được phân quyền theo tài khoản.<br>Công cụ trên máy: xem ngân hàng câu hỏi, trình chiếu, chơi thử khu vực (không ghi kết quả).</p>`,{afterClose:resume});
        document.querySelector('[data-local]').onclick=()=>{this.authenticated=true;U.closeModal();this.show();};
        return;
      }
      const pending=C?.profile?.role==='teacher';
      U.modal('Chế độ giáo viên',`<p>${pending?'Tài khoản giáo viên của bạn <b>đang chờ quản trị viên duyệt</b>. Khi được duyệt, chế độ giáo viên sẽ mở.':'Chế độ giáo viên cần <b>tài khoản giáo viên đã được quản trị viên duyệt</b>.'}</p>
        ${C?.available&&!pending?`<div class="dialog-actions"><button class="primary" data-login>${U.icon('teacher')}ĐĂNG NHẬP / ĐĂNG KÝ GIÁO VIÊN</button></div>`:''}
        ${C?.available?'':'<p class="muted small">Bản chạy ngoại tuyến không có kết nối máy chủ nên không mở được chế độ giáo viên. Hãy dùng bản online.</p>'}`,{afterClose:resume});
      document.querySelector('[data-login]')?.addEventListener('click',()=>{U.closeModal();T.Portal?.show({tab:'teacher',allowClose:true});});
    }
    show(){
      if(!this.authenticated)return;this.app.closeGame();this.app.scenery.set('menu');this.app.audio.setScene('menu');this.app.view='teacher';
      const tabs=[['overview','Tổng quan','grid'],['bank','Ngân hàng câu hỏi','book'],['control','Điều khiển luyện tập','present'],['stats','Thống kê học tập','chart'],['data','Xuất / nhập dữ liệu','download']];
      this.app.root.innerHTML=`<section class="tc"><header class="tc-head"><div><span class="eyebrow">PHÁO ĐÀI CƠ KHÍ · v${T.CONFIG.VERSION}</span><h1>Trung tâm điều khiển giáo viên</h1><p>Teacher Control Center · ${this.app.bank.length} câu đã kiểm định · Bài 11, SGK Toán 9 KNTT tập 1, tr. 66–70</p></div><button class="text-button" data-exit>${U.icon('close')}Đóng chế độ giáo viên</button></header>
        <nav class="tc-tabs" role="tablist">${tabs.map(([id,l,i])=>`<button role="tab" data-tab="${id}" aria-selected="${this.tab===id}" class="${this.tab===id?'active':''}">${U.icon(i)}${l}</button>`).join('')}</nav><div class="tc-body"></div></section>`;
      const root=this.app.root;root.querySelector('[data-exit]').onclick=()=>{this.authenticated=false;this.app.menu();};
      root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{this.tab=b.dataset.tab;this.show();});
      this['tab_'+this.tab](root.querySelector('.tc-body'));
    }
    rows(){const local=this.app.learning?T.Learning.rowsFrom(this.app.learning.data):[],imp=this.imported?.d.rows||[];return this.source==='device'?local:this.source==='imported'?imp:[...local,...imp];}
    tab_overview(el){const SK=T.Learning.SKILLS,st=T.Learning.stats(this.rows()),counts=[1,2,3,4,5,6].map(m=>this.app.bank.filter(q=>q.map===m).length),typeCount=new Set(this.app.bank.map(q=>q.type)).size;
      el.innerHTML=`<div class="tc-cards"><div class="tc-card"><b>${this.app.bank.length}</b><span>Câu hỏi đạt kiểm định</span><small>${this.app.rejected.length} câu bị loại</small></div><div class="tc-card"><b>6</b><span>Khu vực</span><small>${counts.join(' · ')} câu</small></div><div class="tc-card"><b>5</b><span>Nhóm kiến thức</span><small>${typeCount} dạng tương tác</small></div><div class="tc-card"><b>67</b><span>Bản vẽ / wave của hành trình đầy đủ</span><small>10·10·10·12·10·15</small></div></div>
        <section class="tc-panel"><h2>${U.icon('check')}Trạng thái kiểm định ngân hàng</h2><p>Khi mở game, bộ kiểm định chạy lại toàn bộ dữ liệu, hình học, đáp án và lời giải của ${this.app.bank.length+this.app.rejected.length} câu: <b>${this.app.bank.length} đạt</b>, <b>${this.app.rejected.length} bị loại</b>. Mã băm SHA-256 của ngân hàng và bốn mô-đun toán được đối chiếu với <code>data/question-baseline.json</code> trong bộ kiểm thử <code>npm test</code>.</p>
          <div class="tc-skillgrid">${SK.map(s=>`<div style="--c:${s.color}"><b>${s.id}. ${s.name}</b><small>Khu ${s.id} · ${s.zone} · ${this.app.bank.filter(q=>T.Learning.skillOf(q)===s.id).length} câu (kể cả Titan)</small></div>`).join('')}</div></section>
        <section class="tc-panel"><h2>${U.icon('chart')}Luyện tập trên thiết bị này</h2>${st.rows?`<p><b>${st.sessions}</b> phiên · <b>${st.rows}</b> lượt câu · đúng ngay lần đầu <b>${U.pct(st.rows?st.firstTry/st.rows:null)}</b> · tỷ lệ đúng theo lượt <b>${U.pct(st.tries?st.solved/st.tries:null)}</b>.</p>`:'<p class="pf-empty">Chưa có dữ liệu luyện tập trên thiết bị này.</p>'}<p class="muted small">Phạm vi: chỉ trình duyệt hiện tại. Muốn tổng hợp nhiều máy, dùng thẻ “Xuất / nhập dữ liệu”.</p></section>`;}
    tab_bank(el){const f=this.filters,SK=T.Learning.SKILLS;
      el.innerHTML=`<div class="tc-filters">${U.icon('filter')}<input id="question-search" placeholder="Tìm mã câu / nội dung…" value="${U.e(f.q)}" aria-label="Tìm câu hỏi">
        <select data-f="map" aria-label="Lọc khu vực"><option value="all">Mọi khu</option>${T.CONFIG.MAPS.map(m=>`<option value="${m.id}" ${f.map==m.id?'selected':''}>Khu ${m.id} · ${m.name}</option>`).join('')}</select>
        <select data-f="type" aria-label="Lọc dạng câu"><option value="all">Mọi dạng</option>${Object.entries(TYPE_NAMES).map(([k,v])=>`<option value="${k}" ${f.type===k?'selected':''}>${v}</option>`).join('')}</select>
        <select data-f="diff" aria-label="Lọc mức độ"><option value="all">Mọi mức độ</option>${Object.entries(DIFF).map(([k,v])=>`<option value="${k}" ${f.diff===k?'selected':''}>${v}</option>`).join('')}</select>
        <select data-f="skill" aria-label="Lọc nhóm kiến thức"><option value="all">Mọi nhóm kiến thức</option>${SK.map(s=>`<option value="${s.id}" ${f.skill==s.id?'selected':''}>${s.id}. ${s.name}</option>`).join('')}</select><span class="tc-count"></span></div>
        <div class="teacher-content"><aside><div class="question-list"></div></aside><div class="teacher-detail"></div></div>`;
      const list=el.querySelector('.question-list'),detail=el.querySelector('.teacher-detail'),count=el.querySelector('.tc-count');
      const draw=()=>{const qs=this.app.bank.filter(q=>(f.map==='all'||q.map==f.map)&&(f.type==='all'||q.type===f.type)&&(f.diff==='all'||q.difficulty===f.diff)&&(f.skill==='all'||T.Learning.skillOf(q)==f.skill)&&`${q.id} ${q.prompt}`.toLowerCase().includes(f.q.toLowerCase()));count.textContent=qs.length+' câu';
        list.innerHTML=qs.slice(0,300).map(q=>`<button data-qid="${q.id}"><b>${q.id}</b><span>${U.e(q.prompt)}</span><small>${TYPE_NAMES[q.type]} · ${DIFF[q.difficulty]}</small></button>`).join('')||'<p>Không có câu phù hợp.</p>';
        list.querySelectorAll('[data-qid]').forEach(b=>b.onclick=()=>{const q=qs.find(x=>x.id===b.dataset.qid);detail.innerHTML=reviewHTML(q)+`<section class="tc-hints"><h4>${U.icon('hint')}Thang gợi ý 4 mức (sinh tự động từ dữ liệu câu)</h4>${T.Hints.levels(q).map(h=>`<p><b>${h.level===4?'Lời giải':'Mức '+h.level} · ${h.title}:</b> ${U.e(h.text)}</p>`).join('')}</section><div class="dialog-actions"><button class="primary small" data-present-q="${q.id}">${U.icon('present')}TRÌNH CHIẾU CÂU NÀY</button></div>`;list.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));detail.querySelector('[data-present-q]').onclick=()=>this.app.startPractice({mode:'quick',ids:[q.id],count:1,record:false,fromTeacher:true,presentation:true});});
        list.querySelector('button')?.click();if(!qs.length)detail.innerHTML='';};
      el.querySelector('#question-search').addEventListener('input',ev=>{f.q=ev.target.value;draw();});el.querySelectorAll('[data-f]').forEach(s=>s.onchange=()=>{f[s.dataset.f]=s.value;draw();});draw();}
    tab_control(el){const SK=T.Learning.SKILLS;
      el.innerHTML=`<div class="tc-two"><section class="tc-panel"><h2>${U.icon('shield')}Hành trình Tower Defense</h2><label>Khu vực<select id="tc-map">${T.CONFIG.MAPS.map(m=>`<option value="${m.id}" ${m.id===this.map?'selected':''}>Khu ${m.id} · ${m.name}${m.id===6?' (Boss)':''}</option>`).join('')}</select></label>
          <div class="dialog-actions"><button class="primary" data-preview>${U.icon('play')}CHƠI THỬ KHU NÀY</button></div><p class="muted small">Chơi thử mở đủ năm tháp và <b>không ghi</b> điểm, sao, thành tích hay hồ sơ học tập; không ghi đè trận thật của học sinh.</p>
          <hr><button class="secondary" data-unlock>${U.icon('lock')}Mở khóa tất cả khu vực phục vụ dạy học</button><p class="muted small">Sao và thành tích vẫn chỉ phản ánh kết quả thực sự chơi.</p><button class="text-button danger-text" data-reset>${U.icon('reset')}Xóa tiến trình trên thiết bị…</button></section>
        <section class="tc-panel"><h2>${U.icon('present')}Luyện tập nhanh trên lớp</h2><p>Chọn nhóm kiến thức và số câu phù hợp thời lượng.</p><div class="pd-chips">${SK.map(s=>`<label class="chip" style="--c:${s.color}"><input type="checkbox" name="tc-sk" value="${s.id}" ${s.id===1?'checked':''}><span><b>${s.id}</b>${s.short}</span></label>`).join('')}</div>
          <div class="pd-count">${[3,5,10].map((n,i)=>`<label><input type="radio" name="tc-n" value="${n}" ${i===1?'checked':''}><span>${n} câu</span></label>`).join('')}</div>
          <div class="dialog-actions"><button class="primary" data-present>${U.icon('present')}TRÌNH CHIẾU (KHÔNG GHI KẾT QUẢ)</button><button class="secondary" data-student>${U.icon('user')}PHIÊN CHO HỌC SINH TRÊN MÁY NÀY</button></div><p class="muted small">“Trình chiếu” dùng chữ lớn, tương phản cao, phù hợp máy chiếu. “Phiên cho học sinh” ghi vào hồ sơ học tập của thiết bị.</p></section></div>`;
      const sel=el.querySelector('#tc-map');sel.onchange=()=>this.map=+sel.value;el.querySelector('[data-preview]').onclick=()=>this.app.start(+sel.value,false,true);
      el.querySelector('[data-unlock]').onclick=()=>{this.app.save.teacherUnlockAll=true;this.app.save.unlocked=6;this.app.persist();U.toast('Đã mở tất cả khu. Sao và thành tích giữ đúng kết quả chơi.');};
      el.querySelector('[data-reset]').onclick=()=>this.app.confirmReset(()=>this.show());
      const pick=()=>({skills:[...el.querySelectorAll('input[name="tc-sk"]:checked')].map(i=>+i.value),count:+(el.querySelector('input[name="tc-n"]:checked')?.value||5)});
      el.querySelector('[data-present]').onclick=()=>{const p=pick();if(!p.skills.length)return U.toast('Chọn ít nhất một nhóm.');this.app.startPractice({mode:'quick',...p,record:false,fromTeacher:true,presentation:true});};
      el.querySelector('[data-student]').onclick=()=>{const p=pick();if(!p.skills.length)return U.toast('Chọn ít nhất một nhóm.');this.authenticated=false;this.app.startPractice({mode:'quick',...p});};}
    tab_stats(el){const rows=this.rows(),st=T.Learning.stats(rows),nImp=this.imported?.d.files.length||0;
      const scope={device:'Chỉ trình duyệt trên thiết bị này.',imported:`Chỉ dữ liệu đã nhập từ ${nImp} tệp.`,both:`Thiết bị này + ${nImp} tệp đã nhập.`}[this.source];
      el.innerHTML=`<div class="tc-source">${U.icon('filter')}<span>Nguồn dữ liệu:</span>${[['device','Thiết bị này'],['imported',`Dữ liệu đã nhập (${nImp} tệp)`],['both','Gộp cả hai']].map(([k,l])=>`<button class="${this.source===k?'active':''}" data-src="${k}">${l}</button>`).join('')}<small>${scope} Không có dữ liệu giả lập.</small></div>
        ${st.rows?`<div class="tc-cards"><div class="tc-card"><b>${st.sessions}</b><span>Lượt (phiên) luyện tập</span><small>${st.learners} mã học sinh ẩn danh</small></div><div class="tc-card"><b>${st.rows}</b><span>Lượt câu đã thực hiện</span><small>${Object.keys(st.questions).length} câu khác nhau</small></div><div class="tc-card"><b>${U.pct(st.tries?st.solved/st.tries:null)}</b><span>Tỷ lệ trả lời đúng (theo lượt trả lời)</span><small>${st.solved}/${st.tries}</small></div><div class="tc-card"><b>${U.pct(st.firstTry/st.rows)}</b><span>Tỷ lệ đúng ngay lần đầu</span><small>${st.firstTry}/${st.rows} lượt câu</small></div><div class="tc-card"><b>${U.pct(st.hintRows/st.rows)}</b><span>Lượt câu có dùng gợi ý</span><small>${st.hints} lần mở gợi ý</small></div></div>
        <div class="tc-two"><section class="tc-panel"><h2>${U.icon('chart')}Tiến độ & nhóm cần củng cố</h2>${st.skills.map(s=>`<div class="pf-skill compact" style="--c:${s.color}"><div class="pf-skill-name"><b>${s.id}. ${s.name}</b><small>${s.items?`${s.items} lượt · đúng ngay ${s.firstTry} · gợi ý ${s.hints}`:'Chưa có dữ liệu'}</small></div><div class="pf-bars"><span class="bar ${s.items?'':'empty'}"><i style="width:${s.items?Math.round(s.firstTry/s.items*100):0}%;background:${s.color}"></i></span></div><div class="pf-skill-val">${s.items?`<b>${U.pct(s.firstTry/s.items)}</b>`:'—'}</div></div>`).join('')}
            <p class="muted small">Nhóm cần củng cố (≥5 lượt, tỉ lệ đúng ngay thấp nhất): <b>${st.skills.filter(s=>s.items>=5).sort((a,b)=>a.firstTry/a.items-b.firstTry/b.items).slice(0,2).map(s=>s.name).join(', ')||'chưa đủ dữ liệu'}</b>.</p></section>
          <section class="tc-panel"><h2>${U.icon('flag')}Những câu thường trả lời sai</h2>${st.hard.length?`<table class="tc-table"><thead><tr><th>Câu</th><th>Nội dung</th><th>Lượt</th><th>Lần sai</th></tr></thead><tbody>${st.hard.map(q=>{const b=this.app.bank.find(x=>x.id===q.id);return `<tr><td><b>${q.id}</b></td><td>${U.e(b?.prompt||'')}</td><td>${q.items}</td><td>${q.wrong}</td></tr>`;}).join('')}</tbody></table>`:'<p class="pf-empty">Chưa ghi nhận câu trả lời sai.</p>'}</section></div>`:`<p class="pf-empty big">Chưa có dữ liệu luyện tập cho nguồn này.</p>`}`;
      el.querySelectorAll('[data-src]').forEach(b=>b.onclick=()=>{this.source=b.dataset.src;this.tab_stats(el);});}
    tab_data(el){const L=this.app.learning,imp=this.imported?.d;
      el.innerHTML=`<div class="tc-two"><section class="tc-panel"><h2>${U.icon('download')}Xuất dữ liệu của thiết bị này</h2><p>Mỗi dòng là một lượt câu: mã học sinh ẩn danh, mã phiên, ngày, chế độ, khu vực, nhóm kỹ năng, ID câu, số lần thử, đúng ngay lần đầu, đúng sau sửa lỗi, số lần gợi ý, thời gian, hoàn thành phiên.</p><p class="muted small">CSV có BOM UTF-8 nên Excel hiển thị đúng tiếng Việt. Không chứa họ tên hay thông tin cá nhân.</p><div class="dialog-actions"><button class="primary" data-csv>${U.icon('download')}XUẤT CSV</button><button class="secondary" data-json>${U.icon('download')}XUẤT JSON</button></div><p class="muted small">${L?L.rows().length:0} dòng · mã thiết bị ${U.e(L?.data.learnerId||'')}</p></section>
        <section class="tc-panel"><h2>${U.icon('upload')}Nhập kết quả từ nhiều thiết bị</h2><p>Chọn một hoặc nhiều tệp CSV/JSON do game xuất ra. Hệ thống kiểm tra cấu trúc, bỏ dòng không hợp lệ và bỏ qua dòng trùng (cùng mã phiên + câu + học sinh).</p><label class="tc-file">${U.icon('upload')}<span>Chọn tệp…</span><input type="file" id="tc-import" accept=".csv,.json,text/csv,application/json" multiple></label><div class="tc-import-log" aria-live="polite"></div>
          <p class="muted small">Đã nhập: ${imp?.files.length||0} tệp · ${imp?.rows.length||0} dòng.</p>${imp?.files.length?`<ul class="tc-files">${imp.files.slice(-8).map(f=>`<li>${U.e(f.file)} — ${f.rows} dòng${f.rejected?`, loại ${f.rejected}`:''}</li>`).join('')}</ul><button class="text-button danger-text" data-clear-imp>Xóa dữ liệu đã nhập</button>`:''}</section></div>`;
      el.querySelector('[data-csv]').onclick=()=>L&&U.download(`phao-dai-ket-qua-${L.data.learnerId}.csv`,T.Learning.toCSV(L.rows()),'text/csv');
      el.querySelector('[data-json]').onclick=()=>L&&U.download(`phao-dai-ket-qua-${L.data.learnerId}.json`,L.exportJSON(),'application/json');
      el.querySelector('[data-clear-imp]')?.addEventListener('click',()=>{this.imported.clear();this.tab_data(el);U.toast('Đã xóa dữ liệu nhập.');});
      el.querySelector('#tc-import').onchange=async ev=>{const files=[...ev.target.files],ids=new Set(this.app.bank.map(q=>q.id)),log=el.querySelector('.tc-import-log');const results=[];
        for(const f of files){if(f.size>8e6){results.push({file:f.name,rows:[],rejected:0,error:'Tệp quá lớn (>8 MB).'});continue;}results.push(T.Learning.importText(f.name,await f.text(),ids));}
        const {added,dup}=this.imported.add(results);log.innerHTML=`<ul>${results.map(r=>`<li class="${r.error?'bad':'ok'}">${U.e(r.file)}: ${r.error?U.e(r.error):`${r.rows.length} dòng hợp lệ${r.rejected?`, ${r.rejected} dòng bị loại`:''}`}</li>`).join('')}</ul><p><b>${added}</b> dòng mới · <b>${dup}</b> dòng trùng đã bỏ qua.</p>`;setTimeout(()=>this.tab_data(el),2500);};}
  }
  T.Teacher=Teacher;T.Review={answerHTML,reviewHTML,questionExpression};
})(Trig);
