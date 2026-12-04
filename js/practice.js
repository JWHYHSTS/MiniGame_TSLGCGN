/* Pháo đài Cơ Khí v4 — practice modes sharing the same question bank,
   blueprint UI and learning record as the journey:
   support (luyện tập hỗ trợ) · quick (luyện tập nhanh trên lớp) · review (ôn tập lỗi sai). */
(function(T){
  'use strict';
  const U=T.UI,L=()=>T.Learning;
  const TITLES={support:'LUYỆN TẬP HỖ TRỢ',quick:'LUYỆN TẬP NHANH',review:'ÔN TẬP LỖI SAI',assignment:'NHIỆM VỤ ĐƯỢC GIAO'};
  class Practice{
    /* opts: {mode, skills:[1..5], count, ids?, record:true, presentation:false, fromTeacher:false} */
    constructor(app,opts){this.app=app;this.opts={record:true,...opts};this.mode=opts.mode;this.index=0;this.paused=false;this.busy=false;this.disposed=false;
      this.ids=opts.ids?.length?opts.ids.slice(0,opts.count||opts.ids.length):Practice.pick(app.bank,opts.skills,opts.count,app.learning);
      this.questions=this.ids.map(id=>app.bank.find(q=>q.id===id)).filter(Boolean);
      this.results=[];this.run={index:0,map:0,scratch:''};this.state={hintLevel:0,wrong:0};
      this.L=this.opts.record&&app.learning?app.learning:null;if(this.L)this.sid=this.L.start(this.mode,{skills:opts.skills,planned:this.questions.length,assignmentId:opts.assignmentId||null});
    }
    static pick(bank,skills=[1,2,3,4,5],count=5,learning){const pool=bank.filter(q=>q.map<=5&&skills.includes(T.Learning.skillOf(q)));
      const seen=new Set((learning?.data.items||[]).filter(i=>i.solved&&i.firstTry).map(i=>i.qid));
      const fresh=T.Questions.shuffle(pool.filter(q=>!seen.has(q.id))),old=T.Questions.shuffle(pool.filter(q=>seen.has(q.id)));
      // spread skills evenly, easy first
      const order={easy:0,normal:1,challenge:2},picked=[],bySkill=skills.map(s=>[...fresh,...old].filter(q=>T.Learning.skillOf(q)===s));
      for(let i=0;picked.length<Math.min(count,pool.length)&&i<500;i++){const list=bySkill[i%bySkill.length];const q=list.shift();if(q)picked.push(q);}
      return picked.sort((a,b)=>order[a.difficulty]-order[b.difficulty]).map(q=>q.id);}
    get bp(){return this.state;}
    get q(){return this.questions[this.index];}
    checkpoint(){}
    mount(){if(!this.questions.length){U.toast('Chưa có câu hỏi phù hợp.');this.app.practiceHub();return;}
      this.app.scenery.set('practice');this.app.audio.setScene?.('menu');if(this.opts.presentation)document.body.classList.add('presentation');
      this.timer=setInterval(()=>{if(!document.hidden&&!this.busy&&this.q&&!this.disposed)this.L?.tick(this.sid,this.q,1);},1000);this.show();}
    show(){const q=this.q;this.run={index:this.index,map:q.map,scratch:''};this.state={hintLevel:0,wrong:0};this.busy=false;this.L?.item(this.sid,q);
      const B=T.Blueprint,n=this.questions.length;
      this.app.root.innerHTML=`<section class="practice-screen mode-${this.mode}"><header class="practice-head"><button class="text-button" data-exit>${U.icon('back')}THOÁT</button><div><span class="eyebrow">${TITLES[this.mode]}${this.opts.fromTeacher?' · GIÁO VIÊN TRÌNH CHIẾU (KHÔNG GHI KẾT QUẢ)':''}</span><h1>Câu ${this.index+1} / ${n}</h1></div><div class="practice-score"><span>${U.icon('check')}${this.results.filter(r=>r.solved).length} đã giải</span><button class="icon-button" data-present aria-label="Chế độ trình chiếu" title="Trình chiếu">${U.icon('present')}</button></div></header>
        <div class="practice-body">${B.shell(this,q,{inline:true,progress:{i:this.index,n}})}</div>
        <footer class="practice-foot"><button class="text-button" data-skip>${this.index===n-1?'KẾT THÚC':'BỎ QUA CÂU NÀY'} ${U.icon('arrow')}</button></footer></section>`;
      const root=this.app.root;this.disposer=B.mount(root,this,q,{});
      root.querySelector('[data-exit]').onclick=()=>this.exit();root.querySelector('[data-skip]').onclick=()=>this.nextQ(true);root.querySelector('[data-present]').onclick=()=>document.body.classList.toggle('presentation');
      root.querySelector('.practice-body')?.scrollTo?.(0,0);window.scrollTo?.(0,0);}
    answer(value){if(this.busy||this.disposed)return false;const q=this.q,ok=T.Hints.check(q,value);
      if(ok){this.busy=true;this.L?.solve(this.sid,q,value);this.results[this.index]={qid:q.id,solved:true,firstTry:this.state.wrong===0&&this.state.hintLevel<4,wrong:this.state.wrong,hint:this.state.hintLevel};this.app.audio.sfx('correct');
        this.app.root.querySelector('#challenge')?.classList.add('solved');const edge=typeof q.answer==='string'?this.app.root.querySelector(`[data-edge="${q.answer}"]`):null;edge?.classList.add('edge-correct');
        T.Blueprint.success(this.app.root,this,q,{gain:this.state.wrong?'ĐÚNG SAU KHI SỬA LỖI':'ĐÚNG NGAY LẦN ĐẦU',next:()=>this.nextQ(false),nextLabel:this.index===this.questions.length-1?'XEM KẾT QUẢ':'CÂU TIẾP THEO'});}
      else{this.state.wrong++;this.L?.wrong(this.sid,q);this.app.audio.sfx('wrong');T.Blueprint.wrong(this.app.root,this,q,value);}
      return ok;}
    onHint(level){const s=this.state;level=Math.max(1,Math.min(4,level||s.hintLevel+1));if(level>s.hintLevel)s.hintLevel=level;this.L?.hint(this.sid,this.q,s.hintLevel);this.app.audio.sfx('hint');}
    hint(){this.onHint();T.Blueprint.paintHints(this.app.root,this.q,this.state.hintLevel);}
    onMark(on){this.L?.mark(this.q.id,on);}
    isMarked(){return !!this.L?.isMarked(this.q.id);}
    nextQ(skipped){if(skipped&&!this.results[this.index])this.results[this.index]={qid:this.q.id,solved:false,skipped:true,wrong:this.state.wrong,hint:this.state.hintLevel};
      this.disposer?.();if(this.index<this.questions.length-1){this.index++;this.show();}else this.summary();}
    summary(){const r=this.results.filter(Boolean),solved=r.filter(x=>x.solved).length,first=r.filter(x=>x.solved&&x.firstTry&&!x.wrong).length,hints=r.filter(x=>x.hint>0).length,n=this.questions.length;
      let earned=[];if(this.L){this.L.end(this.sid,true);if(this.mode==='assignment')T.Cloud?.flushSoon?.(0);earned=T.LearningAchievements?.check(this.app.save,this.L.profile())||[];earned.forEach(a=>U.toast('THÀNH TÍCH · '+a.name,'achievement'));this.app.persist();}
      clearInterval(this.timer);document.body.classList.remove('presentation');this.app.audio.sfx(solved===n?'victory':'zone');
      const review=this.L?this.L.reviewIds().length:0;
      this.app.root.innerHTML=`<section class="practice-summary"><div class="summary-badge">${U.icon(solved===n?'trophy':'check')}</div><span class="eyebrow">${TITLES[this.mode]} · HOÀN THÀNH</span><h1>${solved===n?'Hoàn thành tất cả bản vẽ!':'Em đã hoàn thành phiên luyện tập'}</h1><p>${solved===n?'Mỗi bản vẽ đúng, một phòng tuyến mạnh hơn.':'Những câu chưa giải đã được lưu để em ôn lại khi sẵn sàng.'}</p>
        <div class="summary-stats"><div><b>${solved}/${n}</b><span>Câu đã giải</span></div><div><b>${first}</b><span>Đúng ngay lần đầu</span></div><div><b>${solved-first}</b><span>Đúng sau khi sửa lỗi</span></div><div><b>${hints}</b><span>Câu có dùng gợi ý</span></div></div>
        <ol class="summary-list">${this.questions.map((q,i)=>{const x=this.results[i];return `<li class="${x?.solved?(x.wrong||x.hint>=4?'retry':'ok'):'miss'}"><b>${q.id}</b><span>${U.e(q.prompt)}</span><em>${x?.solved?(x.wrong?`đúng sau ${x.wrong} lần sai`:x.hint?'đúng · có gợi ý':'đúng ngay'):x?.skipped?'bỏ qua':'chưa làm'}</em></li>`;}).join('')}</ol>
        ${earned.length?`<div class="summary-ach">${earned.map(a=>`<span>${U.icon('trophy')}${a.name}</span>`).join('')}</div>`:''}
        <div class="result-actions"><button class="primary" data-again>${U.icon('reset')}LUYỆN TIẾP</button>${review&&!this.opts.fromTeacher?`<button class="secondary" data-review>${U.icon('flag')}ÔN ${review} CÂU LỖI SAI</button>`:''}${this.mode==='assignment'?`<button class="secondary" data-assign>${U.icon('flag')}VỀ NHIỆM VỤ</button>`:''}${this.opts.fromTeacher?`<button class="secondary" data-teacher>${U.icon('teacher')}VỀ TRUNG TÂM GIÁO VIÊN</button>`:`<button class="secondary" data-profile>${U.icon('chart')}HỒ SƠ HỌC TẬP</button>`}<button class="text-button" data-menu>MENU</button></div></section>`;
      const root=this.app.root;root.querySelector('[data-again]').onclick=()=>{const p=new Practice(this.app,{...this.opts,ids:this.mode==='review'?this.app.learning?.reviewIds():null});this.app.practice=p;p.mount();};
      root.querySelector('[data-review]')?.addEventListener('click',()=>this.app.startPractice({mode:'review',count:10}));root.querySelector('[data-profile]')?.addEventListener('click',()=>this.app.profile());root.querySelector('[data-teacher]')?.addEventListener('click',()=>this.app.teacher.show());root.querySelector('[data-assign]')?.addEventListener('click',()=>T.StudentCenter?.open(this.app,'assignments'));root.querySelector('[data-menu]').onclick=()=>this.app.menu();
      this.disposed=true;}
    exit(){U.modal('Thoát phiên luyện tập?','<p>Các câu em đã làm vẫn được ghi vào hồ sơ học tập. Em có thể luyện tiếp bất cứ lúc nào.</p><div class="dialog-actions"><button class="secondary" data-stay>Ở LẠI</button><button class="primary" data-leave>THOÁT</button></div>');
      document.querySelector('[data-stay]').onclick=()=>U.closeModal();document.querySelector('[data-leave]').onclick=()=>{U.closeModal();this.dispose();this.opts.fromTeacher?this.app.teacher.show():this.app.practiceHub();};}
    dispose(){if(this.disposed)return;this.disposed=true;clearInterval(this.timer);this.disposer?.();this.L?.end(this.sid,false);document.body.classList.remove('presentation');}
  }
  T.Practice=Practice;
})(Trig);
