/* Pháo đài Cơ Khí v4 — shared "Bản vẽ kỹ thuật" question panel.
   Used by the Tower-Defense journey (inside the pause dialog) and by every
   practice mode (inline page). Mechanics in js/maps/* are mounted unchanged. */
(function(T){
  'use strict';
  const U=T.UI,H=T.Hints,L=()=>T.Learning;
  const DIFF={easy:'KHỞI ĐỘNG',normal:'LUYỆN TẬP',challenge:'THỬ THÁCH'};
  const skillName=q=>L()?.SKILLS[(T.Learning.skillOf(q))-1]?.name||'';
  /* host must expose: run{index,map,scratch}, busy, paused, app.audio, answer(v), hint(), checkpoint(),
     and bp:{hintLevel,wrong} plus onHint(level), onSolutionView(), onMark(on), isMarked() */
  function shell(host,q,o){const lv=host.bp.hintLevel,prog=o.progress;
    return `<div class="bp ${o.inline?'bp-inline':''}" data-skill="${T.Learning?T.Learning.skillOf(q):1}">
      <div class="bp-titleblock"><div class="bp-stamp"><span>BẢN VẼ</span><b>${String(prog.i+1).padStart(2,'0')}</b><small>/ ${prog.n}</small></div>
        <div class="bp-meta"><span class="bp-chip skill">${U.icon('compass')}${U.e(skillName(q))}</span><span class="bp-chip diff-${q.difficulty}">${DIFF[q.difficulty]||''}</span>${o.journey?`<span class="bp-chip pause">${U.icon('pause')}Robot đã dừng</span>`:`<span class="bp-chip calm">${U.icon('heart')}Không giới hạn thời gian</span>`}</div>
        <div class="bp-progress" aria-label="Tiến độ ${prog.i+1}/${prog.n}">${Array.from({length:prog.n},(_,i)=>`<i class="${i<prog.i?'done':i===prog.i?'now':''}"></i>`).join('')}</div>
        <div class="bp-tools"><button class="bp-tool ${host.isMarked?.()?'on':''}" data-mark aria-pressed="${!!host.isMarked?.()}" title="Đánh dấu cần ôn tập">${U.icon('flag')}<span>Ôn tập</span></button><button class="bp-tool" data-present title="Phóng to để trình chiếu">${U.icon('expand')}<span>Phóng to</span></button></div></div>
      <div id="challenge" class="challenge"></div>
      <div id="feedback" class="feedback" aria-live="polite"></div>
      <section class="bp-support" aria-label="Hỗ trợ giải">
        <div class="bp-ladder" role="group" aria-label="Gợi ý nhiều mức">${H.levels(q).map(h=>`<button class="bp-rung ${h.level<=lv?'open':''}" data-level="${h.level}" ${h.level>lv+1&&h.level<4?'disabled':''}><b>${h.level===4?U.icon('check'):h.level}</b><span>${h.title}</span></button>`).join('')}</div>
        <p class="bp-cost">${o.journey?'Dùng gợi ý lần đầu trừ 10 điểm toán (một lần cho mỗi bản vẽ). Lời giải luôn có thể xem.':'Gợi ý không trừ điểm. Hệ thống chỉ ghi nhận để em biết phần nào cần ôn.'}</p>
        <div class="bp-hints" aria-live="polite"></div>
      </section>
      ${q.type==='calculate-ratio'?'':`<details class="bp-notes"><summary>${U.icon('hint')}Ghi nháp</summary><textarea aria-label="Ghi nháp" placeholder="Ghi lại suy nghĩ, kí hiệu cạnh…">${U.e(host.run.scratch||'')}</textarea></details>`}
      </div>`;}
  function paintHints(root,q,level){const box=root.querySelector('.bp-hints');if(!box)return;const list=H.levels(q).filter(h=>h.level<=level);
    box.innerHTML=list.map(h=>`<article class="bp-hint lv${h.level}"><span>${h.level===4?'LỜI GIẢI':'MỨC '+h.level} · ${h.title.toUpperCase()}</span><p>${U.e(h.text)}</p></article>`).join('');
    root.querySelectorAll('[data-level]').forEach(b=>{const n=+b.dataset.level;b.classList.toggle('open',n<=level);b.disabled=n>level+1&&n<4;});}
  function mount(root,host,q,o){
    const challenge=root.querySelector('#challenge'),dispose=T.Mechanics[q.type](q,challenge,host);
    paintHints(root,q,host.bp.hintLevel);
    root.querySelector('.bp-ladder').addEventListener('click',ev=>{const b=ev.target.closest('[data-level]');if(!b||b.disabled)return;const n=+b.dataset.level;if(host.paused)return;host.onHint(n);paintHints(root,q,host.bp.hintLevel);root.querySelector('.bp-hints .lv'+n)?.scrollIntoView?.({block:'nearest',behavior:'smooth'});});
    root.querySelector('[data-mark]')?.addEventListener('click',ev=>{const on=!host.isMarked();host.onMark(on);ev.currentTarget.classList.toggle('on',on);ev.currentTarget.setAttribute('aria-pressed',String(on));U.toast(on?'Đã đánh dấu câu này để ôn tập.':'Đã bỏ đánh dấu ôn tập.');});
    root.querySelector('[data-present]')?.addEventListener('click',()=>{document.body.classList.toggle('presentation');});
    const notes=root.querySelector('.bp-notes textarea');notes?.addEventListener('input',()=>{host.run.scratch=notes.value;host.checkpoint();});
    return ()=>{dispose?.();};
  }
  function wrong(root,host,q,value){const f=root.querySelector('#feedback')||document.getElementById('feedback');if(!f)return;const msg=H.diagnose(q,value),n=host.bp.wrong,next=Math.min(4,host.bp.hintLevel+1);
    f.className='feedback incorrect bp-feedback';f.innerHTML=`${U.icon('reset')}<div><strong>CHƯA ĐÚNG · LẦN THỬ ${n}</strong><p>${msg||H.ENCOURAGE[(n-1)%H.ENCOURAGE.length]}</p><div class="bp-feedback-actions">${host.bp.hintLevel<3?`<button class="secondary small" data-fb-hint="${next}">${U.icon('hint')}Gợi ý mức ${next}</button>`:''}<button class="text-button small" data-fb-hint="4">${U.icon('check')}Xem lời giải</button></div></div>`;
    f.querySelectorAll('[data-fb-hint]').forEach(b=>b.onclick=()=>{const lv=+b.dataset.fbHint;host.onHint(lv);paintHints(root,q,host.bp.hintLevel);root.querySelector('.bp-hints .lv'+lv)?.scrollIntoView?.({block:'nearest',behavior:'smooth'});});
    f.scrollIntoView?.({block:'nearest',behavior:'smooth'});root.querySelector('.bp')?.classList.remove('shake');void root.querySelector('.bp')?.offsetWidth;root.querySelector('.bp')?.classList.add('shake');}
  function success(root,host,q,{gain='',next,nextLabel}){const f=root.querySelector('#feedback')||document.getElementById('feedback');if(!f)return;root.querySelector('.bp')?.classList.add('bp-solved');
    f.className='feedback correct bp-feedback';f.innerHTML=`${U.icon('check')}<div><strong>CHÍNH XÁC!${gain?` <span>${gain}</span>`:''}</strong><p>${U.e(q.explanation)}</p>${host.bp.wrong?`<small class="bp-retry-note">Em đã sửa lỗi sau ${host.bp.wrong} lần thử — rất kiên trì!</small>`:''}</div>${next?`<button class="primary small" data-next>${nextLabel} ${U.icon('arrow')}</button>`:''}`;
    if(next)f.querySelector('[data-next]').onclick=next;f.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    const burst=document.createElement('div');burst.className='bp-burst';burst.innerHTML='<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';(root.querySelector('.bp')||root).append(burst);setTimeout(()=>burst.remove(),1200);}
  T.Blueprint={shell,mount,wrong,success,paintHints};
})(Trig);
