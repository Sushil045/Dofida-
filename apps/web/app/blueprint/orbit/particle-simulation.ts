import * as THREE from "three";
import { GPUComputationRenderer } from "three/addons/misc/GPUComputationRenderer.js";

const integratePosition = `
uniform float delta;
void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 particle = texture2D(texturePosition, uv);
  vec3 velocity = texture2D(textureVelocity, uv).xyz;
  gl_FragColor = vec4(particle.xyz + velocity * delta, particle.w);
}
`;

const integrateVelocity = `
uniform sampler2D homePositions;
uniform float delta;
uniform float time;
uniform vec3 cursor;
uniform vec2 drift;

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 position = texture2D(texturePosition, uv).xyz;
  vec3 velocity = texture2D(textureVelocity, uv).xyz;
  vec3 home = texture2D(homePositions, uv).xyz;
  float angle = time * .016;
  home.xz = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * home.xz;

  float depth = clamp(1. - length(home) / 2.43, 0., 1.);
  float front = smoothstep(.05, 1.15, home.z);
  vec2 offset = position.xy - cursor.xy;
  float proximity = exp(-dot(offset, offset) * 1.2);
  float influence = proximity * cursor.z * front;
  influence *= smoothstep(depth * .65, depth * .65 + .22, cursor.z);

  // Spatially coherent forces lift the material as a group.
  vec2 swirl = vec2(-offset.y, offset.x);
  vec3 release = vec3(drift * 2.1 + swirl * .52 + offset * .34, 1.4 + depth * 2.1);
  vec3 flow = vec3(
    sin(position.y * .9 + time * .23),
    cos(position.x * .8 - time * .19),
    sin(position.x * .5 + position.y * .6 + time * .17)
  );
  vec3 attraction = (home - position) * (4.2 - 2.2 * influence);
  vec3 acceleration = attraction + influence * (release * 4.1 + flow * .30);
  velocity += acceleration * delta;
  velocity *= exp(-3.7 * delta);
  float speed = length(velocity);
  velocity *= min(1., 2.4 / max(speed, .0001));
  gl_FragColor = vec4(velocity, influence);
}
`;

export function createParticleSimulation(
  renderer: THREE.WebGLRenderer,
  geometry: THREE.BufferGeometry,
  time: { value: number },
  cursor: THREE.Vector3,
  drift: THREE.Vector2,
) {
  if (!renderer.extensions.has("EXT_color_buffer_float")) return null;

  const count = geometry.getAttribute("position").count;
  const size = Math.ceil(Math.sqrt(count));
  const computation = new GPUComputationRenderer(size, size, renderer);
  const positions = computation.createTexture();
  const velocities = computation.createTexture();
  const positionData = positions.image.data as Float32Array;
  const source = geometry.getAttribute("position");
  const lookup = new Float32Array(count * 2);

  for (let index = 0; index < count; index++) {
    positionData.set([source.getX(index), source.getY(index), source.getZ(index), 1], index * 4);
    lookup.set([(index % size + .5) / size, (Math.floor(index / size) + .5) / size], index * 2);
  }
  geometry.setAttribute("particleUv", new THREE.BufferAttribute(lookup, 2));
  positions.needsUpdate = true;

  const positionVariable = computation.addVariable("texturePosition", integratePosition, positions);
  const velocityVariable = computation.addVariable("textureVelocity", integrateVelocity, velocities);
  computation.setVariableDependencies(positionVariable, [positionVariable, velocityVariable]);
  computation.setVariableDependencies(velocityVariable, [positionVariable, velocityVariable]);

  const delta = { value: 0 };
  positionVariable.material.uniforms.delta = delta;
  Object.assign(velocityVariable.material.uniforms, {
    delta,
    time,
    homePositions: { value: positions },
    cursor: { value: cursor },
    drift: { value: drift },
  });

  if (computation.init() !== null) {
    computation.dispose();
    return null;
  }

  const positionTexture = { value: computation.getCurrentRenderTarget(positionVariable).texture };
  const velocityTexture = { value: computation.getCurrentRenderTarget(velocityVariable).texture };

  return {
    positionTexture,
    velocityTexture,
    update(seconds: number) {
      // Small integration steps keep the return stable after a slow frame.
      const duration = Math.min(Math.max(seconds, 0), .05);
      const steps = Math.ceil(duration / (1 / 90));
      if (steps === 0) return;
      delta.value = duration / steps;
      for (let step = 0; step < steps; step++) computation.compute();
      positionTexture.value = computation.getCurrentRenderTarget(positionVariable).texture;
      velocityTexture.value = computation.getCurrentRenderTarget(velocityVariable).texture;
    },
    dispose() {
      computation.dispose();
    },
  };
}
