/* Pháo đài Cơ Khí v4 — procedural, animated steampunk sprites.
   Every robot archetype has its own silhouette (not a recolour of one model).
   Pure Canvas 2D drawing; no external assets, works offline. */
(function(T){
  'use strict';
  const TAU=Math.PI*2;
  const ZONE={
    1:{main:'#E0843A',dark:'#5a2f17',light:'#FFC27A',eye:'#FFE08A'},
    2:{main:'#C9A15A',dark:'#4a3a1d',light:'#F2D79B',eye:'#7FE3EA'},
    3:{main:'#7FB08A',dark:'#24402f',light:'#BFE3B9',eye:'#C9FF8A'},
    4:{main:'#9C86D8',dark:'#2f2552',light:'#D3C6FA',eye:'#FFD36B'},
    5:{main:'#6FB4E0',dark:'#1d3a52',light:'#BFE6FF',eye:'#FF9D61'},
    6:{main:'#D8664E',dark:'#3d1712',light:'#FFB49E',eye:'#FF4F6A'}
  };
  const STEEL={hi:'#9fb3bf',mid:'#5d7280',lo:'#2a3842',ink:'#0d161d'};

  function rr(c,x,y,w,h,r){c.beginPath();if(c.roundRect){c.roundRect(x,y,w,h,r);return;}r=Math.min(r,w/2,h/2);c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
  function circle(c,x,y,r){c.beginPath();c.arc(x,y,r,0,TAU);}
  function gearPath(c,x,y,r,teeth,rot=0,depth=.22){c.beginPath();const n=teeth*2;for(let i=0;i<=n*2;i++){const a=rot+i/(n*2)*TAU,rad=(Math.floor(i/2)%2===0)?r:r*(1-depth);c.lineTo(x+Math.cos(a)*rad,y+Math.sin(a)*rad);}c.closePath();}
  function gear(c,x,y,r,teeth,rot,fill,stroke,hole=.35){gearPath(c,x,y,r,teeth,rot);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=Math.max(1,r*.08);c.stroke();}circle(c,x,y,r*hole);c.fillStyle=STEEL.ink;c.fill();}
  function lin(c,x0,y0,x1,y1,stops){const g=c.createLinearGradient(x0,y0,x1,y1);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;}
  function metal(c,y0,y1,a=STEEL.hi,b=STEEL.lo){return lin(c,0,y0,0,y1,[a,b]);}
  function rivets(c,pts,r=1.6){c.fillStyle='#e8d9b5';pts.forEach(([x,y])=>{circle(c,x,y,r);c.fill();});}
  function eye(c,x,y,r,color,t){const pulse=.75+.25*Math.sin(t*6);c.save();c.shadowBlur=r*3;c.shadowColor=color;circle(c,x,y,r);c.fillStyle=color;c.globalAlpha=pulse;c.fill();c.restore();circle(c,x-r*.3,y-r*.3,r*.35);c.fillStyle='#fff';c.fill();}
  function shadow(c,w,y){c.fillStyle='rgba(0,0,0,.32)';c.beginPath();c.ellipse(0,y,w,w*.28,0,0,TAU);c.fill();}
  function leg(c,x,y,len,ang,w,col){c.save();c.translate(x,y);c.rotate(ang);rr(c,-w/2,0,w,len,w/2);c.fillStyle=col;c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1;c.stroke();rr(c,-w*.8,len-w*.6,w*1.6,w*.9,2);c.fillStyle=STEEL.lo;c.fill();c.restore();}
  function treads(c,w,h,y,t,col){rr(c,-w/2,y,w,h,h/2);c.fillStyle=STEEL.ink;c.fill();c.strokeStyle=col;c.lineWidth=1.5;c.stroke();const n=Math.floor(w/7);c.fillStyle=STEEL.mid;for(let i=0;i<n;i++){const x=-w/2+((i*7+t*40)%w);rr(c,x,y+1,3,h-2,1);c.fill();}for(const k of [-.32,0,.32]){circle(c,k*w,y+h/2,h*.32);c.fillStyle=STEEL.lo;c.fill();}}
  function rotor(c,x,y,r,t,speed=30){c.save();c.translate(x,y);c.globalAlpha=.55;c.fillStyle='#d9f3ff';for(let i=0;i<3;i++){c.rotate(t*speed/3+i*TAU/3);c.beginPath();c.ellipse(r*.5,0,r*.5,r*.12,0,0,TAU);c.fill();}c.restore();circle(c,x,y,r*.18);c.fillStyle=STEEL.lo;c.fill();}

  /* ---------- 12 standard robots ---------- */
  const ROBOTS={
    scout(c,p,t){ // m1_a: light biped, round head, antenna
      const s=Math.sin(t*10);shadow(c,12,19);
      leg(c,-5,5,13,s*.5,4,STEEL.mid);leg(c,5,5,13,-s*.5,4,STEEL.mid);
      rr(c,-10,-6,20,14,5);c.fillStyle=lin(c,0,-6,0,8,[p.light,p.main]);c.fill();c.strokeStyle=p.dark;c.lineWidth=1.4;c.stroke();
      circle(c,0,-13,9);c.fillStyle=metal(c,-22,-4);c.fill();c.stroke();eye(c,2,-13,3.5,p.eye,t);
      c.strokeStyle=STEEL.hi;c.lineWidth=1.3;c.beginPath();c.moveTo(-3,-21);c.lineTo(-6,-28);c.stroke();circle(c,-6,-29,2);c.fillStyle=p.eye;c.fill();
    },
    spider(c,p,t){ // m1_b: low quad-leg infiltrator
      shadow(c,16,14);const s=t*12;
      for(let i=0;i<4;i++){const side=i<2?-1:1,ph=Math.sin(s+i*1.7)*.35;c.save();c.translate(side*8,0);c.rotate(side*(.9+ph));c.strokeStyle=STEEL.mid;c.lineWidth=3;c.beginPath();c.moveTo(0,0);c.lineTo(side*9,6);c.lineTo(side*12,13+(i%2)*2);c.stroke();c.restore();}
      c.beginPath();c.ellipse(0,0,14,9,0,0,TAU);c.fillStyle=lin(c,0,-9,0,9,[p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.3;c.stroke();
      rr(c,-8,-5,16,4,2);c.fillStyle=STEEL.lo;c.fill();eye(c,-4,-3,2.4,p.eye,t);eye(c,4,-3,2.4,p.eye,t+1);
    },
    clock(c,p,t){ // m2_a: clock-face walker
      const s=Math.sin(t*9);shadow(c,13,20);
      leg(c,-6,6,12,s*.45,4,STEEL.lo);leg(c,6,6,12,-s*.45,4,STEEL.lo);
      circle(c,0,-4,14);c.fillStyle=lin(c,0,-18,0,10,[p.light,p.main]);c.fill();c.strokeStyle=p.dark;c.lineWidth=2;c.stroke();
      circle(c,0,-4,10);c.fillStyle='#f4ead2';c.fill();
      c.strokeStyle='#2b2418';for(let i=0;i<12;i++){const a=i/12*TAU;c.lineWidth=i%3?0.8:1.6;c.beginPath();c.moveTo(Math.cos(a)*8,-4+Math.sin(a)*8);c.lineTo(Math.cos(a)*9.5,-4+Math.sin(a)*9.5);c.stroke();}
      c.lineWidth=1.6;c.beginPath();c.moveTo(0,-4);c.lineTo(Math.cos(t*3)*7,-4+Math.sin(t*3)*7);c.stroke();c.lineWidth=2;c.beginPath();c.moveTo(0,-4);c.lineTo(Math.cos(t*.4)*5,-4+Math.sin(t*.4)*5);c.stroke();
      gear(c,0,-19,4,6,t*3,p.main,p.dark);
    },
    bronze(c,p,t){ // m2_b: armoured box on treads with front shield
      shadow(c,17,16);treads(c,32,8,6,t,p.dark);
      rr(c,-13,-14,26,20,4);c.fillStyle=metal(c,-14,6,p.light,p.dark);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.4;c.stroke();
      rr(c,7,-17,9,24,3);c.fillStyle=lin(c,7,0,16,0,[p.main,p.dark]);c.fill();c.stroke();rivets(c,[[11.5,-12],[11.5,-4],[11.5,4]],1.3);
      rr(c,-8,-10,12,5,2);c.fillStyle=STEEL.ink;c.fill();eye(c,-2,-7.5,2,p.eye,t);
    },
    crawler(c,p,t){ // m3_a: segmented pipe worm
      shadow(c,18,12);for(let i=3;i>=0;i--){const x=-i*8,y=Math.sin(t*8-i*.9)*2.5,r=8-i*.8;circle(c,x,y,r);c.fillStyle=lin(c,0,y-r,0,y+r,[p.light,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.2;c.stroke();rr(c,x-1.5,y-r,3,r*2,1.5);c.fillStyle='rgba(0,0,0,.28)';c.fill();}
      circle(c,6,Math.sin(t*8)*2.5,9);c.fillStyle=metal(c,-9,9);c.fill();c.stroke();eye(c,9,Math.sin(t*8)*2.5-1,3,p.eye,t);
      c.strokeStyle=STEEL.hi;c.lineWidth=1.5;c.beginPath();c.arc(6,Math.sin(t*8)*2.5,6,-.6,.6);c.stroke();
    },
    tank(c,p,t){ // m3_b: pressure tank, gauge, steam
      shadow(c,18,17);treads(c,34,8,8,t,p.dark);
      rr(c,-15,-16,30,24,11);c.fillStyle=lin(c,0,-16,0,8,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.4;c.stroke();
      for(const x of [-8,0,8]){rr(c,x-1,-16,2,24,1);c.fillStyle='rgba(0,0,0,.25)';c.fill();}
      circle(c,0,-5,6);c.fillStyle='#f6ecd3';c.fill();c.stroke();const a=-2.4+Math.sin(t*2)*.8+1.6;c.strokeStyle='#c43b2f';c.lineWidth=1.4;c.beginPath();c.moveTo(0,-5);c.lineTo(Math.cos(a)*4.5,-5+Math.sin(a)*4.5);c.stroke();
      rr(c,7,-24,5,9,2);c.fillStyle=STEEL.lo;c.fill();
      for(let i=0;i<3;i++){const k=(t*1.3+i/3)%1;c.globalAlpha=(1-k)*.45;circle(c,9.5+k*4,-26-k*14,2+k*5);c.fillStyle='#e8f3f2';c.fill();}c.globalAlpha=1;
    },
    wheel(c,p,t){ // m4_a: unicycle rail runner, leaning
      shadow(c,12,18);c.save();c.rotate(.12+Math.sin(t*5)*.04);
      circle(c,0,9,9);c.fillStyle=STEEL.ink;c.fill();c.strokeStyle=p.light;c.lineWidth=2;c.stroke();c.save();c.translate(0,9);c.rotate(t*14);c.strokeStyle=STEEL.hi;c.lineWidth=1.3;for(let i=0;i<4;i++){c.rotate(TAU/8);c.beginPath();c.moveTo(-7,0);c.lineTo(7,0);c.stroke();}c.restore();
      rr(c,-8,-17,16,22,6);c.fillStyle=lin(c,-8,0,8,0,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.3;c.stroke();
      rr(c,-6,-13,12,6,3);c.fillStyle=STEEL.ink;c.fill();eye(c,2,-10,2.4,p.eye,t);
      c.strokeStyle=p.light;c.lineWidth=1.2;for(let i=0;i<3;i++){c.globalAlpha=.25+.15*i;c.beginPath();c.moveTo(-12-i*5,-8+i*5);c.lineTo(-20-i*5,-8+i*5);c.stroke();}c.globalAlpha=1;c.restore();
    },
    armorcar(c,p,t){ // m4_b: big three-wheel armoured car
      shadow(c,22,15);for(const x of [-14,0,14]){circle(c,x,9,6);c.fillStyle=STEEL.ink;c.fill();c.save();c.translate(x,9);c.rotate(t*10);c.strokeStyle=STEEL.hi;c.lineWidth=1.3;c.beginPath();c.moveTo(-4,0);c.lineTo(4,0);c.moveTo(0,-4);c.lineTo(0,4);c.stroke();c.restore();}
      c.beginPath();c.moveTo(-22,6);c.lineTo(-20,-8);c.lineTo(-8,-16);c.lineTo(14,-16);c.lineTo(22,-4);c.lineTo(22,6);c.closePath();c.fillStyle=lin(c,0,-16,0,6,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();
      rr(c,-6,-13,14,5,2);c.fillStyle=STEEL.ink;c.fill();eye(c,4,-10.5,2,p.eye,t);
      rr(c,-20,-3,40,3,1);c.fillStyle='rgba(0,0,0,.3)';c.fill();rivets(c,[[-16,-5],[-6,-5],[4,-5],[14,-5]],1.3);
      rr(c,-14,-22,6,7,1);c.fillStyle=STEEL.lo;c.fill();
    },
    drone(c,p,t){ // m5_a: hovering twin-rotor drone
      const b=Math.sin(t*4)*3;shadow(c,11,20);c.translate(0,b-6);
      c.strokeStyle=STEEL.mid;c.lineWidth=2.5;c.beginPath();c.moveTo(-16,-6);c.lineTo(16,-6);c.stroke();
      rotor(c,-16,-8,11,t);rotor(c,16,-8,11,t+.3);
      c.beginPath();c.moveTo(-9,-4);c.lineTo(9,-4);c.lineTo(6,8);c.lineTo(-6,8);c.closePath();c.fillStyle=lin(c,0,-4,0,8,[p.light,p.main]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.3;c.stroke();
      eye(c,0,2,3,p.eye,t);c.strokeStyle=STEEL.hi;c.lineWidth=1.2;c.beginPath();c.moveTo(-4,8);c.lineTo(-6,13);c.moveTo(4,8);c.lineTo(6,13);c.stroke();
    },
    gunship(c,p,t){ // m5_b: heavy four-rotor armoured flyer
      const b=Math.sin(t*3)*2.5;shadow(c,18,20);c.translate(0,b-6);
      c.strokeStyle=STEEL.lo;c.lineWidth=3;c.beginPath();c.moveTo(-19,-12);c.lineTo(19,6);c.moveTo(19,-12);c.lineTo(-19,6);c.stroke();
      for(const [x,y] of [[-19,-12],[19,-12],[-19,6],[19,6]])rotor(c,x,y,9,t+x*.01,26);
      rr(c,-13,-10,26,18,7);c.fillStyle=lin(c,0,-10,0,8,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.4;c.stroke();
      rr(c,-9,-7,18,5,2);c.fillStyle=STEEL.ink;c.fill();eye(c,-3,-4.5,2,p.eye,t);eye(c,3,-4.5,2,p.eye,t+.5);rivets(c,[[-10,4],[-4,4],[4,4],[10,4]],1.2);
    },
    core(c,p,t){ // m6_a: black sphere with orbit ring
      const b=Math.sin(t*3.5)*3;shadow(c,12,19);c.translate(0,b-4);
      c.save();c.rotate(.35);c.strokeStyle=p.main;c.lineWidth=2;c.beginPath();c.ellipse(0,0,19,6,0,Math.PI,TAU);c.stroke();c.restore();
      circle(c,0,0,12);c.fillStyle=lin(c,-8,-10,8,10,['#4a4f5a','#0d0f14']);c.fill();c.strokeStyle=p.main;c.lineWidth=1.2;c.stroke();
      for(let i=0;i<6;i++){const a=t*2+i/6*TAU;c.fillStyle=p.light;circle(c,Math.cos(a)*9,Math.sin(a)*9,1);c.fill();}
      eye(c,0,0,4.5,p.eye,t);c.save();c.rotate(.35);c.strokeStyle=p.main;c.lineWidth=2;c.beginPath();c.ellipse(0,0,19,6,0,0,Math.PI);c.stroke();c.restore();
    },
    guard(c,p,t){ // m6_b: heavy biped with tower shield
      const s=Math.sin(t*7);shadow(c,16,21);
      leg(c,-6,6,14,s*.35,6,STEEL.lo);leg(c,6,6,14,-s*.35,6,STEEL.lo);
      rr(c,-12,-16,24,24,6);c.fillStyle=lin(c,0,-16,0,8,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();
      rr(c,-8,-24,16,10,4);c.fillStyle=STEEL.lo;c.fill();c.stroke();rr(c,-6,-21,12,3,1.5);c.fillStyle=p.eye;c.globalAlpha=.7+.3*Math.sin(t*5);c.fill();c.globalAlpha=1;
      c.beginPath();c.moveTo(10,-18);c.lineTo(20,-14);c.lineTo(20,6);c.lineTo(10,12);c.closePath();c.fillStyle=lin(c,10,0,20,0,[STEEL.hi,STEEL.lo]);c.fill();c.stroke();
      c.strokeStyle=p.main;c.lineWidth=1.6;c.beginPath();c.moveTo(15,-10);c.lineTo(15,4);c.stroke();
    }
  };
  const ROBOT_OF={m1_a:'scout',m1_b:'spider',m2_a:'clock',m2_b:'bronze',m3_a:'crawler',m3_b:'tank',m4_a:'wheel',m4_b:'armorcar',m5_a:'drone',m5_b:'gunship',m6_a:'core',m6_b:'guard'};

  /* ---------- 6 bosses ---------- */
  const BOSSES={
    m1_boss(c,p,t,e){ // Đốc Công Sắt: furnace chest, swinging hammer
      const s=Math.sin(t*5);shadow(c,26,30);
      leg(c,-10,10,18,s*.3,9,STEEL.lo);leg(c,10,10,18,-s*.3,9,STEEL.lo);
      rr(c,-22,-22,44,36,10);c.fillStyle=lin(c,0,-22,0,14,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=2;c.stroke();
      rr(c,-12,-12,24,16,4);c.fillStyle='#2a0d05';c.fill();const glow=.6+.4*Math.sin(t*8);c.fillStyle=`rgba(255,${120+60*glow|0},40,${.7+.3*glow})`;for(let i=0;i<4;i++){rr(c,-10+i*6,-10,4,12,1);c.fill();}
      rr(c,-11,-34,22,14,5);c.fillStyle=metal(c,-34,-20);c.fill();c.stroke();eye(c,-4,-27,2.8,p.eye,t);eye(c,4,-27,2.8,p.eye,t+.3);
      c.save();c.translate(-22,-14);c.rotate(-.6+Math.sin(t*4)*.7);rr(c,-3,0,6,24,3);c.fillStyle=STEEL.mid;c.fill();rr(c,-9,20,18,11,3);c.fillStyle=STEEL.lo;c.fill();c.strokeStyle=p.light;c.stroke();c.restore();
      c.save();c.translate(22,-14);c.rotate(.4-Math.sin(t*4)*.3);rr(c,-3,0,6,20,3);c.fillStyle=STEEL.mid;c.fill();c.restore();
      if(e?.bossStage)for(let i=0;i<5;i++){const k=(t*2+i/5)%1;c.globalAlpha=1-k;c.fillStyle='#ffb347';circle(c,-8+i*4,-36-k*20,2);c.fill();}c.globalAlpha=1;
    },
    m2_boss(c,p,t){ // Chúa Tể Bánh Răng: gear halo, clock chest, crown
      shadow(c,26,30);gear(c,0,-12,34,14,t*.6,'rgba(201,161,90,.35)','rgba(242,215,155,.5)',.0);
      const s=Math.sin(t*5);leg(c,-9,12,16,s*.3,8,STEEL.lo);leg(c,9,12,16,-s*.3,8,STEEL.lo);
      circle(c,0,-6,22);c.fillStyle=lin(c,0,-28,0,16,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=2;c.stroke();
      circle(c,0,-6,15);c.fillStyle='#f4ead2';c.fill();c.strokeStyle='#2b2418';for(let i=0;i<12;i++){const a=i/12*TAU;c.lineWidth=i%3?1:2.2;c.beginPath();c.moveTo(Math.cos(a)*12,-6+Math.sin(a)*12);c.lineTo(Math.cos(a)*14,-6+Math.sin(a)*14);c.stroke();}
      c.lineWidth=2.2;c.beginPath();c.moveTo(0,-6);c.lineTo(Math.cos(t*4)*11,-6+Math.sin(t*4)*11);c.stroke();c.lineWidth=3;c.beginPath();c.moveTo(0,-6);c.lineTo(Math.cos(t*.5)*7,-6+Math.sin(t*.5)*7);c.stroke();
      c.fillStyle=p.light;c.beginPath();c.moveTo(-14,-28);for(let i=0;i<5;i++){c.lineTo(-14+i*7+3.5,-40+(i%2)*4);c.lineTo(-14+(i+1)*7,-28);}c.closePath();c.fill();c.strokeStyle=p.dark;c.lineWidth=1.3;c.stroke();
      eye(c,0,-33,3,p.eye,t);
    },
    m3_boss(c,p,t,e){ // Titan Lò Hơi: boiler on treads, chimney steam, gauges
      shadow(c,30,26);treads(c,58,12,12,t,p.dark);
      rr(c,-26,-26,52,40,18);c.fillStyle=lin(c,0,-26,0,14,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=2;c.stroke();
      for(const x of [-14,0,14]){rr(c,x-1.5,-26,3,40,1.5);c.fillStyle='rgba(0,0,0,.25)';c.fill();}
      for(const [x,ph] of [[-11,0],[11,1.3]]){circle(c,x,-8,7);c.fillStyle='#f6ecd3';c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.3;c.stroke();const a=-2.2+Math.sin(t*2+ph)*.9+1.5;c.strokeStyle='#c43b2f';c.beginPath();c.moveTo(x,-8);c.lineTo(x+Math.cos(a)*5.5,-8+Math.sin(a)*5.5);c.stroke();}
      rr(c,8,-44,10,20,3);c.fillStyle=STEEL.lo;c.fill();rr(c,6,-46,14,4,2);c.fillStyle=STEEL.mid;c.fill();
      for(let i=0;i<5;i++){const k=(t*1.1+i/5)%1;c.globalAlpha=(1-k)*.5;circle(c,13+k*8,-48-k*26,3+k*9);c.fillStyle='#eef7f6';c.fill();}c.globalAlpha=1;
      rr(c,-16,-22,14,6,3);c.fillStyle=STEEL.ink;c.fill();eye(c,-9,-19,2.6,p.eye,t);
    },
    m4_boss(c,p,t){ // Chỉ Huy Đường Ray: locomotive front, rods, headlight
      shadow(c,32,24);for(const x of [-20,0,20]){circle(c,x,12,9);c.fillStyle=STEEL.ink;c.fill();c.strokeStyle=p.light;c.lineWidth=1.6;c.stroke();c.save();c.translate(x,12);c.rotate(t*8);c.strokeStyle=STEEL.hi;for(let i=0;i<3;i++){c.rotate(TAU/6);c.beginPath();c.moveTo(-7,0);c.lineTo(7,0);c.stroke();}c.restore();}
      const rod=Math.sin(t*8)*5;c.strokeStyle=STEEL.hi;c.lineWidth=2.5;c.beginPath();c.moveTo(-20+Math.cos(t*8)*5,12+rod);c.lineTo(20+Math.cos(t*8)*5,12+rod);c.stroke();
      rr(c,-30,-20,52,28,5);c.fillStyle=lin(c,0,-20,0,8,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=2;c.stroke();
      rr(c,-30,-36,20,18,3);c.fillStyle=lin(c,0,-36,0,-18,[p.main,p.dark]);c.fill();c.stroke();rr(c,-27,-32,14,7,2);c.fillStyle=STEEL.ink;c.fill();eye(c,-20,-28.5,2.6,p.eye,t);
      c.beginPath();c.moveTo(22,-14);c.lineTo(34,0);c.lineTo(34,10);c.lineTo(22,10);c.closePath();c.fillStyle=STEEL.lo;c.fill();c.stroke();for(let i=0;i<3;i++){c.strokeStyle=STEEL.hi;c.beginPath();c.moveTo(24+i*3,-8+i*5);c.lineTo(33,10);c.stroke();}
      rr(c,4,-32,8,14,2);c.fillStyle=STEEL.lo;c.fill();
      c.save();c.shadowBlur=18;c.shadowColor='#fff3b0';circle(c,24,-12,4);c.fillStyle='#fff6c8';c.fill();c.restore();
    },
    m5_boss(c,p,t){ // Bạo Chúa Tuabin: hovering hull with side turbines
      const b=Math.sin(t*2.6)*4;shadow(c,28,30);c.translate(0,b-8);
      for(const side of [-1,1]){c.save();c.translate(side*30,-2);circle(c,0,0,13);c.fillStyle=STEEL.lo;c.fill();c.strokeStyle=p.light;c.lineWidth=2;c.stroke();c.rotate(t*12*side);c.fillStyle=p.light;for(let i=0;i<6;i++){c.rotate(TAU/6);c.beginPath();c.moveTo(0,0);c.lineTo(11,-3);c.lineTo(11,3);c.closePath();c.globalAlpha=.75;c.fill();}c.globalAlpha=1;c.restore();
        c.globalAlpha=.35+.2*Math.sin(t*10);c.fillStyle='#9fe8ff';c.beginPath();c.moveTo(side*30-6,12);c.lineTo(side*30+6,12);c.lineTo(side*30,26);c.closePath();c.fill();c.globalAlpha=1;}
      c.beginPath();c.moveTo(-22,-14);c.lineTo(22,-14);c.lineTo(28,4);c.lineTo(14,16);c.lineTo(-14,16);c.lineTo(-28,4);c.closePath();c.fillStyle=lin(c,0,-14,0,16,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=2;c.stroke();
      circle(c,0,-2,9);c.fillStyle=STEEL.ink;c.fill();eye(c,0,-2,5,p.eye,t);rivets(c,[[-16,-10],[16,-10],[-20,2],[20,2],[-10,12],[10,12]],1.5);
      c.strokeStyle=STEEL.hi;c.lineWidth=2;c.beginPath();c.moveTo(-8,-14);c.lineTo(-12,-26);c.moveTo(8,-14);c.lineTo(12,-26);c.stroke();
    },
    m6_boss(c,p,t,e){ // Titan Bánh Răng: giant mech, gear crown, core
      const stage=e?.bossStage||0,s=Math.sin(t*4);shadow(c,32,34);
      if(stage>=1){c.save();c.globalAlpha=.35+.15*Math.sin(t*6);circle(c,0,-6,42);c.strokeStyle='#d99bff';c.lineWidth=3;c.stroke();c.restore();}
      leg(c,-12,12,20,s*.28,11,STEEL.lo);leg(c,12,12,20,-s*.28,11,STEEL.lo);
      rr(c,-28,-26,56,42,12);c.fillStyle=lin(c,0,-26,0,16,[p.light,p.main,p.dark]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=2.2;c.stroke();
      for(const side of [-1,1]){rr(c,side*28-(side<0?14:0),-30,14,18,5);c.fillStyle=STEEL.lo;c.fill();c.stroke();rr(c,side*34-3,-40,6,14,2);c.fillStyle=STEEL.mid;c.fill();}
      const coreCol=stage>=2?'#ff4f8a':stage>=1?'#d99bff':p.eye;c.save();c.shadowBlur=22;c.shadowColor=coreCol;circle(c,0,-6,9+Math.sin(t*6));c.fillStyle=coreCol;c.fill();c.restore();
      gear(c,0,-6,15,10,t*1.5,'rgba(0,0,0,0)','rgba(255,220,180,.7)',0);
      gear(c,-12,-38,8,8,t*2,p.light,p.dark);gear(c,12,-38,8,8,-t*2,p.light,p.dark);gear(c,0,-44,10,10,t*1.4,p.main,p.dark);
      rr(c,-9,-34,18,8,3);c.fillStyle=STEEL.ink;c.fill();rr(c,-7,-32,14,3,1.5);c.fillStyle=coreCol;c.fill();
    }
  };

  function drawEnemy(c,e,t){const type=e.type,zone=Number(type[1])||1,p=ZONE[zone],k=(e.size||38)/(BOSSES[type]?64:40);
    c.save();c.translate(e.x,e.y);c.scale(k*(e.facing<0?-1:1),k);
    if(BOSSES[type])BOSSES[type](c,p,t+(e.phase||0),e);else (ROBOTS[ROBOT_OF[type]]||ROBOTS.scout)(c,p,t*(e.slowFactor||1)+(e.phase||0),e);
    c.restore();}

  /* ---------- 5 towers × 3 levels × branches ---------- */
  const TOWER_COL={barracks:'#F5B942',archer:'#38D9F5',ice:'#93D8FF',magic:'#FF7AC8',tesla:'#C08CFF'};
  function platform(c,level,col,t){
    c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,22,30,10,0,0,TAU);c.fill();
    c.beginPath();for(let i=0;i<8;i++){const a=i/8*TAU+TAU/16;c.lineTo(Math.cos(a)*28,16+Math.sin(a)*10);}c.closePath();c.fillStyle=level>=2?lin(c,0,6,0,26,['#8aa0ad','#33434e']):lin(c,0,6,0,26,['#b98a55','#5a3c22']);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();
    c.beginPath();for(let i=0;i<8;i++){const a=i/8*TAU+TAU/16;c.lineTo(Math.cos(a)*22,13+Math.sin(a)*7);}c.closePath();c.fillStyle=level>=3?col:'#26343d';c.globalAlpha=level>=3?.35:1;c.fill();c.globalAlpha=1;
    rivets(c,[[-24,16],[24,16],[0,24],[-13,22],[13,22]],1.4);
    if(level>=3){c.save();c.globalAlpha=.25+.15*Math.sin(t*3);c.strokeStyle=col;c.lineWidth=2;c.beginPath();c.ellipse(0,16,31,11,0,0,TAU);c.stroke();c.restore();}
  }
  function badge(c,level,branchCol){for(let i=0;i<level;i++){c.save();c.translate(-8+i*8,30);c.rotate(Math.PI/4);rr(c,-2.6,-2.6,5.2,5.2,1);c.fillStyle=i===2&&branchCol?branchCol:'#F5B942';c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=.8;c.stroke();c.restore();}}
  const TOWERS={
    barracks(c,lv,br,t,a){const col=TOWER_COL.barracks;platform(c,lv,col,t);
      rr(c,-20,-14,40,30,4);c.fillStyle=lin(c,0,-14,0,16,lv>=2?['#7d93a1','#2f404b']:['#a8784a','#4d321e']);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.6;c.stroke();
      c.beginPath();c.moveTo(-23,-14);c.lineTo(0,-28-(lv-1)*3);c.lineTo(23,-14);c.closePath();c.fillStyle=lv>=2?'#4c6271':'#6b4a2b';c.fill();c.stroke();
      c.beginPath();c.moveTo(-8,16);c.lineTo(-8,2);c.arc(0,2,8,Math.PI,0);c.lineTo(8,16);c.closePath();c.fillStyle='#120c08';c.fill();c.fillStyle=`rgba(255,200,90,${.35+.25*Math.sin(t*3)})`;c.fill();
      gear(c,13,-20-(lv-1)*2,6+lv,8,t*2,col,STEEL.ink);
      rr(c,-17,-26,5,12,1);c.fillStyle=STEEL.lo;c.fill();for(let i=0;i<2;i++){const k=(t*.8+i/2)%1;c.globalAlpha=(1-k)*.4;circle(c,-14.5+k*3,-28-k*14,2+k*4);c.fillStyle='#dfe9e9';c.fill();}c.globalAlpha=1;
      if(lv>=2){c.strokeStyle=STEEL.hi;c.lineWidth=1.3;c.beginPath();c.moveTo(-1,-28-(lv-1)*3);c.lineTo(-1,-42);c.stroke();c.beginPath();c.moveTo(-1,-42);c.lineTo(10+Math.sin(t*4)*2,-38);c.lineTo(-1,-34);c.closePath();c.fillStyle=br==='assault'?'#FF7A45':br==='guardian'?'#38D9F5':col;c.fill();}
      if(br==='guardian'){c.beginPath();c.moveTo(-26,-2);c.lineTo(-18,-6);c.lineTo(-18,8);c.lineTo(-22,12);c.lineTo(-26,8);c.closePath();c.fillStyle='#38D9F5';c.fill();c.stroke();}
      if(br==='assault'){c.save();c.translate(-24,-6);c.rotate(-.5);rr(c,-2.5,-10,5,16,2);c.fillStyle='#FF7A45';c.fill();c.restore();}
      badge(c,lv,br?(br==='assault'?'#FF7A45':'#38D9F5'):null);},
    archer(c,lv,br,t,a,fire){const col=TOWER_COL.archer;platform(c,lv,col,t);
      rr(c,-12,-6,24,22,4);c.fillStyle=lin(c,0,-6,0,16,lv>=2?['#8ea4b2','#33434e']:['#b58a5a','#563a22']);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();
      c.save();c.translate(0,-8);c.rotate(a);const recoil=fire>0?-fire*18:0;
      const n=br==='rapid'?3:lv>=2?2:1,len=br==='pierce'?30:22;
      for(let i=0;i<n;i++){const off=(i-(n-1)/2)*5;c.save();if(br==='rapid')c.rotate(0);rr(c,4+recoil,off-2,len,4,1.5);c.fillStyle=br==='pierce'?'#cfe9f5':STEEL.hi;c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1;c.stroke();c.restore();}
      if(br==='rapid'){c.save();c.translate(10+recoil,0);c.rotate(t*25);c.strokeStyle='#F5B942';c.lineWidth=1.5;circle(c,0,0,6);c.stroke();c.restore();}
      if(br==='pierce'){rr(c,6+recoil,-5,8,10,2);c.fillStyle='#38D9F5';c.fill();}
      circle(c,0,0,11);c.fillStyle=lin(c,0,-11,0,11,[STEEL.hi,STEEL.lo]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();circle(c,0,0,4.5);c.fillStyle=col;c.fill();
      if(fire>0){c.save();c.globalAlpha=Math.min(1,fire*10);c.fillStyle='#fff4b0';c.shadowBlur=14;c.shadowColor='#ffd24a';c.beginPath();c.moveTo(len+6,0);c.lineTo(len+18,-5);c.lineTo(len+14,0);c.lineTo(len+18,5);c.closePath();c.fill();c.restore();}
      c.restore();badge(c,lv,br?'#38D9F5':null);},
    ice(c,lv,br,t,a,fire){const col=TOWER_COL.ice;platform(c,lv,col,t);
      rr(c,-15,-18,30,34,12);c.fillStyle=lin(c,0,-18,0,16,lv>=2?['#d7f2ff','#5d8fae']:['#bfe0ef','#4c7187']);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.6;c.stroke();
      for(const y of [-8,2]){rr(c,-15,y,30,3,1.5);c.fillStyle='rgba(13,22,29,.35)';c.fill();}
      c.save();c.translate(0,-22);circle(c,0,0,10+lv);c.fillStyle=STEEL.lo;c.fill();c.strokeStyle=col;c.lineWidth=1.5;c.stroke();c.rotate(t*(br==='blizzard'?14:7));c.fillStyle='#e8f8ff';for(let i=0;i<(lv>=2?5:4);i++){c.rotate(TAU/(lv>=2?5:4));c.beginPath();c.ellipse(5,0,5,2,0,0,TAU);c.fill();}c.restore();
      if(br==='frostbolt'){c.save();c.translate(0,-38);c.rotate(Math.sin(t*2)*.1);c.beginPath();c.moveTo(0,-14);c.lineTo(5,0);c.lineTo(0,6);c.lineTo(-5,0);c.closePath();c.fillStyle='#bff2ff';c.shadowBlur=12;c.shadowColor='#7fe0ff';c.fill();c.restore();}
      const mist=lv>=3&&br==='blizzard'?6:3;for(let i=0;i<mist;i++){const k=(t*.7+i/mist)%1,ang=i/mist*TAU+t*.3;c.globalAlpha=(1-k)*.35;circle(c,Math.cos(ang)*(14+k*16),-4+Math.sin(ang)*6+k*4,2+k*4);c.fillStyle='#e6f9ff';c.fill();}c.globalAlpha=1;
      if(fire>0){c.save();c.globalAlpha=fire*4;circle(c,0,-22,18);c.fillStyle='rgba(180,235,255,.35)';c.fill();c.restore();}
      badge(c,lv,br?'#93D8FF':null);},
    magic(c,lv,br,t,a,fire){const col=TOWER_COL.magic;platform(c,lv,col,t);
      rr(c,-16,-4,32,20,5);c.fillStyle=lin(c,0,-4,0,16,lv>=2?['#8ea4b2','#33434e']:['#a77d52','#4f341f']);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();
      circle(c,-9,6,5);c.fillStyle='#f6ecd3';c.fill();c.stroke();const g=-2+Math.sin(t*3)*.6+1.2;c.strokeStyle='#c43b2f';c.lineWidth=1.2;c.beginPath();c.moveTo(-9,6);c.lineTo(-9+Math.cos(g)*3.5,6+Math.sin(g)*3.5);c.stroke();
      c.save();c.translate(2,-6);c.rotate(Math.cos(a)*.5);const recoil=fire>0?fire*20:0;
      const w=br==='nova'?16:12,len=br==='arcane'?30:22;rr(c,-w/2,-len+recoil,w,len,4);c.fillStyle=lin(c,-w/2,0,w/2,0,[STEEL.hi,STEEL.lo]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.5;c.stroke();
      rr(c,-w/2-2,-len+recoil-3,w+4,5,2);c.fillStyle=br==='nova'?col:STEEL.mid;c.fill();
      if(br==='nova'){c.save();c.globalAlpha=.5+.3*Math.sin(t*6);circle(c,0,-len+recoil-1,w*.45);c.fillStyle='#ffd0ef';c.fill();c.restore();}
      if(br==='arcane'){rr(c,w/2,-len*.7+recoil,4,10,1.5);c.fillStyle='#38D9F5';c.fill();}
      if(lv>=2){rr(c,-w/2-3,-8,w+6,6,2);c.fillStyle=STEEL.mid;c.fill();}
      if(fire>0){c.save();c.globalAlpha=Math.min(1,fire*8);for(let i=0;i<4;i++){circle(c,(Math.random()-.5)*12,-len-6-i*5,4+i*2);c.fillStyle='rgba(255,226,205,.6)';c.fill();}c.restore();}
      c.restore();badge(c,lv,br?'#FF7AC8':null);},
    tesla(c,lv,br,t,a,fire){const col=TOWER_COL.tesla;platform(c,lv,col,t);
      rr(c,-6,-26,12,42,3);c.fillStyle=lin(c,-6,0,6,0,[STEEL.hi,STEEL.lo]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.4;c.stroke();
      const rings=lv+1;for(let i=0;i<rings;i++){const y=10-i*9;c.beginPath();c.ellipse(0,y,13-i*1.6,3.6,0,0,TAU);c.fillStyle='#b8733a';c.fill();c.strokeStyle='#5a3417';c.lineWidth=1;c.stroke();}
      const orbs=br==='chain'?3:1;for(let i=0;i<orbs;i++){const ox=orbs>1?(i-1)*13:0,oy=-32+(orbs>1&&i!==1?6:0),r=br==='overload'?9:6.5;c.save();c.shadowBlur=16;c.shadowColor=br==='overload'?'#ff6fba':col;circle(c,ox,oy,r);c.fillStyle=br==='overload'?'#ffb1df':'#e2ccff';c.fill();c.restore();
        c.strokeStyle=br==='overload'?'#ff8fd0':'#e8dcff';c.lineWidth=1.2;for(let k=0;k<2;k++){const ang=t*9+k*3+i;c.beginPath();c.moveTo(ox,oy);let px=ox,py=oy;for(let j=1;j<=3;j++){px=ox+Math.cos(ang)*j*5+(Math.random()-.5)*4;py=oy+Math.sin(ang)*j*5+(Math.random()-.5)*4;c.lineTo(px,py);}c.globalAlpha=.6;c.stroke();c.globalAlpha=1;}}
      if(fire>0){c.save();c.globalAlpha=fire*5;circle(c,0,-32,16);c.fillStyle='rgba(220,190,255,.45)';c.fill();c.restore();}
      badge(c,lv,br?'#C08CFF':null);}
  };
  function drawTower(c,tw,t){const fire=tw._fire||0;c.save();c.translate(tw.x,tw.y-6);const pop=tw._pop||0;if(pop>0){const k=1+Math.sin(pop*Math.PI)*.18;c.scale(k,k);}
    (TOWERS[tw.type]||TOWERS.archer)(c,tw.level||1,tw.branch||null,t+(tw.id?tw.id.length:0),tw._aim??-Math.PI/2,fire);c.restore();}
  function drawSoldier(c,s,t){const lv=s.level||1,col=['#9fd8e8','#F5B942','#FF7A45'][lv-1];c.save();c.translate(s.x,s.y);shadow(c,10,14);
    const step=Math.sin(t*10+(s.x%7))*.4;leg(c,-4,4,8,step,3.5,STEEL.lo);leg(c,4,4,8,-step,3.5,STEEL.lo);
    rr(c,-8,-10,16,15,5);c.fillStyle=lin(c,0,-10,0,5,[STEEL.hi,STEEL.mid]);c.fill();c.strokeStyle=STEEL.ink;c.lineWidth=1.2;c.stroke();
    rr(c,-6,-18,12,9,4);c.fillStyle=STEEL.mid;c.fill();c.stroke();rr(c,-4,-15,8,2.5,1);c.fillStyle=col;c.fill();
    c.beginPath();c.moveTo(-13,-8);c.lineTo(-7,-10);c.lineTo(-7,2);c.lineTo(-10,5);c.lineTo(-13,2);c.closePath();c.fillStyle=col;c.fill();c.stroke();
    c.save();c.translate(8,-4);c.rotate((s.swing||0)>0?-1.2+(s.swing/.22)*1.6:.3);rr(c,-1.5,-14,3,14,1.5);c.fillStyle='#e8eef2';c.fill();c.restore();c.restore();}

  /* ---------- icons for DOM (dock, panel, wave preview) ---------- */
  const cache=new Map();
  function canvasIcon(key,size,fn){if(cache.has(key))return cache.get(key);if(typeof document!=='object')return '';const cv=document.createElement('canvas');cv.width=cv.height=size;const c=cv.getContext('2d');if(!c)return '';fn(c);const url=cv.toDataURL('image/png');cache.set(key,url);return url;}
  function enemyIcon(type){return canvasIcon('e:'+type,128,c=>{const boss=!!BOSSES[type];c.translate(64,boss?74:70);const k=boss?1.25:2.2;c.scale(k,k);const zone=Number(type[1])||1;(BOSSES[type]||ROBOTS[ROBOT_OF[type]]||ROBOTS.scout)(c,ZONE[zone],.6,{bossStage:0});});}
  function towerIcon(type,level=1,branch=null){return canvasIcon(`t:${type}:${level}:${branch}`,128,c=>{c.translate(64,74);c.scale(1.55,1.55);(TOWERS[type]||TOWERS.archer)(c,level,branch,.4,-Math.PI/4,0);});}
  function soldierIcon(level=1){return canvasIcon('s:'+level,96,c=>{c.scale(2.6,2.6);drawSoldier(c,{x:18,y:22,level,swing:0},.3);});}

  T.Sprites={ZONE,TOWER_COL,ROBOT_OF,drawEnemy,drawTower,drawSoldier,enemyIcon,towerIcon,soldierIcon,gear,gearPath,rr,circle,lin,STEEL,isBoss:type=>!!BOSSES[type]};
})(Trig);
