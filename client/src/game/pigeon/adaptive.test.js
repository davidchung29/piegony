import test from 'node:test';
import assert from 'node:assert/strict';
import {ResolutionBudget} from './adaptive.js';
function run(b,ms,n=100,enabled=true){let changes=[];for(let i=0;i<n;i++){const s=b.sample(ms,enabled);if(s!==null)changes.push(s);}return changes;}
test('sustained slow frames reduce scale, never below floor',()=>{const b=new ResolutionBudget();assert(run(b,45,60).length>0);run(b,45,1000);assert.equal(b.scale,.55);});
test('fast frames need several windows before raising resolution',()=>{const b=new ResolutionBudget(.65);run(b,16,160);assert.equal(b.scale,.65);run(b,16,320);assert.equal(b.scale,.7);run(b,16,10000);assert.equal(b.scale,1);});
test('tile stalls and frozen photo mode do not reduce resolution',()=>{const b=new ResolutionBudget();run(b,900,100);run(b,60,100,false);assert.equal(b.scale,.85);});
test('normal playable frames hold resolution',()=>{const b=new ResolutionBudget();run(b,30,1000);assert.equal(b.scale,.85);});
