import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('.cache/pigeon-test',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PIGEON_BROWSER || undefined,args:['--use-angle=metal']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}});page.setDefaultTimeout(180000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
   let controller;
   Object.defineProperty(window,'__PIGEON',{configurable:true,get:()=>controller,set:c=>{
     controller=c;
     Object.defineProperty(c.engine,'holdDraw',{configurable:true,get:()=>true,set:()=>{}});
   }});
 });
 await page.goto('http://127.0.0.1:5219/pigeon.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__PIGEON?.ready);
 assert(await page.locator('.pigeon-start').isDisabled());
 await page.evaluate(()=>window.__PIGEON.start());
 assert(await page.evaluate(()=>window.__PIGEON.paused&&!window.__PIGEON.sceneReady));
 assert(await page.locator('.pigeon-loading-status').isVisible());
 console.log('HELD FRAME: gameplay blocked and loading message visible');
 await page.evaluate(()=>{delete window.__PIGEON.engine.holdDraw;window.__PIGEON.engine.holdDraw=false;});
 await page.waitForFunction(()=>window.__PIGEON.sceneReady);
 assert.equal(await page.locator('#loading').isVisible(),false);
 assert.equal(await page.locator('.pigeon-start').isDisabled(),false);
 await page.locator('.pigeon-start').click();await page.waitForFunction(()=>!window.__PIGEON.paused);
 await page.screenshot({path:'.cache/pigeon-test/pigeon-startup-fixed.png'});
 console.log('PRESENTED FRAME: overlay removed, gameplay enabled',await page.evaluate(()=>({fps:window.__PIGEON.engine.fps,drawCalls:window.__PIGEON.engine.renderer.info.render.calls})));
 assert.deepEqual(errors,[]);console.log('NO RUNTIME ERRORS');
}finally{await browser.close();}
