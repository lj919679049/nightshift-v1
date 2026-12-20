import * as T from '../lib/three.module.js'
import {position} from './blueprint.js'

// Each placed module occupies one intersection. Batch the shapes across the map.
export function createProps(){
  const root=new T.Group(), cube=new T.BoxGeometry(),cone=new T.CylinderGeometry(.05,.32,.98,10)
  const matrices=[[],[]], colors=[[],[]], at=[],dummy=new T.Object3D()
  const mat=new T.MeshBasicMaterial()
  function shape(x,y,z,w,h,d,col,turn=0,type=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=turn;dummy.updateMatrix()
    matrices[type].push(dummy.matrix.clone())
    colors[type].push(new T.Color(col))
  }
  function rebuild(tiles){
    root.children.forEach(c=>c.dispose());root.clear()
    for(const a of [...matrices,...colors,at]) a.length=0
    for(const [i,kind] of Object.entries(tiles)){
      const {x,z}=position(+i)
      at.push({x,z,kind,inside:false})
      if(!kind){
        for(const s of [-1,1]){
          for(const j of [-1,1]){
            shape(x+s*10.6,3,z+j*10.6,.37,6,.37,0x121b32)
            shape(x+s*10.6,3,z+j*10.6,.4,4.9,.4,0xff46a8)
            shape(x+s*10.6,2.9,z+j*10.6,.43,4.7,.43,0x9e1d66)
          }
          for(const a of [0,1]){
            const px=x+a*s*10.6,pz=z+(1-a)*s*10.6,t=a*Math.PI/2
            shape(px,5.95,pz,21.6,.72,.45,0x1b1734,t)
            shape(px,5.7,pz,21.6,.075,.52,0xff59c7,t)
            shape(px,6.25,pz,21.6,.045,.52,0x93eaff,t)
            for(let k=-5;k<=5;k++)shape(px+k*(1-a)*1.77,6,pz+k*a*1.77,1.25,.12,.49,0xff82ba,t)
          }
        }
      }else if(kind===1){
        for(const s of [-1,1])for(const j of [-1,1])for(let n=0;n<4;n++){
          shape(x+j*3.65,.024,z+s*(1.15+n*1.5),7.65,.034,.37,0x42ffed,-s*j*.28)
        }
      }else{
        for(const s of [-1,1])for(let j=-2;j<=2;j++){
          const a=x+s*4,b=z+j*3
          shape(a,.08,b,.78,.15,.78,0x171326)
          shape(a,.59,b,1,1,1,0xff6027,0,1)
          shape(a,.61,b,.37,.16,.37,0xfff8cc)
        }
      }
    }
    for(const j of [0,1]){
      if(!matrices[j].length)continue
      const instance=new T.InstancedMesh(j?cone:cube,mat,matrices[j].length)
      matrices[j].forEach((m,i)=>{instance.setMatrixAt(i,m);instance.setColorAt(i,colors[j][i])})
      root.add(instance)
    }
  }
  function interact(s){
    let status=''
    for(const a of at){
      const dx=Math.abs(s.x-a.x),dz=Math.abs(s.z-a.z)
      const here=a.kind===2?Math.abs(dx-4)<1.24&&dz<7:dx<7.5&&dz<7.5
      if(here&&!a.inside&&Math.abs(s.speed)>1){
        if(a.kind===1){s.speed+=Math.sign(s.speed)*11;status='加速  +40 km/h'}
        if(a.kind===2){s.speed*=.57;s.hit=.3;status='碰到路锥'}
      }
      a.inside=here
    }
    return status
  }
  return {root,rebuild,interact}
}
