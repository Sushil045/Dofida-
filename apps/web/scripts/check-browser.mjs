import {Browser,sleep} from 'file:///C:/Users/Sushil/.agents/skills/design-taste-frontend/scripts/lib/cdp.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out='C:/sushil-p-portfolio/.taste-skill/dofida-services/qa';mkdirSync(out,{recursive:true});
const browser=await Browser.launch();const results=[];
try{
 const p=await browser.newPage({width:1440,height:900});
 await p.send('Page.addScriptToEvaluateOnNewDocument',{source:"sessionStorage.setItem('dofida-space-intro-v1','seen');"});
 await p.goto('http://127.0.0.1:4173/',{settleMs:1800});
 const state=await p.eval(()=>({title:document.title,canvas:document.querySelectorAll('canvas').length,scene:{...document.querySelector('.cosmic').dataset},overflow:document.documentElement.scrollWidth>innerWidth,images:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)}));
 results.push({desktop:state});assert.equal(state.overflow,false);assert.deepEqual(state.images,[]);
 await p.screenshot({path:`${out}/desktop-hero.jpg`});
 await p.eval(()=>document.querySelector('a[href="#services"].primary').click());await sleep(1700);
 await p.eval(()=>document.querySelector('.service .text-action').click());await sleep(1300);
 assert.equal(await p.eval(()=>document.querySelector('.scope-options input').checked),true);
 assert.equal(await p.eval(()=>document.activeElement.id),'scope-title');
 await p.eval(()=>document.querySelector('.scope-summary .primary').click());
 assert.equal(await p.eval(()=>document.querySelector('dialog').open),true);
 const draft=await p.eval(()=>{
   window.capturedDraft=null;const original=URL.createObjectURL;URL.createObjectURL=blob=>{window.capturedDraft=blob;return original(blob);};
   const brand=document.querySelector('input[name=brand]'),desc=document.querySelector('textarea[name=description]');
   brand.value='Test product';desc.value='Launch a product with clear listing visuals.';
   document.querySelector('dialog form').requestSubmit();return window.capturedDraft?.text();
 });
 assert.match(draft,/Local draft · not submitted/);assert.match(draft,/Listing images/);
 await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 assert.equal(await p.eval(()=>document.querySelector('dialog').open),false);
 results.push({scopeDialogAndEscape:'passed'});
 await p.eval(()=>document.querySelector('#work').scrollIntoView({behavior:'instant'}));await sleep(1400);
 const forward=await p.eval(()=>Number(document.querySelector('.cosmic').dataset.progress));
 await p.eval(()=>scrollTo({top:0,behavior:'instant'}));await sleep(1400);
 const reverse=await p.eval(()=>Number(document.querySelector('.cosmic').dataset.progress));
 assert.ok(forward>.8);assert.ok(reverse<.02);results.push({scrollForward:forward,scrollReverse:reverse});
 await p.eval(()=>{document.querySelector('#work').scrollIntoView({behavior:'instant'});document.querySelector('.motion-control').click();});await sleep(1200);
 await p.screenshot({path:`${out}/desktop-work.jpg`});
 await p.eval(()=>[...document.querySelectorAll('.filter button')].find(b=>b.textContent==='Films & motion').click());
 assert.equal(await p.eval(()=>document.querySelectorAll('.project').length),1);
 await p.eval(()=>document.querySelector('.filter button').click());
 await p.eval(()=>[...document.querySelectorAll('.workspace-tabs button')].find(b=>b.textContent==='review').click());
 await p.eval(()=>[...document.querySelectorAll('.review-panel button')].find(b=>b.textContent.includes('Approve')).click());
 assert.match(await p.eval(()=>document.querySelector('.review-panel [role=status]').textContent),/approved/i);
 results.push({filterAndExampleApproval:'passed'});
 await p.goto('http://127.0.0.1:4173/work/soft-form',{settleMs:900});
 assert.equal(await p.eval(()=>document.querySelector('h1').textContent),'Soft form.');
 await p.screenshot({path:`${out}/desktop-detail.jpg`});
 await p.send('Page.reload');await sleep(1000);assert.equal(await p.eval(()=>document.querySelector('h1').textContent),'Soft form.');
 await p.goto('http://127.0.0.1:4173/work/unknown',{settleMs:500});assert.match(await p.eval(()=>document.querySelector('h1').textContent),/off orbit/);
 results.push({detailRefreshAnd404:'passed'});
 for(const width of [768,390]){await p.setViewport({width,height:width===390?844:1024,mobile:width===390});await p.goto('http://127.0.0.1:4173/',{settleMs:900});assert.equal(await p.eval(()=>document.documentElement.scrollWidth>innerWidth),false);await p.screenshot({path:`${out}/${width}-hero.jpg`});
 if(width===390){await p.eval(()=>document.querySelector('.menu-toggle').click());assert.equal(await p.eval(()=>document.querySelectorAll('#mobile-nav a').length),5);await p.eval(()=>document.querySelector('#mobile-nav a[href="/#services"]').click());assert.equal(await p.eval(()=>!!document.querySelector('#mobile-nav')),false);}
 await p.eval(()=>document.querySelector('#scope').scrollIntoView({behavior:'instant'}));await sleep(500);await p.screenshot({path:`${out}/${width}-scope.jpg`});results.push({width,overflow:false});}
 const reduced=await browser.newPage({width:390,height:844,mobile:true,reducedMotion:true});await reduced.goto('http://127.0.0.1:4173/',{settleMs:800});assert.equal(await reduced.eval(()=>document.querySelectorAll('canvas').length),0);assert.equal(await reduced.eval(()=>document.querySelector('.motion-control').disabled),true);results.push({reducedMotion:'static, controls accessible'});await reduced.close();
 const fallback=await browser.newPage();await fallback.send('Page.addScriptToEvaluateOnNewDocument',{source:`HTMLCanvasElement.prototype.getContext=function(){return null;}`});await fallback.goto('http://127.0.0.1:4173/',{settleMs:900});assert.equal(await fallback.eval(()=>document.querySelector('.cosmic').dataset.rendered),'fallback');assert.equal(await fallback.eval(()=>document.querySelectorAll('.service').length),3);results.push({webglUnavailable:'fallback, all services accessible'});await fallback.close();
 await p.eval(()=>document.querySelector('canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext());await sleep(500);
 assert.equal(await p.eval(()=>document.querySelector('.cosmic').dataset.rendered),'fallback');results.push({contextLoss:'fallback, canvas cleaned up'});
 results.push({runtimeErrors:p.consoleErrors});assert.deepEqual(p.consoleErrors,[]);
 console.log(JSON.stringify(results,null,2));
}finally{writeFileSync(`${out}/checks.json`,JSON.stringify(results,null,2));await browser.close();}
