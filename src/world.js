import * as T from '../lib/three.module.js'
import {createCar} from './cars.js'
import {createCity} from './city.js'
import {createSpray} from './spray.js'
import {createRearview} from './rearview.js'
import {createProps} from './props.js'
import {createGround,makeEnvironment,makeGarage,illuminate} from './surface.js'

const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-dt*k))
const clamp=T.MathUtils.clamp
function rainField(){
  const n=2200, vertices=new Float32Array(n*6),geom=new T.BufferGeometry()
  for(let i=0;i<n;i++) {
    const j=i*6
    vertices[j]=Math.random()*36-18;vertices[j+1]=Math.random()*18;vertices[j+2]=Math.random()*36-18
    vertices[j+3]=vertices[j];vertices[j+4]=vertices[j+1];vertices[j+5]=vertices[j+2]
  }
  geom.setAttribute('position',new T.BufferAttribute(vertices,3))
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},weight:{value:1}},
    vertexShader:`uniform float clock;
    varying float opacity;
    void main(){
      float t=clock*13.;
      vec3 p=position;
      p.xz=mod(p.xz-cameraPosition.xz+18.+vec2(clock*1.38,0.),36.)-18.;
      opacity=smoothstep(1.,4.,length(p.xz))*(1.-smoothstep(11.,17.,length(p.xz)));
      p.xz+=cameraPosition.xz;
      p.y=mod(p.y-t,18.)-.3;
      if(gl_VertexID%2==1){p.y-=.31;p.x+=.034;}
      if(p.y<.15||p.y>17.1) opacity=0.;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying float opacity;uniform float weight;
    void main(){gl_FragColor=vec4(.73,.83,1.,opacity*weight);}`
  })
  const mesh=new T.LineSegments(geom,mat);mesh.frustumCulled=false
  return {mesh,update(time,weather){
    mesh.visible=weather!==2;mat.uniforms.clock.value=time
    mat.uniforms.weight.value=weather===1?.26:.145
    geom.setDrawRange(0,weather===1?4400:1200)
  }}
}
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128
  const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64)
  for(const [s,a] of [[0,1],[.12,.64],[.32,.26],[.7,.07],[1,0]])r.addColorStop(s,'rgba(255,255,255,'+a+')')
  g.fillStyle=r;g.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
