import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldPlayIntro,introPhase} from './intro-state.js';

test('cosmic streams stay dormant during the held D and fade before scene cleanup',()=>{
  for(const time of [0,2600,90000])assert.equal(introPhase(time).streams,0);
  const releaseAt=10000;
  assert.equal(introPhase(releaseAt,releaseAt).streams,0);
  assert.ok(introPhase(releaseAt+350,releaseAt).streams>0);
  assert.equal(introPhase(releaseAt+1300,releaseAt).streams,1);
  assert.ok(introPhase(releaseAt+3300,releaseAt).streams>0);
  assert.equal(introPhase(releaseAt+4400,releaseAt).streams,0);
  for(let t=0;t<=4600;t+=25){
    const value=introPhase(releaseAt+t,releaseAt).streams;
    assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
  }
});

test('intro plays only on a fresh normal homepage entry',()=>{
  assert.equal(shouldPlayIntro({}),true);
  for(const state of [{seen:true},{reduced:true},{hash:'#builder'},{scrollY:120}])assert.equal(shouldPlayIntro(state),false);
});
test('explicit replay bypasses session history but respects navigation and reduced motion',()=>{
  assert.equal(shouldPlayIntro({seen:true,replay:true}),true);
  assert.equal(shouldPlayIntro({seen:true,replay:true,reduced:true}),false);
  assert.equal(shouldPlayIntro({replay:true,hash:'#work'}),false);
});
test('a deliberate Watch intro click can replay from an existing page',()=>{
  assert.equal(shouldPlayIntro({manual:true,seen:true,hash:'#services',scrollY:800}),true);
  assert.equal(shouldPlayIntro({manual:true,reduced:true}),false);
});
test('the formed D waits for a deliberate click, however long the visitor takes',()=>{
  assert.equal(introPhase(0).gather,0);
  assert.equal(introPhase(2600).gather,1);
  assert.equal(introPhase(2600).ready,true);
  for(const time of [3000,7000,90000]){
    assert.equal(introPhase(time).scatter,0);
    assert.equal(introPhase(time).reveal,0);
    assert.equal(introPhase(time).done,false);
  }
});
test('click releases particles before a gradual homepage handoff',()=>{
  const clickedAt=10000;
  assert.equal(introPhase(clickedAt,clickedAt).scatter,0);
  assert.equal(introPhase(clickedAt+400,clickedAt).reveal,0);
  assert.ok(introPhase(clickedAt+1200,clickedAt).scatter>.1);
  assert.ok(introPhase(clickedAt+2000,clickedAt).reveal>.1);
  assert.equal(introPhase(clickedAt+3200,clickedAt).done,false);
  assert.equal(introPhase(clickedAt+4599,clickedAt).done,false);
  assert.equal(introPhase(clickedAt+4600,clickedAt).done,true);
});
test('the texture fractures before the portal fully opens',()=>{
  const click=10000;
  assert.equal(introPhase(click).fracture,0);
  assert.equal(introPhase(click,click).fracture,0);
  assert.ok(introPhase(click+900,click).fracture>.1);
  assert.equal(introPhase(click+900,click).reveal,0);
  assert.equal(introPhase(click+2200,click).fracture,1);
  assert.ok(introPhase(click+2200,click).reveal<.5);
});
test('all animation values remain bounded, including delayed frames',()=>{
  for(const time of [-100,0,500,1600,2800,3500,4200,90000]){
    for(const release of [null,2600]){
      const phase=introPhase(time,release);
      for(const key of ['gather','solid','fracture','scatter','reveal'])assert.ok(phase[key]>=0&&phase[key]<=1);
    }
  }
});
