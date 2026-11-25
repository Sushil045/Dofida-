// A temporary, screen-space deep-space field. The homepage fluid shader is untouched.
export const nebulaVertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}
`;
export const nebulaFragment=`
precision highp float;
varying vec2 vUv;
uniform float uTime,uAspect,uReveal,uRelease;
uniform sampler2D uSurface;uniform float uTextureReady;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float n=0.,a=.5;
  for(int i=0;i<4;i++){n+=a*noise(p);p=mat2(.8,-.6,.6,.8)*p*2.03+3.7;a*=.5;}
  return n;
}
void main(){
  vec2 p=(vUv-.5)*vec2(uAspect,1.);
  float t=uTime*.013;
  vec2 drift=vec2(t,-t*.4)+uRelease*vec2(.14,-.07);
  float warp=fbm(p*2.2+drift);
  float cloud=fbm(p*4.3+vec2(warp*2.8,-warp*1.8)+drift);
  float filaments=pow(clamp(cloud*1.65-.24,0.,1.),2.5);
  // A diagonal dust lane leaves the sculpture's silhouette legible.
  float lane=exp(-pow((p.y-p.x*.32+.05+warp*.16)*3.5,2.));
  float centre=1.-exp(-dot(p,p)*7.);
  float violet=filaments*lane*(.35+centre*.65);
  float purple=filaments*exp(-dot(p-vec2(.55,.12),p-vec2(.55,.12))*3.5);
  float rose=filaments*exp(-dot(p+vec2(.55,.24),p+vec2(.55,.24))*4.);
  vec3 colour=vec3(.016,.009,.033);
  colour+=vec3(.34,.035,.49)*violet;
  colour+=vec3(.25,.035,.43)*purple*.8;
  colour+=vec3(.68,.045,.49)*rose*.95;
  float dust=pow(max(0.,cloud-.35),3.)*lane;
  colour+=vec3(.88,.40,.78)*dust*1.1;
  // Release-time rolling ridges accompany the individual particle courses.
  vec2 flow=p+vec2(sin(p.y*4.+uRelease)*.16,cos(p.x*3.-uRelease)*.12);
  float spiral=atan(flow.y+.0001,flow.x+.0001)+length(flow)*5.5-warp*3.-uRelease*.8;
  float ridges=pow(.5+.5*sin(spiral*3.),12.);
  float knots=pow(clamp(cloud*1.65-.28,0.,1.),3.);
  float streamEnvelope=sin(uRelease*3.14159)*(1.-smoothstep(.6,1.,uReveal));
  colour+=(vec3(.38,.035,.52)*knots+vec3(.5,.09,.38)*ridges*knots*.6)*streamEnvelope;
  // A low, expanding glow follows the click rather than a flashing burst.
  float wave=exp(-pow((length(p)-uRelease*1.6)*8.,2.))*sin(uRelease*3.14159);
  colour+=vec3(.21,.035,.18)*wave;
  colour*=1.-smoothstep(.3,1.35,length(p))*.55;
  // Open a feathered aperture from the D's counter into the real homepage.
  vec2 opening=p-vec2(.035,.055);
  float angle=atan(opening.y+.00001,opening.x+.00001),envelope=sin(uReveal*3.14159);
  float tide=(cloud-warp)*.16+sin(angle*3.+uRelease*1.8)*.055;
  float distanceToOpening=length(opening)+(cloud-.5)*.025*(1.-uReveal)+tide*envelope;
  float radius=mix(-.18,length(vec2(uAspect,1.))*.62,uReveal);
  float aperture=smoothstep(radius-.14,radius+.14,distanceToOpening);
  float edge=distanceToOpening-radius;
  float outer=exp(-pow((edge-.025)*22.,2.)),inner=exp(-pow((edge+.025)*32.,2.));
  float thread=exp(-pow(edge*78.,2.))*pow(clamp(cloud*1.5,0.,1.),3.);
  colour+=(vec3(.12,.018,.09)*outer+vec3(.055,.018,.11)*inner+vec3(.018,.08,.09)*thread)*envelope;
  vec2 carriedUv=fract(vec2(angle/6.283185+.5+uRelease*.035,distanceToOpening*1.4-uRelease*.07));
  vec3 carriedTexture=texture2D(uSurface,carriedUv).rgb;
  colour+=carriedTexture*exp(-pow(edge*18.,2.))*.12*envelope*uTextureReady;
  gl_FragColor=vec4(colour,aperture*(1.-smoothstep(.94,1.,uReveal)));
}
`;
