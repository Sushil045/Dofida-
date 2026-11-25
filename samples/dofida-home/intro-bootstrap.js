import {shouldPlayIntro} from './intro-state.js?v=meteor-descent-22';

// Optional scene dependencies must never sit in the customer controls' import graph.
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const replayButton=document.querySelector('[data-intro-replay]');
let loading=false;
function state(manual=false){
  let seen=false;try{seen=sessionStorage.getItem('dofida-space-intro-v1')==='seen';}catch{}
  return {manual,seen,replay:new URLSearchParams(location.search).get('intro')==='preview',reduced:reduced.matches,hash:location.hash,scrollY:window.scrollY};
}
async function launch(manual=false){
  if(loading||root.dataset.intro==='playing'||!shouldPlayIntro(state(manual)))return;
  loading=true;if(replayButton)replayButton.disabled=true;
  root.dataset.intro='pending';
  document.dispatchEvent(new CustomEvent('dofida:intro-start'));
  const failOpen=()=>{
    if(root.dataset.intro==='playing'){document.querySelector('.intro-skip')?.click();return;}
    if(root.dataset.intro!=='pending')return;
    root.dataset.intro='done';document.dispatchEvent(new CustomEvent('dofida:intro-end'));
  };
  const timeout=setTimeout(failOpen,7000);
  document.addEventListener('dofida:intro-end',()=>{clearTimeout(timeout);loading=false;if(replayButton)replayButton.disabled=false;},{once:true});
  try{
    const intro=await import('./intro.js?v=meteor-descent-22');
    if(root.dataset.intro==='pending'){
      if(!intro.playIntro({manual,trigger:manual?replayButton:null}))failOpen();
      // The watchdog covers loading, never the visitor's time choosing to enter.
      else clearTimeout(timeout);
    }
  }catch(error){root.dataset.introError=String(error.message);failOpen();}
}
if(replayButton){
  const syncButton=()=>{replayButton.hidden=reduced.matches;};
  replayButton.addEventListener('click',()=>launch(true));reduced.addEventListener('change',syncButton);syncButton();
}
if(shouldPlayIntro(state()))launch();else root.dataset.intro='bypassed';
