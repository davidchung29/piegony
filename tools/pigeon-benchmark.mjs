import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
await mkdir('.cache/pigeon-perf',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PIGEON_BROWSER || undefined,args:['--use-angle=metal']});
const results=[];
try{for(const [name,extra] of (process.env.PIGEON_PRESET ? [[process.env.PIGEON_PRESET,'&pquality='+process.env.PIGEON_PRESET]] : [['baseline','&pquality=legacy&adaptive=0'],['performance','&pquality=performance']])){
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(240000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const start=Date.now();await page.goto('http://127.0.0.1:5219/?pigeon=1&tier=low&spawn=esb&nosim=1&nopeds=1&lod16=0&life=0&prof=1'+extra,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__PIGEON?.sceneReady);console.log(name,'ready',Date.now()-start);
 await page.waitForTimeout(12000);
 const result=await page.evaluate(async()=>{
  const c=window.__PIGEON,e=c.engine;c.benchmarking=true;e.idleNap=()=>0;e.wake();const gpu=e.renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2');
  const gl=e.renderer.getContext(),gpuSamples=[],queries=[],render=e.composer.render.bind(e.composer);
  e.composer.render=(...args)=>{let query;if(gpu&&queries.length<8){query=gl.createQuery();gl.beginQuery(gpu.TIME_ELAPSED_EXT,query);}try{return render(...args);}finally{if(query){gl.endQuery(gpu.TIME_ELAPSED_EXT);queries.push(query);}}};
  window.__PROF_RESET();const samples=[],start=performance.now(),base={...c.physics.pos};const original=e.onPresented;
  return await new Promise(resolve=>{e.onPresented=()=>{original();samples.push(e.rawDt*1000);
   while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){const query=queries.shift();if(!gl.getParameter(gpu.GPU_DISJOINT_EXT))gpuSamples.push(gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6);gl.deleteQuery(query);}const t=(performance.now()-start)/1000;
   // Identical 240-m flight over 20 real seconds, independent of frame rate.
   c.physics.pos.x=base.x+12*Math.min(t,20);c.physics.pos.z=base.z;c.physics.pos.y=base.y+15;c.avatar.visible=true;
   if(t>=20){e.onPresented=original;e.composer.render=render;for(const query of queries)gl.deleteQuery(query);const ordered=samples.slice(2).sort((a,b)=>a-b);resolve({frames:ordered.length,median:ordered[Math.floor(ordered.length*.5)],p95:ordered[Math.floor(ordered.length*.95)],profile:window.__PROF(),gpuTimer:!!gpu,gpuMs:gpuSamples.length?gpuSamples.reduce((a,b)=>a+b,0)/gpuSamples.length:null,scale:e.renderer.getPixelRatio()});}
  };});
 });
 result.perf=await page.evaluate(()=>window.__PERF());result.dresser=await page.evaluate(()=>window.__DRESS());result.errors=errors;result.name=name;
 await page.screenshot({path:'.cache/pigeon-perf/'+name+'.png'});results.push(result);console.log(JSON.stringify(result));await writeFile('.cache/pigeon-perf/results.json',JSON.stringify(results,null,2));await page.close();
}}finally{await browser.close();}
