import * as THREE from 'three';
import {shouldPlayIntro,introPhase} from './intro-state.js?v=cosmic-streams-20';
import {nebulaVertex,nebulaFragment} from './intro-nebula.js?v=cosmic-streams-20';
import {logoVertex,logoFragment,shardVertex,shardFragment} from './intro-surface.js?v=cosmic-streams-20';
import {createIntroStreams} from './intro-streams.js?v=cosmic-streams-20';

const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const storageKey='dofida-space-intro-v1';
export function playIntro({manual=false,trigger=null}={}){
  let seen=false;try{seen=sessionStorage.getItem(storageKey)==='seen';}catch{}
  const replay=new URLSearchParams(location.search).get('intro')==='preview';
  if(root.dataset.intro!=='pending'||!shouldPlayIntro({manual,seen,replay,reduced:reduced.matches,hash:location.hash,scrollY:window.scrollY}))return false;
  startIntro(trigger);return true;
}

function startIntro(trigger){
  let renderer,world,camera,frame=0,deadline,finished=false,overlay,enterButton;
  const previousFocus=trigger||document.activeElement;
  const inertElements=[...document.querySelectorAll('main,.navigation,.skip,.motion-dock')];
  const previousInert=inertElements.map(element=>element.inert);
  const resources=[];
  const own=resource=>{resources.push(resource);return resource;};
  const finish=()=>{
    if(finished)return;finished=true;
    clearTimeout(deadline);cancelAnimationFrame(frame);
    window.removeEventListener('resize',resize);window.removeEventListener('pagehide',finish);
    document.removeEventListener('keydown',onKey);document.removeEventListener('visibilitychange',onVisibility);
    reduced.removeEventListener('change',finish);
    const hadFocus=overlay?.contains(document.activeElement);
    overlay?.remove();root.classList.remove('intro-active','intro-revealing','intro-content-ready');root.dataset.intro='done';
    inertElements.forEach((element,i)=>{element.inert=previousInert[i];});
    // Free the temporary scene before waking the shared fluid renderer.
    for(const resource of resources)resource.dispose();
    if(renderer){renderer.dispose();renderer.forceContextLoss();}
    document.dispatchEvent(new CustomEvent('dofida:intro-end'));
    if(hadFocus){const target=previousFocus!==document.body&&previousFocus?.isConnected?previousFocus:document.querySelector('#hero-title');if(target){if(target.id==='hero-title')target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}}
  };
  function resize(){
    if(!renderer)return;
    renderer.setSize(innerWidth,innerHeight,false);
    renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.25:1.5));
    camera.aspect=innerWidth/innerHeight;camera.position.z=innerWidth<600?8.4:6.6;camera.updateProjectionMatrix();
    if(enterButton){
      const unit=innerHeight/(2*Math.tan(THREE.MathUtils.degToRad(19))*camera.position.z);
      enterButton.style.width=`${Math.min(innerWidth*.8,unit*2.8)}px`;
      enterButton.style.height=`${unit*2.7}px`;
      enterButton.style.top=`${innerHeight*.5-unit*.28}px`;
    }
  }
  function onKey(event){
    if(event.key==='Escape'){event.preventDefault();finish();}
    else if(event.key==='Tab'){
      const buttons=[...overlay.querySelectorAll('button:not(:disabled)')];
      const index=buttons.indexOf(document.activeElement);
      event.preventDefault();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
    }
  }
  function onVisibility(){if(document.hidden)finish();}
  try{
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.debug.onShaderError=()=>{throw new Error('Intro texture shader unavailable');};
    renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    world=new THREE.Scene();camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,60);
    const nebulaMaterial=own(new THREE.ShaderMaterial({vertexShader:nebulaVertex,fragmentShader:nebulaFragment,
      uniforms:{uTime:{value:0},uAspect:{value:camera.aspect},uReveal:{value:0},uRelease:{value:0},uSurface:{value:null},uTextureReady:{value:0}},
      transparent:true,depthWrite:false,depthTest:false}));
    const nebula=new THREE.Mesh(own(new THREE.PlaneGeometry(2,2)),nebulaMaterial);
    nebula.frustumCulled=false;nebula.renderOrder=-10;world.add(nebula);

    // An original beveled typographic sculpture, not a copied reference logo.
    const shape=new THREE.Shape();shape.moveTo(-.85,-1.1);shape.lineTo(-.85,1.1);shape.lineTo(-.12,1.1);
    shape.bezierCurveTo(1.55,1.1,1.55,-1.1,-.12,-1.1);shape.closePath();
    const hole=new THREE.Path();hole.moveTo(-.37,-.64);hole.lineTo(-.12,-.64);hole.bezierCurveTo(.82,-.64,.82,.64,-.12,.64);hole.lineTo(-.37,.64);hole.closePath();shape.holes.push(hole);
    const geometry=own(new THREE.ExtrudeGeometry(shape,{depth:.32,bevelEnabled:true,bevelSegments:5,steps:1,bevelSize:.075,bevelThickness:.075,curveSegments:48}));geometry.center();
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox,size=bounds.getSize(new THREE.Vector3()),meshUv=geometry.attributes.uv,meshPosition=geometry.attributes.position,meshNormal=geometry.attributes.normal;
    // Project the supplied liquid texture cleanly across the face and the bevels.
    for(let i=0;i<meshPosition.count;i++){
      const x=(meshPosition.getX(i)-bounds.min.x)/size.x,y=(meshPosition.getY(i)-bounds.min.y)/size.y,z=(meshPosition.getZ(i)-bounds.min.z)/size.z;
      const nx=Math.abs(meshNormal.getX(i)),nz=Math.abs(meshNormal.getZ(i));
      meshUv.setXY(i,nz>.5?x:nx>.5?z:x,nz>.5?y:nx>.5?y:z);
    }
    let textureAvailable=false,textureCommitted=false,imageSamples=null,imageAnalysed=false;
    root.dataset.introTexture='loading';root.dataset.introTextureDetail='pending';
    const holographic=own(new THREE.TextureLoader().load(new URL('./assets/intro-holographic.jpg',import.meta.url).href,
      loaded=>{
        if(finished)return;textureAvailable=true;root.dataset.introTexture='ready';
        try{
          const sample=document.createElement('canvas');sample.width=256;sample.height=Math.round(256*loaded.image.height/loaded.image.width);
          const context=sample.getContext('2d',{willReadFrequently:true});context.drawImage(loaded.image,0,0,sample.width,sample.height);
          imageSamples={data:context.getImageData(0,0,sample.width,sample.height).data,width:sample.width,height:sample.height};
        }catch{root.dataset.introTextureDetail='unavailable';}
      },undefined,()=>{if(!finished){root.dataset.introTexture='fallback';root.dataset.introTextureDetail='fallback';}}));
    holographic.colorSpace=THREE.SRGBColorSpace;holographic.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    nebulaMaterial.uniforms.uSurface.value=holographic;
    const surfaceUniforms=()=>({uTexture:{value:holographic},uReady:{value:0},uTexel:{value:new THREE.Vector2(1/612,1/408)},
      uFieldRange:{value:new THREE.Vector2(0,1)},uOpacity:{value:1},uTime:{value:0},uFracture:{value:0}});
    const logoSurface=own(new THREE.ShaderMaterial({vertexShader:logoVertex,fragmentShader:logoFragment,uniforms:surfaceUniforms(),
      transparent:true,depthWrite:false,toneMapped:false}));
    logoSurface.uniforms.uOpacity.value=0;
    const sculpture=new THREE.Mesh(geometry,logoSurface),assembly=new THREE.Group();assembly.add(sculpture);assembly.position.y=.28;world.add(assembly);

    let seed=7812;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const count=innerWidth<700?320:720,targets=new Float32Array(count*3),starts=new Float32Array(count*3),outward=new Float32Array(count*3),surfaceUvs=new Float32Array(count*2),shardSizes=new Float32Array(count),turns=new Float32Array(count*3),tints=new Float32Array(count*3),patterns=new Float32Array(count*4),releaseFields=new Float32Array(count);
    const vertices=geometry.attributes.position,triangles=vertices.count/3;
    const palette=['#b66be4','#7f30bd','#df42cd','#ed7dde','#f7c3f1'].map(hex=>new THREE.Color(hex));
    const colourRoles=['#cba3ef','#6f35b6','#db46b8'].map(hex=>new THREE.Color(hex));
    for(let i=0;i<count;i++){
      const offset=i*3,triangle=Math.floor(random()*triangles)*3;
      const u=Math.sqrt(random()),v=random(),weights=[1-u,u*(1-v),u*v];
      surfaceUvs[i*2]=weights.reduce((sum,w,j)=>sum+w*meshUv.getX(triangle+j),0);
      surfaceUvs[i*2+1]=weights.reduce((sum,w,j)=>sum+w*meshUv.getY(triangle+j),0);
      const theta=random()*Math.PI*2,radius=3.4+random()*4.5;
      for(let axis=0;axis<3;axis++){
        const read=axis===0?'getX':axis===1?'getY':'getZ';
        targets[offset+axis]=weights.reduce((sum,w,j)=>sum+w*vertices[read](triangle+j),0);
      }
      starts[offset]=Math.cos(theta)*radius;starts[offset+1]=Math.sin(theta)*radius*.7;starts[offset+2]=(random()-.5)*8;
      const role=i%10<2?0:i%10<5?1:2,course=[.6,2.75,4.75][role]+(random()-.5)*1.25;
      outward[offset]=Math.cos(course)*radius*.7;outward[offset+1]=Math.sin(course)*radius*.5;outward[offset+2]=3+random()*4.8;
      shardSizes[i]=random()>.94?.085+random()*.035:.025+random()*.024;
      turns[offset]=random()*Math.PI;turns[offset+1]=random()*Math.PI;turns[offset+2]=random()*Math.PI;
      colourRoles[role].toArray(tints,offset);releaseFields[i]=.2+random()*.6;
      patterns[i*4]=shardSizes[i]>.07?.65:.32+random()*.22;patterns[i*4+1]=random()*Math.PI*2;
      patterns[i*4+2]=role===0?.65+random()*.12:role===1?.4+random()*.14:.16+random()*.14;
      patterns[i*4+3]=shardSizes[i]>.038?1:.35;
    }
    // Texture-rich microprisms preserve the supplied image instead of reflecting a white environment.
    const particlesGeometry=own(new THREE.OctahedronGeometry(1,0));particlesGeometry.scale(.7,1,.65);
    particlesGeometry.setAttribute('aSurfaceUv',new THREE.InstancedBufferAttribute(surfaceUvs,2));
    particlesGeometry.setAttribute('aTint',new THREE.InstancedBufferAttribute(tints,3));
    particlesGeometry.setAttribute('aPattern',new THREE.InstancedBufferAttribute(patterns,4));
    const barycentric=new Float32Array(particlesGeometry.attributes.position.count*3);
    for(let i=0;i<particlesGeometry.attributes.position.count;i++)barycentric[i*3+i%3]=1;
    particlesGeometry.setAttribute('aBarycentric',new THREE.BufferAttribute(barycentric,3));
    const shardMaterial=own(new THREE.ShaderMaterial({vertexShader:shardVertex,fragmentShader:shardFragment,uniforms:surfaceUniforms(),
      transparent:true,depthWrite:true,toneMapped:false}));
    const particles=own(new THREE.InstancedMesh(particlesGeometry,shardMaterial,count)),dummy=new THREE.Object3D();
    dummy.scale.setScalar(0);dummy.updateMatrix();for(let i=0;i<count;i++)particles.setMatrixAt(i,dummy.matrix);
    particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);particles.frustumCulled=false;assembly.add(particles);
    const streams=createIntroStreams(THREE,{own,targets,releaseFields,random,mobile:innerWidth<700});assembly.add(streams.group);
    // Quiet distant stars hold a sense of depth while the foreground gathers.
    const starCount=innerWidth<700?380:900,starPositions=new Float32Array(starCount*3),starColours=new Float32Array(starCount*3),starSizes=new Float32Array(starCount);
    for(let i=0;i<starCount;i++){
      starPositions[i*3]=(random()-.5)*32;starPositions[i*3+1]=(random()-.5)*22;starPositions[i*3+2]=-3-random()*18;
      (random()>.65?palette[Math.floor(random()*palette.length)]:new THREE.Color('#f2e3f6')).toArray(starColours,i*3);
      starSizes[i]=1+Math.pow(random(),5)*2.8;
    }
    const starsGeometry=own(new THREE.BufferGeometry());starsGeometry.setAttribute('position',new THREE.BufferAttribute(starPositions,3));
    starsGeometry.setAttribute('color',new THREE.BufferAttribute(starColours,3));starsGeometry.setAttribute('aSize',new THREE.BufferAttribute(starSizes,1));
    const starsMaterial=own(new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,blending:THREE.AdditiveBlending,
      uniforms:{uTime:{value:0},uAlpha:{value:1}},
      vertexShader:'attribute float aSize;varying vec3 vTint;varying float vGlow;uniform float uTime;void main(){vTint=color;vGlow=.55+.2*sin(uTime*.35+position.x*3.);vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize;gl_Position=projectionMatrix*p;}',
      fragmentShader:'varying vec3 vTint;varying float vGlow;uniform float uAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vTint,(1.-smoothstep(0.,1.,d))*vGlow*uAlpha);}'
    }));const stars=new THREE.Points(starsGeometry,starsMaterial);world.add(stars);

    // Precompile before the timed choreography; the image remains colour managed.
    resize();renderer.compile(world,camera);renderer.render(world,camera);
    overlay=document.createElement('section');overlay.className='site-intro';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Dofida introduction');
    overlay.innerHTML='<button class="intro-enter" type="button" aria-label="Enter Dofida homepage" aria-describedby="intro-caption" disabled><span class="intro-enter-label">Enter <span aria-hidden="true">↗</span></span></button><div class="intro-identity"><h1 class="intro-wordmark">Dofida<span>.</span></h1><p class="intro-description">Creative for ecommerce.</p><p class="intro-caption" id="intro-caption" aria-live="polite">A world taking shape.</p></div><button class="intro-skip" type="button">Skip intro <span aria-hidden="true">↗</span></button>';
    renderer.domElement.setAttribute('aria-hidden','true');overlay.prepend(renderer.domElement);document.body.append(overlay);
    let started,elapsed=0,releasedAt=null,contentStarted=false;
    enterButton=overlay.querySelector('.intro-enter');
    enterButton.addEventListener('click',()=>{
      if(releasedAt!==null||!introPhase(elapsed).ready)return;
      releasedAt=elapsed;enterButton.disabled=true;overlay.dataset.phase='dispersing';
      overlay.querySelector('.intro-skip').focus({preventScroll:true});
      overlay.querySelector('.intro-caption').textContent='Welcome to Dofida.';
      window.scrollTo({top:0,behavior:'instant'});
      root.classList.add('intro-revealing');
      document.dispatchEvent(new CustomEvent('dofida:intro-reveal'));
      deadline=setTimeout(finish,6000);
    });
    overlay.querySelector('.intro-skip').addEventListener('click',finish);
    renderer.domElement.addEventListener('webglcontextlost',finish,{once:true});
    root.dataset.intro='playing';root.classList.add('intro-active');inertElements.forEach(element=>{element.inert=true;});
    try{sessionStorage.setItem(storageKey,'seen');}catch{}
    window.addEventListener('resize',resize);window.addEventListener('pagehide',finish,{once:true});
    document.addEventListener('keydown',onKey);document.addEventListener('visibilitychange',onVisibility);reduced.addEventListener('change',finish);
    resize();overlay.querySelector('.intro-skip').focus({preventScroll:true});
    function render(now){
      if(finished)return;
      try{
        started??=now;elapsed=now-started;const phase=introPhase(elapsed,releasedAt);if(phase.done){finish();return;}
        if(releasedAt===null&&textureAvailable){
          textureCommitted=true;
          if(!imageAnalysed&&imageSamples){
            const lumas=new Float32Array(count),linear=c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
            let low=1,high=0;
            for(let i=0;i<count;i++){
              const x=Math.round(surfaceUvs[i*2]*(imageSamples.width-1)),y=Math.round((1-surfaceUvs[i*2+1])*(imageSamples.height-1));
              const o=(y*imageSamples.width+x)*4,data=imageSamples.data;
              lumas[i]=linear(data[o]/255)*.2126+linear(data[o+1]/255)*.7152+linear(data[o+2]/255)*.0722;
              low=Math.min(low,lumas[i]);high=Math.max(high,lumas[i]);
            }
            high=Math.max(high,low+.01);
            for(let i=0;i<count;i++)releaseFields[i]=.14+.72*(1-THREE.MathUtils.smoothstep(lumas[i],low,high));
            logoSurface.uniforms.uFieldRange.value.set(low,high);shardMaterial.uniforms.uFieldRange.value.set(low,high);
            streams.syncFields();imageAnalysed=true;imageSamples=null;root.dataset.introTextureDetail='analysed';
          }
        }
        for(const surface of [logoSurface,shardMaterial]){
          surface.uniforms.uReady.value=textureCommitted?1:0;surface.uniforms.uTime.value=elapsed*.001;
          surface.uniforms.uFracture.value=phase.fracture;
          if(holographic.image)surface.uniforms.uTexel.value.set(1/holographic.image.width,1/holographic.image.height);
        }
        if(phase.ready&&releasedAt===null&&overlay.dataset.phase!=='formed'){
          enterButton.disabled=false;overlay.querySelector('.intro-caption').textContent='Click the D to enter.';
        }
        overlay.dataset.phase=phase.reveal>.65?'arriving':phase.reveal>.15?'revealing':releasedAt!==null?(phase.fracture>.25&&phase.fracture<.85?'peeling':'dispersing'):phase.ready?'formed':'gathering';
        overlay.style.setProperty('--intro-reveal',String(phase.reveal));
        if(phase.reveal>.32&&!contentStarted){contentStarted=true;root.classList.add('intro-content-ready');document.dispatchEvent(new CustomEvent('dofida:intro-content'));}
        nebulaMaterial.uniforms.uTime.value=elapsed*.001;nebulaMaterial.uniforms.uAspect.value=camera.aspect;
        nebulaMaterial.uniforms.uReveal.value=phase.reveal;nebulaMaterial.uniforms.uRelease.value=phase.scatter;
        nebulaMaterial.uniforms.uTextureReady.value=textureCommitted?1:0;
        camera.position.set(Math.sin(phase.scatter*Math.PI)*.18,Math.sin(phase.scatter*Math.PI)*.06,(innerWidth<600?8.4:6.6)-phase.scatter*1.05);
        camera.lookAt(0,phase.scatter*.04,0);
        assembly.rotation.y=-.65+phase.gather*.8+Math.sin(elapsed*.00045)*.07+phase.scatter*.25;assembly.rotation.z=.035*Math.sin(elapsed*.0006);
        assembly.scale.setScalar(.88+phase.gather*.12+phase.scatter*.2);
        sculpture.rotation.y=0;logoSurface.uniforms.uOpacity.value=phase.solid*.98;sculpture.visible=phase.solid>.001&&phase.fracture<1;
        shardMaterial.uniforms.uOpacity.value=(1-phase.reveal)*(releasedAt===null?1:.32);
        particles.visible=phase.solid<.999&&releasedAt===null;
        starsMaterial.uniforms.uTime.value=elapsed*.001;starsMaterial.uniforms.uAlpha.value=1-phase.reveal;
        stars.rotation.z=elapsed*.000003;
        streams.update({time:elapsed*.001,phase,pixelRatio:renderer.getPixelRatio(),height:innerHeight,width:innerWidth});
        for(let i=0;i<count;i++){
          const o=i*3,delay=(i%17)/17*.15,gather=Math.max(0,Math.min(1,(phase.gather-delay)/(1-delay))),twist=(1-gather)*1.3;
          const x=starts[o]*Math.cos(twist)-starts[o+1]*Math.sin(twist),y=starts[o]*Math.sin(twist)+starts[o+1]*Math.cos(twist);
          const detached=THREE.MathUtils.smoothstep(phase.fracture,releaseFields[i]-.1,releaseFields[i]+.22),travel=phase.scatter*detached;
          const spiral=travel*1.15,c=Math.cos(spiral),s=Math.sin(spiral),sign=i%2?1:-1;
          dummy.position.set(x*(1-gather)+targets[o]*gather+(outward[o]*c-outward[o+1]*s)*travel,
            y*(1-gather)+targets[o+1]*gather+(outward[o]*s+outward[o+1]*c)*travel,
            starts[o+2]*(1-gather)+targets[o+2]*gather+outward[o+2]*travel);
          dummy.rotation.set(turns[o]+elapsed*.00008*sign+travel*.8,turns[o+1]+elapsed*.00006,turns[o+2]+travel*.9*sign);
          const worldZ=-Math.sin(assembly.rotation.y)*dummy.position.x+Math.cos(assembly.rotation.y)*dummy.position.z;
          const nearFade=THREE.MathUtils.smoothstep(camera.position.z-worldZ,.7,2.2),scale=shardSizes[i]*nearFade*Math.max(1-phase.solid,detached)*(releasedAt===null?1:.64);
          dummy.scale.set(scale,scale*(i%5===0?1.9:1.2),scale);dummy.updateMatrix();particles.setMatrixAt(i,dummy.matrix);
        }
        particles.instanceMatrix.needsUpdate=true;renderer.render(world,camera);frame=requestAnimationFrame(render);
      }catch(error){root.dataset.introError=String(error.message);finish();}
    }
    frame=requestAnimationFrame(render);
  }catch(error){root.dataset.introError=String(error.message);finish();}
}
