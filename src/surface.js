import * as T from '../lib/three.module.js'

// A tile spans one intersection. Only the two crossing 22m strips are driven.
function asphalt() {
  const c=document.createElement('canvas')
  c.width=c.height=2048
  const g=c.getContext('2d')
  g.translate(1024,1024);g.scale(20.48,20.48)
  function rect(x,z,w,d,col){g.fillStyle=col;g.fillRect(x,z,w,d)}
  rect(-50,-50,100,100,'#191e2c')
  for(let s=0;s<4;s++){
    g.rotate(Math.PI/2)
    rect(-11,11,22,39,'#1d2233')
    rect(-10.6,12,.15,38,'#a4b1be')
    rect(10.45,12,.15,38,'#a4b1be')
    for(const j of [-1,1]){
      rect(.21*j-.07,15,.14,35,'#ffc557')
      for(let z=18;z<50;z+=8)rect(5.25*j-.075,z,.15,3.8,'#d5d6d4')
    }
    for(let x=-10;x<10;x+=1.06)rect(x,11.45,.58,3.05,'#cbd3df')
    rect(-10.6,15.3,10.35,.34,'#d0d4db')
    for(let lane=0;lane<2;lane++) {
      g.save(); g.translate(-2.7-lane*5.25,23)
      rect(-.12,-1.1,.24,3.7,'#bfc7d2')
      g.fillStyle='#bfc7d2';g.beginPath();g.moveTo(0,-2.5);g.lineTo(.75,-.5);g.lineTo(0,-1.18);g.lineTo(-.75,-.5);g.fill()
      if(lane){rect(-1,.3,1,.23,'#bfc7d2');g.beginPath();g.moveTo(-1.6,.4);g.lineTo(-.75,-.12);g.lineTo(-.75,.94);g.fill()}
      g.restore()
    }
    for(let i=0;i<100;i++){
      const x=(Math.random()-.5)*20
      rect(x,15,.02+Math.random()*.18,35,'rgba(2,5,12,.035)')
    }
    for(const x of [-9.7,9.7]){
      rect(x-.25,38,.55,1,'#101621')
      for(let l=0;l<9;l++)rect(x-.24,38.1+l*.1,.5,.032,'#373d4d')
    }
    g.beginPath();g.arc(3.72,32,.44,0,6.29);g.fillStyle='#161a27';g.fill()
    g.strokeStyle='#45495a';g.lineWidth=.046;g.stroke()
  }
  const t=new T.CanvasTexture(c)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8
  return t
}
function noiseTile(){
  const n=512, data=new Uint8Array(n*n*4)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*256
  const tex=new T.DataTexture(data,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true
  return tex
}
const vert=`
varying vec3 vWorld;
varying vec4 vReflect;
uniform mat4 vMirror;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vWorld=p.xyz;vReflect=vMirror*p;
  gl_Position=projectionMatrix*viewMatrix*p;
}`
const frag=`
uniform sampler2D refl,noiseMap,roadMap;
uniform float wet, clockTime,brake,shade;
uniform vec3 car,fogRGB;
varying vec3 vWorld;
varying vec4 vReflect;
float grad(vec2 p){return texture2D(noiseMap,p).r;}
float border(vec2 p,vec2 halfWidth){return length(max(abs(p)-halfWidth,0.));}
float falloff(vec2 p){return exp(-dot(p,p));}
void main(){
  vec2 p=vWorld.xz, v=p-car.xy;
  float si=sin(car.z),co=cos(car.z);
  vec2 local=mat2(co,si,-si,co)*v;
  float d=length(vWorld-cameraPosition);
  vec2 uv=vReflect.xy/vReflect.w*.5+.5;
  vec2 rough=(texture2D(noiseMap,p*.135).rg-.5)*.3+(texture2D(noiseMap,p*.018).rb-.5)*.54+(texture2D(noiseMap,p*.005).gb-.5)*.22;
  float pool=grad(p*.002)+grad(p*.008)*.4+grad(p*.025)*.2;
  float grain=grad(p*.33)-.5;
  #ifdef SHOWROOM
    vec3 base=vec3(.039,.032,.065)*(.58+pool*.38+grain*.53);
    vec2 cut=abs(fract((p+vec2(1.3,.2))/3.)-.5);
    base*=.54+.46*smoothstep(.0006,.002,min(cut.x,cut.y));
    float mask=1.;
    float ripple=.013;
    float mirror=.33+pool*.12;
    vec3 haze=vec3(0.);
  #else
    vec3 tex=texture2D(roadMap,vec2(p.x,-p.y)*.01+.5).rgb;
    vec3 base=pow(tex,vec3(2.2))*(.73+grain*.23+pool*.25);
    float mask=smoothstep(.29,.94,pool);
    float ripple=(.006+.038*(1.-mask))*(1.+min(1.,d*.012));
    float mirror=wet*(.16+mask*.39)*(.9-.8*tex.b);
    vec3 haze=fogRGB;
    float light=falloff((local+vec2(0.,6.))/vec2(3.3,6.))*smoothstep(1.7,3.,-local.y);
    base+=vec3(.043,.055,.074)*light;
    vec2 tile=abs(mod(p+50.,100.)-50.);
    if(min(tile.x,tile.y)>11.0)mirror=0.;
  #endif
  uv+=rough*vec2(.55,1.)*ripple;
  vec2 off=vec2(0.,ripple*.103);
  vec3 reflection=texture2D(refl,uv).rgb*.48+texture2D(refl,uv+off).rgb*.26+texture2D(refl,uv-off).rgb*.26;
  vec3 rgb=base+reflection*mirror*max(.1,1.+grain*.32+rough.x*.36);
  float rear=falloff(vec2(abs(local.x)-.63,local.y-2.52)*vec2(1.65,1.3));
  rgb+=vec3(.42,.002,.012)*rear*(.5+brake)*wet;
  rgb+=vec3(.05,.076,.105)*falloff(vec2(abs(local.x)-.7,local.y+2.61)*vec2(2.,.98));
  float ao=border(local,vec2(.91,2.03));
  rgb*=1.-shade*(.57*exp(-ao*4.)+.4*exp(-ao*1.55));
  rgb*=1.-.8*shade*exp(-border(abs(local)-vec2(.92,1.37),vec2(.126,.2))*13.);
  #ifndef SHOWROOM
    rgb=mix(rgb,haze,1.-exp(-.000081*d*d));
  #endif
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
}`

export function createGround(renderer, show=false) {
  const target=new T.WebGLRenderTarget(8,8)
  const camera=new T.PerspectiveCamera()
  const uniforms={
    refl:{value:target.texture},noiseMap:{value:noiseTile()},roadMap:{value:show?null:asphalt()},
    car:{value:new T.Vector3()},vMirror:{value:new T.Matrix4()},fogRGB:{value:new T.Color(0x29324c)},
    wet:{value:1},clockTime:{value:0},brake:{value:0},shade:{value:1}
  }
  const floor=new T.Mesh(new T.PlaneGeometry(show?120:622,show?82:622),new T.ShaderMaterial({
    defines: show?{SHOWROOM:1}:{},uniforms,vertexShader:vert,fragmentShader:frag
  }))
  floor.rotation.x=-Math.PI/2
  if(show)floor.position.z=35.5
  floor.renderOrder=4
  // A second camera below the pavement. Keep its projection offset when the
  // showroom framing is asymmetrical. The mirror pass excludes the ground.
  function reflect(scene,cam,x,z,yaw,wet=1,brake=0,shade=1){
    const w=renderer.domElement.width,h=renderer.domElement.height
    const k=Math.min(show?.78:.46,(show?1440:860)/w)
    target.setSize(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))
    uniforms.wet.value=wet;uniforms.brake.value=Number(brake);uniforms.shade.value=shade
    uniforms.car.value.set(x,z,yaw)
    camera.copy(cam)
    camera.position.y*=-1
    camera.quaternion.x*=-1;camera.quaternion.z*=-1
    if(camera.view?.enabled){camera.view.offsetY*=-1;camera.updateProjectionMatrix()}
    camera.updateMatrixWorld()
    uniforms.vMirror.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    floor.visible=false
    renderer.setRenderTarget(target); renderer.render(scene,camera)
    renderer.setRenderTarget(null); floor.visible=true
  }
  return {floor,reflect}
}

