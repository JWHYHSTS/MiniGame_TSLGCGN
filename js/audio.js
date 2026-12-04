(function(T){
  'use strict';
  /* Original procedural scores generated with Web Audio. No samples, no
     copyrighted music, no network. Starts only after a user gesture. */
  const scores={
    menu:{bpm:76,root:45,notes:[0,7,12,10,7,3,7,12],wave:'triangle',pad:[0,3,7],perc:0},
    foundry:{bpm:100,root:43,notes:[0,0,7,3,0,5,7,10],wave:'triangle',pad:[0,3,7],perc:1},
    clock:{bpm:92,root:50,notes:[0,7,3,10,7,12,10,3],wave:'sine',pad:[0,3,10],perc:2},
    pipes:{bpm:72,root:38,notes:[0,3,0,7,5,3,-5,0],wave:'triangle',pad:[0,5,7],perc:1},
    rail:{bpm:116,root:45,notes:[0,7,0,10,7,3,7,12],wave:'triangle',pad:[0,3,7],perc:2},
    skyforge:{bpm:86,root:55,notes:[0,7,14,12,7,5,12,14],wave:'sine',pad:[0,4,7],perc:1},
    citadel:{bpm:126,root:36,notes:[0,0,7,3,0,10,7,3],wave:'triangle',pad:[0,3,6],perc:2},
    boss:{bpm:138,root:33,notes:[0,0,3,0,6,5,3,1],wave:'sawtooth',pad:[0,3,6],perc:3},
    victory:{bpm:104,root:48,notes:[0,4,7,12,16,12,7,12],wave:'triangle',pad:[0,4,7],perc:0}
  };
  class AudioEngine{
    constructor(settings){this.settings=settings;this.ctx=null;this.scene='menu';this.step=0;this.timer=null;this.running=false;this.noise=null;}
    async unlock(){
      try{
        if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();this.master=this.ctx.createGain();this.music=this.ctx.createGain();this.effects=this.ctx.createGain();this.music.connect(this.master);this.effects.connect(this.master);this.master.connect(this.ctx.destination);this.update(this.settings);
          const len=this.ctx.sampleRate*.5,buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),data=buf.getChannelData(0);for(let i=0;i<len;i++)data[i]=Math.random()*2-1;this.noise=buf;}
        if(this.ctx.state==='suspended')await this.ctx.resume();this.running=true;if(!this.timer)this.schedule();
      }catch(_){this.running=false;}
    }
    update(s){this.settings=s;if(this.ctx){const cls=!!s.classroom;this.master.gain.setTargetAtTime(s.muted?0:s.master,this.ctx.currentTime,.05);this.music.gain.setTargetAtTime(cls?0:s.music*.22,this.ctx.currentTime,.05);this.effects.gain.setTargetAtTime(s.sfx*(cls?.15:.3),this.ctx.currentTime,.02);}}
    tone(note,duration=.4,type='sine',volume=.2,out='music',when=0,slide=0){
      if(!this.ctx||this.ctx.state!=='running')return;
      const now=this.ctx.currentTime+when,o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type;o.frequency.setValueAtTime(440*2**((note-69)/12),now);if(slide)o.frequency.exponentialRampToValueAtTime(440*2**((note+slide-69)/12),now+duration);g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(volume,now+.02);g.gain.exponentialRampToValueAtTime(.0001,now+duration);o.connect(g);g.connect(out==='music'?this.music:this.effects);o.start(now);o.stop(now+duration+.03);
    }
    hiss(duration=.08,freq=6000,volume=.12,out='music',when=0,q=.8){if(!this.ctx||this.ctx.state!=='running'||!this.noise)return;const now=this.ctx.currentTime+when,src=this.ctx.createBufferSource(),f=this.ctx.createBiquadFilter(),g=this.ctx.createGain();src.buffer=this.noise;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.0001,now+duration);src.connect(f);f.connect(g);g.connect(out==='music'?this.music:this.effects);src.start(now);src.stop(now+duration+.02);}
    schedule(){
      clearTimeout(this.timer);if(!this.running)return;
      const s=scores[this.scene]||scores.menu,d=60/s.bpm,st=this.step;
      this.tone(s.root+s.notes[st%8],d*1.6,s.wave,s.wave==='sawtooth'?.12:.26);
      if(st%8===0)s.pad.forEach(n=>this.tone(s.root+n+12,d*7.5,'sine',.06));
      if(st%4===0){this.tone(s.root-12,d*4,'sine',.18);}
      if(s.perc>=1&&st%2===0)this.hiss(.05,7000,.05);
      if(s.perc>=2&&st%4===2)this.hiss(.12,1800,.08,'music',0,1.2);
      if(s.perc>=1&&st%4===0)this.tone(s.root-24,.18,'sine',.32,'music',0,-12);
      if(s.perc>=3&&st%2===1)this.tone(s.root-24,.12,'sine',.25,'music',0,-12);
      if(this.scene==='skyforge'&&st%2===0)this.tone(s.root+24+s.notes[st%8],1.5,'sine',.07);
      this.step++;this.timer=setTimeout(()=>this.schedule(),d*1000);
    }
    setScene(scene){if(this.scene===scene)return;this.scene=scene;this.step=0;if(this.running)this.schedule();}
    pause(){this.running=false;clearTimeout(this.timer);this.timer=null;}
    resume(){this.unlock();}
    sfx(name){
      const P={upgrade:[[48,'square'],[55],[62],[67],[74]],wave:[[38,'sawtooth'],[45],[50]],boss:[[31,'sawtooth'],[30],[31],[27]],button:[[67]],click:[[72,'triangle']],shot:[[43],[50]],drag:[[72]],drop:[[76],[79]],correct:[[72],[76],[79],[84]],wrong:[[55,'sine'],[52,'sine']],combo:[[76],[81],[84],[88],[91]],bridge:[[48],[55],[60]],gate:[[45],[57],[64],[69]],crystal:[[84],[88],[91]],unlock:[[60],[67],[72],[79]],hit:[[43],[55]],attack:[[35,'triangle'],[31,'triangle']],shield:[[55],[67],[79],[91]],star:[[79],[84]],achievement:[[72],[76],[79],[84],[88]],victory:[[60],[64],[67],[72],[76],[79],[84]],build:[[40,'square'],[47,'square']],sell:[[79],[74],[71]],repair:[[60],[64],[67],[72]],hint:[[79,'sine'],[83,'sine']],open:[[67,'sine'],[74,'sine']],zone:[[60],[64],[67],[72],[79],[84],[91]]};
      const list=P[name]||P.button,gap=name==='victory'||name==='zone'?.09:.055,soft=name==='wrong'?.18:name==='hit'||name==='shot'?.14:.36;
      list.forEach(([n,w],i)=>this.tone(n,name==='wrong'?.35:.26,w||'sine',soft,'effects',i*gap));
      if(name==='build'||name==='attack'||name==='boss')this.hiss(.18,500,.25,'effects');
      if(name==='shot')this.hiss(.04,3000,.05,'effects');
    }
    status(){return {scene:this.scene,state:this.ctx?.state||'locked',running:this.running};}
  }
  T.AudioEngine=AudioEngine;
})(Trig);
