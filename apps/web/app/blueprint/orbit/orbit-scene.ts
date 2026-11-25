import * as THREE from "three";
import { createParticleSimulation } from "./particle-simulation";

const PLANET_RADIUS = 2.43;

const interaction = `
uniform vec3 cursor;
float disturbance(vec2 point) {
  vec2 offset = point - cursor.xy;
  return exp(-dot(offset, offset) * 1.08) * cursor.z;
}
`;

const surfaceLighting = `
uniform float time;
vec3 planetColor(vec3 normal) {
  vec3 sun = normalize(vec3(-.81, .53, .39));
  float daylight = dot(normal, sun);
  float illuminated = smoothstep(-.56, .95, daylight);
  vec3 color = mix(vec3(.61,.24,.32), vec3(1.,.72,.72), illuminated);

  // Layer broad cloud belts with slow longitudinal motion and soft edges.
  float roll = time * .026;
  float x = normal.x * cos(roll) + normal.z * sin(roll);
  float z = normal.z * cos(roll) - normal.x * sin(roll);
  float latitude = normal.y + .16*x - .09*z;
  float waviness = .55*sin(4.*x+2.*z) + .21*sin(10.*x-5.*z);
  float belt = .5 + .5*sin(17.*latitude + waviness);
  float ribbon = .5 + .5*sin(39.*latitude + 2.2*waviness);
  float clouds = smoothstep(.35, .95, belt*.76 + ribbon*.24);
  color = mix(color, vec3(1., .88, .82), clouds * (.06 + .18*illuminated));

  float glint = pow(max(dot(normal, normalize(sun+vec3(0.,0.,1.))),0.), 15.);
  color = mix(color, vec3(1.,.97,.90), glint*.48);
  float limb = pow(1.-max(normal.z,0.), 3.2);
  float backlight = smoothstep(-.17,.55,daylight);
  color = mix(color, vec3(1.,.61,.52), limb*(1.-backlight)*.51);
  color = mix(color, vec3(1.,.94,.87), limb*backlight*.8);
  return color;
}
`;

const surfaceVertex = `
${interaction}
varying vec3 surfaceNormal;
varying float indentation;
void main() {
  surfaceNormal = normalize(position);
  float front = smoothstep(.09, .67, surfaceNormal.z);
  indentation = disturbance(position.xy) * front;
  vec3 surface = position;
  surface.z -= indentation * .58;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(surface, 1.);
}
`;

const surfaceFragment = `
${surfaceLighting}
varying vec3 surfaceNormal;
varying float indentation;
void main() {
  vec3 color = planetColor(normalize(surfaceNormal));
  color = mix(color, color * vec3(.82, .65, .67), indentation * .48);
  gl_FragColor = vec4(color, 1.);
}
`;

const planetVertex = `
${surfaceLighting}
${interaction}
uniform float pixelRatio;
uniform vec2 drift;
uniform float planetRadius;
attribute float seed;
#ifdef PARTICLE_INERTIA
attribute vec2 particleUv;
uniform sampler2D simulatedPositions;
uniform sampler2D simulatedVelocities;
#endif
varying vec3 tint;
varying float opacity;

void main() {
  vec3 home = position;
  float angle = time * .016;
  home.xz = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * home.xz;

  vec2 delta = home.xy - cursor.xy;
  float depth = 1. - length(home) / planetRadius;
  float front = smoothstep(.02, 1.15, home.z);
  float force = disturbance(home.xy) * front;
  // A light pass lifts the outer shell. The center of the disturbance
  // draws out deeper material, which moves more slowly and stays closer in.
  float lift = force * smoothstep(depth*.96, depth*.96+.27, force);
  float lighterLayer = 1. - smoothstep(.04, .55, depth);
  vec2 tangent = vec2(-delta.y, delta.x);
  vec3 gust = vec3(drift * .36 + tangent * .40 + delta * .12, .66 + depth*1.5);
  // Nearby points follow the same low-frequency flow field.
  float phase = time * .27;
  vec3 flow = vec3(
    sin(home.y * 1.15 + home.z * .42 + phase),
    cos(home.x * .96 - home.z * .38 - phase * .73),
    sin(home.x * .54 + home.y * .83 + phase * .61)
  );
  vec3 p = home + lift * (gust + flow * .17 * lighterLayer);
#ifdef PARTICLE_INERTIA
  p = texture2D(simulatedPositions, particleUv).xyz;
  float momentum = length(texture2D(simulatedVelocities, particleUv).xyz);
  lift = smoothstep(.018,.52,length(p-home)) * .8 + smoothstep(.04,1.1,momentum) * .2;
#endif

  vec3 color = planetColor(normalize(home));
  tint = mix(color * vec3(.81,.62,.68), color, lighterLayer);
  tint = mix(tint, vec3(1.,.90,.84), seed * .14 * lighterLayer);
  opacity = (.28 + .20 * seed) * smoothstep(.005,.48,lift);
  gl_PointSize = (3.9 + .45 * seed + lift * .45) * pixelRatio;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}
`;

