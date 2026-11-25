// The planned intro uses the shared canvas; semantic content stays available.
export function Intro({reduced,disabled}:{reduced:boolean;disabled:boolean}){
 if(reduced)return null;
 return <button className="intro-replay text-action" disabled={disabled} onClick={()=>{
   window.scrollTo({top:0,behavior:'instant'});
   window.dispatchEvent(new Event('dofida:replay-planned-intro'));
 }}>Replay intro <span aria-hidden="true">↗</span></button>;
}
