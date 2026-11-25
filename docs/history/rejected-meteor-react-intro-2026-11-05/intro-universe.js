// Original procedural pink nebula; no imagery from the reference websites is used.
export const universeVertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}
`;
export const universeFragment=`
precision highp float;
varying vec2 vUv;
uniform float uTime,uAspect,uReveal,uIllumination,uDetail,uDive,uTravel;
uniform vec2 uStar,uAnchor;
float cosmicHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float cosmicNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(cosmicHash(i),cosmicHash(i+vec2(1.,0.)),f.x),mix(cosmicHash(i+vec2(0.,1.)),cosmicHash(i+1.),f.x),f.y);
}
float cloudFbm(vec2 p){
  float n=0.,a=.5;
  for(int i=0;i<5;i++){
    if(float(i)>=uDetail)break;
    n+=a*cosmicNoise(p);p=mat2(.8,-.6,.6,.8)*p*2.07+4.1;a*=.5;
  }
  return n;
}
void main(){
  vec2 aspect=vec2(uAspect,1.),p=(vUv-.5)*aspect;
  vec2 anchor=(uAnchor-.5)*aspect;
  vec2 drift=vec2(uTime*.009,-uTime*.004)+vec2(.04,.23)*uTravel;
  vec2 travelling=(p-anchor)/(1.+uTravel*.72)+anchor;
  float bend=sin(travelling.y*3.1+uTravel)*uTravel*.045;
  vec2 q=(travelling+vec2(bend,0.))*2.3+drift;
  vec2 warp=vec2(cloudFbm(q),cloudFbm(q+vec2(5.2,1.7)));
  float folds=cloudFbm(q*2.2+warp*3.8+vec2(-uReveal*.3,uReveal*.13));
  float fine=cloudFbm(q*5.8+warp*5.1);
  float ridges=pow(1.-abs(fine*2.-1.),6.);
  float lane=exp(-pow((p.y-p.x*.24+sin(p.x*2.5+warp.x)*.13)*2.7,2.));
  float density=smoothstep(.23,.83,folds*.76+fine*.24);
  float billows=density*lane;
  float pink=.5+.5*sin(p.x*2.7+warp.y*4.5);
  vec3 deep=vec3(.005,.0015,.012);
  vec3 violet=vec3(.15,.013,.31),rose=vec3(.58,.018,.24);
  vec3 pigment=mix(violet,rose,pink);
  vec3 colour=deep+pigment*billows*.61;
  colour+=mix(vec3(.16,.035,.28),vec3(.58,.09,.37),pink)*ridges*billows*.4;
  // Dense cloud creases occlude the light, producing layers instead of flat glow.
  float creases=smoothstep(.45,.77,folds)*(1.-smoothstep(.28,.6,fine));
  colour*=1.-creases*.7;
  float starLight=exp(-dot((vUv-uStar)*aspect,(vUv-uStar)*aspect)*14.);
  float arrivalLight=exp(-dot(p-anchor,p-anchor)*5.5)*uIllumination;
  colour+=vec3(.46,.045,.23)*(starLight*.16+arrivalLight*.65)*(ridges*.65+density*.35);
  colour+=vec3(.19,.025,.16)*arrivalLight*.1;
  colour*=1.-smoothstep(.45,1.6,length(p))*.45;
  // A falling wake sweeps across the scene: upper clouds clear first, uneven
  // plumes fold behind them, then the lower clouds peel away. No circular hole.
  float stream=(folds-.5)*.33+(fine-.5)*.12;
  float lateral=sin(p.x*3.2+warp.y*3.+uTravel*.5)*.09;
  float front=mix(1.48,-.48,uReveal);
  float edge=front-(vUv.y+stream+lateral);
  float plume=smoothstep(-.19,.22,edge);
  float wisps=pow(clamp(ridges*billows,0.,1.),1.5)*exp(-edge*edge*20.)*.15*sin(uReveal*3.14159265);
  float opacity=clamp(plume+wisps,0.,1.)*(1.-smoothstep(.94,1.,uReveal));
  colour+=vec3(.21,.018,.13)*exp(-edge*edge*23.)*billows*sin(uReveal*3.14159265);
  colour+=vec3(.065,.009,.06)*uDive*ridges*billows;
  gl_FragColor=vec4(colour,opacity);
  #include <colorspace_fragment>
}
`;
