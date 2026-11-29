import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {dayKey,dailyDefinition,DailyRound,recoverRecord} from './dailyRules.js';
import {judgePhoto} from './dailyJudge.js';
test('daily selection follows New York midnight and is deterministic',()=>{
 assert.equal(dayKey(new Date('2026-11-29T04:59:59Z')),'2026-11-28');assert.equal(dayKey(new Date('2026-11-29T05:00:00Z')),'2026-11-29');
 assert.deepEqual(dailyDefinition('2026-11-28'),dailyDefinition('2026-11-28'));assert.notEqual(dailyDefinition('2026-11-28').key,dailyDefinition('2026-11-29').key);
});
test('clock expires on elapsed time even with no simulation ticks',()=>{const r=new DailyRound(dailyDefinition(),100);assert.equal(r.tick(60100),'lost');assert.equal(r.submit(true,60101),false);});
test('wrong photos permit retry without extending time; shutter before deadline counts',()=>{const r=new DailyRound(dailyDefinition(),100);assert.equal(r.submit(false,10000),false);assert.equal(r.deadline,60100);assert(r.submit(true,60099));assert.equal(r.tick(90000),'won');assert.equal(r.attempts,2);});
test('submissions at deadline fail and unfinished saved rounds become losses',()=>{const r=new DailyRound(dailyDefinition(),0);assert(!r.submit(true,60000));assert.equal(recoverRecord({...r.record(),status:'running'}).status,'lost');const won={status:'won',elapsed:123};assert.deepEqual(recoverRecord(won),won);});
function scene(){const s=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.1,2000);camera.position.set(0,10,50);camera.lookAt(0,10,0);const target=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(10,20,10),new THREE.MeshBasicMaterial());mesh.position.y=10;target.add(mesh);s.add(target);return {s,camera,target};}
test('photo judge accepts visible target and rejects an unrelated view',()=>{const {s,camera,target}=scene();assert(judgePhoto(camera,s,target).accepted);camera.lookAt(100,10,50);assert(!judgePhoto(camera,s,target).accepted);});
test('photo judge rejects occlusion and subjects too small',()=>{const {s,camera,target}=scene();const wall=new THREE.Mesh(new THREE.BoxGeometry(40,40,2),new THREE.MeshBasicMaterial());wall.position.set(0,10,20);s.add(wall);assert(!judgePhoto(camera,s,target).accepted);wall.visible=false;assert(judgePhoto(camera,s,target).accepted);camera.position.z=1500;assert(!judgePhoto(camera,s,target).accepted);});
