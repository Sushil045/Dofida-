import test from 'node:test';
import assert from 'node:assert/strict';
import {plannedIntroFrame} from './intro-model.ts';
test('planned intro has one diagonal star, with an automatic opening and scroll wave',()=>{
 const initial=plannedIntroFrame(0,0),flight=plannedIntroFrame(2500,0),idle=plannedIntroFrame(7000,0);
 assert.equal(initial.state,'HERO_IDLE');assert.equal(flight.state,'STAR_ACTIVE');
 assert.ok(flight.phase>initial.phase);assert.ok(idle.phase>flight.phase);
 assert.equal(idle.wave,0);assert.ok(plannedIntroFrame(7000,.6).wave>0);
 assert.equal(plannedIntroFrame(7000,1).state,'PORTFOLIO_ACTIVE');
 assert.equal(plannedIntroFrame(7000,1).opacity,0);
});
test('scroll choreography reverses deterministically and cannot generate invalid values',()=>{
 const a=plannedIntroFrame(7000,.3);plannedIntroFrame(7000,.95);assert.deepEqual(plannedIntroFrame(7000,.3),a);
 for(const n of [-400,0,1000,100000])for(const s of [-2,0,.5,3]){const f=plannedIntroFrame(n,s);assert.ok(f.phase>=0&&f.phase<=1);assert.ok(f.opacity>=0&&f.opacity<=1);}
});
