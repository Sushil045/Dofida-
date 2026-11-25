import {clamp} from '../domain.ts';
const smooth=(a:number,b:number,n:number)=>{const t=clamp((n-a)/(b-a));return t*t*(3-2*t);};
// Automatic flight is time-based; the wave/content handoff is scroll-driven.
export function plannedIntroFrame(ms:number,scroll:number){
 const p=clamp(scroll),auto=smooth(450,5200,ms);
 const phase=clamp(auto*.76+p*.24);
 const brightness=Math.max(1-smooth(4600,6800,ms)*.94,smooth(.01,.25,p));
 return {phase,opacity:brightness*(1-smooth(.72,1,p)),wave:Math.sin(p*Math.PI)**4,
   state:p>=.99?'PORTFOLIO_ACTIVE':p>.01?'TRANSITIONING':ms>450&&ms<6800?'STAR_ACTIVE':'HERO_IDLE'};
}
