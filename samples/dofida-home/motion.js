import {easeProgress} from './motion-timing.js';
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const desktop=matchMedia('(min-width:901px) and (min-height:700px)');
const scene=document.querySelector('.work-scene');
const panels=[...document.querySelectorAll('[data-study]')];
const chapters=[...document.querySelectorAll('[data-chapter]')];
const activeAnimations=new Set();
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
const enabled=()=>!reduced.matches&&root.dataset.paused!=='true';
let frame=0,current=0,manualChapter=null,heroPlayed=false;
let displayProgress=0,lastPaint=0;

// Accessible text is preserved on the heading; visible lines are animation-only fragments.
const headings=[...document.querySelectorAll('.section h2,.contact h2')];
headings.forEach(heading=>{
  const label=heading.innerText.replace(/\s+/g,' ').trim();
  heading.setAttribute('aria-label',label);
  const nodes=[...heading.childNodes];heading.replaceChildren();
  let line=document.createElement('span'),inner=document.createElement('span');
  function append(){line.className='type-line';line.setAttribute('aria-hidden','true');line.append(inner);heading.append(line);}
  for(const node of nodes){if(node.nodeName==='BR'){append();line=document.createElement('span');inner=document.createElement('span');}else inner.append(node);}
  append();
});
document.querySelectorAll('.desktop-nav a').forEach(link=>{
  const label=link.textContent.trim();link.setAttribute('aria-label',label);
  const wrapper=document.createElement('span');wrapper.className='roll-label';wrapper.setAttribute('aria-hidden','true');
  const original=document.createElement('span'),copy=document.createElement('span');original.textContent=label;copy.textContent=label;wrapper.append(original,copy);link.replaceChildren(wrapper);
});
function animate(element,frames,options={}){
  if(!enabled()||document.hidden)return;
  const animation=element.animate(frames,{duration:1300,easing:'cubic-bezier(.22,.7,.2,1)',...options});activeAnimations.add(animation);
  const release=()=>activeAnimations.delete(animation);animation.addEventListener('finish',release,{once:true});animation.addEventListener('cancel',release,{once:true});
}
const arrivals=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    if(enabled()){
      if(entry.target.matches('h2'))entry.target.querySelectorAll('.type-line>span').forEach((line,i)=>animate(line,[{transform:'translateY(65%) rotate(.3deg)'},{transform:'translateY(0) rotate(0)'}],{delay:i*150,duration:1800}));
      else if(entry.target.matches('.service-list'))entry.target.querySelectorAll('.service-row').forEach((row,i)=>animate(row,[{transform:'translateX(-12px)',opacity:.7},{transform:'translateX(0)',opacity:1}],{delay:i*110,duration:1150}));
      else if(entry.target.matches('.format-art'))animate(entry.target,[{clipPath:'inset(8% 7% 8% 7%)',transform:'scale(.97)'},{clipPath:'inset(0)',transform:'scale(1)'}],{duration:1800});
      else animate(entry.target,[{clipPath:'inset(8% 0 0)',transform:'translateY(24px)'},{clipPath:'inset(0)',transform:'translateY(0)'}]);
    }
    arrivals.unobserve(entry.target);
  });
},{threshold:.13});
[...headings,...document.querySelectorAll('.service-list,.format-art,.project-demo')].forEach(el=>arrivals.observe(el));