const planetFragment = `
varying vec3 tint;
varying float opacity;
void main() {
  float radius = length(gl_PointCoord - .5) * 2.;
  if (radius > 1.) discard;
  gl_FragColor = vec4(tint, opacity * (1. - smoothstep(0., 1., radius)));
}
`;

function createPlanetGeometry(count: number, random: () => number) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const ring = Math.sqrt(1 - y * y);
    // Sample both the thin outer shell and the full interior volume.
    const sample = random();
    const fraction = i < count * .48 ? 1 - .12 * sample ** 2 : Math.cbrt(sample);
    const radius = PLANET_RADIUS * fraction;
    positions.set([Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius], i * 3);
    seeds[i] = random();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

const orbit = `
uniform float time;
vec3 orbit(float a,float offset,float lift){
  float radius=3.23+.14*sin(a*3.-time*.52)+.07*sin(a*7.+time*.33);
  float x=(radius+offset)*cos(a);
  float z=(radius+offset)*sin(a);
  float y=.16*z+lift+.10*sin(a*4.-time*.54);
  return vec3(.835*x-.55*y,.55*x+.835*y,z*.85);
}
`;
const ribbonVertex = `
${orbit}
varying vec3 world;
varying vec2 surface;
void main(){
  float a=uv.x*6.2831853;
  float side=uv.y*2.-1.;
  float twist=a*2.+sin(a*3.-time*.61)*.85;
  float width=.30+.13*sin(a*2.-time*.45);
  vec3 p=orbit(a,side*width*cos(twist),side*width*sin(twist)+.09*side*side*sin(a*6.-time*.62));
  world=(modelMatrix*vec4(p,1.)).xyz;
  surface=vec2(a,side);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`;
const ribbonFragment = `
uniform float time;
varying vec3 world;
varying vec2 surface;

// A continuously advected domain makes the highlights flow through the ring.
float fluidField(vec2 p) {
  return .52*sin(p.x + .73*sin(p.y))
    + .28*sin(p.y*1.83 - .64*cos(p.x*1.21))
    + .14*sin(p.x*2.7 + p.y*1.37);
}
void main() {
  vec3 normal = normalize(cross(dFdx(world),dFdy(world)));
  vec3 view = normalize(cameraPosition-world);
  float angle = surface.x;
  float side = surface.y;
  vec2 flow = vec2(angle*2.1 - time*.19, side*2.3);
  float broad = fluidField(flow);
  float warp = fluidField(flow + vec2(broad*.8, -time*.12));
  float stream = side + .20*broad + .10*warp;
  float folds = .5 + .5*sin(stream*13. + angle*2.1 - time*.34);
  float threads = pow(.5 + .5*sin(stream*29. + warp*2. - time*.42), 7.);
  float fresnel = pow(1.-abs(dot(normal,view)),2.4);
  vec3 light = normalize(vec3(-.7,1.,1.5));
  float specular = pow(abs(dot(reflect(-light,normal),view)),34.);
  float rim = smoothstep(.86,1.,abs(side));
  vec3 pink = vec3(.79,.39,.53);
  vec3 lilac = vec3(.68,.51,.78);
  vec3 color = mix(pink,lilac,.5+.5*warp);
  color = mix(color,vec3(1.,.93,.88),clamp(folds*.21 + threads*.20 + specular*.82 + rim*.65,0.,1.));
  gl_FragColor = vec4(color, clamp(.30 + fresnel*.30 + folds*.10 + rim*.24,0.,.92));
}
`;
const dustVertex = `
${orbit}
attribute vec4 seed;
uniform float pixelRatio;
varying vec3 shade;
varying float opacity;
void main(){
  float a=seed.x*6.2831853+time*(.035+seed.w*.035);
  vec3 p=orbit(a,seed.y*.90,seed.z*.69);
  float nearSide=smoothstep(-2.5,2.,p.z);
  float lit=.48+.52*max(0.,dot(normalize(p),normalize(vec3(-1.,1.,.4))));
  float size=mix(2.0,3.2,seed.w);
  gl_PointSize=size*pixelRatio;
  shade=mix(vec3(.63,.32,.43),vec3(.88,.55,.56),seed.w);
  opacity=(.55+.45*nearSide)*lit*(.92+.08*sin(seed.x*6.28+time*.18));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}
`;
const dustFragment = `
varying vec3 shade;
varying float opacity;
void main(){
  float d=length(gl_PointCoord-.5)*2.;
  float soft=pow(max(0.,1.-d),1.7);
  gl_FragColor=vec4(shade,soft*opacity);
}
`;

