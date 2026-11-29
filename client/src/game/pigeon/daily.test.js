import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {dayKey,dailyDefinition,DailyRound,recoverRecord,ROUND_MS,CHALLENGES,revealedHints,scoreRound} from './dailyRules.js';
import {judgePhoto} from './dailyJudge.js';
test('daily selection follows New York midnight and is deterministic',()=>{
 assert.equal(dayKey(new Date('2026-11-29T04:59:59Z')),'2026-11-28');assert.equal(dayKey(new Date('2026-11-29T05:00:00Z')),'2026-11-29');
 assert.deepEqual(dailyDefinition('2026-11-28'),dailyDefinition('2026-11-28'));assert.notEqual(dailyDefinition('2026-11-28').key,dailyDefinition('2026-11-29').key);
});
test('clock expires on elapsed time even with no simulation ticks',()=>{const r=new DailyRound(dailyDefinition(),100);assert.equal(r.tick(100+ROUND_MS),'lost');assert.equal(r.submit(true,101+ROUND_MS),false);});
test('wrong photos permit retry without extending time; shutter before deadline counts',()=>{const r=new DailyRound(dailyDefinition(),100);assert.equal(r.submit(false,10000),false);assert.equal(r.deadline,100+ROUND_MS);assert(r.submit(true,99+ROUND_MS));assert.equal(r.tick(ROUND_MS+30000),'won');assert.equal(r.attempts,2);});
test('submissions at deadline fail and unfinished saved rounds become losses',()=>{const r=new DailyRound(dailyDefinition(),0);assert(!r.submit(true,ROUND_MS));assert.equal(recoverRecord({...r.record(),status:'running'}).status,'lost');const won={status:'won',elapsed:123};assert.deepEqual(recoverRecord(won),won);});
function scene(){const s=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,2000);camera.position.set(0,10,50);camera.lookAt(0,10,0);const target=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(10,20,10),new THREE.MeshBasicMaterial());mesh.position.y=10;target.add(mesh);s.add(target);return {s,camera,target};}
test('photo judge accepts visible target and rejects an unrelated view',()=>{const {s,camera,target}=scene();assert(judgePhoto(camera,s,target).accepted);camera.lookAt(100,10,50);assert(!judgePhoto(camera,s,target).accepted);});
test('photo judge rejects occlusion and subjects too small',()=>{const {s,camera,target}=scene();const wall=new THREE.Mesh(new THREE.BoxGeometry(40,40,2),new THREE.MeshBasicMaterial());wall.position.set(0,10,20);s.add(wall);assert(!judgePhoto(camera,s,target).accepted);wall.visible=false;assert(judgePhoto(camera,s,target).accepted);camera.position.z=1500;assert(!judgePhoto(camera,s,target).accepted);});

test('rounds last ninety seconds and every curated spawn is close to its answer',()=>{assert.equal(ROUND_MS,90000);for(const challenge of CHALLENGES){const distance=Math.hypot(...challenge.offset);assert(distance>=100&&distance<=150,challenge.key);}const r=new DailyRound(dailyDefinition(),0);assert.equal(r.tick(60000),'running');assert.equal(r.remaining(60000),30000);assert.equal(r.tick(90000),'lost');});

test('hints unlock at 30 and 60 elapsed seconds, including a skipped timer tick',()=>{for(const definition of CHALLENGES){const r=new DailyRound(definition,1000);assert.equal(revealedHints(r,30999).length,0);assert.equal(revealedHints(r,31000).length,1);assert.equal(revealedHints(r,60999).length,1);assert.equal(revealedHints(r,61000).length,2);assert.equal(revealedHints(r,80000).length,2);assert(definition.hints.every(h=>h.length>10));}});

test('score rewards speed, penalizes wrong attempts, and never goes negative',()=>{assert.equal(scoreRound({status:'won',elapsed:0,attempts:1}),1000);assert.equal(scoreRound({status:'won',elapsed:45000,attempts:2}),400);assert.equal(scoreRound({status:'won',elapsed:80000,attempts:9}),0);assert.equal(scoreRound({status:'lost',elapsed:90000,attempts:0}),0);const r=new DailyRound(dailyDefinition(),0);r.submit(false,1000);r.submit(true,45000);assert.equal(r.record().score,400);});
