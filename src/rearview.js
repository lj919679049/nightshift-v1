import * as T from '../lib/three.module.js'

// One rear-facing camera feeds both mirrors. Sample the passenger-side portion
// separately. Match the trim's 1600 x 900 coordinates and use its alpha cut-outs.
export function createRearview(renderer){
  const rear=new T.PerspectiveCamera(34,3.45,.12,450)
  const rt=new T.WebGLRenderTarget(512,148)
  const composite=new T.Scene()
  const overlay=new T.OrthographicCamera(0,1600,900,0,0,5)
  overlay.position.z=1
  for(const [x,y,w,h,from,range] of [[89,201,345,87,.12,.76],[1232,404,250,76,.53,.47]]){
    const geo=new T.PlaneGeometry(w,h)
    const u=geo.attributes.uv
    for(let n=0;n<u.count;n++)u.setX(n,1-from-u.getX(n)*range)
    const panel=new T.Mesh(geo,new T.MeshBasicMaterial({map:rt.texture,depthTest:false,depthWrite:false,color:0xb0c2da}))
    panel.position.set(x+w*.5,900-y-h*.5,0)
    composite.add(panel)
  }
  let last=-1
  return (street,state,time,aspect)=>{
    if(time-last>.045||time<last){
      last=time
      rear.position.set(state.x,1.3,state.z)
      rear.rotation.set(-.07,state.yaw+Math.PI,0,'YXZ')
      renderer.setRenderTarget(rt)
      const uniforms=street.ground.floor.material.uniforms,wet=uniforms.wet.value
      uniforms.wet.value=.075
      renderer.render(street.scene,rear)
      uniforms.wet.value=wet
      renderer.setRenderTarget(null)
    }
    const half=Math.min(800,450*aspect/.57)
    overlay.left=800-half;overlay.right=800+half;overlay.updateProjectionMatrix()
    renderer.autoClear=false
    renderer.render(composite,overlay)
    renderer.autoClear=true
  }
}