export function makeEnvironment(renderer){
  const room=new T.Scene()
  room.background=new T.Color(.065,.052,.103)
  function panel(x,y,z,w,h,c,strength){
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(strength),side:T.DoubleSide}))
    mesh.position.set(x,y,z);mesh.lookAt(0,0,0);room.add(mesh)
  }
  panel(0,12,0,27,28,0xd2ddff,.48)
  panel(-2,6,3,13,1.4,0xffedd5,4.4)
  panel(5,6,1,14,.7,0xc7edff,6)
  panel(-6,2.5,-3,9,2,0xff5874,4)
  panel(0,1.7,-7,10,2.4,0xff9a5d,4)
  panel(8,2,1,12,1.1,0x6fcfff,5)
  panel(-8,1,5,11,.65,0xffffff,4)
  panel(0,3,8,8,2,0xa5b4ed,1.5)
  panel(-2,-5,0,23,17,0x646780,.25)
  const pmrem=new T.PMREMGenerator(renderer)
  const tex=pmrem.fromScene(room,0,.1,50,{size:128}).texture
  room.children.forEach(m=>{m.geometry.dispose();m.material.dispose()});pmrem.dispose()
  return tex
}

export function illuminate(scene,env,intensity=1){
  scene.environment=env;scene.environmentIntensity=intensity*.86
  scene.add(new T.HemisphereLight(0xfff4ff,0x604268,1.18*intensity))
  for(const [x,y,z,col,n] of [[-5,7,3,0xffefd9,1.87],[3,4,3,0xc0e3ff,1.22],[0,2,-5,0xff5b6b,3.3]]){
    const l=new T.DirectionalLight(col,n*intensity)
    l.position.set(x,y,z);scene.add(l)
  }
}

