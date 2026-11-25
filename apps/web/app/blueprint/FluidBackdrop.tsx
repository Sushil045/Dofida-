"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import s from "./fluid.module.css";

// Procedural ribbon surfaces: GPU deformation and iridescent lighting, not a video
// or a numerical fluid simulation. All resources belong to this component.
const vertex = `
uniform float time; uniform float phase; uniform vec2 pointer;
varying vec3 world; varying vec2 surface;
void main(){
 float t=position.x+.5; float v=position.y*2.;
 float flow=time*.12;
 float wave=t*6.8+phase+flow;
 vec3 p=vec3(-5.8+t*11.6, -2.1+t*4.7+sin(wave)*1.05, sin(t*7.+phase)*.8);
 float twist=t*8.5+phase+sin(flow)*.35;
 float width=(.28+sin(t*3.14159)*.64)*v;
 p.y+=cos(twist)*width; p.z+=sin(twist)*width;
 p.y+=sin(t*13.+flow+phase)*.09*v*v;
 p.xy+=pointer*.13*sin(t*3.14159);
 vec4 w=modelMatrix*vec4(p,1.); world=w.xyz; surface=vec2(t,v);
 gl_Position=projectionMatrix*viewMatrix*w;
}`;
const fragment = `
varying vec3 world; varying vec2 surface; uniform float phase;
void main(){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 if(!gl_FrontFacing)n=-n;
 vec3 eye=normalize(cameraPosition-world);
 float fres=pow(1.-abs(dot(n,eye)),2.2);
 float light=pow(abs(dot(n,normalize(vec3(-.4,.8,1.)))),4.);
 float shine=pow(abs(dot(reflect(-normalize(vec3(-1.,2.,4.)),n),eye)),34.);
 float bands=.5+.5*sin(surface.x*13.+n.y*3.+phase);
 vec3 rose=vec3(.87,.60,.71), lilac=vec3(.68,.58,.83);
 vec3 col=mix(rose,lilac,bands);
 col=mix(vec3(.97,.93,.97),col,.25+fres*.55);
 col+=light*.13+shine*.42;
 float edge=pow(abs(surface.y),14.);
 col=mix(col,vec3(1.,.96,.90),edge*.72);
 float alpha=.58+fres*.30;
 alpha*=smoothstep(0.,.045,surface.x)*smoothstep(1.,.94,surface.x);
 gl_FragColor=vec4(col,alpha);
}`;

export default function FluidBackdrop({ compact=false }: {compact?:boolean}) {
 const host=useRef<HTMLDivElement>(null);
 const pausedRef=useRef(false);
 const [paused,setPaused]=useState(false);
 const [available,setAvailable]=useState(false);
 useEffect(()=>{
  const element=host.current; if(!element)return;
  let renderer:THREE.WebGLRenderer;
  try {renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});} catch {return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  renderer.setClearColor(0,0); element.appendChild(renderer.domElement);
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-7,7,4,-4,.1,40);camera.position.z=15;
  const geometry=new THREE.PlaneGeometry(1,1,200,20);
  const materials:THREE.ShaderMaterial[]=[];
  for(let i=0;i<3;i++){
   const material=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{time:{value:0},phase:{value:i*1.45},pointer:{value:new THREE.Vector2()}}});
   materials.push(material);const mesh=new THREE.Mesh(geometry,material);
   mesh.position.set(2.5+i*.13,-.1-i*.46,-i*.75);scene.add(mesh);
  }
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible=true,disposed=false,frame=0,elapsed=0,last=0,ready=false,lost=false;
  const draw=()=>{if(disposed||lost)return;try{renderer.render(scene,camera);if(!ready){ready=true;setAvailable(true);}}catch{lost=true;setAvailable(false);}};
  const resize=()=>{const {width,height}=element.getBoundingClientRect();if(!width||!height)return;renderer.setSize(width,height);const aspect=width/height;camera.left=-4*aspect;camera.right=4*aspect;camera.updateProjectionMatrix();draw();};
  const tick=(now:number)=>{frame=0;if(disposed||lost)return;const active=visible&&!document.hidden&&!pausedRef.current&&!media.matches;if(active){elapsed+=last?Math.min((now-last)/1000,.05):0;materials.forEach(m=>m.uniforms.time.value=elapsed);draw();}last=now;if(active)frame=requestAnimationFrame(tick);};
  const wake=()=>{cancelAnimationFrame(frame);last=0;draw();frame=requestAnimationFrame(tick);};
  const pointer=(event:PointerEvent)=>{if(media.matches||pausedRef.current)return;const r=element.getBoundingClientRect();materials.forEach(m=>m.uniforms.pointer.value.set((event.clientX-r.left)/r.width-.5,.5-(event.clientY-r.top)/r.height));};
  const contextLost=(event:Event)=>{event.preventDefault();lost=true;cancelAnimationFrame(frame);setAvailable(false);};
  const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;wake();});observer.observe(element);
  const sizes=new ResizeObserver(resize);sizes.observe(element);
  element.parentElement?.addEventListener("pointermove",pointer);
  renderer.domElement.addEventListener("webglcontextlost",contextLost);
  document.addEventListener("visibilitychange",wake);media.addEventListener("change",wake);
  element.addEventListener("fluid-pause",wake);resize();wake();
  return()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();sizes.disconnect();document.removeEventListener("visibilitychange",wake);media.removeEventListener("change",wake);element.removeEventListener("fluid-pause",wake);element.parentElement?.removeEventListener("pointermove",pointer);renderer.domElement.removeEventListener("webglcontextlost",contextLost);geometry.dispose();materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();};
 },[]);
 return <><div ref={host} className={`${s.art} ${compact?s.compact:""}`} data-renderer={available?"webgl":"fallback"} aria-hidden="true"><div className={s.fallback}><i/><i/><i/></div></div>{available&&<button className={s.pause} aria-label={paused?"Play fluid animation":"Pause fluid animation"} aria-pressed={paused} onClick={()=>{pausedRef.current=!pausedRef.current;setPaused(pausedRef.current);host.current?.dispatchEvent(new Event("fluid-pause"));}}><span aria-hidden="true">{paused?"▷":"Ⅱ"}</span><span>{paused?"Play":"Pause"} motion</span></button>}</>;
}
