import * as THREE from 'three';
import {shouldPlayIntro,introPhase,fallingStarPosition,introPixelRatio} from './intro-state.js?v=meteor-descent-22';
import {universeVertex,universeFragment} from './intro-universe.js?v=meteor-descent-22';
import {createComet} from './intro-comet.js?v=meteor-descent-22';
import {createMeteorField} from './intro-meteors.js?v=meteor-descent-22';

const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion:reduce)');
const storageKey='dofida-space-intro-v1';
export function playIntro({manual=false,trigger=null}={}){
  let seen=false;try{seen=sessionStorage.getItem(storageKey)==='seen';}catch{}
  const replay=new URLSearchParams(location.search).get('intro')==='preview';
  if(root.dataset.intro!=='pending'||!shouldPlayIntro({manual,seen,replay,reduced:reduced.matches,hash:location.hash,scrollY}))return false;
  startIntro(trigger);return true;
}
function startIntro(trigger){
  let renderer,overlay,frame=0,deadline,finished=false;
  const previousFocus=trigger||document.activeElement;
  const inertElements=[...document.querySelectorAll('main,.navigation,.skip,.motion-dock')],previousInert=inertElements.map(el=>el.inert);
  const resources=[],own=resource=>{resources.push(resource);return resource;};
  function finish(){
    if(finished)return;finished=true;clearTimeout(deadline);cancelAnimationFrame(frame);
    removeEventListener('resize',resize);removeEventListener('pagehide',finish);
    document.removeEventListener('visibilitychange',onVisibility);document.removeEventListener('keydown',onKey);reduced.removeEventListener('change',finish);
    const hadFocus=overlay?.contains(document.activeElement);
    overlay?.remove();root.classList.remove('intro-active','intro-revealing','intro-content-ready');root.dataset.intro='done';
    inertElements.forEach((element,i)=>{element.inert=previousInert[i];});
    for(const resource of resources)resource.dispose();
    if(renderer){renderer.dispose();renderer.forceContextLoss();}
    document.dispatchEvent(new CustomEvent('dofida:intro-end'));
    if(hadFocus){
      const target=previousFocus!==document.body&&previousFocus?.isConnected?previousFocus:document.querySelector('#hero-title');
      if(target){if(target.id==='hero-title')target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
    }
  }
  function resize(){if(renderer){renderer.setPixelRatio(introPixelRatio(innerWidth,innerHeight,devicePixelRatio));renderer.setSize(innerWidth,innerHeight,false);}}
  function onVisibility(){if(document.hidden)finish();}
  function onKey(event){
    if(event.key==='Escape'){event.preventDefault();finish();}
    else if(event.key==='Tab'){event.preventDefault();overlay.querySelector('.intro-skip').focus();}
  }
  try{
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.debug.onShaderError=()=>{throw new Error('Intro universe shader unavailable');};
    renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    const world=new THREE.Scene(),camera=new THREE.Camera();
    const universeUniforms={uTime:{value:0},uAspect:{value:innerWidth/innerHeight},uReveal:{value:0},uIllumination:{value:0},uDive:{value:0},uTravel:{value:0},
      uDetail:{value:innerWidth<700?3:4},uStar:{value:new THREE.Vector2(.68,1.16)},uAnchor:{value:new THREE.Vector2(.42,.46)}};
    const universeMaterial=own(new THREE.ShaderMaterial({vertexShader:universeVertex,fragmentShader:universeFragment,uniforms:universeUniforms,
      transparent:true,depthWrite:false,depthTest:false,toneMapped:false}));
    const universe=new THREE.Mesh(own(new THREE.PlaneGeometry(2,2)),universeMaterial);universe.frustumCulled=false;universe.renderOrder=-10;world.add(universe);
    let seed=5719;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const mobile=innerWidth<700,starCount=mobile?350:850,positions=new Float32Array(starCount*3),details=new Float32Array(starCount*3);
    for(let i=0;i<starCount;i++){
      positions.set([random()*2-1,random()*2-1,random()],i*3);
      details.set([random(),random(),random()],i*3);
    }
    const starGeometry=own(new THREE.BufferGeometry());starGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));starGeometry.setAttribute('aDetail',new THREE.BufferAttribute(details,3));
    const starUniforms={uTime:{value:0},uDpr:{value:1},uAlpha:{value:1}};
    const starMaterial=own(new THREE.ShaderMaterial({uniforms:starUniforms,transparent:true,depthWrite:false,depthTest:false,toneMapped:false,blending:THREE.AdditiveBlending,
      vertexShader:`attribute vec3 aDetail;uniform float uTime,uDpr;varying float vGlow;varying vec3 vColour;
      void main(){vec2 p=position.xy+vec2(sin(uTime*.08)*.004,cos(uTime*.06)*.003)*position.z;
      gl_Position=vec4(p,0.,1.);gl_PointSize=(.6+aDetail.x*aDetail.x*2.)*uDpr;
      vGlow=.25+aDetail.y*.5;vColour=mix(vec3(.46,.25,.65),vec3(.9,.65,.84),aDetail.z);}`,
      fragmentShader:`uniform float uAlpha;varying float vGlow;varying vec3 vColour;
      void main(){vec2 p=(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vColour,exp(-dot(p,p)*4.)*vGlow*uAlpha);
      #include <colorspace_fragment>
      }`}));
    const stars=new THREE.Points(starGeometry,starMaterial);stars.frustumCulled=false;stars.renderOrder=-5;world.add(stars);
    const comet=createComet(THREE,{own,random,mobile});world.add(comet.group);
    const meteors=createMeteorField(THREE,{own,random,mobile});world.add(meteors.mesh);
    resize();renderer.compile(world,camera);renderer.render(world,camera);
    overlay=document.createElement('section');overlay.className='site-intro';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Dofida introduction');
    overlay.innerHTML='<div class="intro-identity"><h1 class="intro-wordmark">Dofida<span>.</span></h1><p class="intro-description">Creative for ecommerce.</p><p class="intro-caption">A new world begins.</p></div><button class="intro-skip" type="button">Skip intro <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12"/></svg></button>';
    renderer.domElement.setAttribute('aria-hidden','true');overlay.prepend(renderer.domElement);document.body.append(overlay);
    overlay.querySelector('.intro-skip').addEventListener('click',finish);renderer.domElement.addEventListener('webglcontextlost',finish,{once:true});
    root.dataset.intro='playing';root.dataset.introScene='meteor-descent';delete root.dataset.introError;delete root.dataset.introTexture;delete root.dataset.introTextureDetail;
    root.classList.add('intro-active');inertElements.forEach(el=>{el.inert=true;});
    try{sessionStorage.setItem(storageKey,'seen');}catch{}
    addEventListener('resize',resize);addEventListener('pagehide',finish,{once:true});document.addEventListener('keydown',onKey);
    document.addEventListener('visibilitychange',onVisibility);reduced.addEventListener('change',finish);overlay.querySelector('.intro-skip').focus({preventScroll:true});
    // The user requested an automatic sequence; only preview/replay scrolls to its handoff.
    window.scrollTo({top:0,behavior:'instant'});
    deadline=setTimeout(finish,10500);
    let started,revealing=false,contentStarted=false;
    function render(now){
      if(finished)return;
      try{
        started??=now;const elapsed=now-started,phase=introPhase(elapsed);if(phase.done){finish();return;}
        const aspect=innerWidth/innerHeight,narrow=innerWidth<600,star=fallingStarPosition(phase.fall,narrow),anchor=fallingStarPosition(1,narrow);
        universeUniforms.uTime.value=elapsed*.001;universeUniforms.uAspect.value=aspect;universeUniforms.uReveal.value=phase.reveal;
        universeUniforms.uIllumination.value=phase.illumination;universeUniforms.uStar.value.set(star.x,star.y);
        universeUniforms.uAnchor.value.set(anchor.x,anchor.y);
        universeUniforms.uDive.value=phase.dive;universeUniforms.uTravel.value=phase.travel;
        comet.update({time:elapsed*.001,phase,aspect,dpr:renderer.getPixelRatio(),height:innerHeight,narrow});
        meteors.update({time:elapsed*.001,phase,nextDive:introPhase(elapsed+16).dive,aspect,anchor});
        starUniforms.uTime.value=elapsed*.001;starUniforms.uDpr.value=renderer.getPixelRatio();
        starUniforms.uAlpha.value=1-THREE.MathUtils.smoothstep(phase.reveal,.05,.65);
        overlay.dataset.phase=phase.reveal>.65?'arriving':phase.reveal>0?'revealing':phase.dive>.25?'diving':phase.fall>0?'falling':'universe';
        overlay.style.setProperty('--intro-reveal',String(phase.reveal));
        if(phase.reveal>0&&!revealing){revealing=true;root.classList.add('intro-revealing');document.dispatchEvent(new CustomEvent('dofida:intro-reveal'));}
        if(phase.reveal>.32&&!contentStarted){contentStarted=true;root.classList.add('intro-content-ready');document.dispatchEvent(new CustomEvent('dofida:intro-content'));}
        renderer.render(world,camera);frame=requestAnimationFrame(render);
      }catch(error){root.dataset.introError=String(error.message);finish();}
    }
    frame=requestAnimationFrame(render);
  }catch(error){root.dataset.introError=String(error.message);finish();}
}
