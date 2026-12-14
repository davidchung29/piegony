import * as THREE from 'three';
import {buildSky} from './toolkit/sky.js';
import {U} from './toolkit/look.js';
export class OsmEngine {
  constructor(canvas){
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#a6c1ce');this.scene.fog=new THREE.Fog('#a6c1ce',650,2200);
    this.camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.08,3500);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});
    this.renderer.setSize(innerWidth,innerHeight);this.renderer.setPixelRatio(Math.min(devicePixelRatio,({performance:.7,balanced:.85,detailed:1})[new URLSearchParams(location.search).get('pquality')||'balanced']||.85));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.scene.add(new THREE.HemisphereLight(0xd6e5f5,0x756047,1.4));
    const sun=new THREE.DirectionalLight(0xffdfad,3.2);this.sun=sun;sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-420,right:420,top:420,bottom:-420,near:1,far:1800});sun.shadow.bias=-.00008;sun.shadow.normalBias=.15;sun.shadow.camera.updateProjectionMatrix();if(new URLSearchParams(location.search).get('pquality')==='performance')sun.shadow.mapSize.set(1024,1024);this.scene.add(sun,sun.target);
    this.shadowRight=new THREE.Vector3().crossVectors(U.uSunDir.value,new THREE.Vector3(0,1,0)).normalize();this.shadowUp=new THREE.Vector3().crossVectors(this.shadowRight,U.uSunDir.value).normalize();
    this.sky=buildSky();this.skyDome=this.sky.mesh;this.scene.add(this.skyDome);
    this.holdDraw=true;this.fps=60;this.rawDt=0;this.timer=null;this.frame=null;this.running=false;
    this.resize=()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight);};addEventListener('resize',this.resize);
  }
  setResolution(scale){this.renderer.setPixelRatio(scale);}
  resetTemporal(){}
  capture(type='image/png'){this.renderer.render(this.scene,this.camera);return this.renderer.domElement.toDataURL(type);}
  start(){if(this.running)return;this.running=true;this.last=performance.now();this.loop();}
  loop=()=>{
    if(!this.running)return;const now=performance.now();this.rawDt=(now-this.last)/1000;this.last=now;this.fps=1/Math.max(.001,this.rawDt);
    this.onFrame?.(Math.min(.1,this.rawDt));
    const p=this.camera.position;this.sky.update(p);this.sun.target.position.set(p.x,150,p.z);const texel=840/this.sun.shadow.mapSize.x;for(const axis of [this.shadowRight,this.shadowUp]){const c=this.sun.target.position.dot(axis);this.sun.target.position.addScaledVector(axis,Math.round(c/texel)*texel-c);}this.sun.position.copy(this.sun.target.position).addScaledVector(U.uSunDir.value,900);
    if(!this.holdDraw){this.renderer.render(this.scene,this.camera);this.onPresented?.();}
    const nap=this.idleNap?.()||0;this.timer=setTimeout(()=>{this.frame=requestAnimationFrame(this.loop);},nap);
  };
  wake=()=>{if(!this.running)return;clearTimeout(this.timer);cancelAnimationFrame(this.frame);this.frame=requestAnimationFrame(this.loop);};
  dispose(){this.running=false;clearTimeout(this.timer);cancelAnimationFrame(this.frame);removeEventListener('resize',this.resize);this.renderer.dispose();}
}
