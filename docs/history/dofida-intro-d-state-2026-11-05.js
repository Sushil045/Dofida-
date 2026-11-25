const smooth=(start,end,time)=>{const x=Math.min(1,Math.max(0,(time-start)/(end-start)));return x*x*(3-2*x);};
export function shouldPlayIntro({seen=false,replay=false,manual=false,reduced=false,hash='',scrollY=0}={}){
  return !reduced&&(manual||(!hash&&scrollY<20&&(!seen||replay)));
}
export function introPhase(ms,releasedAt=null){
  const release=releasedAt===null?0:Math.max(0,ms-releasedAt);
  return {gather:smooth(100,2350,ms),solid:smooth(1500,2600,ms),fracture:smooth(0,2200,release),ready:ms>=2600,
    streams:smooth(0,1100,release)*(1-smooth(2900,4400,release)),
    scatter:smooth(0,3800,release),reveal:smooth(1000,4600,release),done:releasedAt!==null&&release>=4600};
}