export function createOrbitScene(renderer: THREE.WebGLRenderer, pixelRatio: number) {
  const scene = new THREE.Scene();
  const time = {value: 0};
  let state = 1697;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const cursor = new THREE.Vector3(0, 0, 0);
  const drift = new THREE.Vector2();
  const planetGeometry = createPlanetGeometry(68000, random);
  const simulation = createParticleSimulation(renderer, planetGeometry, time, cursor, drift);
  const planetMaterial = new THREE.ShaderMaterial({
    uniforms: {
      time, pixelRatio: {value: pixelRatio}, planetRadius: {value: PLANET_RADIUS},
      cursor: {value: cursor}, drift: {value: drift},
    },
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    transparent: true,
    depthWrite: false,
  });

  if (simulation) {
    planetMaterial.defines.PARTICLE_INERTIA = 1;
    planetMaterial.uniforms.simulatedPositions = simulation.positionTexture;
    planetMaterial.uniforms.simulatedVelocities = simulation.velocityTexture;
  }
  const coreGeometry = new THREE.SphereGeometry(PLANET_RADIUS, 112, 80);
  const coreMaterial = new THREE.ShaderMaterial({
    uniforms: {time, cursor: {value: cursor}},
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
  });
  const core = new THREE.Mesh(coreGeometry, coreMaterial);
  const planet = new THREE.Points(planetGeometry, planetMaterial);
  planet.renderOrder = 1;
  scene.add(core, planet);

  const ribbonGeometry = new THREE.PlaneGeometry(1, 1, 360, 32);
  const ribbonMaterial = new THREE.ShaderMaterial({
    uniforms: {time}, vertexShader: ribbonVertex, fragmentShader: ribbonFragment,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  });
  const ribbon = new THREE.Mesh(ribbonGeometry, ribbonMaterial);
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  const count = 2400;
  const dustGeometry = new THREE.BufferGeometry();
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const offset = random() * 2 - 1;
    const lift = random() * 2 - 1;
    seeds.set([random(), offset * Math.abs(offset), lift * Math.abs(lift), random()], i * 4);
  }
  dustGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  dustGeometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms:{time, pixelRatio:{value:pixelRatio}},
    vertexShader:dustVertex, fragmentShader:dustFragment, transparent:true, depthWrite:false,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  dust.renderOrder = 2;
  scene.add(dust);

  return {
    scene, time, cursor, drift,
    particleEngine: simulation ? "inertia" : "analytic",
    update(seconds: number) {
      simulation?.update(seconds);
    },
    dispose() {
      simulation?.dispose();
      planetGeometry.dispose();
      planetMaterial.dispose();
      coreGeometry.dispose();
      coreMaterial.dispose();
      ribbonGeometry.dispose();
      ribbonMaterial.dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
    },
  };
}
