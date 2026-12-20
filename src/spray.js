import * as T from '../lib/three.module.js'

// World-space wheel spray. Once emitted it follows inertia instead of the car.
export function createSpray(){
  const count=150,p=new Float32Array(count*3),v=new Float32Array(count*3)
  const t=new Float32Array(count),strength=new Float32Array(count)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('life',new T.BufferAttribute(t,1))
  g.setAttribute('power',new T.BufferAttribute(strength,1))
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{height:{value:720}},
    vertexShader:`attribute float life,power;
      uniform float height;varying float a;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp((1.35-life)*height/max(.5,-mv.z),1.,200.);
        a=life*life*power;
      }`,
    fragmentShader:`varying float a;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.81,.81,.97,(1.-smoothstep(.0,.5,r))*a);
      }`
  })
  const root=new T.Points(g,material);root.frustumCulled=false
  let index=0,emit=0
  function update(s,dt,weather,height){
    material.uniforms.height.value=height
    const speed=Math.abs(s.speed)
    const slide=Math.min(1,Math.abs(s.slip)*3)
    if(speed>6&&(weather!==2||slide>.17))emit+=dt*Math.min(145,45+speed*1.8)
    const si=Math.sin(s.yaw),co=Math.cos(s.yaw)
    while(emit>=1){
      const n=index,j=n*3,side=n%2?1:-1
      emit-=1;index=(index+1)%count
      p[j]=s.x+1.56*si+.95*co*side;p[j+1]=.14;p[j+2]=s.z+1.56*co-.95*si*side
      const f=s.speed*.31,lat=side*(.83+Math.random()*1.4)
      v[j]=-f*si+lat*co;v[j+1]=.4+Math.random()*1.05;v[j+2]=-f*co-lat*si
      t[n]=1;strength[n]=Math.min(1,speed*.042)*([.12,.23,0][weather]+slide*.36)
    }
    let visible=false
    for(let k=0;k<count;k++){
      if(t[k]<=0)continue
      visible=true
      t[k]=Math.max(0,t[k]-dt*1.9)
      for(let a=0;a<3;a++)p[k*3+a]+=v[k*3+a]*dt
    }
    root.visible=visible
    if(visible)for(const a of Object.values(g.attributes))a.needsUpdate=true
  }
  return {root, update,clear(){t.fill(0);root.visible=false}}
}