function lamps(){
  const group=new T.Group(),map=glowTexture()
  const mat=new T.SpriteMaterial({map,color:0xff0929,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  for(const s of [-1,1]){
    const l=new T.Sprite(mat);l.position.set(s*.59,.7,2.45);l.scale.set(1.83,1.11,1);group.add(l)
  }
  return {group,mat}
}
function dispose(group){
  const materials=new Set(),geos=new Set()
  group.traverse(o=>{if(o.isMesh)geos.add(o.geometry);if(o.material)materials.add(o.material)})
  for(const g of geos)g.dispose()
  for(const m of materials){m.map?.dispose();m.dispose()}
  group.removeFromParent()
}

export function createWorld(canvas,drive){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  const env=makeEnvironment(renderer)
  const garage=makeGarage(renderer,env), camera=new T.PerspectiveCamera(32,1,.07,500)
  let street,car,carKey='',width,height,aspect,compact
  const l=lamps(), rearview=createRearview(renderer)
  const orbit={yaw:2.25,height:0,zoom:1,spread:0,streetAngle:0}
  function resize(){
    width=innerWidth;height=innerHeight;aspect=width/height;compact=aspect<1.13
    renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2900000/(width*height))))
    renderer.setSize(width,height,false)
  }
  resize()
  function load(config){
    const key=JSON.stringify(config)
    if(key===carKey)return
    carKey=key
    if(car)dispose(car.root)
    car=createCar(config)
  }
  function streetScene(){
    if(street)return street
    const scene=new T.Scene(), ground=createGround(renderer),city=createCity(),rain=rainField(),props=createProps(),spray=createSpray()
    scene.background=new T.Color(0x303551)
    scene.fog=new T.FogExp2(0x29324c,.009)
    illuminate(scene,env,.62)
    scene.add(ground.floor,city.root,drive.root,rain.mesh,props.root,spray.root,l.group)
    street={scene,ground,city,rain,props,spray}
    return street
  }
  function showroom(dt,expand){
    if(car.root.parent!==garage.scene)garage.scene.add(car.root)
    orbit.spread=damp(orbit.spread,expand?1:0,7,dt)
    const e=orbit.spread, yaw=orbit.yaw
    car.explode(e);car.update(0,0,0,false)
    car.root.visible=true;car.root.position.set(0,0,0);car.root.rotation.set(0,yaw,0)
    // Maintain a consistent horizontal footprint across desktop and portrait screens.
    const fov=32,extent=(compact?Math.max(2.82,aspect*3.28):4.21)+e*(compact?1.17:1.45)
    const distance=Math.max(7.58+e*1.5,extent/(aspect*.287))*orbit.zoom
    const focus=.69+e*.2
    camera.fov=fov;camera.position.set(0,focus+distance*(.166+orbit.height+.074*e),distance)
    camera.lookAt(0,focus,0)
    camera.setViewOffset(width,height,compact?0:-width*.134,(compact?.083:.012)*height,width,height)
    garage.compose(camera,aspect)
    garage.ground.reflect(garage.scene,camera,0,0,yaw,1,0,1-e*.67)
    renderer.render(garage.scene,camera)
  }
  const photo={angle:2.25,zoom:1,tilt:.23}
  let camYaw=0
  function start(config){
    const {scene,props}=streetScene()
    props.rebuild(config.tiles);street.spray.clear()
    scene.add(car.root);camYaw=drive.state.yaw
    car.explode(0);orbit.spread=0;orbit.streetAngle=0
  }
  function driving(dt,time,view,weather,preview=false){
    const s=drive.state
    const {scene,city,ground,rain}=streetScene()
    const vel=Math.abs(s.speed)
    const shooting=view===4,wide=view===1,cockpit=view===2,aerial=view===3
    const wobble=s.hit*(Math.sin(time*86)*.058)
    camYaw=damp(camYaw,s.yaw,10,dt)
    const yaw=shooting?s.yaw-photo.angle:(cockpit?s.yaw:camYaw)+orbit.streetAngle
    const sine=Math.sin(yaw),cos=Math.cos(yaw)
    const zoom=compact&&!cockpit?1.42:1
    let back=cockpit?-.68:((aerial?10.2:wide?10.3:preview?8.4:7.3)+Math.min(1.1,vel*.019))*zoom
    const high=cockpit?1.12:(aerial?14:wide?4.95:2.77)+(compact?1:0)
    const vy=cockpit?.069:aerial?.79:wide?.256:.167
    if(shooting){
      back=Math.max(6.7,6.65/aspect)*photo.zoom*Math.cos(photo.tilt)
    }
    camera.clearViewOffset()
    camera.aspect=aspect;camera.fov=(cockpit?69:wide?66:57)+Math.min(10,vel*.20)+(compact?11:0)
    if(shooting)camera.fov=44
    if(preview&&!compact)camera.setViewOffset(width,height,-width*.103,0,width,height)
    camera.updateProjectionMatrix()
    camera.position.set(s.x+sine*back+wobble,high+wobble,s.z+cos*back)
    camera.rotation.set(-vy,yaw,clamp(s.slip*.04,-.028,.028),'YXZ')
    if(shooting){
      camera.position.set(s.x+sine*back,.69+back*Math.tan(photo.tilt),s.z+cos*back)
      camera.lookAt(s.x,.69,s.z)
    }
    car.update(dt,s.speed,s.steer,s.braking)
    car.root.rotation.set(0,s.yaw,-s.steer*Math.min(1,vel*.09)*.012)
    car.root.position.set(s.x,0,s.z);car.root.visible=!cockpit
    l.group.position.copy(car.root.position);l.group.rotation.y=s.yaw
    l.group.visible=!cockpit;l.mat.opacity=s.braking?.94:.48
    city.update(s.x,s.z,aerial||shooting)
    scene.fog.density=[.0085,.012,.006][weather]
    rain.mesh.visible=false
    ground.reflect(scene,camera,s.x,s.z,s.yaw,[1,1.32,.075][weather],s.braking)
    rain.update(time,weather)
    street.spray.update(s,dt,weather,renderer.domElement.height)
    renderer.render(scene,camera)
    if(cockpit)rearview(street,s,time,aspect)
  }
  // Selection thumbnails are generated from the same editable geometry as the game.
  const portraits=[]
  function portrait(config){
    const index=config.model,id=JSON.stringify(config)
    if(portraits[index]?.id===id)return portraits[index].url
    const sc=new T.Scene(),cam=new T.OrthographicCamera(-2.75,2.75,1.85,-.55,.01,50)
    illuminate(sc,env,1.12)
    const item=createCar(config);item.root.rotation.y=1.94;sc.add(item.root)
    cam.position.set(0,2.75,12);cam.lookAt(0,0,0)
    renderer.setPixelRatio(1);renderer.setSize(400,175,false)
    renderer.setClearColor(0,0); renderer.render(sc,cam)
    const url=canvas.toDataURL();dispose(item.root);portraits[index]={id,url}
    resize()
    return url
  }
  return {photo,load,showroom,start,driving,resize,orbit,portrait,interact:()=>street.props.interact(drive.state)}
}
