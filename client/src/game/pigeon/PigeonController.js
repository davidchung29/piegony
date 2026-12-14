import * as THREE from 'three';
import { PigeonPhysics, STEP } from './physics.js';
import { createPigeon } from './avatar.js';
import { pigeonWorld } from './world.js';
import { savePhoto, listPhotos, deletePhoto, creditedPhoto } from './album.js';
import './pigeon.css';
import { attachPerformance } from './adaptive.js';
import { DailyHunt } from './DailyHunt.js';
import { unproject } from '../../shared/geo.js';

export class PigeonController {
  constructor({engine,streamer,world,capabilities={}},spawn) {
    this.engine=engine;this.world=world||pigeonWorld(streamer);this.spawn={...spawn};
    this.physics=new PigeonPhysics(spawn);this.pos=new THREE.Vector3(spawn.x,spawn.y,spawn.z);this.vel=new THREE.Vector3();
    this.yaw=spawn.yaw||0;this.pitch=.22;this.keys=new Set();this.accumulator=0;this.time=0;this.ready=false;this.sceneReady=false;this.loadingSince=performance.now();
    this.mode='daily';this.photo=false;this.busy=false;this.paused=true;this.album=false;this.cameraReady=false;this.urls=[];
    this.avatar=createPigeon();engine.scene.add(this.avatar);
    this.abort=new AbortController();const signal=this.abort.signal;
    this.ui=document.createElement('div');this.ui.className='pigeon-ui';
    this.ui.innerHTML=`<header class="pigeon-header"><div class="pigeon-brand"><svg class="pigeon-mark" viewBox="0 0 32 32" role="img" aria-label="Pigeon in side profile" shape-rendering="crispEdges"><path fill="#aabbbd" d="M9 4h11v2h4v5h2v8h-4v5h3v6H5v-6h4v-5H6V9h3z"/><path fill="#dce8dd" d="M10 5h10v2h3v4H12v5H8v-6h2z"/><path fill="#71858e" d="M12 16h12v4h-4v5h4v4H7v-5h5z"/><path fill="#7dd5a2" d="M9 21h11v3h-3v3H8v-3h1z"/><path fill="#cad7c1" d="M24 12h3v2h4v2h-4v2h-3z"/><path fill="#f0bc6b" d="M18 10h4v4h-4z"/><path fill="#10231b" d="M20 11h2v2h-2z"/></svg><div><strong>Pigeony</strong></div></div><div class="pigeon-actions"><label>Graphics <select class="pigeon-quality" aria-label="Graphics quality"><option value="balanced">Balanced</option><option value="performance">Performance</option><option value="detailed">Detailed</option></select></label><button class="pigeon-album-button">Photo album <span>↗</span></button></div></header>
      <div class="pigeon-viewfinder" hidden><span>THROUGH THE PIGEON'S EYES</span><i></i><p>Mouse to compose · Enter to take photo · Esc to cancel</p></div>
      <section class="pigeon-welcome" aria-label="Choose a game mode"><button class="pigeon-start" disabled>Preparing the city…</button><p class="pigeon-loading-status" role="status">Loading rooftops and preparing the first frame. This can take a minute.</p><a class="pigeon-light" hidden>Try a lighter scene ↗</a><small>WASD to move · Hold Space to fly · P to photograph</small></section>
      <footer class="pigeon-footer"><div class="pigeon-telemetry"><dl aria-label="Position telemetry"><div><dt>LAT</dt><dd class="pigeon-latitude">—</dd></div><div><dt>LON</dt><dd class="pigeon-longitude">—</dd></div><div><dt>ALT</dt><dd class="pigeon-altitude">—</dd></div></dl><small class="pigeon-performance" hidden></small></div><nav><span><kbd>W A S D</kbd> Move</span><span><kbd>SPACE</kbd> Hop / hold to fly</span><span><kbd>P</kbd> Camera</span><span><kbd>R</kbd> Reset</span></nav></footer>
      <div class="pigeon-toast" role="status"></div><section class="pigeon-gallery" hidden><header><div><span class="pigeon-eyebrow">YOUR VIEW OF THE CITY</span><h2>Field notes</h2><p>Saved in this browser. Download your favorites to keep them.</p></div><button class="pigeon-close">Back to the city ×</button></header><div class="pigeon-photos"></div></section>
      <a class="pigeon-credit" href="https://github.com/mkturkcan/valdrada" target="_blank" rel="noreferrer">City by Valdrada · © OpenStreetMap contributors</a>`;
    document.title='Pigeony';
    document.body.append(this.ui);document.body.classList.add('pigeon-game');
    this.welcome=this.ui.querySelector('.pigeon-welcome');this.finder=this.ui.querySelector('.pigeon-viewfinder');
    this.engine.onPresented=()=>this.presented();
    const light=new URL(location.href); for(const [key,value] of Object.entries({nodress:1,tw:0,hero:0,near:350,pr:.8,pc26:0}))light.searchParams.set(key,value);
    this.ui.querySelector('.pigeon-light').href=light.href;
    this.ui.querySelector('.pigeon-start').onclick=()=>{if(this.daily?.phase!=='running')this.mode='free';void this.start();};
    this.ui.querySelector('.pigeon-album-button').onclick=()=>this.openAlbum();
    this.ui.querySelector('.pigeon-close').onclick=()=>this.closeAlbum();
    engine.renderer.domElement.addEventListener('click',()=>{
      if(this.album||this.busy||this.daily?.dialog.open||!this.paused)return;
      if(this.mode==='free'||this.daily?.phase==='running')void this.start();
      else if(this.daily?.phase==='ready')void this.daily.begin();
      else void this.daily.startDefault();
    },{signal});
    addEventListener('keydown',e=>this.key(e),{signal});
    addEventListener('keyup',e=>this.keys.delete(e.code),{signal});
    addEventListener('blur',()=>this.pause(),{signal});
    document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&!this.photo&&!this.album)this.pause();},{signal});
    addEventListener('mousemove',e=>{
      if(document.pointerLockElement!==engine.renderer.domElement||this.busy||this.paused||this.album)return;
      this.yaw-=e.movementX*.0023;this.pitch=THREE.MathUtils.clamp(this.pitch+e.movementY*.0023,-1.25,1.25);
    },{signal});
    const quality=this.ui.querySelector('.pigeon-quality');quality.value=new URLSearchParams(location.search).get('pquality')||'performance';
    quality.onchange=()=>{const url=new URL(location.href);url.searchParams.set('pquality',quality.value);location.assign(url.href);};
    this.stopPerformance=attachPerformance(this);
    this.daily=capabilities.daily===false?null:new DailyHunt(this,streamer);
    if(!this.daily)this.mode='free';
    this.hudAt=0;
    window.__PIGEON=this;
  }
  presented(){
    if(!this.ready||this.sceneReady)return;
    this.sceneReady=true;
    // The game owns its loading overlay; neighboring tile count is not a render-readiness signal.
    const loading=document.getElementById('loading');if(loading)loading.style.display='none';
    const button=this.ui.querySelector('.pigeon-start');button.disabled=false;button.innerHTML='Free Flight <span>↗</span>';
    this.ui.querySelector('.pigeon-loading-status').hidden=true;
    this.ui.querySelector('.pigeon-light').hidden=true;
  }
  get frozen(){return !this.sceneReady||this.paused||this.photo||this.album;}
  async start(){
    if(!this.sceneReady||!this.ready||this.engine.holdDraw){this.toast('The city is still loading. Try again in a moment.');return;}
    try{if(document.pointerLockElement!==this.engine.renderer.domElement)await this.engine.renderer.domElement.requestPointerLock();this.paused=false;this.welcome.hidden=true;this.engine.wake?.();}
    catch{this.toast('Click the city to enable mouse look.');}
  }
  pause(){if(this.daily)this.daily.autoStart=false;if(document.pointerLockElement)document.exitPointerLock();this.keys.clear();this.paused=true;if(!this.album&&!this.photo){this.welcome.hidden=this.daily?.phase==='result';if(this.sceneReady)this.ui.querySelector('.pigeon-start').innerHTML=this.daily?.phase==='running'?'Resume challenge <span>↗</span>':'Free Flight <span>↗</span>';}}
  key(e){
    if(this.daily?.dialog.open)return;
    if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
    if(['Space','KeyP','Enter','NumpadEnter','Escape','KeyR','KeyA','KeyD','KeyW','KeyS'].includes(e.code))e.preventDefault();
    if(e.repeat)return;
    if(e.code==='Escape'){if(this.busy)return;if(this.album)this.closeAlbum();else if(this.photo)this.exitPhoto();else this.pause();return;}
    if(e.code==='KeyP'&&!this.frozen){this.enterPhoto();return;}
    if(e.code==='Enter'||e.code==='NumpadEnter'){
      if(this.busy)return;
      if(this.photo){void this.capture();return;}
      if(this.daily?.phase==='running'){if(this.frozen){this.toast('Resume the hunt to take a photo.');return;}this.enterPhoto();this.update(0);void this.capture();return;}
      this.toast('Press P to compose, then Enter to take a photo.');return;
    }
    if(this.frozen)return;
    if(e.code==='KeyR'){this.reset();return;}
    this.keys.add(e.code);
  }
  enterPhoto(){this.photo=true;this.keys.clear();this.finder.hidden=false;this.avatar.visible=false;this.ui.classList.add('is-photo');this.engine.resetTemporal?.();}
  exitPhoto(){this.photo=false;this.finder.hidden=true;this.avatar.visible=true;this.ui.classList.remove('is-photo');this.cameraReady=false;this.engine.resetTemporal?.();if(!document.pointerLockElement)this.pause();}
  async capture(){
    this.busy=true;
    let submission;
    try{
      submission=this.daily?.submit();
      if(submission?.expired){this.exitPhoto();this.pause();this.toast('Time is up — this photo was not submitted.');return;}
      const verdict=submission?(submission.accepted?'Correct! Photo taken.':'Photo taken — not accepted. '+submission.message):'Photo taken.';
      this.ui.classList.remove('pigeon-shutter');void this.ui.offsetWidth;this.ui.classList.add('pigeon-shutter');
      this.toast(verdict+' Saving…');
      const image=await this.engine.capture('image/png');
      const blob=await creditedPhoto(image,submission?.stamp);
      await savePhoto({id:crypto.randomUUID(),created:Date.now(),position:{...this.physics.pos},yaw:this.yaw,pitch:this.pitch,blob,challenge:submission?.stamp});
      this.exitPhoto();if(this.daily?.phase==='result')this.pause();
      this.toast(verdict+' Saved to your album.');
    }catch(error){
      console.error('Photo failed',error);
      this.toast(submission?.accepted?'Correct answer counted, but saving the photo failed.':submission?'Photo judged, but saving failed. Try again.':'Could not take the photo. Press Enter to retry.');
      if(submission){this.exitPhoto();if(this.daily?.phase==='result')this.pause();}
    }finally{this.busy=false;}
  }
  reset(){Object.assign(this.physics.pos,this.spawn);Object.assign(this.physics.vel,{x:0,y:0,z:0});this.physics.grounded=false;this.physics.wasSpace=false;this.physics.hold=0;this.physics.state='falling';this.keys.clear();this.ready=false;this.cameraReady=false;this.engine.resetTemporal?.();this.toast('Back to your starting perch.');}
  toast(message){const el=this.ui.querySelector('.pigeon-toast');el.textContent=message;el.classList.add('visible');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.remove('visible'),4000);}
  async openAlbum(){
    if(this.busy)return;
    if(this.photo)this.exitPhoto();this.album=true;this.paused=true;this.keys.clear();document.exitPointerLock?.();this.welcome.hidden=true;
    this.ui.querySelector('.pigeon-gallery').hidden=false;const grid=this.ui.querySelector('.pigeon-photos');grid.replaceChildren();this.revokeUrls();
    try{
      const photos=(await listPhotos()).sort((a,b)=>b.created-a.created);
      if(!this.album)return;
      if(!photos.length){grid.innerHTML='<div class="pigeon-empty"><span>↗</span><h3>The city is your subject.</h3><p>Press P to find your frame, then Enter to save your first photograph.</p></div>';return;}
      for(const photo of photos){
        const url=URL.createObjectURL(photo.blob);this.urls.push(url);const card=document.createElement('article');const img=document.createElement('img');img.src=url;img.alt='New York photographed from the pigeon’s point of view';
        const info=document.createElement('div'),label=document.createElement('span');label.textContent=photo.challenge?`${photo.challenge.practice?'Practice':'Daily hunt'} · ${photo.challenge.day} · ${photo.challenge.accepted===false?'Not accepted': 'Correct'} · ${(photo.challenge.elapsed/1000).toFixed(1)}s`:new Date(photo.created).toLocaleString();
        const download=document.createElement('a');download.href=url;download.download=`pigeon-nyc-${photo.created}.png`;download.textContent='Download ↗';
        const remove=document.createElement('button');remove.textContent='Delete';remove.onclick=async()=>{try{await deletePhoto(photo.id);card.remove();URL.revokeObjectURL(url);}catch{this.toast('Could not delete photo.');}};
        info.append(label,download,remove);card.append(img,info);grid.append(card);
      }
    }catch{grid.textContent='Photo storage is unavailable. Allow browser storage and try again.';}
  }
  revokeUrls(){this.urls.forEach(url=>URL.revokeObjectURL(url));this.urls=[];}
  closeAlbum(){this.album=false;this.ui.querySelector('.pigeon-gallery').hidden=true;this.revokeUrls();this.pause();}
  update(dt){
    if(!this.sceneReady){
      this.ui.querySelector('.pigeon-loading-status').textContent=this.ready?'Preparing the city lighting…':'Loading your starting rooftop…';
      if(performance.now()-this.loadingSince>20000)this.ui.querySelector('.pigeon-light').hidden=false;
    }
    this.time+=this.frozen?0:dt;
    if(!this.ready&&this.world.loaded(this.physics.pos.x,this.physics.pos.z)){
      const perch=this.spawn.landmark ? this.world.perch(this.spawn.landmark) : null;
      if(perch){Object.assign(this.physics.pos,perch);Object.assign(this.spawn,perch);}
      const ground=this.spawn.landmark ? (perch?.y ?? null) : this.world.support(this.physics.pos.x,this.physics.pos.z,1000);
      if(ground!==null){this.physics.pos.y=ground;this.physics.grounded=true;this.physics.state='grounded';this.ready=true;}
    }
    const input={space:this.keys.has('Space'),forward:Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS')),right:Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA')),yaw:this.yaw};
    if(this.ready&&!this.frozen){
      this.accumulator+=Math.min(dt,.1);
      while(this.accumulator>=STEP){this.physics.step(STEP,input,this.world);this.accumulator-=STEP;}
      if(this.physics.pos.y < -8)this.reset();
    }else this.accumulator=0;
    this.pos.set(this.physics.pos.x,this.physics.pos.y,this.physics.pos.z);this.vel.set(this.physics.vel.x,this.physics.vel.y,this.physics.vel.z);
    this.avatar.position.copy(this.pos);const horizontal=Math.hypot(this.vel.x,this.vel.z);
    if(horizontal>.15){const heading=Math.atan2(-this.vel.x,-this.vel.z);this.avatar.rotation.y+=Math.atan2(Math.sin(heading-this.avatar.rotation.y),Math.cos(heading-this.avatar.rotation.y))*Math.min(1,dt*8);}
    this.avatar.userData.animate(this.time,this.physics.state,horizontal,input.right);
    const camera=this.engine.camera, target=this.pos.clone().add(new THREE.Vector3(0,.55,0));
    const look=new THREE.Vector3(-Math.sin(this.yaw)*Math.cos(this.pitch),-Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    if(this.photo){camera.position.copy(target);camera.lookAt(target.clone().add(look));}
    else{
      const desired=target.clone().addScaledVector(look,-3.8);desired.y+=.55;
      const safe=this.world.camera(target,desired);
      if(!this.cameraReady){camera.position.copy(safe);this.cameraReady=true;}else camera.position.lerp(safe,1-Math.exp(-12*dt));
      // Recheck the smoothed position, which can otherwise remain behind a wall.
      camera.position.copy(this.world.camera(target,camera.position));camera.lookAt(target);
    }
    if(performance.now()>=this.hudAt){
    this.hudAt=performance.now()+250;
    const [lon,lat]=unproject(this.pos.x,this.pos.z);
    this.ui.querySelector('.pigeon-latitude').textContent=`${Math.abs(lat).toFixed(5)}° ${lat<0?'S':'N'}`;
    this.ui.querySelector('.pigeon-longitude').textContent=`${Math.abs(lon).toFixed(5)}° ${lon<0?'W':'E'}`;
    this.ui.querySelector('.pigeon-altitude').textContent=`${this.pos.y.toFixed(1)} m`;
    }
    return this.pos;
  }
  speedText(){return `${Math.hypot(this.vel.x,this.vel.z).toFixed(1)} m/s`;}
  dispose(){this.daily?.dispose();this.stopPerformance?.();this.engine.onPresented=null;this.abort.abort();clearTimeout(this.toastTimer);this.revokeUrls();this.ui.remove();this.engine.scene.remove(this.avatar);this.avatar.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});document.body.classList.remove('pigeon-game');}
}
