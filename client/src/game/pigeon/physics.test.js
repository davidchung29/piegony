import test from 'node:test';
import assert from 'node:assert/strict';
import { PigeonPhysics, STEP } from './physics.js';
const floor={loaded:()=>true,support:()=>0};
function bird(y=0){const p=new PigeonPhysics({x:0,y,z:0});p.grounded=y===0;return p;}
function run(p,seconds,input={},world=floor){for(let i=0;i<Math.round(seconds/STEP);i++)p.step(STEP,input,world);}
test('tap Space hops and returns to ground',()=>{const p=bird();run(p,.08,{space:true});assert(p.pos.y>0);assert.equal(p.state,'jumping');run(p,2);assert.equal(p.pos.y,0);assert.equal(p.state,'grounded');});
test('holding Space sustains climb, releasing falls, repressing climbs',()=>{const p=bird();run(p,2,{space:true,forward:1});assert(p.pos.y>5);assert.equal(p.state,'flying');const peak=p.pos.y;run(p,2);assert.equal(p.state,'falling');assert(p.pos.y<peak+4);run(p,1,{space:true});assert(p.vel.y>0);});
test('diagonal movement has the same speed as forward movement',()=>{const a=bird(),b=bird();run(a,2,{forward:1});run(b,2,{forward:1,right:1});assert(Math.abs(Math.hypot(a.vel.x,a.vel.z)-Math.hypot(b.vel.x,b.vel.z))<1e-8);});
test('descending onto a roof lands without snapping up from underneath',()=>{const world={loaded:()=>true,support:(x,z,ceiling)=>ceiling>=5?5:0};const a=bird(6);run(a,1,{},world);assert.equal(a.pos.y,5);assert(a.grounded);const b=bird(2);run(b,.1,{},world);assert(b.pos.y<2);});
test('unloaded regions stop horizontal entry',()=>{const p=bird();run(p,2,{forward:1},{...floor,loaded:(x,z)=>z>-.5});assert(p.pos.z>-.5);});
test('swept contact removes velocity into a wall',()=>{const p=bird();const world={...floor,sweep:(a,b)=>b.z<-.5?{position:{...b,z:-.5},normal:{x:0,y:0,z:1}}:null};run(p,2,{forward:1},world);assert(p.pos.z>=-.5);assert.equal(p.vel.z,0);});
test('fixed-step accumulation produces equivalent flight at 30 and 144 fps',()=>{function simulate(fps){const p=bird();let acc=0;for(let frame=0;frame<fps*3;frame++){acc+=1/fps;while(acc+1e-12>=STEP){p.step(STEP,{space:true,forward:1},floor);acc-=STEP;}}return p;}const a=simulate(30),b=simulate(144);assert(Math.abs(a.pos.y-b.pos.y)<1e-8);assert(Math.abs(a.pos.z-b.pos.z)<1e-8);});

// Exercise the real city query adapter, including surfaces within the upstream
// camera raycast's historical 30 cm dead zone.
import { COLLIDERS } from '../../city/colliders.js';
import { pigeonWorld } from './world.js';
const cityWorld=pigeonWorld({terrainAt:()=>0,surfaceAt:()=>0});
function box(key,x,y,z,hw,hh,hd){COLLIDERS.addBox(key,{x,y,z,hw,hh,hd,rotY:0});}
test('real roof probe finds support only 12 cm below the feet',()=>{
  box('test-roof',0,2.5,0,2,2.5,2);
  try {assert.equal(cityWorld.support(0,0,5.12),5);const p=bird(5.2);run(p,1,{},cityWorld);assert.equal(p.pos.y,5);assert(p.grounded);}finally{COLLIDERS.removeTile('test-roof');}
});
test('real wall sweep blocks forward motion but permits retreat',()=>{
  box('test-wall',0,2,-1,2,2,.1);
  try {const p=bird();run(p,2,{forward:1},cityWorld);assert(p.pos.z>-.9);const near=p.pos.z;run(p,.3,{forward:-1},cityWorld);assert(p.pos.z>near);}finally{COLLIDERS.removeTile('test-wall');}
});
test('unsupported bird accelerates downward under gravity',()=>{const p=bird(100);run(p,1);assert(p.pos.y<95.2&&p.pos.y>95);assert(p.vel.y<-9.8);assert.equal(p.state,'falling');});
test('walking off a narrow perch falls without pressing Space',()=>{const p=bird(10);p.grounded=true;const world={loaded:()=>true,support:(x,z,ceiling)=>Math.abs(z)<.18&&ceiling>=10?10:0};run(p,1,{forward:1},world);assert(p.pos.y<8);assert(!p.grounded);});
test('terminal-speed fall lands on a thin rooftop',()=>{box('fast-roof',0,2.5,0,2,2.5,2);try{const p=bird(100);run(p,8,{},cityWorld);assert.equal(p.pos.y,5);assert(p.grounded);}finally{COLLIDERS.removeTile('fast-roof');}});
test('pressing into a wall cannot suspend a falling bird',()=>{
  box('fall-wall',0,50,-1,2,50,.1);
  try {const p=bird(30);run(p,4,{forward:1},cityWorld);assert.equal(p.pos.y,0);assert(p.grounded);assert(p.pos.z>-.9);}finally{COLLIDERS.removeTile('fall-wall');}
});
