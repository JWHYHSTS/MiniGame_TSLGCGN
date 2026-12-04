/* Pháo đài Cơ Khí v4 — animated battlefield renderer.
   Reads the engine state (never mutates gameplay data) and draws at the fixed
   1280×720 logical size, so hit targets/drag coordinates stay aligned. */
(function(T){
  'use strict';
  const S=T.Sprites,TAU=Math.PI*2,W=1280,H=720;
  const BOSS_THRESHOLDS={m1_boss:[.6],m2_boss:[.65],m3_boss:[.5],m4_boss:[.45],m5_boss:[.6],m6_boss:[.65,.3]};
  const SCENES={1:'foundry',2:'clock',3:'pipes',4:'rail',5:'skyforge',6:'citadel'};
  class BattleRenderer{
    constructor(canvas,engine,opts={}){
      this.canvas=canvas;this.engine=engine;this.opts=opts;engine.attachCanvas(canvas);this.ctx=canvas.getContext('2d');
      this.t=0;this.particles=[];this.floats=[];this.bolts=[];this.rings=[];this.banners=[];this.shakeT=0;this.shakeMag=0;this.flash=0;this.baseFlash=0;
      this.towerFx=new WeakMap();this.enemyFx=new WeakMap();this.trails=new WeakMap();this.staticLayer=null;this.staticKey='';this.ambient=[];
      const st=engine.state;this.zone=st.mapId;this.scene=SCENES[st.mapId];this.accent=st.map.accent;this.pathLen=this.measure(st.path);
    }
    get reduced(){return !!this.opts.reduced?.();}
    measure(path){let L=0;for(let i=1;i<path.length;i++)L+=Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y);return L;}
    pointAt(path,d){for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],l=Math.hypot(b.x-a.x,b.y-a.y);if(d<=l){const k=d/l;return {x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,ang:Math.atan2(b.y-a.y,b.x-a.x)};}d-=l;}const a=path[path.length-2],b=path[path.length-1];return {x:b.x,y:b.y,ang:Math.atan2(b.y-a.y,b.x-a.x)};}
    ingest(){return [];}
    render(){this.draw(0);}

    /* ---------- event intake ---------- */
    fx(ev){const st=this.engine.state,R=this.reduced,many=R?.35:1;
      switch(ev.kind){
        case 'fire':{const f=this.tfx(ev.tower);f.fire=.12;f.aim=Math.atan2(ev.target.y-ev.tower.y,ev.target.x-ev.tower.x);break;}
        case 'tesla':{const f=this.tfx(ev.tower);f.fire=.16;const from={x:ev.tower.x,y:ev.tower.y-44};let prev=from;ev.targets.forEach((e,i)=>{this.bolts.push({a:{...prev},b:{x:e.x,y:e.y-6},life:.2,max:.2,col:ev.tower.branch==='overload'?'#ff9fd8':'#d9c4ff'});prev={x:e.x,y:e.y};});this.spark(ev.targets[0].x,ev.targets[0].y,'#e6d8ff',8*many);break;}
        case 'hit':{const type=ev.tower?.type,e=ev.enemy;this.efx(e).hit=.12;
          if(type==='ice'){this.burst(e.x,e.y,'#c9f1ff',8*many,90,'frost');}
          else if(type==='magic'){this.rings.push({x:e.x,y:e.y,r:6,max:46,life:.35,maxLife:.35,col:'#ffb0e2'});this.burst(e.x,e.y,'#ffcf9a',12*many,150,'spark');this.smoke(e.x,e.y,2);}
          else if(type==='archer'){this.spark(e.x,e.y,'#ffe28a',4*many);}
          else this.spark(e.x,e.y,'#dff8ff',3*many);
          break;}
        case 'kill':{const e=ev.enemy,boss=e.def?.boss;this.debris(e.x,e.y,boss?18:6,S.ZONE[this.zone].main);this.smoke(e.x,e.y,boss?8:3);this.rings.push({x:e.x,y:e.y,r:8,max:boss?120:40,life:.4,maxLife:.4,col:boss?'#ffd36b':'#9fe8ff'});
          if(boss){this.shake(14,.7);this.flash=.5;this.banner('ĐÃ HẠ '+e.def.name.toUpperCase(),'Robot chỉ huy bị đánh bại','#F5B942',2.6);}break;}
        case 'spawn':{const e=ev.enemy;this.efx(e).phase=Math.random()*10;if(e.def?.boss){this.banner('CẢNH BÁO · ROBOT CHỈ HUY',e.def.name+' — '+(T.RouteData.BOSS_SKILLS[e.type]?.name||''),'#EF6262',3,true);this.shake(8,.6);T.routeAudio?.sfx('boss');}
          this.rings.push({x:Math.max(20,e.x),y:e.y,r:4,max:30,life:.3,maxLife:.3,col:'#ff9b7a'});break;}
        case 'build':{const f=this.tfx(ev.tower);f.pop=1;this.rings.push({x:ev.tower.x,y:ev.tower.y+12,r:10,max:58,life:.45,maxLife:.45,col:'#F5B942'});this.burst(ev.tower.x,ev.tower.y+14,'#c9a77a',14*many,120,'dust');break;}
        case 'upgrade':{const f=this.tfx(ev.tower);f.pop=1;f.column=.9;this.burst(ev.tower.x,ev.tower.y,ev.tower.def.color,24*many,160,'spark');this.rings.push({x:ev.tower.x,y:ev.tower.y+12,r:12,max:70,life:.5,maxLife:.5,col:ev.tower.def.color});break;}
        case 'sell':{this.burst(ev.tower.x,ev.tower.y,'#F5B942',16*many,140,'coin');this.smoke(ev.tower.x,ev.tower.y,4);break;}
        case 'soldier':{this.rings.push({x:ev.soldier.x,y:ev.soldier.y,r:2,max:24,life:.3,maxLife:.3,col:'#9af5ff'});break;}
        case 'melee':{this.spark((ev.soldier.x+ev.enemy.x)/2,(ev.soldier.y+ev.enemy.y)/2-6,'#fff6c2',3*many);break;}
        case 'base':{this.baseFlash=.5;this.shake(ev.dmg>=10?16:6,ev.dmg>=10?.7:.25);this.burst(st.basePos.x,st.basePos.y-30,'#ff7a6a',14*many,170,'spark');this.smoke(st.basePos.x,st.basePos.y-30,3);break;}
        case 'clear':{this.banner(`ĐỢT ${ev.wave} ĐÃ BỊ CHẶN`,'+25 năng lượng thưởng · giải bản vẽ tiếp theo','#46C78B',2.4);this.confetti();break;}
        case 'wave':{const p=ev.plan;this.banner(`WAVE ${ev.wave} · ${(p?.name||'').toUpperCase()}`,p?`${p.count} robot đang tiến vào`:'', p?.boss?'#EF6262':'#38D9F5',2.2);break;}
        case 'energy':{this.floats.push({x:640,y:360,text:`+${ev.amount} ⚡ NĂNG LƯỢNG`,col:'#38D9F5',life:1.6,max:1.6,big:true});this.burst(640,360,'#38D9F5',26*many,220,'spark');break;}
        case 'repair':{this.rings.push({x:st.basePos.x,y:st.basePos.y-20,r:10,max:90,life:.6,maxLife:.6,col:'#46C78B'});this.burst(st.basePos.x,st.basePos.y-30,'#9ff5c2',18*many,140,'spark');break;}
      }
    }
    float(x,y,text,col){if(/XUẤT KÍCH|ĐÃ XÂY/.test(text))return;if(this.floats.length>34)this.floats.shift();this.floats.push({x,y,text,col,life:1.1,max:1.1});}
    banner(title,sub,col,dur=2.4,alarm=false){this.banners=this.banners.filter(b=>b.life>0.3).slice(-1);this.banners.push({title,sub,col,life:dur,max:dur,alarm});}
    shake(mag,dur){if(this.reduced)return;this.shakeMag=Math.max(this.shakeMag,mag);this.shakeT=Math.max(this.shakeT,dur);}
    tfx(t){let f=this.towerFx.get(t);if(!f){f={fire:0,aim:-Math.PI/4,pop:0,column:0};this.towerFx.set(t,f);}return f;}
    efx(e){let f=this.enemyFx.get(e);if(!f){f={hit:0,phase:Math.random()*10,lastX:e.x,facing:1};this.enemyFx.set(e,f);}return f;}
    add(p){if(this.particles.length>420)this.particles.splice(0,40);this.particles.push(p);}
    spark(x,y,col,n){for(let i=0;i<n;i++){const a=Math.random()*TAU,v=60+Math.random()*140;this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.25+Math.random()*.25,max:.5,col,size:1.5+Math.random()*2,kind:'spark',g:120});}}
    burst(x,y,col,n,speed,kind){for(let i=0;i<n;i++){const a=Math.random()*TAU,v=speed*(.3+Math.random()*.7);this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-(kind==='coin'?80:0),life:.5+Math.random()*.5,max:1,col,size:kind==='dust'?3+Math.random()*4:2+Math.random()*2.5,kind,g:kind==='frost'?20:kind==='dust'?40:220,rot:Math.random()*TAU});}}
    smoke(x,y,n){for(let i=0;i<n;i++)this.add({x:x+(Math.random()-.5)*14,y:y+(Math.random()-.5)*8,vx:(Math.random()-.5)*20,vy:-20-Math.random()*25,life:.9+Math.random()*.6,max:1.5,col:'#9aa7ad',size:6+Math.random()*6,kind:'smoke',g:-5});}
    debris(x,y,n,col){for(let i=0;i<n;i++){const a=Math.random()*TAU,v=80+Math.random()*160;this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-90,life:.7+Math.random()*.5,max:1.2,col:i%3?'#8fa3ae':col,size:3+Math.random()*3.5,kind:'gear',g:380,rot:Math.random()*TAU,spin:(Math.random()-.5)*14});}}
    confetti(){if(this.reduced)return;for(let i=0;i<40;i++){const col=['#F5B942','#38D9F5','#46C78B','#B87333'][i%4];this.add({x:640+(Math.random()-.5)*500,y:-10,vx:(Math.random()-.5)*60,vy:60+Math.random()*120,life:1.6+Math.random(),max:2.6,col,size:3+Math.random()*3,kind:'gear',g:60,rot:Math.random()*TAU,spin:(Math.random()-.5)*8});}}

    /* ---------- static layer: background + conveyor + pads ---------- */
    buildStatic(){const st=this.engine.state,img=this.engine.images()[st.map.background],ready=!!(img?.complete&&img.naturalWidth),key=st.mapId+':'+ready;if(this.staticKey===key&&this.staticLayer)return;
      const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
      if(ready)c.drawImage(img,0,0,W,H);else{c.fillStyle='#14212b';c.fillRect(0,0,W,H);}
      const vg=c.createRadialGradient(640,360,200,640,360,820);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(4,8,14,.55)');c.fillStyle=vg;c.fillRect(0,0,W,H);
      c.fillStyle='rgba(16,25,35,.18)';c.fillRect(0,0,W,H);
      // blueprint grid
      c.strokeStyle='rgba(56,217,245,.045)';c.lineWidth=1;for(let x=0;x<=W;x+=40){c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}for(let y=0;y<=H;y+=40){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
      const path=st.path,trace=()=>{c.beginPath();path.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));};
      c.lineCap='round';c.lineJoin='round';
      c.strokeStyle='rgba(0,0,0,.55)';c.lineWidth=92;trace();c.save();c.translate(0,8);c.stroke();c.restore();
      c.strokeStyle='#3b2a1c';c.lineWidth=80;trace();c.stroke();
      c.strokeStyle='#B87333';c.lineWidth=74;trace();c.stroke();
      c.strokeStyle='#4f3a25';c.lineWidth=68;trace();c.stroke();
      c.strokeStyle='#1c252c';c.lineWidth=60;trace();c.stroke();
      // rollers across belt
      c.save();c.strokeStyle='rgba(120,140,150,.22)';c.lineWidth=3;for(let d=0;d<this.pathLen;d+=16){const p=this.pointAt(path,d),nx=-Math.sin(p.ang),ny=Math.cos(p.ang);c.beginPath();c.moveTo(p.x+nx*27,p.y+ny*27);c.lineTo(p.x-nx*27,p.y-ny*27);c.stroke();}c.restore();
      // rivets along copper rails
      c.fillStyle='rgba(245,214,160,.55)';for(let d=10;d<this.pathLen;d+=36){const p=this.pointAt(path,d),nx=-Math.sin(p.ang),ny=Math.cos(p.ang);for(const s of [-1,1]){c.beginPath();c.arc(p.x+nx*s*34,p.y+ny*s*34,1.8,0,TAU);c.fill();}}
      // tower pads
      st.towerSpots.forEach(sp=>{c.save();c.translate(sp.x,sp.y);c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,6,34,14,0,0,TAU);c.fill();
        c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU+TAU/12;c.lineTo(Math.cos(a)*30,Math.sin(a)*24);}c.closePath();c.fillStyle=S.lin(c,0,-24,0,24,['#3d4e5a','#1b262e']);c.fill();c.strokeStyle='rgba(184,115,51,.75)';c.lineWidth=2;c.stroke();
        c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU+TAU/12;c.lineTo(Math.cos(a)*22,Math.sin(a)*17);}c.closePath();c.strokeStyle='rgba(56,217,245,.18)';c.lineWidth=1.5;c.stroke();
        c.fillStyle='rgba(245,214,160,.7)';for(let i=0;i<6;i++){const a=i/6*TAU+TAU/12;c.beginPath();c.arc(Math.cos(a)*26,Math.sin(a)*20,1.6,0,TAU);c.fill();}c.restore();});
      // spawn gate
      const g=path[1];c.save();c.translate(0,g.y);c.fillStyle='#2a3842';c.fillRect(0,-46,26,92);c.fillStyle='#B87333';c.fillRect(22,-50,8,100);for(let i=-40;i<40;i+=14){c.fillStyle='#F59E42';c.fillRect(2,i,18,7);}c.restore();
      this.staticLayer=cv;this.staticKey=key;
      this.ambient=this.makeAmbient();
    }
    makeAmbient(){const list=[],n={foundry:26,clock:14,pipes:10,rail:16,skyforge:8,citadel:22}[this.scene]||12;for(let i=0;i<n;i++)list.push({x:Math.random()*W,y:Math.random()*H,v:.4+Math.random(),s:Math.random()});return list;}
    drawAmbient(c){const t=this.reduced?0:this.t,sc=this.scene;
      c.save();
      // corner gears (all zones) — low alpha, rotate slowly
      for(const [x,y,r,dir] of [[40,40,58,1],[1240,690,72,-1],[1236,36,40,1]]){c.globalAlpha=.13;S.gear(c,x,y,r,12,t*.25*dir,'#B87333','#F5B942',.25);}
      c.globalAlpha=1;
      if(sc==='foundry'||sc==='citadel'){for(const p of this.ambient){const y=H-((p.y+t*30*p.v)%H),x=p.x+Math.sin(t+p.s*9)*10;c.globalAlpha=.25+.35*p.s;c.fillStyle=sc==='citadel'?'#ff7b6a':'#ffb15c';c.beginPath();c.arc(x,y,1+p.s*1.8,0,TAU);c.fill();}}
      if(sc==='clock'){c.globalAlpha=.12;const cx=1080,cy=560;c.strokeStyle='#F2D79B';c.lineWidth=3;c.beginPath();c.arc(cx,cy,110,0,TAU);c.stroke();c.lineWidth=6;c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.cos(t*.5)*90,cy+Math.sin(t*.5)*90);c.stroke();c.lineWidth=8;c.beginPath();c.moveTo(cx,cy);c.lineTo(cx+Math.cos(t*.05)*60,cy+Math.sin(t*.05)*60);c.stroke();
        for(const p of this.ambient){c.globalAlpha=.08+.08*Math.sin(t*2+p.s*9);c.fillStyle='#7FE3EA';c.beginPath();c.arc(p.x,p.y,1.5+p.s*2,0,TAU);c.fill();}}
      if(sc==='pipes'){for(const p of this.ambient){const k=((t*.25*p.v)+p.s)%1,x=p.x,y=p.y-k*60;c.globalAlpha=(1-k)*.22;c.fillStyle='#e8f3f2';c.beginPath();c.arc(x,y,8+k*22,0,TAU);c.fill();}}
      if(sc==='rail'){c.strokeStyle='rgba(211,198,250,.10)';c.lineWidth=2;for(const p of this.ambient){const x=(p.x+t*240*p.v)%(W+200)-100;c.beginPath();c.moveTo(x,p.y);c.lineTo(x-60-p.s*80,p.y);c.stroke();}}
      if(sc==='skyforge'){for(const p of this.ambient){const x=(p.x+t*14*p.v)%(W+300)-150;c.globalAlpha=.07+.05*p.s;c.fillStyle='#eaf6ff';c.beginPath();c.ellipse(x,p.y*.6,90+p.s*60,22+p.s*10,0,0,TAU);c.fill();}
        const ax=(t*22)%(W+260)-130;c.globalAlpha=.22;c.fillStyle='#1d3a52';c.beginPath();c.ellipse(ax,70,60,16,0,0,TAU);c.fill();c.fillRect(ax-14,84,28,10);}
      if(sc==='citadel'){for(const [x,y] of [[30,690],[1250,330],[640,24]]){c.globalAlpha=.25+.35*(Math.sin(t*4+x)>.6?1:0);c.fillStyle='#ff4f6a';c.beginPath();c.arc(x,y,7,0,TAU);c.fill();}}
      c.restore();
    }
    drawConveyor(c){const st=this.engine.state,t=this.reduced?0:this.t,speed=st.mode==='fighting'?42:16,spacing=46,off=(t*speed)%spacing;c.save();c.strokeStyle=this.accent;c.lineWidth=3.5;c.lineCap='round';c.lineJoin='round';c.globalAlpha=.42;
      for(let d=off;d<this.pathLen;d+=spacing){const p=this.pointAt(st.path,d);if(p.x<-10)continue;c.save();c.translate(p.x,p.y);c.rotate(p.ang);c.beginPath();c.moveTo(-6,-11);c.lineTo(5,0);c.lineTo(-6,11);c.stroke();c.restore();}
      c.restore();}

    /* ---------- main draw ---------- */
    draw(dt=0){const c=this.ctx;if(!c)return;const st=this.engine.state;if(typeof document!=='object')return;this.buildStatic();this.t+=dt;this.step(dt);
      c.save();if(this.shakeT>0&&!this.reduced){const m=this.shakeMag*Math.min(1,this.shakeT*2);c.translate((Math.random()-.5)*m,(Math.random()-.5)*m);}
      c.drawImage(this.staticLayer,0,0);this.drawAmbient(c);this.drawConveyor(c);this.drawSpots(c);this.drawBase(c);this.drawRange(c);
      // depth-sorted units
      const units=[];st.towers.forEach(o=>units.push(['t',o,o.y]));st.soldiers.forEach(o=>{if(!o.dead)units.push(['s',o,o.y]);});st.enemies.forEach(o=>{if(!o.dead)units.push(['e',o,o.y+((o.size||38)*.35)]);});units.sort((a,b)=>a[2]-b[2]);
      for(const [k,o] of units){if(k==='t')this.drawTower(c,o);else if(k==='s')this.drawSoldier(c,o);else this.drawEnemy(c,o);}
      this.drawProjectiles(c,dt);this.drawBolts(c);this.drawRings(c);this.drawParticles(c);this.drawDragGhost(c);this.drawFloats(c);
      c.restore();
      this.drawOverlay(c);
    }
    step(dt){if(dt<=0)return;this.shakeT=Math.max(0,this.shakeT-dt);if(this.shakeT===0)this.shakeMag=0;this.flash=Math.max(0,this.flash-dt);this.baseFlash=Math.max(0,this.baseFlash-dt);
      for(const p of this.particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.g||0)*dt;p.vx*=1-dt*1.5;p.life-=dt;if(p.rot!==undefined)p.rot+=(p.spin||3)*dt;}
      this.particles=this.particles.filter(p=>p.life>0);
      this.floats.forEach(f=>{f.life-=dt;f.y-=(f.big?18:34)*dt;});this.floats=this.floats.filter(f=>f.life>0);
      this.bolts.forEach(b=>b.life-=dt);this.bolts=this.bolts.filter(b=>b.life>0);
      this.rings.forEach(r=>r.life-=dt);this.rings=this.rings.filter(r=>r.life>0);
      this.banners.forEach(b=>b.life-=dt);this.banners=this.banners.filter(b=>b.life>0);
      for(const t of this.engine.state.towers){const f=this.towerFx.get(t);if(f){f.fire=Math.max(0,f.fire-dt);f.pop=Math.max(0,f.pop-dt*2.4);f.column=Math.max(0,f.column-dt);}}
      for(const e of this.engine.state.enemies){const f=this.efx(e);f.hit=Math.max(0,f.hit-dt);const dx=e.x-f.lastX;if(Math.abs(dx)>.05)f.facing=dx<0?-1:1;f.lastX=e.x;}
      // idle turret sway when no target
      if(!this.reduced&&Math.random()<.02&&this.engine.state.mode!=='fighting')this.engine.state.towers.forEach(t=>{const f=this.tfx(t);f.aim+=(Math.random()-.5)*.6;});
    }
    drawSpots(c){const st=this.engine.state,sel=this.opts.selectedType?.(),drag=st.dragPreview,t=this.reduced?0:this.t;
      st.towerSpots.forEach((sp,i)=>{if(st.towers.some(t=>t.spotIndex===i))return;const cand=drag&&drag.spotIndex===i,hot=!!sel||!!drag;const pulse=.5+.5*Math.sin(t*4+i);c.save();c.translate(sp.x,sp.y);
        if(hot){c.globalAlpha=cand?.95:.35+.35*pulse;c.strokeStyle=cand?(drag.valid?'#46C78B':'#EF6262'):'#38D9F5';c.lineWidth=cand?4:2.5;c.beginPath();for(let k=0;k<6;k++){const a=k/6*TAU+TAU/12;c.lineTo(Math.cos(a)*(32+pulse*3),Math.sin(a)*(26+pulse*2));}c.closePath();c.stroke();c.globalAlpha=1;}
        c.fillStyle=cand?(drag.valid?'#9ff5c2':'#ffb0b0'):hot?'#bff4ff':'rgba(241,245,249,.55)';c.font='800 24px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(cand?(drag.valid?'✓':'×'):'+',0,1);c.restore();});
    }
    drawBase(c){const st=this.engine.state,bp=st.basePos,t=this.reduced?0:this.t,im=this.engine.images()['assets/images/castle.svg'];c.save();
      const glow=c.createRadialGradient(bp.x-20,bp.y-30,10,bp.x-20,bp.y-30,110);glow.addColorStop(0,`rgba(56,217,245,${.22+.08*Math.sin(t*2)})`);glow.addColorStop(1,'rgba(56,217,245,0)');c.fillStyle=glow;c.beginPath();c.arc(bp.x-20,bp.y-30,110,0,TAU);c.fill();
      S.gear(c,bp.x-20,bp.y-28,52,14,t*.4,'rgba(184,115,51,.55)','rgba(245,185,66,.6)',.0);
      if(im?.complete&&im.naturalWidth)c.drawImage(im,bp.x-82,bp.y-100,124,116);
      if(this.baseFlash>0){c.globalAlpha=this.baseFlash*1.4;c.fillStyle='#ff4f4f';c.beginPath();c.arc(bp.x-20,bp.y-40,64,0,TAU);c.fill();c.globalAlpha=1;}
      const ratio=st.baseHp/st.maxHp,bw=110,x=bp.x-20-bw/2,y=bp.y-118;S.rr(c,x-2,y-2,bw+4,14,7);c.fillStyle='rgba(8,12,18,.85)';c.fill();
      S.rr(c,x,y,bw*ratio,10,5);c.fillStyle=ratio>.5?'#46C78B':ratio>.25?'#F59E42':'#EF6262';c.fill();
      c.fillStyle='#F1F5F9';c.font='800 12px system-ui,sans-serif';c.textAlign='center';c.fillText(`CĂN CỨ ${st.baseHp}/${st.maxHp}`,bp.x-20,y-6);c.restore();}
    drawRange(c){const st=this.engine.state,tw=st.selectedTower;if(!tw)return;const t=this.reduced?0:this.t;c.save();
      if(tw.type==='barracks'){c.strokeStyle='rgba(56,217,245,.6)';c.setLineDash([6,6]);c.lineDashOffset=-t*20;c.beginPath();c.arc(tw.x,tw.y,40,0,TAU);c.stroke();}
      else{const r=this.engine.towerStats(tw).range,g=c.createRadialGradient(tw.x,tw.y,10,tw.x,tw.y,r);g.addColorStop(0,'rgba(56,217,245,.03)');g.addColorStop(1,'rgba(56,217,245,.12)');c.fillStyle=g;c.beginPath();c.arc(tw.x,tw.y,r,0,TAU);c.fill();c.strokeStyle='rgba(56,217,245,.7)';c.lineWidth=2;c.setLineDash([10,8]);c.lineDashOffset=-t*24;c.stroke();}
      c.restore();}
    drawTower(c,tw){const f=this.tfx(tw),t=this.reduced?0:this.t;
      if(tw.type!=='barracks'){const tgt=this.engine.state.enemies.find(e=>!e.dead&&Math.hypot(e.x-tw.x,e.y-tw.y)<=this.engine.towerStats(tw).range);if(tgt){const want=Math.atan2(tgt.y-tw.y,tgt.x-tw.x);let d=want-f.aim;while(d>Math.PI)d-=TAU;while(d<-Math.PI)d+=TAU;f.aim+=d*.25;}}
      if(f.column>0){c.save();c.globalAlpha=f.column*.6;const g=c.createLinearGradient(0,tw.y-160,0,tw.y+20);g.addColorStop(0,'rgba(245,185,66,0)');g.addColorStop(1,tw.def.color);c.fillStyle=g;c.fillRect(tw.x-22,tw.y-160,44,180);c.restore();}
      c.save();c.translate(tw.x,tw.y);c.scale(1.32,1.32);c.translate(-tw.x,-tw.y);S.drawTower(c,{...tw,_aim:f.aim,_fire:f.fire,_pop:f.pop},t);c.restore();
      if(this.engine.state.selectedTower===tw){c.save();c.strokeStyle='#F5B942';c.lineWidth=2.5;c.beginPath();c.ellipse(tw.x,tw.y+16,36,13,0,0,TAU);c.stroke();c.restore();}}
    drawSoldier(c,s){const t=this.reduced?0:this.t;c.save();c.translate(s.x,s.y);c.scale(1.45,1.45);c.translate(-s.x,-s.y);S.drawSoldier(c,s,t);c.restore();
      const bw=30,r=Math.max(0,s.hp/s.maxHp);c.fillStyle='rgba(8,12,18,.8)';S.rr(c,s.x-bw/2,s.y-36,bw,5,2.5);c.fill();c.fillStyle=r>.4?'#46C78B':'#EF6262';S.rr(c,s.x-bw/2,s.y-36,bw*r,5,2.5);c.fill();
      if(s.swing>0)s.swing=Math.max(0,s.swing-1/60);}
    drawEnemy(c,e){const f=this.efx(e),t=this.reduced?0:this.t,boss=e.def?.boss;
      if(this.engine.state.selectedEnemy===e){c.save();c.strokeStyle=boss?'#F5B942':'#38D9F5';c.lineWidth=2.5;c.setLineDash([5,4]);c.lineDashOffset=-t*20;c.beginPath();c.arc(e.x,e.y,e.size*.7,0,TAU);c.stroke();c.restore();}
      c.save();if(boss){c.globalAlpha=.35+.15*Math.sin(t*5);const g=c.createRadialGradient(e.x,e.y,10,e.x,e.y,e.size);g.addColorStop(0,'rgba(239,98,98,.5)');g.addColorStop(1,'rgba(239,98,98,0)');c.fillStyle=g;c.beginPath();c.arc(e.x,e.y,e.size,0,TAU);c.fill();c.globalAlpha=1;}
      S.drawEnemy(c,{type:e.type,x:e.x,y:e.y,size:e.size,facing:f.facing,phase:f.phase,slowFactor:e.slowFactor,bossStage:e.bossStage},t);
      if(f.hit>0){c.globalCompositeOperation='lighter';c.globalAlpha=f.hit*4;c.fillStyle='#ffffff';c.beginPath();c.arc(e.x,e.y,e.size*.42,0,TAU);c.fill();c.globalCompositeOperation='source-over';c.globalAlpha=1;}
      if(e.slowFactor<1){c.globalAlpha=.5;c.strokeStyle='#bff2ff';c.lineWidth=1.5;for(let i=0;i<5;i++){const a=i/5*TAU+t;const r=e.size*.45;c.beginPath();c.moveTo(e.x+Math.cos(a)*r*.6,e.y+Math.sin(a)*r*.6);c.lineTo(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r);c.stroke();}c.fillStyle='rgba(150,220,255,.18)';c.beginPath();c.arc(e.x,e.y,e.size*.48,0,TAU);c.fill();c.globalAlpha=1;}
      if(e.shield>0){c.save();c.globalAlpha=.35+.15*Math.sin(t*6);c.strokeStyle='#8fd0ff';c.lineWidth=2;c.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU+t*.5,r=e.size*.62;c.lineTo(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r);}c.closePath();c.fillStyle='rgba(100,180,255,.16)';c.fill();c.stroke();c.restore();}
      c.restore();
      if(!boss){const bw=40,y=e.y-e.size*.72,r=Math.max(0,e.hp/e.maxHp);c.fillStyle='rgba(8,12,18,.82)';S.rr(c,e.x-bw/2-1,y-1,bw+2,7,3.5);c.fill();c.fillStyle=r>.5?'#46C78B':r>.25?'#F59E42':'#EF6262';S.rr(c,e.x-bw/2,y,bw*r,5,2.5);c.fill();if(e.armor>0){c.fillStyle='#cfd8de';c.font='700 9px system-ui,sans-serif';c.textAlign='left';c.fillText('⛨'+e.armor,e.x+bw/2+3,y+5);}}
      else{c.fillStyle='#F5B942';c.font='900 11px system-ui,sans-serif';c.textAlign='center';c.fillText('👑',e.x,e.y-e.size*.78);}}
    drawProjectiles(c,dt){const st=this.engine.state;for(const p of st.projectiles){if(p.dead)continue;let tr=this.trails.get(p);if(!tr){tr=[];this.trails.set(p,tr);}if(dt>0){tr.push({x:p.x,y:p.y});if(tr.length>7)tr.shift();}
        const type=p.tower?.type;c.save();
        if(type==='ice'){c.globalAlpha=.6;tr.forEach((q,i)=>{c.fillStyle='#d9f6ff';c.globalAlpha=i/tr.length*.5;c.beginPath();c.arc(q.x,q.y,2+i*.5,0,TAU);c.fill();});c.globalAlpha=1;c.shadowBlur=12;c.shadowColor='#7fe0ff';c.fillStyle='#e8fbff';c.beginPath();c.arc(p.x,p.y,6,0,TAU);c.fill();}
        else if(type==='magic'){c.strokeStyle='rgba(255,176,226,.5)';c.lineWidth=5;c.beginPath();tr.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.stroke();c.shadowBlur=14;c.shadowColor='#ff7ac8';c.fillStyle='#ffd0ef';c.beginPath();c.arc(p.x,p.y,7,0,TAU);c.fill();c.fillStyle='#5a2140';c.beginPath();c.arc(p.x,p.y,3,0,TAU);c.fill();}
        else{c.strokeStyle='rgba(255,226,138,.8)';c.lineWidth=2.5;c.beginPath();tr.forEach((q,i)=>i?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y));c.lineTo(p.x,p.y);c.stroke();c.fillStyle='#fff6cf';c.beginPath();c.arc(p.x,p.y,3.2,0,TAU);c.fill();}
        c.restore();}}
    drawBolts(c){for(const b of this.bolts){c.save();c.globalAlpha=b.life/b.max;c.strokeStyle=b.col;c.lineWidth=3;c.shadowBlur=14;c.shadowColor=b.col;c.beginPath();c.moveTo(b.a.x,b.a.y);const n=7;for(let i=1;i<n;i++){const k=i/n;c.lineTo(b.a.x+(b.b.x-b.a.x)*k+(Math.random()-.5)*18,b.a.y+(b.b.y-b.a.y)*k+(Math.random()-.5)*18);}c.lineTo(b.b.x,b.b.y);c.stroke();c.lineWidth=1.2;c.strokeStyle='#ffffff';c.stroke();c.restore();}}
    drawRings(c){for(const r of this.rings){const k=1-r.life/r.maxLife;c.save();c.globalAlpha=(1-k)*.85;c.strokeStyle=r.col;c.lineWidth=3*(1-k)+1;c.beginPath();c.arc(r.x,r.y,r.r+(r.max-r.r)*k,0,TAU);c.stroke();c.restore();}}
    drawParticles(c){if(this.reduced&&this.particles.length>60)this.particles.length=60;for(const p of this.particles){const a=Math.max(0,p.life/p.max);c.save();c.globalAlpha=p.kind==='smoke'?a*.35:a;c.fillStyle=p.col;
        if(p.kind==='gear'){S.gear(c,p.x,p.y,p.size,6,p.rot,p.col,null,.3);}else if(p.kind==='frost'){c.translate(p.x,p.y);c.rotate(p.rot||0);c.strokeStyle=p.col;c.lineWidth=1.3;for(let i=0;i<3;i++){c.rotate(Math.PI/3);c.beginPath();c.moveTo(-p.size,0);c.lineTo(p.size,0);c.stroke();}}
        else if(p.kind==='coin'){c.fillStyle='#F5B942';c.beginPath();c.ellipse(p.x,p.y,p.size*1.2,p.size*1.2*Math.abs(Math.cos(p.rot||0)),0,0,TAU);c.fill();}
        else if(p.kind==='smoke'){c.beginPath();c.arc(p.x,p.y,p.size*(1.6-a*.6),0,TAU);c.fill();}
        else{c.beginPath();c.arc(p.x,p.y,p.size,0,TAU);c.fill();}c.restore();}}
    drawDragGhost(c){const dp=this.engine.state.dragPreview;if(!dp||dp.spotIndex<0)return;c.save();c.globalAlpha=dp.valid?.8:.4;S.drawTower(c,{type:dp.type,level:1,x:dp.x,y:dp.y,_aim:-Math.PI/4},this.t);c.restore();
      if(dp.type!=='barracks'){const r=T.Defense.TYPES[dp.type].range;c.save();c.strokeStyle=dp.valid?'rgba(70,199,139,.7)':'rgba(239,98,98,.6)';c.setLineDash([8,8]);c.lineWidth=2;c.beginPath();c.arc(dp.x,dp.y,r,0,TAU);c.stroke();c.restore();}}
    drawFloats(c){for(const f of this.floats){const a=Math.min(1,f.life/f.max*1.6);c.save();c.globalAlpha=a;c.font=f.big?'900 30px system-ui,sans-serif':'800 13px system-ui,sans-serif';c.textAlign='center';c.lineWidth=f.big?5:3;c.strokeStyle='rgba(8,12,18,.85)';c.strokeText(f.text,f.x,f.y);c.fillStyle=f.col||'#fff';c.fillText(f.text,f.x,f.y);c.restore();}}
    drawOverlay(c){const st=this.engine.state,t=this.reduced?0:this.t;
      const ratio=st.baseHp/st.maxHp;if(ratio<=.3&&st.mode==='fighting'){const a=.18+.12*Math.sin(t*5);const g=c.createRadialGradient(640,360,260,640,360,760);g.addColorStop(0,'rgba(239,98,98,0)');g.addColorStop(1,`rgba(239,98,98,${a})`);c.fillStyle=g;c.fillRect(0,0,W,H);}
      if(this.flash>0){c.fillStyle=`rgba(255,240,200,${this.flash*.5})`;c.fillRect(0,0,W,H);}
      const boss=st.enemies.find(e=>!e.dead&&e.def?.boss);if(boss)this.bossBar(c,boss);
      for(const b of this.banners){const k=1-b.life/b.max,inK=Math.min(1,k*6),outK=Math.min(1,b.life*2.5),a=Math.min(inK,outK),y=boss?150:118,slide=this.reduced?0:(1-inK)*-40;c.save();c.globalAlpha=a;c.translate(640,y+slide);
        if(b.alarm){c.save();c.globalAlpha=a*.85;for(let i=-12;i<12;i++){c.fillStyle=i%2?'#EF6262':'#1b1b1b';c.beginPath();c.moveTo(i*40,-48);c.lineTo(i*40+20,-48);c.lineTo(i*40+10,-40);c.lineTo(i*40-10,-40);c.closePath();c.fill();c.beginPath();c.moveTo(i*40,40);c.lineTo(i*40+20,40);c.lineTo(i*40+10,48);c.lineTo(i*40-10,48);c.closePath();c.fill();}c.restore();}
        S.rr(c,-330,-40,660,80,12);c.fillStyle='rgba(10,16,24,.88)';c.fill();c.strokeStyle=b.col;c.lineWidth=2;c.stroke();S.rr(c,-330,-40,8,80,4);c.fillStyle=b.col;c.fill();
        c.fillStyle=b.col;c.font='900 28px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(b.title,0,-10);c.fillStyle='#cdd8e0';c.font='600 15px system-ui,sans-serif';c.fillText(b.sub,0,20);c.restore();}
    }
    bossBar(c,e){const x=340,w=600,y=16,r=Math.max(0,e.hp/e.maxHp),skill=T.RouteData.BOSS_SKILLS[e.type];c.save();S.rr(c,x-12,y-6,w+24,58,10);c.fillStyle='rgba(10,16,24,.9)';c.fill();c.strokeStyle='#EF6262';c.lineWidth=1.5;c.stroke();
      c.fillStyle='#F1F5F9';c.font='900 14px system-ui,sans-serif';c.textAlign='left';c.textBaseline='alphabetic';c.fillText('👑 '+e.def.name.toUpperCase(),x,y+12);c.textAlign='right';c.fillStyle='#F5B942';c.font='700 12px system-ui,sans-serif';c.fillText('⚡ '+(skill?.name||'')+(e.bossStage?' · ĐÃ KÍCH HOẠT':''),x+w,y+12);
      S.rr(c,x,y+20,w,16,8);c.fillStyle='#2a1518';c.fill();const g=c.createLinearGradient(x,0,x+w,0);g.addColorStop(0,'#EF6262');g.addColorStop(1,'#F59E42');S.rr(c,x,y+20,w*r,16,8);c.fillStyle=g;c.fill();
      if(e.shield>0){S.rr(c,x,y+20,w*Math.min(1,e.shield/e.maxHp),16,8);c.fillStyle='rgba(143,208,255,.65)';c.fill();}
      (BOSS_THRESHOLDS[e.type]||[]).forEach(th=>{c.fillStyle='#F1F5F9';c.fillRect(x+w*th-1,y+17,2,22);});
      c.fillStyle='#F1F5F9';c.font='800 11px system-ui,sans-serif';c.textAlign='center';c.fillText(`${Math.ceil(e.hp)} / ${Math.ceil(e.maxHp)}`,x+w/2,y+32);c.restore();}
  }
  T.BattleRenderer=BattleRenderer;
})(Trig);
