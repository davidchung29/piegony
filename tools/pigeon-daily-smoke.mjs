import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('.cache/pigeon-daily',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PIGEON_BROWSER||undefined,args:['--use-angle=metal']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(240000);const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message);});
 await page.clock.setFixedTime(new Date('2026-11-28T18:00:00Z'));
 await page.goto('http://127.0.0.1:5219/pigeon.html',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__PIGEON?.sceneReady);console.log('CITY READY');
 assert(await page.evaluate(()=>{const daily=document.querySelector('.pigeon-daily-start'),free=document.querySelector('.pigeon-start');return daily.getBoundingClientRect().top<free.getBoundingClientRect().top&&daily.textContent.includes('Daily Challenge')&&free.textContent.includes('Free Flight');}));await page.screenshot({path:'.cache/pigeon-daily/waiting.png'});
 for(let day=28;day<=Number(process.env.PIGEON_DAILY_LAST_DAY||30);day++){
  await page.clock.setFixedTime(new Date(`2026-11-${day}T18:00:00Z`));
  if(day!==28)await page.evaluate(()=>window.__PIGEON.daily.leave());
  if(day===28&&process.env.PIGEON_CANVAS_START){await page.mouse.click(1000,650);}else{
    await page.locator('.pigeon-daily-start').click();
    await page.waitForFunction(()=>window.__PIGEON.daily.phase==='ready');
    assert.equal(await page.locator('.pigeon-daily-panel').isVisible(),false);
    await page.locator('.pigeon-daily-start').click();
  }
  await page.waitForFunction(()=>window.__PIGEON.daily.phase==='running');
  assert.equal(await page.evaluate(()=>window.__PIGEON.daily.round.deadline-window.__PIGEON.daily.round.started),90000);
  assert((await page.evaluate(()=>{const c=window.__PIGEON,[x,z]=c.daily.definition.center;return Math.hypot(c.pos.x-x,c.pos.z-z);}))<=150.01);
  console.log('ROUND',await page.evaluate(()=>({key:window.__PIGEON.daily.definition.key,start:{...window.__PIGEON.pos}})));
  if(day===28){const before=await page.evaluate(()=>{const c=window.__PIGEON;c.pause();return c.daily.round.remaining(performance.now());});await page.waitForTimeout(1100);assert((await page.evaluate(()=>window.__PIGEON.daily.round.remaining(performance.now())))<before-1000);await page.locator('.pigeon-start').click();}
  await page.keyboard.press('p');await page.waitForFunction(()=>window.__PIGEON.photo);
  const initial=await page.evaluate(()=>window.__PIGEON.daily.round.remaining(performance.now()));
  await page.waitForTimeout(1200);assert((await page.evaluate(()=>window.__PIGEON.daily.round.remaining(performance.now())))<initial-1000);
  await page.evaluate(()=>{const c=window.__PIGEON;c.exitPhoto();c.yaw=0;c.pitch=1.2;});await page.waitForTimeout(200);await page.keyboard.press('Enter');
  await page.waitForFunction(()=>window.__PIGEON.daily.round.attempts===1);console.log('WRONG SHOT',await page.evaluate(()=>({status:window.__PIGEON.daily.round.status,left:window.__PIGEON.daily.round.remaining(performance.now())})));assert.equal(await page.evaluate(()=>window.__PIGEON.daily.phase),'running');
  await page.waitForFunction(()=>!window.__PIGEON.busy);assert.equal(await page.evaluate(()=>window.__PIGEON.photo),false);assert.match(await page.locator('.pigeon-toast').innerText(),/Photo taken.*not accepted.*Saved/);assert.match(await page.locator('.daily-feedback').innerText(),/Photo 1: Not accepted/);
  await page.keyboard.press('p');await page.waitForFunction(()=>window.__PIGEON.photo);
  // Compose the real landmark from the assigned starting roof; no position teleport.
  await page.evaluate(()=>{
    const c=window.__PIGEON;let target;c.engine.scene.traverse(o=>{if(o.userData.landmarkKey===c.daily.definition.key)target=o;});
    target.updateWorldMatrix(true,true);let box;
    target.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(box)box.union(b);else box=b;});
    const x=(box.min.x+box.max.x)/2,y=box.min.y+(box.max.y-box.min.y)*.65,z=(box.min.z+box.max.z)/2;
    const dx=x-c.pos.x,dy=y-(c.pos.y+.55),dz=z-c.pos.z;c.yaw=Math.atan2(-dx,-dz);c.pitch=Math.atan2(-dy,Math.hypot(dx,dz));
  });
  await page.waitForTimeout(300);await page.screenshot({path:`.cache/pigeon-daily/riddle-${day}.png`});await page.keyboard.press('Enter');
  await page.waitForFunction(()=>window.__PIGEON.daily.phase==='result'||window.__PIGEON.daily.round.attempts>=2);
  console.log('JUDGED',await page.evaluate(()=>({phase:window.__PIGEON.daily.phase,status:window.__PIGEON.daily.round.status,message:document.querySelector('.daily-feedback').textContent})));
  assert.equal(await page.evaluate(()=>window.__PIGEON.daily.round.status),'won');await page.waitForFunction(()=>!window.__PIGEON.busy);assert.equal(await page.locator('.pigeon-welcome').isVisible(),false);
  await page.waitForSelector('.daily-result-modal[open]');assert.equal(await page.locator('#daily-result-title').innerText(),'Correct!');
  assert.equal(await page.locator('.daily-result-attempts').innerText(),'2');assert(await page.evaluate(()=>{const d=window.__PIGEON.daily;return Number(d.dialog.querySelector('.daily-result-score').textContent.replaceAll(',',''))===d.round.record().score;}));
  const bounds=await page.locator('.daily-result-modal').boundingBox();assert(Math.abs(bounds.x+bounds.width/2-720)<2);assert(Math.abs(bounds.y+bounds.height/2-500)<2);
  await page.screenshot({path:`.cache/pigeon-daily/result-${day}.png`});
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(window.__PIGEON.daily.storageKey())).status),'won');
 }
 // Practice timeout must not overwrite the first daily win.
 await page.locator('.daily-result-practice').click();await page.waitForFunction(()=>window.__PIGEON.daily.phase==='ready');await page.locator('.pigeon-daily-start').click();
 assert(await page.evaluate(()=>window.__PIGEON.daily.round.practice));
 for(const [elapsed,count] of [[30001,1],[60001,2]]){await page.evaluate(elapsed=>{const d=window.__PIGEON.daily;d.round.started=performance.now()-elapsed;d.round.deadline=d.round.started+90000;d.tick();},elapsed);assert.equal(await page.locator('.daily-hints p').count(),count);assert(await page.locator('.daily-hints').isVisible());}
 await page.evaluate(()=>{const c=window.__PIGEON;c.enterPhoto();c.daily.round.deadline=performance.now()-1;c.daily.tick();});
 assert.equal(await page.evaluate(()=>window.__PIGEON.daily.round.status),'lost');assert.equal(await page.evaluate(()=>window.__PIGEON.photo),false);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(window.__PIGEON.daily.storageKey())).status),'won');
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__PIGEON?.sceneReady);assert.equal(await page.evaluate(()=>window.__PIGEON.daily.saved.status),'won');
 await page.locator('.pigeon-album-button').click();await page.waitForSelector('.pigeon-photos article');assert.equal(await page.locator('.pigeon-photos article').count(),2*(Number(process.env.PIGEON_DAILY_LAST_DAY||30)-27));
 await page.evaluate(()=>window.__PIGEON.closeAlbum());await page.locator('.pigeon-start').click();await page.waitForFunction(()=>!window.__PIGEON.paused);
 await page.evaluate(()=>window.__PIGEON.pause());await page.mouse.click(1000,650);await page.waitForFunction(()=>!window.__PIGEON.paused);
 assert.equal(await page.evaluate(()=>window.__PIGEON.mode),'free');assert.equal(await page.evaluate(()=>window.__PIGEON.daily.phase),'idle');
 assert.equal(errors.length,0);console.log('DAILY SMOKE PASSED: targets, wrong shot, direct Enter capture, verdicts, hints, pause/photo clocks, practice timeout, persistence, album');
}finally{await browser.close();}
