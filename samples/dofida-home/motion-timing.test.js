import test from 'node:test';
import assert from 'node:assert/strict';
import {easeProgress} from './motion-timing.js';

test('a large scroll target begins gently rather than jumping to the next product',()=>{
  const value=easeProgress(0,1,16);
  assert.ok(value>0&&value<.03);
});
test('equal elapsed time gives the same motion at 60Hz and 120Hz',()=>{
  let slow=0,fast=0;
  for(let i=0;i<60;i++)slow=easeProgress(slow,1,16);
  for(let i=0;i<120;i++)fast=easeProgress(fast,1,8);
  assert.ok(Math.abs(slow-fast)<1e-10);
  assert.ok(slow>.7&&slow<.8);
});
test('reversals stay bounded and eventually settle exactly',()=>{
  let value=.8;
  for(let i=0;i<400;i++){value=easeProgress(value,0,16);assert.ok(value>=0&&value<=.8);}
  assert.equal(value,0);
});
test('a delayed frame does not cause a sudden product jump',()=>{
  assert.ok(easeProgress(0,1,5000)<.1);
});
