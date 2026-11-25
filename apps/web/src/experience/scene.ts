import * as THREE from "three";
import {FlowField} from './flow.js';
import {plannedIntroFrame} from './intro-model';
import { clamp, sceneFrame } from "../domain";
import {
  nebulaVertex,
  nebulaFragment,
  starsVertex,
  starsFragment,
  ribbonVertex,
  ribbonFragment,
  coreFragment,
  sparksVertex,
  sparksFragment,
} from "./shaders";

// One canvas: five scene draws plus fourteen low-resolution fluid passes.
export async function mountScene(
  host: HTMLDivElement,
  getProgress: () => number,
  failed: () => void,
) {
  const mobile = innerWidth < 700,
    quality = mobile ? 3 : 5;
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor(0x05030d);
  renderer.setPixelRatio(1);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 40);
  camera.position.z = 7;
  const resources: Array<{ dispose: () => void }> = [];
  const own = <T extends { dispose: () => void }>(r: T) => {
    resources.push(r);
    return r;
  };
  const zero=own(new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1));zero.needsUpdate=true;
  const flow=renderer.getContext().getExtension('EXT_color_buffer_float')?own(new FlowField(renderer,mobile?64:112)):null;
  const flowPoint=new THREE.Vector2(.6,.5),force=new THREE.Vector2();
  let lastX:number|null=null,lastY=0,impulse=0;
  const uniforms = {
    uFlow:{value:flow?.texture??zero},uVelocity:{value:flow?.velocityTexture??zero},
    uTime: { value: 0 },
    uWave: {value:0},
    uTrailA:{value:new THREE.Vector2()},uTrailB:{value:new THREE.Vector2()},uTrailMid:{value:new THREE.Vector2()},
    uAspect: { value: innerWidth / innerHeight },
    uProgress: { value: 0 },
    uQuality: { value: quality },
    uPointer: { value: new THREE.Vector2() },
    uStar: { value: new THREE.Vector2(0.2, 0.7) },
  };
  const nebulaMat = own(
    new THREE.ShaderMaterial({
      vertexShader: nebulaVertex,
      fragmentShader: nebulaFragment,
      uniforms,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const nebula = new THREE.Mesh(own(new THREE.PlaneGeometry(2, 2)), nebulaMat);
  nebula.frustumCulled = false;
  nebula.renderOrder = -10;
  scene.add(nebula);
  let seed = 83;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const starCount = mobile ? 220 : 650,
    positions = new Float32Array(starCount * 3),
    sizes = new Float32Array(starCount),
    seeds = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    positions[i * 3] = (random() - 0.5) * 30;
    positions[i * 3 + 1] = (random() - 0.5) * 20;
    positions[i * 3 + 2] = -random() * 18;
    sizes[i] = random() > 0.97 ? 2.8 : random() * 1.2 + 0.4;
    seeds[i] = random();
  }
  const starsGeo = own(new THREE.BufferGeometry());
  starsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  starsGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  starsGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  const starUniforms = {
    uTime: { value: 0 },
    uDpr: { value: 1 },
    uOpacity: { value: 1 },
  };
  const starsMat = own(
    new THREE.ShaderMaterial({
      vertexShader: starsVertex,
      fragmentShader: starsFragment,
      uniforms: starUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const stars = new THREE.Points(starsGeo, starsMat);
  scene.add(stars);
  const segments = mobile ? 48 : 80,
    ribbonPositions = new Float32Array((segments + 1) * 6),
    uv = new Float32Array((segments + 1) * 4),
    indices = [];
  for (let i = 0; i <= segments; i++) {
    uv.set([i / segments, 0, i / segments, 1], i * 4);
    if (i < segments) {
      const j = i * 2;
      indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
    }
  }
  const ribbonGeo = own(new THREE.BufferGeometry());
  ribbonGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(ribbonPositions, 3),
  );
  ribbonGeo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  ribbonGeo.setIndex(indices);
  const opacity = { value: 1 };
  const ribbonMat = own(
    new THREE.ShaderMaterial({
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      uniforms: { uOpacity: opacity },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbon.frustumCulled = false;
  scene.add(ribbon);
  const coreMat = own(
    new THREE.ShaderMaterial({
      vertexShader: ribbonVertex,
      fragmentShader: coreFragment,
      uniforms: { uOpacity: opacity },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const core = new THREE.Mesh(
    own(new THREE.PlaneGeometry(0.65, 0.65)),
    coreMat,
  );
  scene.add(core);
  const n = mobile ? 65 : 150,
    sparkGeo = own(new THREE.BufferGeometry()),
    sparkSeed = new Float32Array(n);
  for (let i = 0; i < n; i++) sparkSeed[i] = random();
  sparkGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(n * 3), 3),
  );
  sparkGeo.setAttribute("aSeed", new THREE.BufferAttribute(sparkSeed, 1));
  const sparksU = {
    uPhase: { value: 0 },
    uBounds:{value:new THREE.Vector2()},
    uTime: { value: 0 },
    uOpacity: opacity,
    uDpr: { value: 1 },
  };
  const sparksMat = own(
    new THREE.ShaderMaterial({
      vertexShader: sparksVertex,
      fragmentShader: sparksFragment,
      uniforms: sparksU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const sparks = new THREE.Points(sparkGeo, sparksMat);
  sparks.frustumCulled = false;
  scene.add(sparks);
  let running = false,
    broken = false,
    paused = false,
    disposed = false,
    raf = 0,
    last = 0,
    elapsed = 0,
    smoothed = 0,
    frames = 0,
    frameTotal = 0;
  const pointer = new THREE.Vector2(),
    projected = new THREE.Vector3();
  const path = (t: number) => {
    const halfY=Math.tan(Math.PI/8)*camera.position.z,halfX=halfY*camera.aspect;
    return [(-.95+t*1.9)*halfX,(.78-t*1.48+Math.sin(t*Math.PI)*.08)*halfY] as const;
  };
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight,
      budget = mobile ? 650000 : 1100000,
      ratio = Math.min(
        devicePixelRatio,
        Math.sqrt(budget / (w * h)),
        mobile ? 1.25 : 1.5,
      );
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    uniforms.uAspect.value = w / h;
    starUniforms.uDpr.value = ratio;
    sparksU.uDpr.value = ratio;
    if (paused) draw(performance.now());
  }
  function draw(now: number) {
    if (disposed) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!paused) {
      elapsed += dt;
      smoothed += (getProgress() - smoothed) * (1 - Math.exp(-dt * 6));
      uniforms.uPointer.value.lerp(pointer, 1 - Math.exp(-dt * 2));
    }
    const start = performance.now();
    if(!paused&&flow){
      impulse*=Math.exp(-dt*4);
      if(impulse<.03){flowPoint.set(.5+Math.sin(elapsed*.18)*.28,.5+Math.cos(elapsed*.14)*.22);force.set(Math.cos(elapsed*.18)*.12,Math.sin(elapsed*.14)*.1);}
      try{
        uniforms.uFlow.value=flow.update(dt||.016,flowPoint,force,Math.max(impulse,.12),camera.aspect,0,elapsed);
        uniforms.uVelocity.value=flow.velocityTexture;
      }catch{stop();failed();return;}
    }
    const f = sceneFrame(smoothed),
      intro = plannedIntroFrame(elapsed*1000,f.progress),
      phase = intro.phase;
    camera.position.z = f.cameraZ;
    camera.position.x = uniforms.uPointer.value.x * 0.08;
    camera.rotation.z = f.rotation+Math.sin(intro.phase*Math.PI)*.012*(1-f.progress);
    camera.updateMatrixWorld();
    const [x,y]=path(phase);
    for(const [t,key] of [[0,'uTrailA'],[.5,'uTrailMid'],[1,'uTrailB']] as const){const point=path(t);projected.set(point[0],point[1],0).project(camera);uniforms[key].value.set(projected.x*.5+.5,projected.y*.5+.5);}
    sparksU.uBounds.value.set(Math.tan(Math.PI/8)*camera.position.z*camera.aspect,Math.tan(Math.PI/8)*camera.position.z);
    uniforms.uWave.value=intro.wave;
    uniforms.uTime.value = elapsed;
    uniforms.uProgress.value = f.progress;
    starUniforms.uTime.value = elapsed;
    starUniforms.uOpacity.value = 1 - f.progress * 0.7;
    stars.rotation.z = -f.rotation * 0.5;
    stars.position.y = f.progress * 0.55;
    opacity.value = intro.opacity;
    core.position.set(x, y, 0);
    sparksU.uPhase.value = phase;
    const head = projected.set(x, y, 0).project(camera);
    uniforms.uStar.value.set(head.x * 0.5 + 0.5, head.y * 0.5 + 0.5);
    for (let i = 0; i <= segments; i++) {
      const s = i / segments,
        t = clamp(phase - (1 - s) * 0.3),
        [px, py] = path(t),
        dy = (-1.48+Math.cos(t*Math.PI)*Math.PI*.08)*Math.tan(Math.PI/8)*camera.position.z,
        dx = 1.9*Math.tan(Math.PI/8)*camera.position.z*camera.aspect,
        inv = 1 / Math.hypot(dx, dy),
        width = 0.11 * Math.pow(s, 0.65);
      ribbonPositions.set(
        [
          px - dy * inv * width,
          py + dx * inv * width,
          0,
          px + dy * inv * width,
          py - dx * inv * width,
          0,
        ],
        i * 6,
      );
    }
    ribbonGeo.attributes.position.needsUpdate = true;
    try {
      renderer.render(scene, camera);
    } catch {
      stop();
      failed();
      return;
    }
    if (broken) return;
    frames++;
    frameTotal += performance.now() - start;
    host.dataset.rendered = "webgl";
    host.dataset.draws = String(renderer.info.render.calls+(!paused&&flow?14:0));
    host.dataset.renderMs = (frameTotal / frames).toFixed(2);
    host.dataset.progress = f.progress.toFixed(3);
    host.dataset.introState=intro.state;host.dataset.starPhase=phase.toFixed(3);host.dataset.wave=intro.wave.toFixed(3);host.dataset.time=elapsed.toFixed(2);host.dataset.fluid=flow?'simulated':'procedural';
    if (running) raf = requestAnimationFrame(draw);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    last = 0;
  }
  function start() {
    if (disposed || broken || paused || document.hidden || running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(draw);
  }
  function visibility() {
    if (document.hidden) stop();
    else start();
  }
  function move(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    if((e.target as Element).closest('a,button,input,textarea,dialog')){lastX=null;return;}
    flowPoint.set(e.clientX/innerWidth,1-e.clientY/innerHeight);
    if(lastX!==null){force.set(THREE.MathUtils.clamp((e.clientX-lastX)/innerWidth*36,-1,1),THREE.MathUtils.clamp(-(e.clientY-lastY)/innerHeight*36,-1,1));impulse=1;host.dataset.inputs=String(Number(host.dataset.inputs||0)+1);}
    lastX=e.clientX;lastY=e.clientY;
    pointer.set(e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight);
  }
  function replay(){elapsed=0;smoothed=0;last=0;}
  addEventListener('dofida:replay-planned-intro',replay);
  function contextLost(e: Event) {
    e.preventDefault();
    stop();
    failed();
  }
  renderer.domElement.addEventListener("webglcontextlost", contextLost);
  addEventListener("resize", resize);
  addEventListener("pointermove", move, { passive: true });
  document.addEventListener("visibilitychange", visibility);
  renderer.debug.onShaderError = () => {
    broken = true;
    stop();
    queueMicrotask(failed);
  };
  resize();
  start();
  return {
    setPaused(value: boolean) {
      paused = value;
      if (value) stop();
      else start();
    },
    dispose() {
      disposed = true;
      stop();
      removeEventListener("resize", resize);
      removeEventListener("dofida:replay-planned-intro", replay);
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", visibility);
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      resources.forEach((r) => r.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
