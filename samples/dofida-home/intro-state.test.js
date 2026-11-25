import test from 'node:test';
import assert from 'node:assert/strict';
import {shouldPlayIntro,introPhase,fallingStarPosition,introPixelRatio} from './intro-state.js';

test('temporary intro stays within a one-million-pixel render budget on large screens',()=>{
  for(const [width,height,dpr] of [[1440,900,2],[3840,2160,2],[1920,1080,1.25],[390,844,3]]){
    const ratio=introPixelRatio(width,height,dpr);
    assert.ok(width*height*ratio*ratio<=1000000.01);
    assert.ok(ratio>0&&ratio<=dpr);
  }
  assert.equal(introPixelRatio(390,844,3),1.1);
});

test('intro plays only on fresh normal entries and honours reduced motion',()=>{
  assert.equal(shouldPlayIntro({}),true);
  for(const state of [{seen:true},{reduced:true},{hash:'#builder'},{scrollY:120}])assert.equal(shouldPlayIntro(state),false);
});
test('preview bypasses seen history while manual replay also bypasses deep navigation',()=>{
  assert.equal(shouldPlayIntro({seen:true,replay:true}),true);
  assert.equal(shouldPlayIntro({replay:true,hash:'#work'}),false);
  assert.equal(shouldPlayIntro({manual:true,seen:true,hash:'#services',scrollY:800}),true);
  assert.equal(shouldPlayIntro({manual:true,reduced:true}),false);
});
test('one falling star descends automatically before clouds reveal the homepage',()=>{
  assert.equal(introPhase(0).fall,0);
  assert.ok(introPhase(2000).fall>.1);
  assert.equal(introPhase(2000).reveal,0);
  assert.equal(introPhase(3450).fall,1);
  assert.ok(introPhase(3800).illumination>.5);
  assert.equal(introPhase(3800).reveal,0);
  assert.ok(introPhase(5400).reveal>.3);
  assert.equal(introPhase(7599).done,false);
  assert.equal(introPhase(7600).done,true);
});
test('star starts above the screen, follows a downward curve and settles inside the nebula',()=>{
  const start=fallingStarPosition(0),end=fallingStarPosition(1);
  assert.ok(start.y>1);
  assert.ok(end.x>.2&&end.x<.8&&end.y>.2&&end.y<.7);
  let previous=start.y;
  for(let i=0;i<=100;i++){
    const point=fallingStarPosition(i/100);
    assert.ok(point.y<=previous+.000001);
    assert.ok(Number.isFinite(point.x)&&Number.isFinite(point.y));previous=point.y;
  }
  assert.deepEqual(fallingStarPosition(-1),start);
  assert.deepEqual(fallingStarPosition(2),end);
});
test('comet fades before cleanup and hero has time to arrive during the reveal',()=>{
  assert.equal(introPhase(0).comet,0);
  assert.ok(introPhase(2000).comet>.9);
  assert.equal(introPhase(4900).comet,0);
  const contentAt=Array.from({length:761},(_,i)=>i*10).find(t=>introPhase(t).reveal>.32);
  assert.ok(contentAt+1860<7600);
  assert.equal(introPhase(7600).reveal,1);
});
test('phone descent stays left of the top-right Skip control',()=>{
  for(let i=0;i<=100;i++){
    const progress=i/100,wide=fallingStarPosition(progress),phone=fallingStarPosition(progress,true);
    assert.ok(phone.x<=.560001);
    assert.equal(phone.y,wide.y);
    assert.ok(Math.abs(wide.x-phone.x-.12)<.000001);
  }
});
test('meteor depth travel builds before the wake opens and settles before cleanup',()=>{
  assert.equal(introPhase(0).dive,0);
  assert.ok(introPhase(3200).dive>0);
  assert.equal(introPhase(3200).reveal,0);
  assert.ok(introPhase(4800).dive>.9);
  assert.equal(introPhase(7100).dive,0);
  assert.ok(introPhase(1900).shower>.9);
  assert.equal(introPhase(7000).shower,0);
  for(let t=0;t<=8000;t+=25)for(const key of ['dive','shower'])assert.ok(introPhase(t)[key]>=0&&introPhase(t)[key]<=1);
});
test('all automatic values stay finite and bounded after delayed or negative frames',()=>{
  for(const time of [-100,0,600,2000,3450,4900,7000,7600,90000]){
    for(const [key,value] of Object.entries(introPhase(time)))if(key!=='done')assert.ok(Number.isFinite(value)&&value>=0&&value<=1,key);
  }
});
