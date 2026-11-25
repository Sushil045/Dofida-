const smooth=(start,end,time)=>{const x=Math.min(1,Math.max(0,(time-start)/(end-start)));return x*x*(3-2*x);};
export function introPixelRatio(width,height,deviceRatio){
  return Math.min(deviceRatio,width<700?1.1:1.35,Math.sqrt(1000000/(Math.max(1,width)*Math.max(1,height))));
}
export function shouldPlayIntro({seen=false,replay=false,manual=false,reduced=false,hash='',scrollY=0}={}){
  return !reduced&&(manual||(!hash&&scrollY<20&&(!seen||replay)));
}
export function fallingStarPosition(progress,narrow=false){
  const t=Math.min(1,Math.max(0,progress));
  return {x:.68-.26*t+.04*Math.sin(t*Math.PI)-(narrow?.12:0),y:1.16-.7*t};
}
export function introPhase(ms){
  return {fall:smooth(550,3450,ms),comet:smooth(500,1100,ms)*(1-smooth(3450,4900,ms)),
    dive:smooth(2600,4500,ms)*(1-smooth(5300,7100,ms)),travel:smooth(2500,6200,ms),
    shower:smooth(200,1500,ms)*(1-smooth(4700,7000,ms)),
    illumination:smooth(2800,4050,ms),reveal:smooth(3900,7600,ms),done:ms>=7600};
}