export function makeGarage(renderer,env) {
  const scene=new T.Scene()
  const ground=createGround(renderer,true);scene.add(ground.floor)
  illuminate(scene,env)
  scene.background=new T.Color(0x211537)
  const background=new T.TextureLoader().load('assets/bay.png')
  background.colorSpace=T.SRGBColorSpace
  const view=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:background,depthWrite:false}))
  view.renderOrder=-10
  scene.add(view)
  const box=(x,y,z,w,h,d,color)=>{
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color}))
    m.position.set(x,y,z);scene.add(m);return m
  }
  box(0,.079,-5.45,95,.16,.19,0x181527)
  box(0,.156,-5.36,95,.012,.02,0x956c94)
  for(let x=-16;x<=16;x+=2){
    box(x,.305,-5.45,.052,.4,.05,0x211d2e)
    box(x-.012,.305,-5.427,.012,.4,.01,0x5b5878)
  }
  box(0,.493,-5.45,95,.041,.06,0x171629)
  box(0,.515,-5.45,95,.007,.06,0xb78297)
  box(0,.31,-5.45,95,.01,.01,0x44405c)
  for(let x=-15;x<16;x+=1.66){
    box(x,.086,-5.34,1.55,.023,.01,x<0?0xff767a:0x69f8ff)
  }
  function compose(cam,aspect){
    const f=2*Math.tan(cam.fov*Math.PI/360)*(cam.position.z+5.68)
    const w=Math.max(f*aspect*1.07, f*1.32)
    const h=w/2.4
    view.position.set(cam.view.offsetX/cam.view.width*f*aspect,h*.5-.045,-5.63)
    view.scale.set(w,h,1)
  }
  return {scene,ground,compose}
}
