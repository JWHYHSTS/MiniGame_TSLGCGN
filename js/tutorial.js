/* Pháo đài Cơ Khí v4 — interactive 10-step tutorial with spotlight.
   Pauses combat while open; skipping or closing always restores control. */
(function(T){
  'use strict';
  const U=T.UI;
  const STEPS=[
    {title:'Mục tiêu của em',text:'Robot nổi loạn đang tiến về căn cứ. Em là kỹ sư: dựng tháp để chặn robot và giải bản vẽ Toán để nạp năng lượng.',sel:null,icon:'shield'},
    {title:'Căn cứ',text:'Đây là căn cứ cuối băng chuyền. Mỗi robot lọt qua làm giảm độ bền; Boss gây 20 sát thương.',sel:'base',icon:'shield'},
    {title:'Năng lượng',text:'Năng lượng dùng để xây và nâng tháp. Đây là tài nguyên chiến đấu — tách biệt với Điểm Toán.',sel:'.hud-energy',icon:'spark'},
    {title:'Chọn tháp',text:'Mỗi thẻ là một loại tháp với giá, sát thương và tầm bắn. Chạm thẻ (hoặc phím 1–5) để chọn.',sel:'.route-shop',icon:'grid'},
    {title:'Đặt tháp',text:'Kéo thẻ tháp vào ô dấu +, hoặc chọn tháp rồi chạm ô +. Ô hợp lệ sáng lên khi đang chọn.',sel:'slot',icon:'target'},
    {title:'Giải bản vẽ',text:'Mỗi wave cần một bản vẽ đúng. Khi bản vẽ mở, toàn bộ trận chiến dừng lại — em cứ bình tĩnh suy nghĩ.',sel:'[data-question]',icon:'teacher'},
    {title:'Bắt đầu wave',text:'Giải đúng rồi bấm BẮT ĐẦU WAVE (phím W). Bảng SẮP TỚI cho biết đợt robot tiếp theo.',sel:'[data-start-wave]',icon:'play'},
    {title:'Nâng cấp tháp',text:'Chạm một tháp đã đặt: bảng này hiện chỉ số, nút nâng cấp và so sánh trước/sau. Cấp 3 chọn một trong hai nhánh.',sel:'#selected-slot',icon:'bolt'},
    {title:'Xem kết quả',text:'Khung TOÁN ghi điểm, số bản vẽ đúng và chuỗi đúng. Diệt robot không cộng điểm Toán.',sel:'.hud-learn',icon:'chart'},
    {title:'Tiếp tục hành trình',text:'Nút ☰ mở menu trận: tạm dừng, xem lại hướng dẫn hoặc về bản đồ. Tiến trình luôn được lưu.',sel:'[data-world]',icon:'map'}
  ];
  let state=null;
  function rectFor(game,sel){const root=game.app.root;if(!sel)return null;
    if(sel==='base'||sel==='slot'){const cv=root.querySelector('#battle-canvas');if(!cv)return null;const r=cv.getBoundingClientRect(),k=r.width/1280,st=game.defense.state;
      if(sel==='base'){const b=st.basePos;return {left:r.left+(b.x-110)*k,top:r.top+(b.y-140)*k,width:150*k,height:170*k};}
      const free=st.towerSpots.findIndex((_,i)=>!st.towers.some(t=>t.spotIndex===i)),btn=root.querySelector(`[data-slot="${Math.max(0,free)}"]`);return btn?pad(btn.getBoundingClientRect(),10):null;}
    const el=root.querySelector(sel);return el?pad(el.getBoundingClientRect(),6):null;}
  const pad=(r,p)=>({left:r.left-p,top:r.top-p,width:r.width+p*2,height:r.height+p*2});
  function render(){if(!state)return;const {game,i}=state,s=STEPS[i],r=rectFor(game,s.sel),el=state.el;
    const hole=el.querySelector('.tour-hole'),card=el.querySelector('.tour-card'),arrow=el.querySelector('.tour-arrow');
    if(r&&r.width>0){hole.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;hole.hidden=false;}else{hole.style.cssText=`left:50%;top:50%;width:0;height:0`;hole.hidden=false;}
    card.innerHTML=`<div class="tour-top"><span class="tour-step">${i+1}/${STEPS.length}</span><button class="icon-button" data-tour-close aria-label="Thoát hướng dẫn">${U.icon('close')}</button></div><div class="tour-icon">${U.icon(s.icon)}</div><h3>${s.title}</h3><p>${s.text}</p><div class="tour-dots">${STEPS.map((_,k)=>`<i class="${k===i?'on':k<i?'done':''}"></i>`).join('')}</div><div class="tour-actions"><button class="text-button" data-tour-skip>Bỏ qua</button>${i?`<button class="secondary small" data-tour-back>${U.icon('back')}Trước</button>`:''}<button class="primary small" data-tour-next>${i===STEPS.length-1?'Hoàn tất':'Tiếp'} ${U.icon('arrow')}</button></div>`;
    const vw=innerWidth,vh=innerHeight,cw=Math.min(360,vw-24);card.style.width=cw+'px';const ch=card.offsetHeight||220;let x,y,dir='';
    if(!r){x=(vw-cw)/2;y=(vh-ch)/2;arrow.hidden=true;}
    else{const below=r.top+r.height+ch+24<vh,above=r.top-ch-24>0;x=Math.max(12,Math.min(vw-cw-12,r.left+r.width/2-cw/2));if(below){y=r.top+r.height+18;dir='up';}else if(above){y=r.top-ch-18;dir='down';}else{y=Math.max(12,(vh-ch)/2);x=r.left>vw/2?Math.max(12,r.left-cw-18):Math.min(vw-cw-12,r.left+r.width+18);dir=r.left>vw/2?'right':'left';}
      arrow.hidden=false;arrow.className='tour-arrow '+dir;const ax=Math.max(x+20,Math.min(x+cw-20,r.left+r.width/2)),ay=dir==='up'?y-10:dir==='down'?y+ch-2:Math.max(y+20,Math.min(y+ch-20,r.top+r.height/2));arrow.style.left=(dir==='left'?x-12:dir==='right'?x+cw-2:ax-8)+'px';arrow.style.top=(dir==='left'||dir==='right'?ay-8:ay)+'px';}
    card.style.left=x+'px';card.style.top=y+'px';card.querySelector('[data-tour-next]').focus({preventScroll:true});
    card.querySelector('[data-tour-next]').onclick=()=>go(1);card.querySelector('[data-tour-back]')?.addEventListener('click',()=>go(-1));card.querySelector('[data-tour-skip]').onclick=()=>stop(true);card.querySelector('[data-tour-close]').onclick=()=>stop(true);}
  function go(d){if(!state)return;state.i+=d;if(state.i>=STEPS.length){stop(true);U.toast('Hướng dẫn hoàn tất. Chúc em phòng thủ thành công!');return;}state.i=Math.max(0,state.i);state.game.app.audio.sfx('click');render();}
  function start(game,{first=false}={}){if(!game||game.disposed)return;stop(false);if(document.getElementById('dialog')?.open)U.closeModal();
    const el=document.createElement('div');el.className='tour';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Hướng dẫn tương tác');el.innerHTML='<div class="tour-hole"></div><div class="tour-arrow" hidden></div><div class="tour-card"></div>';document.body.append(el);
    const wasPaused=game.paused;game.setPause(true);state={game,i:0,el,wasPaused,first};
    state.onKey=ev=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();stop(true);}else if(ev.key==='ArrowRight')go(1);else if(ev.key==='ArrowLeft')go(-1);};document.addEventListener('keydown',state.onKey,true);
    state.onResize=()=>render();addEventListener('resize',state.onResize);render();T.Tutorial.active=true;}
  function stop(done){if(!state)return;const {game,el,wasPaused}=state;document.removeEventListener('keydown',state.onKey,true);removeEventListener('resize',state.onResize);el.remove();state=null;T.Tutorial.active=false;
    if(done&&game?.app){game.app.save.tutorialDone=true;game.app.persist();}if(game&&!game.disposed&&!wasPaused)game.setPause(false);}
  T.Tutorial={start,stop:()=>stop(false),STEPS,active:false};
})(Trig);
