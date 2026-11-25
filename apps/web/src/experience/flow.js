import * as THREE from 'three';

const vertex=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const head=`precision highp float;varying vec2 vUv;uniform sampler2D uVelocity;uniform sampler2D uSource;uniform sampler2D uDivergence;uniform sampler2D uCurl;uniform vec2 uTexel;uniform vec2 uPoint;uniform vec2 uForce;uniform float uActive;uniform float uDt;uniform float uAspect;uniform float uHold;uniform float uTime;`;
function pair(size){
  const make=()=>new THREE.WebGLRenderTarget(size,size,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,stencilBuffer:false,wrapS:THREE.ClampToEdgeWrapping,wrapT:THREE.ClampToEdgeWrapping});
  return {read:make(),write:make(),swap(){[this.read,this.write]=[this.write,this.read];}};
}

export class FlowField{
  constructor(renderer,size){
    this.renderer=renderer;this.size=size;this.velocity=pair(size);this.pressure=pair(size);this.dye=pair(size);
    this.divergence=new THREE.WebGLRenderTarget(size,size,{type:THREE.HalfFloatType,depthBuffer:false});
    this.curl=new THREE.WebGLRenderTarget(size,size,{type:THREE.HalfFloatType,depthBuffer:false});
    this.scene=new THREE.Scene();this.camera=new THREE.Camera();this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.scene.add(this.quad);
    this.uniforms={uVelocity:{value:null},uSource:{value:null},uDivergence:{value:this.divergence.texture},uCurl:{value:this.curl.texture},uTexel:{value:new THREE.Vector2(1/size,1/size)},uPoint:{value:new THREE.Vector2(.65,.5)},uForce:{value:new THREE.Vector2()},uActive:{value:0},uDt:{value:.016},uAspect:{value:1},uHold:{value:0},uTime:{value:0}};
    const material=fragment=>new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:head+fragment,uniforms:this.uniforms,depthTest:false,depthWrite:false});
    this.advectVelocity=material(`void main(){vec2 v=texture2D(uVelocity,vUv).xy;vec2 result=texture2D(uVelocity,vUv-v*uDt).xy*exp(-uDt*.7);vec2 d=(vUv-uPoint)*vec2(uAspect,1.);float radius=mix(.0028,.009,uHold);result+=(uForce+vec2(-d.y,d.x)*uHold*4.)*exp(-dot(d,d)/radius)*uActive;gl_FragColor=vec4(clamp(result,vec2(-2.),vec2(2.)),0.,1.);}`);
    this.calculateCurl=material(`void main(){float l=texture2D(uVelocity,vUv-vec2(uTexel.x,0.)).y;float r=texture2D(uVelocity,vUv+vec2(uTexel.x,0.)).y;float b=texture2D(uVelocity,vUv-vec2(0.,uTexel.y)).x;float t=texture2D(uVelocity,vUv+vec2(0.,uTexel.y)).x;gl_FragColor=vec4(.5*(r-l-t+b),0.,0.,1.);}`);
    this.vorticity=material(`void main(){float l=texture2D(uCurl,vUv-vec2(uTexel.x,0.)).x;float r=texture2D(uCurl,vUv+vec2(uTexel.x,0.)).x;float b=texture2D(uCurl,vUv-vec2(0.,uTexel.y)).x;float t=texture2D(uCurl,vUv+vec2(0.,uTexel.y)).x;float c=texture2D(uCurl,vUv).x;vec2 f=vec2(abs(t)-abs(b),abs(l)-abs(r));f/=length(f)+.0001;vec2 v=texture2D(uVelocity,vUv).xy+f*c*12.*uDt;gl_FragColor=vec4(clamp(v,vec2(-2.),vec2(2.)),0.,1.);}`);
    this.diverge=material(`void main(){float l=texture2D(uVelocity,vUv-vec2(uTexel.x,0.)).x;float r=texture2D(uVelocity,vUv+vec2(uTexel.x,0.)).x;float b=texture2D(uVelocity,vUv-vec2(0.,uTexel.y)).y;float t=texture2D(uVelocity,vUv+vec2(0.,uTexel.y)).y;gl_FragColor=vec4(.5*(r-l+t-b),0.,0.,1.);}`);
    this.solvePressure=material(`void main(){float l=texture2D(uSource,vUv-vec2(uTexel.x,0.)).x;float r=texture2D(uSource,vUv+vec2(uTexel.x,0.)).x;float b=texture2D(uSource,vUv-vec2(0.,uTexel.y)).x;float t=texture2D(uSource,vUv+vec2(0.,uTexel.y)).x;float d=texture2D(uDivergence,vUv).x;gl_FragColor=vec4((l+r+b+t-d)*.25,0.,0.,1.);}`);
    this.subtract=material(`void main(){float l=texture2D(uSource,vUv-vec2(uTexel.x,0.)).x;float r=texture2D(uSource,vUv+vec2(uTexel.x,0.)).x;float b=texture2D(uSource,vUv-vec2(0.,uTexel.y)).x;float t=texture2D(uSource,vUv+vec2(0.,uTexel.y)).x;vec2 v=texture2D(uVelocity,vUv).xy-.5*vec2(r-l,t-b);gl_FragColor=vec4(v,0.,1.);}`);
    this.advectDye=material(`void main(){vec2 v=texture2D(uVelocity,vUv).xy;vec3 c=texture2D(uSource,vUv-v*uDt).rgb*exp(-uDt*.70);vec2 d=(vUv-uPoint)*vec2(uAspect,1.);float a=exp(-dot(d,d)/mix(.0022,.006,uHold))*uActive;vec3 pigment=mix(vec3(.75,.06,.38),vec3(.12,.16,.8),.5+.5*sin(uTime*.65+vUv.y*6.));c+=pigment*a*.20;c/=max(1.,max(c.r,max(c.g,c.b))/1.8);gl_FragColor=vec4(c,1.);}`);
    const old=renderer.getRenderTarget();renderer.setClearColor(0,0);
    [this.velocity.read,this.velocity.write,this.pressure.read,this.pressure.write,this.dye.read,this.dye.write,this.divergence,this.curl].forEach(target=>{renderer.setRenderTarget(target);renderer.clear();});
    renderer.setRenderTarget(old);
  }
  run(material,target){this.quad.material=material;this.renderer.setRenderTarget(target);this.renderer.render(this.scene,this.camera);}
  update(dt,point,force,active,aspect,hold=0,time=0){
    const u=this.uniforms;u.uDt.value=Math.min(dt,.033);u.uAspect.value=aspect;u.uPoint.value.copy(point);u.uForce.value.copy(force);u.uActive.value=active;
    u.uHold.value=hold;u.uTime.value=time;
    u.uVelocity.value=this.velocity.read.texture;this.run(this.advectVelocity,this.velocity.write);this.velocity.swap();
    u.uVelocity.value=this.velocity.read.texture;this.run(this.calculateCurl,this.curl);this.run(this.vorticity,this.velocity.write);this.velocity.swap();
    u.uVelocity.value=this.velocity.read.texture;this.run(this.diverge,this.divergence);
    for(let i=0;i<8;i++){u.uSource.value=this.pressure.read.texture;this.run(this.solvePressure,this.pressure.write);this.pressure.swap();}
    u.uSource.value=this.pressure.read.texture;this.run(this.subtract,this.velocity.write);this.velocity.swap();
    u.uVelocity.value=this.velocity.read.texture;u.uSource.value=this.dye.read.texture;this.run(this.advectDye,this.dye.write);this.dye.swap();
    this.renderer.setRenderTarget(null);return this.dye.read.texture;
  }
  dispose(){
    for(const pair of [this.velocity,this.pressure,this.dye]){pair.read.dispose();pair.write.dispose();}
    this.divergence.dispose();this.curl.dispose();this.quad.geometry.dispose();
    for(const name of ['advectVelocity','calculateCurl','vorticity','diverge','solvePressure','subtract','advectDye'])this[name].dispose();
  }
  get texture(){return this.dye.read.texture;}
  get velocityTexture(){return this.velocity.read.texture;}
}