function select(index){
  current=clamp(index,0,2);
  chapters.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===current)));
  document.querySelector('.work-counter').firstChild.textContent=`${current+1} `;
  panels.forEach((panel,i)=>{
    const hidden=root.classList.contains('scroll-scenes')&&i!==current;
    panel.classList.toggle('is-current',i===current);
    // Inactive previews cannot receive tab focus under the animated layer.
    if(hidden&&panel.contains(document.activeElement))chapters[current].focus({preventScroll:true});
    panel.inert=hidden;panel.setAttribute('aria-hidden',String(hidden));
  });
  scene.dataset.activeChapter=panels[current].dataset.study;
}
function paint(timestamp){
  frame=0;
  const hero=document.querySelector('.hero').getBoundingClientRect();
  document.querySelector('.navigation').classList.toggle('is-scrolled',scrollY>80);
  document.body.classList.toggle('past-hero',hero.bottom<innerHeight*.6);
  if(!enabled()||document.hidden){lastPaint=0;return;}
  const rect=scene.getBoundingClientRect();
  if(root.classList.contains('scroll-scenes')&&rect.bottom>0&&rect.top<innerHeight){
    const target=clamp(-rect.top/Math.max(1,scene.offsetHeight-innerHeight));
    if(manualChapter!==null&&Math.abs(target-manualChapter/2)>.03)manualChapter=null;
    displayProgress=easeProgress(displayProgress,target,lastPaint?timestamp-lastPaint:16);
    const progress=displayProgress;
    lastPaint=timestamp;
    const settling=progress!==target;
    scene.dataset.motionState=settling?'settling':'resting';
    scene.style.setProperty('--work-progress',String((progress*2+1)/3));
    const position=progress*2;
    select(manualChapter??Math.round(position));
    panels.forEach((panel,index)=>{
      const incoming=clamp(position-(index-1));
      const visible=index===0||position>index-1;
      panel.classList.toggle('is-visible',visible);
      panel.style.zIndex=String(index+1);
      panel.style.setProperty('--panel-y',`${index===0?0:(1-incoming)*100}%`);
      panel.style.setProperty('--panel-clip',`${index===0?0:(1-incoming)*9}%`);
      panel.style.setProperty('--image-scale',String(1.07-incoming*.03));
      panel.style.setProperty('--image-y',`${(1-incoming)*1.5}%`);
      panel.style.setProperty('--copy-y',`${(1-incoming)*24}px`);
      const outgoing=clamp(position-index);
      panel.style.setProperty('--copy-alpha',String(clamp((incoming-.45)/.55)*(1-clamp(outgoing*4))));
    });
    // Follow native scrolling, then stop requesting frames once the products settle.
    if(settling)request();
    else {lastPaint=0;manualChapter=null;}
  }else {
    displayProgress=clamp(-rect.top/Math.max(1,scene.offsetHeight-innerHeight));
    lastPaint=0;manualChapter=null;scene.dataset.motionState='resting';
  }
  const footer=document.querySelector('.footer-wordmark'),f=footer.getBoundingClientRect();
  if(f.bottom>0&&f.top<innerHeight){const p=clamp((innerHeight-f.top)/(innerHeight*.8));footer.style.fontVariationSettings=`'wdth' ${92+p*8},'wght' ${450+p*150}`;}
}
function request(){if(!frame)frame=requestAnimationFrame(paint);}
function reset(){
  cancelAnimationFrame(frame);frame=0;lastPaint=0;manualChapter=null;
  const scrub=enabled()&&desktop.matches;
  root.classList.toggle('scroll-scenes',scrub);
  displayProgress=clamp(-scene.getBoundingClientRect().top/Math.max(1,scene.offsetHeight-innerHeight));
  scene.dataset.motionState='resting';
  activeAnimations.forEach(animation=>animation.cancel());activeAnimations.clear();
  if(!scrub){panels.forEach(panel=>{panel.inert=false;panel.setAttribute('aria-hidden','false');panel.classList.add('is-visible');});document.querySelector('.footer-wordmark').style.fontVariationSettings='';}
  else {panels[current].classList.add('is-visible');select(current);}
  if(!heroPlayed&&root.dataset.paused!==undefined&&(!['pending','playing'].includes(root.dataset.intro)||root.classList.contains('intro-content-ready'))){heroPlayed=true;document.querySelectorAll('.hero-line>span').forEach((line,i)=>animate(line,[{transform:'translateY(65%)'},{transform:'translateY(0)'}],{duration:1700,delay:i*160}));}
  request();
}
chapters.forEach((button,index)=>button.addEventListener('click',()=>{
  if(root.classList.contains('scroll-scenes')){
    // Direct controls reach a chapter without relying on a long scroll gesture.
    manualChapter=index;
    const top=scene.getBoundingClientRect().top+scrollY;
    window.scrollTo({top:top+(scene.offsetHeight-innerHeight)*(index/2),behavior:'instant'});
    request();
  }else panels[index].scrollIntoView({behavior:enabled()?'smooth':'instant',block:'center'});
  select(index);
}));
window.addEventListener('scroll',request,{passive:true});window.addEventListener('resize',request,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;lastPaint=0;scene.dataset.motionState='resting';activeAnimations.forEach(a=>a.cancel());}else request();});
reduced.addEventListener('change',reset);desktop.addEventListener('change',reset);
new MutationObserver(reset).observe(root,{attributes:true,attributeFilter:['data-paused']});
document.addEventListener('dofida:intro-end',reset);
document.addEventListener('dofida:intro-content',reset);
reset();

