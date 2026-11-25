// Original bounded procedural gas field, shared lighting and soft scroll-driven wake.
export const nebulaVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;
export const nebulaFragment = `
precision highp float;
varying vec2 vUv;
uniform float uTime,uAspect,uProgress,uQuality,uWave;
uniform vec2 uPointer,uStar;
uniform vec2 uTrailA,uTrailB,uTrailMid;
uniform sampler2D uFlow,uVelocity;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float f=0.,a=.5;for(int i=0;i<5;i++){if(float(i)>=uQuality)break;f+=a*noise(p);p=mat2(.8,-.6,.6,.8)*p*2.06+3.7;a*=.5;}return f;}
void main(){
  vec2 aspect=vec2(uAspect,1.);vec2 velocity=texture2D(uVelocity,vUv).xy;vec3 dye=texture2D(uFlow,vUv).rgb;vec2 p=(vUv-.5)*aspect+velocity*.14;
  p+=uPointer*.025;p=mat2(cos(uProgress*.07),-sin(uProgress*.07),sin(uProgress*.07),cos(uProgress*.07))*p;
  p/=1.+uProgress*.55;
  vec2 q=p*2.+vec2(uTime*.022,-uTime*.012)+vec2(uProgress*.23,uProgress*.13);
  vec2 warp=vec2(fbm(q+1.7),fbm(q+vec2(5.2,1.3)));
  float folds=fbm(q*2.2+warp*3.5),fine=fbm(q*5.2+warp*4.2);
  float band=exp(-pow((p.y-p.x*.38+.12+sin(p.x*2.+warp.x)*.13)*2.6,2.));
  float gas=smoothstep(.2,.83,folds*.8+fine*.2)*band;
  float ridges=pow(1.-abs(fine*2.-1.),7.);
  float hue=smoothstep(-.4,.7,p.x+warp.y*.7);
  vec3 deep=vec3(.013,.006,.029),purple=vec3(.22,.027,.38),pink=vec3(.72,.055,.29);
  vec3 color=deep+mix(purple,pink,hue)*gas*.75;
  color+=mix(vec3(.13,.03,.28),vec3(.55,.09,.31),hue)*ridges*gas*.45;
  float shadow=smoothstep(.44,.76,folds)*(1.-smoothstep(.28,.55,fine));color*=1.-shadow*.62;
  vec2 nearStar=(vUv-uStar)*aspect;float light=exp(-dot(nearStar,nearStar)*17.);
  color+=vec3(.5,.075,.26)*light*gas*.6;
  float edge=(vUv.y+p.x*.12)-(1.-uProgress*1.65);
  vec2 trailAxis=uTrailB-uTrailA;
  float trailT=clamp(dot(vUv-uTrailA,trailAxis)/max(dot(trailAxis,trailAxis),.001),0.,1.);
  vec2 trailPoint=mix(uTrailA,uTrailB,trailT)+(uTrailMid-(uTrailA+uTrailB)*.5)*4.*trailT*(1.-trailT);
  float trailDistance=length((vUv-trailPoint)*aspect);
  float trailSheet=exp(-pow(trailDistance/(.018+uProgress*.65),2.));
  float wave=trailSheet*uWave;
  color+=vec3(.4,.04,.2)*wave*(gas+ridges*.15)*.7;
  color*=1.-smoothstep(.4,1.7,length(p))*.4;
  color*=1.-smoothstep(.56,1.,uProgress)*.32;
  color+=dye*vec3(.22,.08,.2);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;
export const starsVertex = `attribute float aSize,aSeed;uniform float uTime,uDpr;varying float vAlpha,vSeed;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uDpr*(8./-mv.z),1.,4.5);vAlpha=(.5+.5*sin(uTime*.35+aSeed*63.))* .4+.25;vSeed=aSeed;}`;
export const starsFragment = `varying float vAlpha,vSeed;uniform float uOpacity;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*18.)*vAlpha*uOpacity;gl_FragColor=vec4(mix(vec3(.74,.63,1.),vec3(1.,.87,.94),vSeed),a);}`;
export const ribbonVertex = `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const ribbonFragment = `varying vec2 vUv;uniform float uOpacity;void main(){float side=abs(vUv.y-.5)*2.;float taper=pow(vUv.x,.5)*smoothstep(1.,.9,vUv.x);float glow=exp(-side*side*5.)*.3+exp(-side*side*160.)*.9;vec3 col=mix(vec3(.8,.04,.38),vec3(1.,.72,.86),vUv.x);gl_FragColor=vec4(col,glow*taper*uOpacity);}`;
export const coreFragment = `varying vec2 vUv;uniform float uOpacity;void main(){vec2 p=(vUv-.5)*2.;float d=length(p);float core=exp(-d*d*95.);float halo=exp(-d*d*8.)*.4;float flare=exp(-abs(p.x)*30.-abs(p.y)*8.)*.25;vec3 c=mix(vec3(1.,.18,.52),vec3(1.,.94,.96),core);gl_FragColor=vec4(c,(core+halo+flare)*uOpacity);}`;
export const sparksVertex = `attribute float aSeed;uniform float uPhase,uTime,uOpacity,uDpr;uniform vec2 uBounds;varying float vAlpha;void main(){float lag=aSeed*.23;float t=clamp(uPhase-lag,0.,1.);vec3 p=vec3((-.95+t*1.9)*uBounds.x,(.78-t*1.48+sin(t*3.14159265)*.08)*uBounds.y,0.);p.x+=sin(aSeed*912.)*lag*2.8;p.y+=cos(aSeed*717.)*lag*3.;p.z=sin(aSeed*242.)*.2;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=(1.+aSeed*1.8)*uDpr;vAlpha=(1.-aSeed)*uOpacity*smoothstep(0.,.08,uPhase);}`;
export const sparksFragment = `varying float vAlpha;void main(){vec2 p=gl_PointCoord-.5;float a=exp(-dot(p,p)*20.)*vAlpha;gl_FragColor=vec4(1.,.25,.61,a);}`;
