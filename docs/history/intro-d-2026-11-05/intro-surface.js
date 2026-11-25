// The supplied image is the surface: preserve pigment, grain and liquid contours.
const vertexBody=`
  vec3 n=normal;
  vec4 local=vec4(position,1.);
  #ifdef USE_INSTANCING
    mat3 basis=mat3(instanceMatrix);
    n/=max(vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])),vec3(.0000001));
    n=basis*n;local=instanceMatrix*local;
  #endif
  vec4 view=modelViewMatrix*local;
  vNormal=normalize(normalMatrix*n);vUv=uv;vDepth=-view.z;
  gl_Position=projectionMatrix*view;
`;
export const logoVertex=`varying vec2 vUv;varying vec3 vNormal;varying float vDepth;void main(){${vertexBody}}`;
export const shardVertex=`
  attribute vec2 aSurfaceUv;attribute vec3 aTint,aBarycentric;attribute vec4 aPattern;
  varying vec2 vUv,vSurfaceUv;varying vec3 vNormal,vTint,vBarycentric;varying vec4 vPattern;varying float vDepth;
  void main(){vSurfaceUv=aSurfaceUv;vTint=aTint;vPattern=aPattern;vBarycentric=aBarycentric;${vertexBody}}
`;
const sampling=`
  uniform sampler2D uTexture;uniform vec2 uTexel,uFieldRange;uniform float uReady,uOpacity,uTime,uFracture;
  varying vec2 vUv;varying vec3 vNormal;varying float vDepth;
  float textureLuma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  vec2 reflectedUv(vec2 p){return 1.-abs(mod(p,2.)-1.);}
  vec3 surfaceAt(vec2 p){
    vec3 fallback=mix(vec3(.22,.035,.42),vec3(.7,.13,.48),clamp(p.x*.6+p.y*.4,0.,1.));
    return mix(fallback,texture2D(uTexture,reflectedUv(p)).rgb,uReady);
  }
  vec3 detailedSurface(vec2 p,out vec2 relief,out float field){
    vec3 centre=surfaceAt(p),left=surfaceAt(p-vec2(uTexel.x,0.)),right=surfaceAt(p+vec2(uTexel.x,0.));
    vec3 up=surfaceAt(p+vec2(0.,uTexel.y)),down=surfaceAt(p-vec2(0.,uTexel.y));
    relief=vec2(textureLuma(right-left),textureLuma(up-down));
    field=.14+.72*(1.-smoothstep(uFieldRange.x,uFieldRange.y,textureLuma(centre)));
    // Recover source-image micrograin without adding animated noise or white gloss.
    return clamp(centre+(centre-(left+right+up+down)*.25)*.28,0.,1.);
  }
`;
export const logoFragment=`${sampling}
  void main(){
    vec2 uv=vUv+vec2(sin(vUv.y*9.+uTime*.13),cos(vUv.x*7.-uTime*.1))*.0018;
    vec2 relief;float field;vec3 colour=detailedSurface(uv,relief,field);
    vec3 normal=normalize(vNormal+vec3(-relief*.12,0.));
    float form=.76+.24*max(0.,dot(normal,normalize(vec3(-.32,.45,1.))));
    colour*=form;
    float keep=1.-smoothstep(field-.035,field+.035,uFracture);
    float contour=exp(-pow((field-uFracture)*38.,2.))*sin(uFracture*3.14159);
    vec3 vein=mix(vec3(.32,.05,.38),vec3(.08,.48,.56),clamp(colour.g-colour.r+.4,0.,1.));
    colour+=vein*contour*.22;
    float alpha=uOpacity*keep;if(alpha<.01)discard;
    gl_FragColor=vec4(clamp(colour,0.,1.),alpha);
    #include <colorspace_fragment>
  }
`;
export const shardFragment=`${sampling}
  varying vec2 vSurfaceUv;varying vec3 vTint,vBarycentric;varying vec4 vPattern;
  void main(){
    float c=cos(vPattern.y),s=sin(vPattern.y);vec2 local=vUv-.5;
    vec2 uv=vSurfaceUv+mat2(c,-s,s,c)*local*vPattern.x;
    vec2 relief;float field;vec3 colour=detailedSurface(uv,relief,field);
    float light=textureLuma(colour);
    vec3 graded=vTint*(light/max(.12,textureLuma(vTint)));
    colour=mix(colour,graded,vPattern.z);
    colour=mix(vec3(textureLuma(colour)),colour,1.12);
    vec3 normal=normalize(vNormal+vec3(-relief*.1,0.));
    colour*=.72+.28*max(0.,dot(normal,normalize(vec3(-.25,.5,1.))));
    vec3 aa=max(fwidth(vBarycentric),vec3(.0001));
    vec3 edge=smoothstep(aa*.35,aa*1.25,vBarycentric);
    float etched=(1.-min(edge.x,min(edge.y,edge.z)))*vPattern.w;
    colour=mix(colour,mix(vTint,vec3(.13,.55,.62),.24),etched*.2);
    colour=mix(colour,vec3(.06,.012,.13),smoothstep(5.,15.,vDepth)*.22);
    gl_FragColor=vec4(clamp(colour,0.,1.),uOpacity);
    #include <colorspace_fragment>
  }
`;
