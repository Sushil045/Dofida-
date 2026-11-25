import {SpaceExperience} from '../fluid-space/engine.js?v=cosmic-5';
import {ShootingStarCursor} from '../fluid-space/cursor.js?v=smooth-19';

const host=document.querySelector('#space'),hero=document.querySelector('.hero');
const motionButtons=[...document.querySelectorAll('[data-motion-toggle]')];
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let paused=reduced.matches,experience,lastPoint=null,failed=false,inputCount=0;
// Scope the existing cursor without changing the renderer or the historical sample.
class HeroCursor extends ShootingStarCursor{
  get enabled(){return super.enabled&&!!this.inHero;}
  move(event){this.inHero=hero.contains(event.target)&&!event.target.closest('a,button,input,select,textarea')&&!document.querySelector('dialog[open]');super.move(event);}
}
const cursor=new HeroCursor(document.querySelector('#cursor'));
function introActive(){return ['pending','playing'].includes(document.documentElement.dataset.intro);}
function introHolding(){return introActive()&&!document.documentElement.classList.contains('intro-revealing');}
function syncLighting(){host.classList.toggle('lighting-running',!paused&&!failed&&!document.hidden&&!introHolding());}
function sync(){
  document.documentElement.dataset.paused=String(paused);document.body.classList.toggle('paused',paused);
  motionButtons.forEach(button=>{button.setAttribute('aria-pressed',String(paused));button.querySelector('.motion-label').textContent=paused?'Resume motion':'Pause motion';button.querySelector('.motion-mark').textContent=paused?'▷':'Ⅱ';if(button.classList.contains('motion-dock'))button.setAttribute('aria-label',paused?'Resume page motion':'Pause page motion');});
  if(!failed)experience?.setPaused(paused||introHolding());cursor.setPaused(paused||failed);document.querySelector('#scene-status').textContent=failed?'Static cosmic background. All page content remains available.':paused?'Page motion paused.':'Page-wide fluid background ready. Open spaces respond to the pointer.';
  syncLighting();
}
function release(){lastPoint=null;experience?.hold(false);}
motionButtons.forEach(button=>button.addEventListener('click',()=>{paused=!paused;sync();}));reduced.addEventListener('change',event=>{paused=event.matches;sync();});
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const protectedSurface='a,button,input,select,textarea,summary,dialog,.project-demo,.scope-picker,.scope-summary,.process-detail,.study-copy,h1,h2,h3,h4,p';
function openSpace(event){return !paused&&!failed&&!introActive()&&fine.matches&&event.pointerType==='mouse'&&!event.target.closest(protectedSurface)&&!document.querySelector('dialog[open]');}
document.addEventListener('pointermove',event=>{
  if(!openSpace(event)){release();return;}
  const dx=lastPoint?event.clientX-lastPoint.x:0,dy=lastPoint?event.clientY-lastPoint.y:0;
  if(Math.hypot(dx,dy)>.4){experience?.move(event.clientX,event.clientY,dx,dy);host.dataset.inputs=String(++inputCount);}
  lastPoint={x:event.clientX,y:event.clientY};
},{passive:true});
document.addEventListener('pointerdown',event=>{if(event.button!==0||!openSpace(event))return;experience?.move(event.clientX,event.clientY,0,0);experience?.hold(true);experience?.pulse(true);host.dataset.inputs=String(++inputCount);},{passive:true});
document.documentElement.addEventListener('pointerleave',release);addEventListener('pointerup',release);addEventListener('pointercancel',release);addEventListener('blur',release);addEventListener('scroll',()=>{release();cursor.hide();},{passive:true});
function fallback(){failed=true;syncLighting();experience?.stop();cursor.setPaused(true);document.body.classList.remove('scene-ready');host.dataset.rendered='fallback';document.querySelector('#scene-status').textContent='Static cosmic background. All page content remains available.';}
document.addEventListener('visibilitychange',syncLighting);
document.addEventListener('dofida:intro-start',()=>{if(!failed)experience?.setPaused(true);syncLighting();});
document.addEventListener('dofida:intro-end',()=>{if(!failed)experience?.setPaused(paused);syncLighting();});
document.addEventListener('dofida:intro-reveal',()=>{if(!failed)experience?.setPaused(paused);syncLighting();});
try{experience=new SpaceExperience(host,{onError:fallback});document.body.classList.add('scene-ready');sync();}catch(error){fallback();console.warn('Cosmic background fallback:',error.message);}
sync();
