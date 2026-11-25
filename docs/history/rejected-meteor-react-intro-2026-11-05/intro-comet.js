// A head, tapered multi-filament wake and embers share the same descending path.
const path=`
  uniform float uTime,uFall,uAlpha,uAspect,uDpr,uHeight,uLane;
  vec2 starPath(float t){return vec2(.68-.26*t+.04*sin(t*3.14159265)-uLane,1.16-.7*t);}
  vec2 screen(vec2 p){return (p-.5)*vec2(2.,2.);}
`;
const tailVertex=`${path}
  attribute vec3 aTrail;
  varying float vSide,vAge,vLane;
  void main(){
    float age=aTrail.x,lag=age*.34;
    float t=max(0.,uFall-lag);
    vec2 point=starPath(t),head=starPath(uFall);
    vec2 direction=normalize((starPath(min(1.,t+.005))-starPath(max(0.,t-.005)))*vec2(uAspect,1.)+vec2(.00001));
    vec2 normal=vec2(-direction.y,direction.x);
    float braid=sin(age*17.+aTrail.z*2.+uTime*.5)*age*.0015;
    point+=normal/vec2(uAspect,1.)*(aTrail.y*(.0014+age*.002)+aTrail.z*.0014+braid);
    gl_Position=vec4(screen(point),0.,1.);vSide=aTrail.y;vAge=age;vLane=aTrail.z;
  }
`;
const tailFragment=`
  uniform float uAlpha,uFall;
  varying float vSide,vAge,vLane;
  void main(){
    float profile=exp(-vSide*vSide*3.5),fade=pow(1.-vAge,1.8)*smoothstep(.0,.18,uFall);
    vec3 colour=mix(vec3(.9,.28,.63),vec3(.3,.055,.62),vAge);
    float thread=.72+.28*sin(vAge*75.+vLane*4.);
    gl_FragColor=vec4(colour,profile*fade*uAlpha*thread*.5);
    #include <colorspace_fragment>
  }
`;
const emberVertex=`${path}
  attribute vec4 aEmber;
  varying float vAlpha;varying vec3 vColour;
  void main(){
    float age=fract(aEmber.x+uTime*.055),lag=age*.38;
    float t=max(0.,uFall-lag);
    vec2 point=starPath(t);
    float spread=age*age*.026;
    point+=vec2(sin(aEmber.y*61.+age*6.)/uAspect,cos(aEmber.y*43.+age*4.))*spread;
    gl_Position=vec4(screen(point),0.,1.);
    gl_PointSize=(1.1+aEmber.z*2.5)*uDpr;
    vAlpha=pow(1.-age,1.8)*uAlpha*smoothstep(.0,.13,uFall)*(.2+aEmber.z*.8);
    vColour=mix(vec3(.68,.08,.44),vec3(.85,.42,.78),aEmber.w);
  }
`;
const emberFragment=`
  varying float vAlpha;varying vec3 vColour;
  void main(){
    vec2 p=(gl_PointCoord-.5)*2.;float r=dot(p,p);gl_FragColor=vec4(vColour,exp(-r*6.)*vAlpha);
    #include <colorspace_fragment>
  }
`;
const headVertex=`${path}
  varying vec2 vUv;
  void main(){vUv=uv;vec2 centre=screen(starPath(uFall));vec2 size=vec2(140./uAspect,140.)/uHeight;gl_Position=vec4(centre+position.xy*size,0.,1.);}
`;
const headFragment=`
  varying vec2 vUv;uniform float uAlpha;
  void main(){
    vec2 p=(vUv-.5)*2.;float r=length(p);
    float core=exp(-r*r*1400.),halo=exp(-r*r*27.)*.25+exp(-r*r*6.)*.025;
    vec2 axis=mat2(.91,.41,-.41,.91)*p;
    float rays=(exp(-abs(axis.x)*95.)*exp(-abs(axis.y)*9.)+exp(-abs(axis.y)*95.)*exp(-abs(axis.x)*17.))*.22;
    vec3 colour=mix(vec3(.92,.15,.48),vec3(1.,.88,.98),clamp(core+rays,0.,1.));
    gl_FragColor=vec4(colour,(core+halo+rays)*uAlpha);
    #include <colorspace_fragment>
  }
`;
export function createComet(THREE,{own,random,mobile}){
  const uniforms={uTime:{value:0},uFall:{value:0},uAlpha:{value:0},uAspect:{value:1},uDpr:{value:1},uHeight:{value:1},uLane:{value:0}};
  const group=new THREE.Group();
  const material=(vertexShader,fragmentShader)=>own(new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,
    depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide}));
  const segments=96,lanes=7,vertices=new Float32Array(lanes*(segments+1)*2*3),indices=[];
  for(let lane=0;lane<lanes;lane++)for(let j=0;j<=segments;j++){
    const index=(lane*(segments+1)+j)*2;
    vertices.set([j/segments,-1,lane-3,j/segments,1,lane-3],index*3);
    if(j<segments)indices.push(index,index+1,index+2,index+1,index+3,index+2);
  }
  const tailGeometry=own(new THREE.BufferGeometry());tailGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(vertices.length),3));
  tailGeometry.setAttribute('aTrail',new THREE.BufferAttribute(vertices,3));tailGeometry.setIndex(indices);
  const tail=new THREE.Mesh(tailGeometry,material(tailVertex,tailFragment));tail.frustumCulled=false;tail.renderOrder=2;group.add(tail);
  const count=mobile?240:560,embers=new Float32Array(count*4);
  for(let i=0;i<count;i++)embers.set([random(),random(),random(),random()],i*4);
  const emberGeometry=own(new THREE.BufferGeometry());emberGeometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3));
  emberGeometry.setAttribute('aEmber',new THREE.BufferAttribute(embers,4));
  const sparks=new THREE.Points(emberGeometry,material(emberVertex,emberFragment));sparks.frustumCulled=false;sparks.renderOrder=3;group.add(sparks);
  const head=new THREE.Mesh(own(new THREE.PlaneGeometry(2,2)),material(headVertex,headFragment));head.frustumCulled=false;head.renderOrder=4;group.add(head);
  return {group,update({time,phase,aspect,dpr,height,narrow}){
    uniforms.uTime.value=time;uniforms.uFall.value=phase.fall;uniforms.uAlpha.value=phase.comet;
    uniforms.uAspect.value=aspect;uniforms.uDpr.value=dpr;uniforms.uHeight.value=height;uniforms.uLane.value=narrow?.12:0;group.visible=phase.comet>0;
  }};
}
