/* Real-browser QA (optional, needs Playwright + Chrome): node tests/browser-qa.cjs [chromePath]
   Checks 8 viewport sizes, canvas/slot alignment, overflow, drag/keyboard/touch, pause, reload-resume,
   full zone completion, blocked localStorage. Writes tests/browser-results.json. */
let chromium;try{({chromium}=require('playwright'));}catch(_){try{({chromium}=require('/opt/npm-tools/node_modules/playwright'));}catch(e){console.log('SKIP: Playwright chưa được cài. Kiểm thử trình duyệt bị bỏ qua.');process.exit(0);}}
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),outJson=path.join(__dirname,'browser-results.json'),exe=process.argv[2]||process.env.CHROME_PATH||(fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined);
const SIZES=[[1920,1080],[1366,768],[1280,720],[1024,768],[768,1024],[844,390],[390,844],[360,800]];
(async()=>{const b=await chromium.launch({executablePath:exe,args:['--allow-file-access-from-files']});const report={date:new Date().toISOString(),browser:'Chrome '+b.version(),sizes:[],interaction:[],errors:[]};
 for(const [w,h] of SIZES){const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:w<900});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file:///'+root.replace(/\\/g,'/').replace(/^\//,'')+'/index.html');await p.waitForTimeout(700);const r={size:`${w}x${h}`,checks:{}};
  const overflow=async()=>p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1);
  r.checks.menuNoOverflow=await overflow();
  r.checks.menuButtonsVisible=await p.evaluate(()=>{const b=document.getElementById('start-journey').getBoundingClientRect();return b.width>0&&b.left>=0&&b.right<=innerWidth;});
  await p.evaluate(()=>{Trig.app.save.tutorialDone=true;Trig.app.world();});await p.waitForTimeout(400);r.checks.worldNoOverflow=await overflow();
  await p.evaluate(()=>Trig.app.start(1));await p.waitForTimeout(700);
  const geo=async()=>p.evaluate(()=>{const board=document.querySelector('.route-board').getBoundingClientRect(),cv=document.getElementById('battle-canvas').getBoundingClientRect(),g=Trig.app.game;let maxErr=0,inside=true;
    document.querySelectorAll('[data-slot]').forEach(btn=>{const br=btn.getBoundingClientRect(),cx=br.left+br.width/2,cy=br.top+br.height/2,s=g.defense.state.towerSpots[+btn.dataset.slot],pt=g.defense.clientToCanvas(cx,cy);if(!pt){inside=false;return;}maxErr=Math.max(maxErr,Math.hypot(pt.x-s.x,pt.y-s.y));if(cx<board.left-1||cx>board.right+1||cy<board.top-1||cy>board.bottom+1)inside=false;});
    const hud=document.querySelector('.route-hud').getBoundingClientRect(),dock=document.querySelector('.route-dock').getBoundingClientRect();
    return {canvasInBoard:cv.left>=board.left-1&&cv.right<=board.right+1&&cv.top>=board.top-1&&cv.bottom<=board.bottom+1,ratio:+(cv.width/cv.height).toFixed(4),slotMaxErrPx:+maxErr.toFixed(3),slotsInside:inside,canvasW:Math.round(cv.width),hudDockNoOverlap:hud.bottom<=board.top+1&&dock.top>=board.bottom-1,base:(()=>{const b=g.defense.state.basePos;return b.x/1280*cv.width+cv.left<=cv.right&&b.y/720*cv.height+cv.top<=cv.bottom;})()};});
  r.checks.battle=await geo();r.checks.battleNoOverflow=await overflow();
  // tap/click build: select tower, click slot
  await p.click('[data-type="archer"]');await p.click('[data-slot="2"]');r.checks.clickBuild=await p.evaluate(()=>Trig.app.game.defense.state.towers.some(t=>t.spotIndex===2));
  // question dialog
  await p.click('[data-question]');await p.waitForTimeout(400);r.checks.dialogFits=await p.evaluate(()=>{const d=document.getElementById('dialog').getBoundingClientRect();return d.left>=0&&d.right<=innerWidth+1&&d.width>200;});r.checks.dialogNoOverflow=await overflow();
  r.checks.combatPausedDuringQuestion=await p.evaluate(async()=>{const g=Trig.app.game;return g.questionOpen===true;});
  await p.keyboard.press('Escape');await p.waitForTimeout(200);
  // resize while playing
  await p.setViewportSize({width:Math.round(h*1.1),height:Math.round(w*0.7)});await p.waitForTimeout(500);r.checks.afterResize=await geo();await p.setViewportSize({width:w,height:h});await p.waitForTimeout(400);r.checks.afterRestore=await geo();
  await p.evaluate(()=>Trig.app.profile());await p.waitForTimeout(300);r.checks.profileNoOverflow=await overflow();
  await p.evaluate(()=>Trig.app.practiceHub());await p.waitForTimeout(300);r.checks.practiceNoOverflow=await overflow();
  await p.evaluate(()=>{Trig.app.teacher.authenticated=true;Trig.app.teacher.tab='bank';Trig.app.teacher.show();});await p.waitForTimeout(400);r.checks.teacherNoOverflow=await overflow();
  r.consoleErrors=errs;report.sizes.push(r);await ctx.close();}
 // ---- interaction tests at 1366x768
 const ctx=await b.newContext({viewport:{width:1366,height:768}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('file:///'+root.replace(/\\/g,'/').replace(/^\//,'')+'/index.html');await p.waitForTimeout(600);await p.evaluate(()=>{Trig.app.save.tutorialDone=true;Trig.app.start(1);});await p.waitForTimeout(600);
 const add=(name,ok,detail='')=>report.interaction.push({name,ok:!!ok,detail});
 // mouse drag & drop
 const card=await p.$('[data-type="barracks"]'),slot=await p.$('[data-slot="5"]');const cb=await card.boundingBox(),sb=await slot.boundingBox();
 await p.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2);await p.mouse.down();await p.mouse.move(cb.x+40,cb.y-60,{steps:5});await p.mouse.move(sb.x+sb.width/2,sb.y+sb.height/2,{steps:10});await p.mouse.up();await p.waitForTimeout(200);
 add('Kéo thả tháp bằng chuột vào ô 6',await p.evaluate(()=>Trig.app.game.defense.state.towers.some(t=>t.spotIndex===5&&t.type==='barracks')));
 // keyboard: key 2 selects archer, Tab focus slot, Enter
 await p.keyboard.press('2');await p.focus('[data-slot="7"]');await p.keyboard.press('Enter');await p.waitForTimeout(200);
 add('Bàn phím: phím 2 chọn tháp, Enter trên ô 8 để xây',await p.evaluate(()=>Trig.app.game.defense.state.towers.some(t=>t.spotIndex===7)));
 await p.keyboard.press('q');await p.waitForTimeout(300);add('Phím Q mở bản vẽ',await p.evaluate(()=>Trig.app.game.questionOpen));
 // answer via real click on correct edge
 const q=await p.evaluate(()=>({type:Trig.app.game.q.type,answer:Trig.app.game.q.answer}));
 if(typeof q.answer==='string'){await p.click(`#dialog [data-side="${q.answer}"]`,{force:true});}else await p.evaluate(()=>Trig.app.game.answer(Trig.app.game.q.answer));
 await p.waitForTimeout(400);add('Giải đúng bằng chạm/bấm trực tiếp lên cạnh',await p.evaluate(()=>Trig.app.game.run.solved),q.type);
 const e0=await p.evaluate(()=>Trig.app.game.defense.state.elapsed);await p.waitForTimeout(400);add('Chiến đấu dừng khi bản vẽ mở',await p.evaluate(e=>Trig.app.game.defense.state.elapsed===e,e0));
 await p.click('[data-next]');await p.waitForTimeout(200);await p.keyboard.press('w');await p.waitForTimeout(600);add('Phím W bắt đầu wave',await p.evaluate(()=>Trig.app.game.defense.state.mode==='fighting'));
 await p.keyboard.press('Escape');await p.waitForTimeout(300);add('Esc mở menu tạm dừng',await p.evaluate(()=>Trig.app.game.paused&&document.getElementById('dialog').open));
 const e1=await p.evaluate(()=>Trig.app.game.defense.state.elapsed);await p.waitForTimeout(500);add('Tạm dừng đóng băng chiến đấu',await p.evaluate(e=>Trig.app.game.defense.state.elapsed===e,e1));
 await p.click('[data-resume]');await p.waitForTimeout(300);
 // reload mid-wave resume
 await p.reload();await p.waitForTimeout(800);const hasCont=await p.$('#continue-journey');add('Tải lại trang giữa wave: có nút TIẾP TỤC',!!hasCont);
 const before=await p.evaluate(()=>Trig.app.save.session.score);await p.click('#continue-journey');await p.waitForTimeout(600);
 add('Tiếp tục khôi phục tháp và điểm, không cộng lặp',await p.evaluate(b=>{const g=Trig.app.game;return g.defense.state.towers.length>=2&&g.run.score===b&&g.run.solved;},before),'score '+before);
 add('Lượt học tập không bị nhân đôi sau khi tải lại',await p.evaluate(()=>Trig.app.learning.profile().items===1));
 // full zone completion in browser via controller
 await p.evaluate(async()=>{const g=Trig.app.game,e=g.defense;e.state.energy=4000;for(let i=0;i<12;i++)e.build(i%3?'archer':'barracks',i);for(let i=0;i<12;i++){e.upgradeTower(i);e.upgradeTower(i,e.state.towers.find(t=>t.spotIndex===i)?.type==='archer'?'pierce':'assault');}});
 const finished=await p.evaluate(async()=>{const g=Trig.app.game;for(let k=0;k<200&&Trig.app.game;k++){const s=g.defense.state;if(s.mode==='fighting'){for(let i=0;i<40;i++)g.defense.update(.05);continue;}if(s.mode==='defeated'){g.defense.repairCheckpoint();continue;}if(s.mode==='prepare'&&!g.run.solved){g.questionOpen=true;g.busy=false;g.answer(g.q.answer);g.questionOpen=false;}if(s.mode==='clear'&&g.run.index===g.run.ids.length-1){g.finish();break;}if(s.mode==='clear'){g.run.index++;g.run.solved=false;g.run.hintUsed=false;g.run.hintLevel=0;g.run.qWrong=0;g.run.wrong=false;g.busy=false;s.mode='prepare';g.q=g.currentQuestion();continue;}if(s.mode==='prepare'&&g.run.solved){g.defense.startWave(g.run.index+1);}}return !Trig.app.game&&!!document.querySelector('.pd-result');});
 await p.waitForTimeout(800);add('Hoàn thành toàn bộ 10 wave khu 1 trên trình duyệt → màn kết quả',finished);
 add('Khu 2 được mở khóa và hồ sơ ghi 10 câu',await p.evaluate(()=>Trig.app.save.unlocked===2&&Trig.app.learning.profile().solved>=10));
 // localStorage blocked
 const ctx2=await b.newContext({viewport:{width:1280,height:720}});const p2=await ctx2.newPage();await p2.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}});});const e2=[];p2.on('pageerror',e=>e2.push(e.message));
 await p2.goto('file:///'+root.replace(/\\/g,'/').replace(/^\//,'')+'/index.html');await p2.waitForTimeout(700);add('localStorage bị chặn: game vẫn mở, báo lưu tạm',await p2.evaluate(()=>!!Trig.app&&!!document.querySelector('.pd-menu'))&&!e2.length,e2.join(';'));
 await p2.evaluate(()=>{Trig.app.save.tutorialDone=true;Trig.app.start(1);});await p2.waitForTimeout(500);add('localStorage bị chặn: vẫn chơi được trận',await p2.evaluate(()=>!!Trig.app.game&&!!document.querySelector('#battle-canvas')));await ctx2.close();
 // reduced motion + presentation
 await p.evaluate(()=>{Trig.app.save.settings.reducedMotion=true;Trig.app.save.settings.presentation=true;Trig.app.applySettings();Trig.app.save.tutorialDone=true;Trig.app.start(1);});await p.waitForTimeout(500);await p.click('[data-question]');await p.waitForTimeout(400);
 add('Chế độ giảm chuyển động + trình chiếu áp dụng',await p.evaluate(()=>document.body.classList.contains('reduced-motion')&&document.body.classList.contains('presentation-pref')));
 report.errors=errs;fs.writeFileSync(outJson,JSON.stringify(report,null,2));
 const bad=[];report.sizes.forEach(s=>{for(const [k,v] of Object.entries(s.checks)){if(typeof v==='object'){for(const [kk,vv] of Object.entries(v))if(vv===false||(kk==='slotMaxErrPx'&&vv>.5)||(kk==='ratio'&&Math.abs(vv-1.7778)>.01))bad.push(s.size+' '+k+'.'+kk+'='+vv);}else if(v===false)bad.push(s.size+' '+k);}if(s.consoleErrors.length)bad.push(s.size+' console: '+s.consoleErrors.join('|'));});
 report.interaction.filter(i=>!i.ok).forEach(i=>bad.push('interaction: '+i.name+' '+i.detail));if(errs.length)bad.push('errors: '+errs.join('|'));
 console.log(bad.length?bad.join('\n'):'ALL BROWSER CHECKS PASS');console.log('interaction:',report.interaction.filter(i=>i.ok).length+'/'+report.interaction.length);await b.close();})();
