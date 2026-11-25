// Time-based damping keeps the product movement consistent across refresh rates.
export function easeProgress(current,target,elapsedMs){
  const fraction=1-Math.exp(-Math.min(64,Math.max(0,elapsedMs))/650);
  const next=current+(target-current)*fraction;
  return Math.abs(target-next)<.001?target:next;
}
