// Ignore loading stalls and use sustained frame time to avoid resolution oscillation.
export class ResolutionBudget {
  constructor(scale=0.85, min=0.55, max=1) { this.scale=scale;this.min=min;this.max=max;this.elapsed=0;this.samples=[];this.fastWindows=0; }
  sample(ms, enabled=true) {
    if(!enabled){this.elapsed=0;this.samples=[];this.fastWindows=0;return null;}
    if(!Number.isFinite(ms)||ms<=0||ms>250)return null;
    this.samples.push(ms);this.elapsed+=ms;
    if(this.elapsed<2500||this.samples.length<15)return null;
    const sorted=this.samples.sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length*.75)];this.samples=[];this.elapsed=0;
    let next=this.scale;
    if(median>38){next=Math.max(this.min,this.scale-.1);this.fastWindows=0;}
    else if(median<23){if(++this.fastWindows>=3){next=Math.min(this.max,this.scale+.05);this.fastWindows=0;}}
    else this.fastWindows=0;
    next=Math.round(next*100)/100;if(next===this.scale)return null;this.scale=next;return next;
  }
}
export function attachPerformance(controller) {
  const e=controller.engine, q=new URLSearchParams(location.search);
  const enabled=q.get('adaptive')!=='0';
  const maxScale=()=>Math.min(devicePixelRatio,1,Math.sqrt(1920*1080/(innerWidth*innerHeight)));
  const max=maxScale(),initial=Math.min(e.renderer.getPixelRatio(),max);
  const budget=new ResolutionBudget(initial,Math.min(.55,max),max);
  function resize(scale){if(e.setResolution){e.setResolution(scale);return;}e.renderer.setPixelRatio(scale);e.composer.setPixelRatio(scale);e.grade.uniforms.uTexel.value.set(1/(innerWidth*scale),1/(innerHeight*scale));e.resetTemporal?.();}
  if(enabled)resize(initial);
  const priorNap=e.idleNap;
  e.idleNap=()=>document.hidden?250:controller.sceneReady&&(controller.album||controller.paused)&&!controller.busy?80:(priorNap?.()||0);
  const prior=e.onPresented;let count=0,frameMs=0,last=performance.now();
  e.onPresented=()=>{
    prior?.();
    const now=performance.now(),ms=now-last;last=now;
    budget.max=maxScale();budget.min=Math.min(.55,budget.max);
    const active=enabled&&controller.sceneReady&&(!controller.paused||Boolean(controller.benchmarking))&&!controller.photo&&!controller.busy&&!controller.album&&!document.hidden;
    if(active&&budget.scale>budget.max){budget.scale=budget.max;resize(budget.scale);}
    const scale=budget.sample(ms,active);if(scale!==null)resize(scale);
    frameMs+=ms;count++;
    if(frameMs>=750){
      const fps=Math.round(1000*count/frameMs);controller.ui.querySelector('.pigeon-performance').textContent=`${controller.paused||controller.album?'Paused':`${fps} fps`} · ${Math.round(e.renderer.getPixelRatio()*100)}% resolution`;
      controller.performance={fps,scale:e.renderer.getPixelRatio(),adaptive:enabled};count=0;frameMs=0;
    }
  };
  return ()=>{e.onPresented=prior;e.idleNap=priorNap;};
}
