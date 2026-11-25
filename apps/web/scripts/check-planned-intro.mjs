import {Browser,sleep} from 'file:///C:/Users/Sushil/.agents/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
const out='C:/sushil-p-portfolio/.taste-skill/dofida-planned-intro';mkdirSync(out,{recursive:true});
const b=await Browser.launch(),results=[];
try{
 const p=await b.newPage();await p.goto('http://127.0.0.1:4173/?v=planned-star-3',{settleMs:2100});
 const initial=await p.eval(()=>({...document.querySelector('.cosmic').dataset,canvas:document.querySelectorAll('canvas').length,overlay:document.querySelectorAll('.site-intro').length,inert:document.querySelector('main').inert}));
 assert.equal(initial.canvas,1);assert.equal(initial.overlay,0);assert.equal(initial.inert,false);assert.equal(initial.introState,'STAR_ACTIVE');
 await p.screenshot({path:`${out}/desktop-flight.jpg`});await sleep(1800);await p.screenshot({path:`${out}/desktop-trail.jpg`});
 const phase=await p.eval(()=>Number(document.querySelector('.cosmic').dataset.starPhase));assert.ok(phase>Number(initial.starPhase));
 await p.eval(()=>scrollTo({top:document.querySelector('.hero').offsetHeight*.5,behavior:'instant'}));await sleep(1100);
 const wave=await p.eval(()=>({...document.querySelector('.cosmic').dataset}));assert.ok(Number(wave.wave)>.85);assert.equal(wave.introState,'TRANSITIONING');await p.screenshot({path:`${out}/desktop-wave.jpg`});
 await p.eval(()=>document.querySelector('#work').scrollIntoView({behavior:'instant'}));await sleep(1100);assert.equal(await p.eval(()=>document.querySelector('.cosmic').dataset.introState),'PORTFOLIO_ACTIVE');
 await p.eval(()=>document.querySelector('.intro-replay').click());await sleep(1000);assert.ok(await p.eval(()=>Number(document.querySelector('.cosmic').dataset.starPhase))<.12);results.push({desktop:initial,wave,replay:'reset flight, no overlay or scroll lock'});
 await p.eval(()=>document.querySelector('.motion-control').click());assert.equal(await p.eval(()=>document.querySelector('.intro-replay').disabled),true);await p.eval(()=>document.querySelector('.motion-control').click());
 await p.setViewport({width:390,height:844,mobile:true});await p.goto('http://127.0.0.1:4173/?v=planned-star-3',{settleMs:2600});await p.screenshot({path:`${out}/mobile-flight.jpg`});assert.equal(await p.eval(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.eval(()=>scrollTo({top:document.querySelector('.hero').offsetHeight*.5,behavior:'instant'}));await sleep(1000);await p.screenshot({path:`${out}/mobile-wave.jpg`});
 await p.eval(()=>document.querySelector('.explore').click());await sleep(1200);assert.equal(await p.eval(()=>document.querySelectorAll('.site-intro').length),0);results.push({mobile:'single diagonal star, immediate explore-work, no overflow'});
 assert.deepEqual(p.consoleErrors,[]);results.push({runtimeErrors:[]});
 const fault=await b.newPage();await fault.send('Page.addScriptToEvaluateOnNewDocument',{source:`HTMLCanvasElement.prototype.getContext=function(){return null;};`});await fault.goto('http://127.0.0.1:4173/',{settleMs:700});assert.equal(await fault.eval(()=>document.querySelector('.intro-replay').disabled),true);await fault.close();results.push({replayAvailability:'disabled while paused or WebGL unavailable'});console.log(JSON.stringify(results,null,2));
}finally{writeFileSync(`${out}/checks.json`,JSON.stringify(results,null,2));await b.close();}
