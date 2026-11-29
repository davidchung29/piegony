import {dailyDefinition,dayKey,DailyRound,recoverRecord,revealedHints} from './dailyRules.js';
import {findLandmark,judgePhoto} from './dailyJudge.js';
export class DailyHunt {
  constructor(controller,streamer){
    this.c=controller;this.streamer=streamer;this.definition=dailyDefinition();this.phase='idle';this.originalSpawn={...controller.spawn};
    this.saved=this.read();this.round=null;
    this.panel=document.createElement('section');this.panel.className='pigeon-daily-panel';this.panel.hidden=true;
    this.panel.innerHTML='<div class="daily-heading"><span class="pigeon-eyebrow">DAILY PHOTO HUNT</span><strong class="daily-clock">1:30</strong></div><p class="daily-clue"></p><p class="daily-feedback" role="status" aria-live="polite"></p><div class="daily-hints" aria-live="polite" hidden></div><button class="daily-share" hidden>Copy result</button><button class="daily-retry" hidden>Practice again</button><button class="daily-leave">Back to free flight</button>';
    controller.ui.append(this.panel);
    this.button=document.createElement('button');this.button.className='pigeon-daily-start';this.button.disabled=true;this.button.textContent='Daily riddle · 1:30';
    controller.welcome.append(this.button);
    this.note=document.createElement('p');this.note.className='daily-note';this.note.textContent='One riddle. One photograph. First attempt counts; retries are practice. Reloading ends your attempt.';controller.welcome.append(this.note);
    this.button.onclick=()=>this.phase==='ready'?this.begin():this.prepare();
    this.panel.querySelector('.daily-leave').onclick=()=>this.leave();
    this.panel.querySelector('.daily-retry').onclick=()=>this.prepare();
    this.panel.querySelector('.daily-share').onclick=()=>this.share();
    this.interval=setInterval(()=>this.tick(),100);
    this.onPresented=controller.engine.onPresented;
    controller.engine.onPresented=()=>{this.onPresented?.();this.presented();};
    this.refreshButton();
  }
  storageKey(){return 'piegony-daily-v1:'+this.definition.day;}
  read(){try{const record=recoverRecord(JSON.parse(localStorage.getItem(this.storageKey())||'null'));if(record)localStorage.setItem(this.storageKey(),JSON.stringify(record));return record;}catch{return null;}}
  persist(record){try{localStorage.setItem(this.storageKey(),JSON.stringify(record));}catch{this.c.toast('Browser storage is unavailable; this result only lasts for this session.');}}
  refreshButton(){if(this.phase==='idle')this.button.textContent=this.saved?'Today completed · practice hunt':'Daily riddle · 1:30';}
  prepare(){
    if(!this.c.sceneReady||this.c.busy||this.phase==='running'||this.phase==='preparing')return;
    this.definition=dailyDefinition();this.saved=this.read();this.round=null;this.phase='preparing';this.prepareAt=performance.now();
    const c=this.c; if(c.photo)c.exitPhoto();c.pause();this.panel.hidden=true;
    this.button.disabled=true;this.button.textContent='Loading today’s starting perch…';c.ui.querySelector('.pigeon-start').disabled=true;
    // A fixed nearby roof keeps every landmark close to its target.
    const [x,z]=this.definition.center,[dx,dz]=this.definition.offset;c.spawn={x:x+dx,z:z+dz,y:100,yaw:0};c.reset();c.yaw=0;c.pitch=.22;c.engine.sky?.apply('day');c.engine.wake?.();
  }
  presented(){
    if(this.phase==='idle'){this.button.disabled=!this.c.sceneReady;return;}
    if(this.phase==='preparing'&&this.c.ready&&findLandmark(this.streamer,this.definition.key)){
      this.startPose={...this.c.physics.pos};
      this.phase='ready';this.button.disabled=false;this.button.textContent=this.saved?'Reveal riddle · start practice':'Reveal riddle · start 1:30';
      this.c.ui.querySelector('.pigeon-start').disabled=false;
    }
  }
  async begin(){
    if(this.phase!=='ready')return;
    if(dayKey()!==this.definition.day){this.phase='idle';this.prepare();return;}
    Object.assign(this.c.physics.pos,this.startPose);Object.assign(this.c.physics.vel,{x:0,y:0,z:0});this.c.physics.grounded=true;this.c.physics.hold=0;this.c.physics.wasSpace=false;this.c.keys.clear();this.c.yaw=0;this.c.pitch=.22;this.c.cameraReady=false;this.c.update(0);
    this.button.disabled=true;await this.c.start();this.button.disabled=false;if(this.c.paused)return;
    this.round=new DailyRound(this.definition,performance.now(),!!this.saved);this.phase='running';this.hintCount=0;this.panel.querySelector('.daily-hints').hidden=true;this.panel.querySelector('.daily-hints').replaceChildren();this.panel.querySelector('.daily-feedback').removeAttribute('data-verdict');
    if(!this.round.practice)this.persist(this.round.record());
    this.panel.hidden=false;this.panel.classList.remove('daily-ended');
    this.panel.querySelector('.pigeon-eyebrow').textContent=`DAILY HUNT · ${this.definition.day}`;
    this.panel.querySelector('.daily-clue').textContent=this.definition.riddle;
    this.panel.querySelector('.daily-feedback').textContent=(this.round.practice?'Practice · ':'')+'Enter to take a photo · P to compose first. Hints arrive every 30 seconds.';
    this.panel.querySelector('.daily-share').hidden=true;this.panel.querySelector('.daily-retry').hidden=true;
    this.c.ui.querySelector('.pigeon-quality').disabled=true;this.button.hidden=true;this.tick();
  }
  tick(){
    if(this.phase==='preparing'&&performance.now()-this.prepareAt>120000){this.leave();this.c.toast('Today’s location could not load. Try the daily hunt again.');}
    if(this.phase!=='running')return;
    const seconds=Math.ceil(this.round.remaining(performance.now())/1000);
    this.panel.querySelector('.daily-clock').textContent=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
    this.panel.classList.toggle('daily-urgent',seconds<=10);
    if(this.round.tick(performance.now())==='lost'){this.finish();return;}
    const hints=revealedHints(this.round,performance.now());
    if(hints.length>this.hintCount){const list=this.panel.querySelector('.daily-hints');list.hidden=false;list.replaceChildren();hints.forEach((text,i)=>{const p=document.createElement('p');p.textContent=`Hint ${i+1}: ${text}`;list.append(p);});this.hintCount=hints.length;if(!this.c.busy)this.c.toast(`Hint ${hints.length}: ${hints.at(-1)}`);}
  }
  submit(){
    if(this.phase!=='running')return null;
    const shutter=performance.now();
    if(this.round.tick(shutter)!=='running'){this.finish();return {accepted:false,expired:true};}
    const result=judgePhoto(this.c.engine.camera,this.c.engine.scene,findLandmark(this.streamer,this.definition.key));
    this.round.submit(result.accepted,shutter);
    const stamp={day:this.definition.day,answer:this.definition.answer,elapsed:shutter-this.round.started,practice:this.round.practice,accepted:result.accepted};
    if(result.accepted){this.finish();this.panel.querySelector('.daily-feedback').dataset.verdict='correct';return {...result,stamp};}
    const feedback=this.panel.querySelector('.daily-feedback');feedback.dataset.verdict='incorrect';feedback.textContent=`Photo ${this.round.attempts}: Not accepted — ${result.message}`;this.tick();return {...result,stamp};
  }
  finish(){
    if(this.phase!=='running')return;
    this.phase='result';const record=this.round.record();if(!this.round.practice){this.saved=record;this.persist(record);}
    this.c.keys.clear();this.panel.classList.add('daily-ended');this.panel.classList.remove('daily-urgent');
    this.panel.querySelector('.daily-clock').textContent=record.status==='won'?'FOUND':'TIME UP';
    this.panel.querySelector('.daily-clue').textContent=this.definition.answer;
    this.panel.querySelector('.daily-feedback').textContent=`${this.round.practice?'Practice · ':''}${record.status==='won'?`Found in ${(record.elapsed/1000).toFixed(1)} seconds.`:'Try again in practice mode.'} ${record.attempts} photo submission${record.attempts===1?'':'s'}.`;
    this.panel.querySelector('.daily-share').hidden=false;this.panel.querySelector('.daily-retry').hidden=false;
    this.button.hidden=false;this.button.textContent='Practice today’s hunt';this.c.ui.querySelector('.pigeon-quality').disabled=false;
    // Leave the first-person capture intact until its pixels have been saved.
    if(record.status==='lost'&&this.c.photo&&!this.c.busy)this.c.exitPhoto();
    if(!this.c.photo)this.c.pause();
  }
  leave(){
    if(this.phase==='running'){this.round.status='lost';this.finish();}
    this.phase='idle';this.round=null;this.panel.hidden=true;this.button.hidden=false;this.button.disabled=false;
    this.c.ui.querySelector('.pigeon-quality').disabled=false;this.c.ui.querySelector('.pigeon-start').disabled=false;
    if(this.c.photo)this.c.exitPhoto();this.c.spawn={...this.originalSpawn};this.c.reset();this.c.pause();this.refreshButton();
  }
  async share(){
    const r=this.round;if(!r)return;const text=`Piegony · ${this.definition.day}\n${r.practice?'Practice':'Daily hunt'} · ${r.status==='won'?`Found in ${(r.elapsed/1000).toFixed(1)}s`:'Time up'}\n${r.attempts} photo submission${r.attempts===1?'':'s'}`;
    try{await navigator.clipboard.writeText(text);this.c.toast('Result copied — no answer spoilers.');}catch{this.c.toast('Clipboard unavailable. '+text.replaceAll('\n',' · '));}
  }
  dispose(){clearInterval(this.interval);this.panel.remove();this.button.remove();this.note.remove();}
}
