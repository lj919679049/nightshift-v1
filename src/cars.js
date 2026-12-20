import * as THREE from '../lib/three.module.js';

// All stations are measured from the car centre. Front is negative Z.
// Body stations [z, half beam, centreline height, flare height].
const bodyProfiles = [
  [[-2.3,.84,.544,.61],[-2.21,.921,.58,.67],[-1.99,.981,.647,.748],[-1.6,1.015,.739,.845],[-1.37,1.02,.77,.856],[-1,1.001,.794,.834],[-.59,.957,.808,.786],[.28,.946,.826,.824],[.67,.976,.837,.853],[1.04,1.014,.844,.889],[1.45,1.043,.846,.92],[1.83,1.04,.836,.904],[2.13,1.008,.821,.87],[2.3,.946,.827,.847]],
  [[-2.3,.862,.676,.713],[-2.12,.957,.736,.784],[-1.73,.984,.803,.84],[-1.38,.999,.826,.87],[-.87,.97,.852,.851],[-.47,.951,.853,.842],[.37,.947,.868,.866],[.99,.98,.901,.903],[1.45,1.014,.927,.959],[1.92,1.001,.949,.943],[2.3,.938,.95,.94]],
  [[-2.3,.91,.803,.815],[-2.19,.976,.825,.854],[-1.81,1.008,.859,.903],[-1.39,1.02,.874,.913],[-.99,.983,.891,.897],[-.54,.968,.917,.886],[.31,.966,.93,.912],[.85,1,.95,.97],[1.39,1.041,.97,1.008],[1.94,1.027,.96,.996],[2.23,1.008,.95,.974],[2.3,.96,.94,.962]],
];
// Canopy stations [z, belt half width, belt height, top half width, edge height, crown].
const tops = [
  [[-1.18,.788,.747,.744,.761,.773],[-1.04,.816,.761,.715,.826,.851],[-.66,.846,.773,.64,1.003,1.051],[-.28,.85,.79,.611,1.146,1.199],[-.04,.847,.804,.61,1.193,1.236],[.36,.833,.824,.606,1.19,1.237],[.6,.824,.846,.6,1.152,1.2],[1.02,.787,.853,.592,1.063,1.097],[1.52,.743,.86,.55,.943,.963],[1.96,.681,.82,.503,.846,.855]],
  [[-.99,.79,.81,.73,.827,.848],[-.87,.83,.83,.723,.893,.91],[-.43,.861,.841,.684,1.176,1.22],[-.14,.868,.845,.673,1.297,1.35],[.27,.87,.857,.676,1.337,1.377],[.6,.861,.874,.664,1.32,1.358],[.87,.836,.891,.634,1.25,1.297],[1.25,.798,.897,.618,1.083,1.12],[1.59,.775,.92,.618,.946,.962],[1.72,.736,.921,.57,.922,.928]],
  [[-.827,.814,.878,.736,.883,.892],[-.67,.844,.881,.732,.962,.99],[-.23,.863,.909,.712,1.221,1.264],[.009,.863,.921,.697,1.303,1.362],[.28,.85,.936,.703,1.326,1.386],[.636,.842,.937,.689,1.318,1.376],[.872,.848,.941,.662,1.256,1.303],[1.254,.833,.947,.601,1.081,1.116],[1.58,.735,.948,.573,.966,.976]]
];
const V=THREE.Vector3, pi=Math.PI, Tau=2*pi, sides=[-1,1];
const mix=(a,b,t)=>a+(b-a)*t;
const sat=x=>Math.max(0,Math.min(x,1));
function section(rows,z) {
  const j=rows.findIndex(row=>row[0]>=z);
  if(j<1) return rows[j===0?0:rows.length-1];
  const a=rows[j-2]||rows[j-1],b=rows[j-1],c=rows[j],d=rows[j+1]||c;
  const dz=c[0]-b[0],t=(z-b[0])/dz;
  return b.map((x,i)=>{
    const k=(c[i]-a[i])*dz/(c[0]-a[0]),h=(d[i]-x)*dz/(d[0]-b[0]);
    return mix(x,c[i],t*t*(3-2*t))+t*(1-t)*(k*(1-t)-h*t);
  });
}

// Bake local primitive transforms and batch by material, keeping wheel and
// exploded-view pivots live. UV-bearing plates stay separate.
function batch(group, bend) {
  const bins=new Map();
  for(const item of group.children.slice()) {
    if(!item.isMesh || item.material.map) continue;
    item.updateMatrix();
    const g=item.geometry; g.applyMatrix4(item.matrix);
    if(bend) {
      const p=g.attributes.position;
      let changed=false;
      for(let j=0;j<p.count;j++) {
        const z=p.getZ(j);
        if(Math.abs(z)<1.825)continue;
        p.setZ(j,bend(p.getX(j),p.getY(j),z));
        changed=true;
      }
      if(changed)g.computeVertexNormals();
    }
    if(!bins.has(item.material)) bins.set(item.material,{p:[],n:[],i:[]});
    const {p,n,i}=bins.get(item.material),offset=p.length/3;
    for(const f of g.attributes.position.array)p.push(f);
    for(const f of g.attributes.normal.array)n.push(f);
    if(g.index)for(const f of g.index.array)i.push(f+offset);
    else for(let j=0;j<g.attributes.position.count;j++)i.push(j+offset);
    group.remove(item);g.dispose();
  }
  for(const [m,{p,n,i}] of bins) {
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    geo.setIndex(i);
    const mesh=new THREE.Mesh(geo,m);
    mesh.castShadow=true;
    group.add(mesh);
  }
}

export function createCar({model=0,color='#ff6225',wheels=0,wing=0,kit=0}={}) {
  const root=new THREE.Group();
  const supercar=model===0, gt=model===1, muscle=model===2;
  const profile=bodyProfiles[model],canopy=tops[model];
  const shape=z=>section(profile,z),roof=z=>section(canopy,z);
  const front=-1.39,rear=1.4,axles=[front,rear],radius=.359;
  const groups=[],movable=[],rolling=[];
  function group(label,parent=root,offset=null) {
    const g=new THREE.Group();g.name=label;parent.add(g);groups.push(g);
    if(offset)movable.push([g,offset]);
    return g;
  }
  const shell=group('Monocoque'),top=group('Canopy',root,[0,.64,.04]);
  const aero=group('Aero',root,[0,.42,.58]),noise=group('Diffuser',root,[0,.05,.62]);
  const nose=group('Splitter',root,[0,.04,-.62]);
  const metal=(color,metalness=.29,roughness=.4)=>new THREE.MeshStandardMaterial({color,metalness,roughness,side:THREE.DoubleSide});
  const lit=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
  const paint=new THREE.MeshPhysicalMaterial({color,metalness:.47,roughness:.208,clearcoat:1,clearcoatRoughness:.123,side:THREE.DoubleSide});
  const glass=metal(0x091224,.72,.128),inlay=metal(0x090c14,.27,.34),rubber=metal(0x131419,.06,.69),
    black=metal(0x05060a,.02,.76),gun=metal(0x343844,.74,.33),silver=metal(0xbfc8ce,.85,.19),
    red=metal(0xe31417,.34,.27),brass=metal(0xd89f58,.73,.225),
    beam=lit(0xe9fcff),ice=lit(0x66d6ff),amber=lit(0xffa000),tail=lit(0xff1232),stop=lit(0xff5360);
  const smoked=lit(0x690314);
  const grille=metal(0x040609,.16,.51), fin=metal(0x111319,.41,.48), mirrorBlack=metal(0x050815,.56,.183);
  const basic=(g,m,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
    const o=new THREE.Mesh(geo,m);o.rotation.set(rx,ry,rz);o.position.set(x,y,z);g.add(o);return o;
  };
  const box=(g,m,x,y,z,w,h,l,...r)=>basic(g,m,new THREE.BoxGeometry(w,h,l),x,y,z,...r);
  const rod=(g,m,p1,p2,r,seg=8)=>{
    const a=new V(...p1),b=new V(...p2),v=b.clone().sub(a),c=a.lerp(b,.5);
    const part=basic(g,m,new THREE.CylinderGeometry(r,r,v.length(),seg),c.x,c.y,c.z);
    part.quaternion.setFromUnitVectors(new V(0,1,0),v.normalize());
  };
  const path=(g,m,pts,r=.006)=>{
    const curve=new THREE.CatmullRomCurve3(pts.map(p=>new V(...p)));
    basic(g,m,new THREE.TubeGeometry(curve,Math.max(6,Math.round(pts.length*1.35)),r,6,false));
  };
  function surface(g,m,nu,nv,callback,flip=false) {
    const p=[],i=[];
    for(let v=0;v<=nv;v++)for(let u=0;u<=nu;u++) {
      p.push(...callback(u/nu,v/nv,u,v));
      if(u===nu||v===nv)continue;
      const a=v*(nu+1)+u,b=a+nu+1;
      if(flip)i.push(a,a+1,b,a+1,b+1,b);else i.push(a,b,a+1,b,b+1,a+1);
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(i);geo.computeVertexNormals();
    basic(g,m,geo);
  }
  function face(g,m,pts) {
    const p=pts.flat(),i=[];
    for(let j=2;j<pts.length;j++)i.push(0,j-1,j);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setIndex(i);geo.computeVertexNormals();basic(g,m,geo);
  }
  const series=(n,cb)=>Array.from({length:n+1},(_,i)=>cb(i/n,i));
  function deck(z,u,side=1,dy=0){
    const [,w,y,h]=shape(z);
    const shoulder=sat((u-.44)/.42),ledge=sat((u-.895)/.105);
    const blend=shoulder*shoulder*(3-2*shoulder);
    return [side*u*w,mix(y,h,blend)-.019*u*u+dy-.061*ledge*ledge,z];
  }
  function sidePoint(z,t,s,dx=0) {
    const [,w,,h]=shape(z),waist=Math.sin(t*pi),span=supercar?.099:.057;
    const arch=Math.min(...axles.map(az=>Math.abs(az-z)));
    const carve=span*sat((arch-.435)/.6);
    const shoulder=.061+.083*Math.sin((z+.89)/1.66*pi)**2;
    const sideSculpt=sat((arch-.512)/.34)*(
      .016*Math.exp(-(((t-shoulder)/.062)**2))+
      .019*Math.exp(-(((t-.81+.146*sat(z+.72))/.122)**2))
    );
    return [s*(w+.006*Math.sin(t*Tau)-.073*t*t-.026*t**9-waist*carve+sideSculpt-.014*Math.sin(sat((t-.15)/.57)*pi)**2+dx),mix(h-.08,.139,t),z];
  }
  function archT(z) {
    const d=Math.min(...axles.map(az=>Math.abs(z-az)));
    const y=d<.406?.359+Math.sqrt(.406**2-d*d):mix(.358,.139,sat((d-.406)/.032));
    const h=shape(z)[3]-.08;
    return sat((h-y)/(h-.139));
  }
  const zRows=series(114,t=>mix(-2.3,2.3,t));
  for(const az of axles) {
    for(const s of sides)zRows.push(az+s*.438,az+s*.408);
    zRows.push(...series(34,t=>az+.406*Math.cos(t*pi)));
  }
  zRows.sort((a,b)=>a-b);
  for(const s of sides) {
    surface(shell,paint,32,94,(u,t)=>deck(mix(-2.3,2.3,t),u,s),s<0);
    surface(shell,paint,21,zRows.length-1,(u,t,j,k)=>sidePoint(zRows[k],u*archT(zRows[k]),s),s<0);
    surface(shell,black,1,zRows.length-1,(u,t,j,k)=>{
      const z=zRows[k],p=sidePoint(z,archT(z),s);p[0]*=1-.31*u;return p;
    },s<0);
    for(const az of axles) {
      const arch=zRows.filter(z=>Math.abs(z-az)<.439);
      const edge=(u,t,j,k)=>sidePoint(arch[k],Math.max(0,archT(arch[k])-u*.052),s,.004+Math.sin(u*pi)*.012);
      surface(shell,paint,3,arch.length-1,edge,s>0);
      path(shell,inlay,arch.map(z=>sidePoint(z,archT(z),s,.001)),.008);
      surface(shell,black,1,36,(u,v)=>{
        const y=.359+.401*Math.sin(v*pi),z=az+.404*Math.cos(v*pi);
        return [s*.745,Math.max(.135,mix(.13,y,u)),z];
      });
      box(shell,black,.716*s,.251,az,.064,.211,.825);
    }
    const door=[[-.892,.018],[-.879,.099],[-.839,.208],[-.781,.393],[-.753,.592],[-.682,.745],[-.587,.811],[-.374,.842],[-.103,.852],[.163,.836],[.36,.804],[.491,.731],[.567,.623],[.612,.51],[.656,.364],[.704,.182],[.727,.077],[.73,.018]];
    path(shell,inlay,door.map(([z,t])=>sidePoint(z,t,s,.003)),.0052);
    path(shell,inlay,series(42,t=>sidePoint(mix(-.893,.733,t),.018,s,.003)),.0046);
    for(const d of sides){
      const z=d*2.023;
      path(shell,inlay,series(13,t=>sidePoint(z+d*.132*t*t,.206+.793*t,s,.004)),.0045);
      path(shell,inlay,series(13,t=>sidePoint(z+d*.264*t,.206-.049*t,s,.004)),.005);
      if(d===-1){
        surface(shell,grille,4,14,(u,v)=>sidePoint(mix(-2.009+.09*v,-1.824-.088*v,u),.298+.405*v+.093*(1-u),s,.005));
        for(let j=0;j<3;j++){
          const f=.12+j*.236;
          path(shell,fin,series(5,t=>sidePoint(mix(-2.009+.09*f,-1.824-.088*f,t),.298+.405*f+.093*(1-t),s,.011)),.007);
        }
        path(shell,amber,series(8,t=>sidePoint(mix(-2.228,-2.089,t),.1+.017*t,s,.008)),.008);
      }else{
        path(shell,red,series(8,t=>sidePoint(mix(2.08,2.24,t),.711-.02*t,s,.006)),.011);
      }
    }
    const [hx,hy,hz]=sidePoint(.47,.158,s);
    box(shell,inlay,hx,hy,hz,.024,.038,.172,0,0,0);
    box(shell,gun,hx+s*.014,hy+.005,hz,.013,.018,.134);
    if(supercar){
      surface(shell,black,8,9,(u,v)=>{
        const z=mix(mix(.205,.632,v),mix(.934,.858,v),u);
        return sidePoint(z,mix(.29-.17*u,.46+.34*u,v),s,.008);
      });
      surface(shell,paint,6,15,(u,v)=>{
        const z=mix(.282,.941,v),t=.304-.178*v+.015*u;
        return sidePoint(z,t+.029*u,s,.004+v*.034*Math.sin(u*pi));
      });
      path(shell,paint,[[.923,.134],[.944,.19],[.916,.52],[.842,.798]].map(([z,t])=>sidePoint(z,t,s,.017)),.019);
      for(let j=0;j<4;j++)path(shell,gun,series(4,v=>sidePoint(mix(.918-j*.062,.842-j*.046,v),mix(.169+j*.02,.704-j*.046,v),s,.008)),.007);
    }else{
      for(let j=0;j<3;j++)path(shell,gun,series(5,v=>sidePoint(mix(-.93,-.834,v)+j*.058,mix(.171,.43,v),s,.005)),.017);
    }
    // Rocker panels and carbon end plates.
    const skirt=group('Side sill',root,[.59*s,.01,0]);
    const lip=.963+kit*.039;
    const sill=(u,v,j)=>{
      const z=mix(-.959,.962,v),k=Math.abs(v*2-1)**4;
      return [[.85*s,.185+k*.052,z],[s*(lip-.047+k*.031),.181+k*.074,z],
        [s*(lip-.034+k*.032),.1,z],[.829*s,.108,z]][j];
    };
    surface(skirt,kit===0?paint:inlay,3,12,sill,s<0);
    for(const v of [0,1])face(skirt,inlay,[0,1,2,3].map(j=>sill(0,v,j)));
    path(skirt,inlay,series(18,t=>sill(0,t,2)),.011);
    if(kit) {
      box(skirt,gun,s*(lip-.07),.09,0,.147,.033,1.92);
      face(skirt,paint,[[s*lip,.105,.938],[s*lip,.27,.938],[s*lip,.101,kit===2?.279:.611]]);
    }
    // Hood shut lines.
    for(const k of [0,1]){
      path(shell,k?paint:inlay,series(22,t=>deck(mix(-2.286,canopy[0][0]+.228,t),mix(.456,.722,t)+.038*k,s,.004)),k?.009:.005);
    }
    if(!muscle){
      surface(shell,inlay,5,11,(u,v)=>deck(mix(-1.895,-1.392,v),mix(.228+v*.067,.321+v*.192,u),s,.006));
      for(let j=0;j<5;j++){
        const v=j/5+.108;
        path(shell,gun,series(5,u=>deck(mix(-1.895,-1.392,v),mix(.228+v*.067,.321+v*.192,u),s,.013)),.008);
      }
    }
  }
  box(shell,black,0,.197,0,1.57,.126,4.45);
  if(muscle){
    surface(shell,paint,14,8,(u,v)=>deck(-1.98+.978*v,(u-.5)*(.692+.19*v),1,.105*(1-v)*(1-(2*u-1)**8)));
    face(shell,black,series(15,u=>deck(-1.983,(u-.5)*.692,1,.1*(1-(2*u-1)**8))));
  }
  // Front and rear fascia surfaces follow the deck edges.
  for(const s of sides)for(const d of sides) {
    surface(shell,paint,28,13,(u,v)=>{
      const a=deck(2.3*d,u,s),b=sidePoint(2.3*d,v,s);
      return [u*b[0],mix(a[1],.139,v),2.3*d];
    },s===d);
  }
  // Bent glass and a single roof interrupted by a continuous shoulder rail.
  const z0=canopy[0][0],z1=canopy[canopy.length-1][0];
  const A=[-.154,-.094,.049][model], B=[.605,.732,.79][model];
  function crown(z,t,s=1,dy=0) {
    const [,,,width,h,centre]=roof(z);
    const u=Math.abs(t);
    return [t*width*s,mix(centre,h,.76*u*u+.24*u**7)+dy,z];
  }
  function windowPoint(z,t,s,dx=0) {
    const [,w,y,w1,h]=roof(z);
    const floor=deck(z,w/shape(z)[1])[1];
    return [s*(mix(w,w1,t)+.034*Math.sin(t*pi)*sat((h-y)*3)+dx),mix(Math.min(floor-.039,y),h,t),z];
  }
  function roofEdge(z,t) {
    return mix(z,z+(z===A?.128:z===B?-.107:z===z0?.052:-.065)*t*t,1);
  }
  for(const [start,end,m] of [[z0,A,glass],[A,B,supercar?inlay:paint],[B,z1,glass]]){
    surface(top,m,36,21,(u,v)=>{
      const f=2*u-1,z=mix(roofEdge(start,f),roofEdge(end,f),v);
      return crown(z,f);
    });
    if(start!==A)for(const id of [start,end]){
      path(top,inlay,series(32,t=>crown(roofEdge(id,2*t-1),2*t-1,1,.002)),.013);
    }
  }
  for(const s of sides) {
    const windowStart=z0+.185,windowEnd=supercar?1.093:1.214;
    function sideGlass(u,v) {
      const z=mix(windowStart+.212*v,windowEnd-.48*v,u);
      const inset=.093+.13*Math.max(0,1-u*7)**2+.332*u**9;
      return windowPoint(z,mix(inset,1-.056-.27*u**9,v),s,.0085);
    }
    surface(top,paint,11,64,(u,t)=>windowPoint(mix(z0,z1,t),u,s),s>0);
    surface(top,glass,38,9,(u,v)=>sideGlass(u,v),s<0);
    for(const v of [0,1]){
      path(top,inlay,series(33,t=>sideGlass(t,v)),v===0?.018:.012);
      path(top,inlay,series(9,t=>sideGlass(v,t)),.012);
    }
    // B pillars and shadow gutters.
    const bPillar=(u,v)=>sideGlass((.54-windowStart+u*(supercar?.039:.068)-.19*v)/(windowEnd-windowStart-.692*v),v);
    surface(top,inlay,4,8,(u,v)=>{
      const p=bPillar(u,v);p[0]+=s*.005;return p;
    });
    path(top,paint,series(42,t=>crown(mix(z0+.031,z1-.041,t),.999,s)),.026);
    path(top,inlay,series(40,t=>crown(mix(z0+.051,z1-.08,t),.953,s,.003)),.008);
    surface(top,paint,6,17,(u,v)=>{
      const z=mix(roofEdge(B,1),z1,v),t=mix(.958-(supercar?.356:.132)*v,1,u);
      return crown(z,t,s,.006+Math.sin(u*pi)*.009);
    },s<0);
    // Aero mirrors with LED repeaters.
    const mz=windowStart+.226,my=windowPoint(mz,.26,s)[1]+.049;
    rod(top,inlay,windowPoint(mz,.153,s),[1.006*s,my,mz+.069],.023);
    const cap=basic(top,mirrorBlack,new THREE.SphereGeometry(1,18,12),1.041*s,my+.025,mz+.057,0,-s*.22);
    cap.scale.set(.13,.049,.07);
    const casing=basic(top,grille,new THREE.SphereGeometry(1,18,12),1.041*s,my+.008,mz+.063,0,-s*.22);
    casing.scale.set(.133,.047,.074);
    const mirror=basic(top,glass,new THREE.SphereGeometry(1,16,8),1.041*s,my+.013,mz+.096,0,-s*.22);
    mirror.scale.set(.115,.039,.045);
    path(top,ice,[[1.155*s,my+.016,mz+.056],[1.117*s,my+.016,mz+.011],[1.04*s,my+.016,mz-.008]],.004);
  }
  if(supercar){
    for(let j=0;j<6;j++){
      const z=1.102+j*.124;
      surface(top,inlay,18,2,(u,v)=>crown(z+.069*v,(u*2-1)*.764,1,.012+.026*v));
      path(top,gun,series(18,t=>crown(z+.069,(t*2-1)*.764,1,.039)),.005);
    }
  }else {
    for(let j=0;j<7;j++)path(top,gun,series(18,t=>crown(.91+j*.068,(t*2-1)*.89,1,.004)),.0015);
  }
  path(top,stop,series(14,t=>crown(B+.02,(2*t-1)*.414,1,.011)),.012);
  // Sculpt the splitter and diffuser around the quarter panels.
  function airfoil(g,d,width,depth,y,t,m,lip){
    const blade=(u,v,j)=>{
      const x=(v*2-1),q=Math.abs(x),angle=q**6;
      const z=d*(depth-.14*angle);
      return [[x*width*.988,y+.049*angle,z-.297*d],
        [x*width,y+.024*angle,z],
        [x*width,y+t+.024*angle,z],
        [x*width*.971,y+t+.049*angle,z-.293*d]][j];
    };
    surface(g,m,3,34,blade,d===-1);
    for(const k of [0,1])face(g,m,[0,1,2,3].map(i=>blade(i/3,k,i)));
    if(lip)path(g,lip,series(30,u=>blade(2/3,u,2)),.008);
  }
  airfoil(nose,-1,.976+.024*kit,2.369+.064*kit,.089-.011*kit,.059,inlay,kit?paint:gun);
  airfoil(noise,1,.987+.02*kit,2.365+.028*kit,.106,.05,inlay,kit?paint:gun);
  // Apertures sit a few millimetres forward of the painted end panels.
  function flat(g,m,coords,z,s=1) {
    // Tessellate the inserts so they also follow the curved bumper skin.
    const points=coords.map(([x,y])=>new THREE.Vector2(s*x,y));
    const tri=THREE.ShapeUtils.triangulateShape(points,[]);
    for(const [i,j,k] of tri){
      const [a,b,c]=[points[i],points[j],points[k]];
      surface(g,m,7,4,(u,v)=>[mix(mix(a.x,b.x,u),c.x,v),mix(mix(a.y,b.y,u),c.y,v),z]);
    }
  }
  const rearHeight=shape(2.3)[2],frontHeight=shape(-2.3)[2];
  const H=frontHeight,R=rearHeight;
  flat(nose,grille,[[-.489,.155],[.489,.155],[.355,H-.139],[.21,H-.123],[-.21,H-.123],[-.355,H-.139]],-2.316);
  for(let j=0;j<8;j++){
    const f=j/8;
    path(nose,fin,series(8,t=>[(t*2-1)*mix(.455,.326,f),mix(.174,H-.147,f),-2.322]),.006);
  }
  for(const s of sides){
    const vent=[[.497,.175],[.748,.174],[.8,H-.144],[.718,H-.128],[.419,H-.15]];
    flat(nose,grille,vent,-2.324,s);
    for(let j=1;j<=4;j++){
      const v=j/5;
      box(nose,fin,s*(.622-v*.02),mix(.181,H-.135,v),-2.332,.196+v*.048,.011,.017,.09);
    }
    path(nose,paint,[[s*.51,.143,-2.33],[s*.43,H-.26,-2.335],[s*.383,H-.146,-2.311]],.025);
    path(nose,paint,[[s*.725,.144,-2.324],[s*.745,H-.228,-2.319],[s*.798,H-.148,-2.311]],.024);
    path(nose,grille,[[s*.457,.158,-2.346],[s*.385,H-.237,-2.351],[s*.356,H-.147,-2.343]],.015);
    rod(nose,grille,[s*.747,.155,-2.328],[s*.796,H-.147,-2.331],.011);
    if(kit===2){
      for(const y of [.2,.298]){
        face(nose,gun,[[.875*s,y,-2.289],[1.033*s,y,-2.371],[1.063*s,y+.097,-1.937],[.953*s,y+.12,-1.88]]);
        rod(nose,inlay,[1.033*s,y,-2.371],[1.063*s,y+.097,-1.937],.013);
      }
    }
    if(!muscle){
      // Flush headlamp cover wraps from the nose over the wheel arch.
      const lightMap=(u,v,dy=.016)=>{
        const t=mix(.502+.358*v,.927+.019*v,u);
        return deck(mix(-2.3,-2.081+.416*u+.104*Math.sin(v*pi),v),t,s,dy);
      };
      surface(shell,grille,24,16,(u,v)=>lightMap(u,v),s<0);
      path(shell,ice,series(16,t=>lightMap(.918,.071+t*.888,.022)),.012);
      path(shell,beam,series(16,t=>lightMap(.864,.096+t*.79,.023)),.0065);
      path(shell,beam,series(13,t=>lightMap(.041+.862*t,.115+.084*t,.024)),.012);
      for(let j=0;j<3;j++){
        const v=.28+.153*j;
        path(shell,beam,series(9,t=>lightMap(.236+.487*t,v-.056*t,.021)),.012);
      }
      path(shell,amber,series(9,t=>lightMap(.985,.665+.225*t,.023)),.007);
      flat(shell,grille,[[.412,H+.008],[.798,H+.014],[.789,H-.072],[.646,H-.109],[.503,H-.071]],-2.313,s);
      path(shell,beam,[[s*.441,H-.012,-2.32],[s*.637,H-.059,-2.321],[s*.779,H-.031,-2.32]],.014);
    }else{
      flat(shell,grille,[[0,H-.023],[.818,H-.023],[.807,H-.181],[0,H-.207]],-2.322,s);
      for(let j=0;j<2;j++){
        basic(shell,beam,new THREE.TorusGeometry(.056,.009,6,32),(.556+.156*j)*s,H-.106,-2.344);
        basic(shell,glass,new THREE.CylinderGeometry(.046,.046,.018,24),(.556+.156*j)*s,H-.106,-2.34,pi*.5);
      }
      rod(shell,amber,[s*.457,H-.163,-2.344],[s*.778,H-.163,-2.344],.007);
    }
    // Tail panel, reverse lights and reflectors.
    flat(shell,inlay,[[0,R-.049],[.908,R-.061],[.87,R-.244],[.28,R-.222],[0,R-.187]],2.308,s);
    if(supercar){
      flat(shell,smoked,[[0,R-.065],[.909,R-.082],[.853,R-.216],[.352,R-.187],[0,R-.162]],2.319,s);
      path(shell,tail,[[0,R-.083,2.326],[.447*s,R-.082,2.326],[.854*s,R-.095,2.326],[.967*s,R-.095,2.313],[1.027*s,R-.067,2.046]],.024);
      path(shell,stop,[[0,R-.075,2.354],[.531*s,R-.075,2.354],[.863*s,R-.09,2.354]],.009);
      for(let j=0;j<5;j++){
        const x=.351+j*.103;
        rod(shell,tail,[x*s,R-.115,2.325],[(x+.055)*s,R-.166,2.325],.013);
        rod(shell,tail,[(x+.055)*s,R-.166,2.325],[(x+.103)*s,R-.109,2.325],.013);
      }
    }else if(gt){
      for(let j=0;j<2;j++){
        const x=(.52+j*.228)*s,y=R-.139;
        basic(shell,red,new THREE.CylinderGeometry(.107,.107,.037,36),x,y,2.327,pi/2);
        basic(shell,tail,new THREE.TorusGeometry(.079,.021,8,42),x,y,2.344);
        basic(shell,stop,new THREE.TorusGeometry(.058,.006,6,40),x,y,2.355);
        basic(shell,inlay,new THREE.CylinderGeometry(.041,.041,.018,24),x,y,2.35,pi/2);
      }
      box(shell,tail,.203*s,R-.131,2.321,.406,.026,.018);
    }else{
      for(let j=0;j<3;j++) {
        const x=s*(.455+.151*j);
        box(shell,red,x,R-.147,2.314,.113,.171,.028,0,0,-s*.24);
        box(shell,tail,x,R-.147,2.336,.076,.142,.024,0,0,-s*.24);
        box(shell,stop,x,R-.109,2.353,.076,.035,.021,0,0,-s*.24);
      }
    }
    box(shell,beam,s*.318,R-.267,2.314,.084,.021,.018);
    flat(noise,grille,[[0,.129],[.826,.123],[.878,R-.299],[.47,R-.363],[.292,.332],[0,.315]],2.318,s);
    for(let j=0;j<6;j++){
      const x=.558+.048*j;
      rod(noise,gun,[x*s,.316,2.317],[(x+.027)*s,R-.365,2.317],.009);
    }
    for(let j=0;j<2;j++){
      const x=(.558+.155*j)*s,y=.236;
      basic(noise,black,new THREE.CylinderGeometry(.069,.069,.081,32),x,y,2.34,pi/2);
      basic(noise,supercar?brass:silver,new THREE.TorusGeometry(.064,.01,8,32),x,y,2.387);
      basic(noise,gun,new THREE.TorusGeometry(.045,.005,6,24),x,y,2.383);
    }
    box(noise,tail,s*.366,.203,2.336,.113,.019,.02);
    for(let j=0;j<2+kit;j++){
      box(noise,gun,s*(.09+.119*j),.127,2.268,.019,.142,.287+kit*.033,-.16);
    }
  }
  // Nose and tail emblems.
  for(const s of sides){
    rod(shell,silver,[s*.072,frontHeight-.047,-2.327],[0,frontHeight-.096,-2.327],.01);
    rod(shell,silver,[s*.068,R-.121,2.356],[0,R-.169,2.356],.01);
    rod(shell,silver,[s*.046,R-.118,2.356],[0,R-.148,2.356],.005);
  }
  const py=R-.351;
  box(shell,black,0,py,2.321,.462,.178,.027);
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=144;
    const c=canvas.getContext('2d');c.fillStyle='#e7e8da';c.fillRect(0,0,384,144);
    c.textAlign='center';c.fillStyle='#102234';c.font='bold 24px sans-serif';
    c.fillText('N I G H T   S H I F T',192,31);
    c.font='bold 98px monospace';c.fillText(['13-88','66-03','39-20'][model],192,122);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    basic(shell,new THREE.MeshBasicMaterial({map}),new THREE.PlaneGeometry(.439,.157),0,py,2.34);
  }
  if(wing!==2){
    const big=wing===1,y=R+(big?.414:.225),span=big?1.091:.921;
    for(const s of sides){
      const x=.536*s;
      face(aero,inlay,[[x,R-.015,1.928],[x,R-.015,2.171],[x,y,2.281],[x,y,2.146]]);
      rod(aero,gun,[x,R,1.986],[x,y,2.168],.021);
      if(big){
        box(aero,inlay,s*span,y+.026,2.173,.022,.179,.357,-.114);
        box(aero,paint,s*(span+.013),y+.064,2.173,.007,.026,.351,-.114);
      }
    }
    const foil=(u,v,j)=>{
      const x=2*v-1,q=Math.abs(x)**4,h=y+q*.045,z=2.193+q*.036;
      return [[x*span,h,z-.139],[x*span,h+.012,z-.092],[x*span,h+.039,z+.108],
        [x*span,h+.009,z+.115],[x*span,h-.019,z-.071],[x*span,h,z-.139]][j];
    };
    surface(aero,big?inlay:gun,5,36,foil);
    for(const v of [0,1])face(aero,inlay,[0,1,2,3,4].map(j=>foil(0,v,j)));
    path(aero,big?gun:paint,series(36,t=>foil(0,t,2)),.009);
  }
  // Build a single spinning wheel about the X axle. The caliper follows
  // steering and suspension, but remains fixed as the disc rotates.
  const wheelFinish=[gun,brass,silver][wheels];
  const wheel=group('Wheel'),hub=group('Hub');
  root.remove(wheel,hub);
  const disk=(g,m,r,x,h,n=44)=>basic(g,m,new THREE.CylinderGeometry(r,r,h,n),x,0,0,0,0,pi/2);
  const rim=(g,m,r,x,t,n=52)=>basic(g,m,new THREE.TorusGeometry(r,t,6,n),x,0,0,0,pi/2);
  const polar=(x,r,a)=>[x,r*Math.cos(a),r*Math.sin(a)];
  const keys=[[-.143,.275],[-.149,.303],[-.144,.333],[-.112,.354],[-.08,radius],
    [-.056,radius],[-.052,.352],[-.046,.352],[-.042,radius],[.038,radius],[.044,.351],[.052,.351],
    [.058,radius],[.094,.358],[.129,.346],[.145,.328],[.149,.303],[.144,.275],[-.143,.275]];
  surface(wheel,rubber,keys.length-1,52,(u,v,j)=>polar(...keys[j],v*Tau));
  rim(wheel,black,.313,.147,.003);
  rim(wheel,black,.287,.146,.003);
  rim(wheel,wheelFinish,.268,.143,.014);
  rim(wheel,wheels===1?brass:silver,.278,.148,.004);
  disk(wheel,inlay,.264,-.028,.146);
  disk(wheel,gun,.222,.065,.032);
  rim(wheel,silver,.211,.081,.0026);
  for(let j=0;j<36;j++){
    const angle=j*Tau/36;
    basic(wheel,black,new THREE.CircleGeometry(.006,5),...polar(.082,j%2?.195:.174,angle),0,pi/2);
  }
  box(hub,red,.096,.008,.189,.055,.183,.066);
  box(hub,red,.098,.003,.214,.047,.138,.034);
  box(hub,silver,.126,0,.196,.003,.081,.007);
  const count=[5,12,6][wheels];
  for(let j=0;j<count;j++){
    const a=j*Tau/count;
    for(const sign of (wheels===2?[1]:sides)){
      const halfWidth=[.013,.007,.034][wheels];
      const edge=(v,side,back=false)=>{
        const angle=a+sign*[.132,.073,0][wheels]*v-.14*v;
        const x=.119+.034*Math.sin(v*pi*.76)-(back?.027:0),r=.045+.227*v;
        const [,y,z]=polar(x,r,angle);
        const w=halfWidth*side*(wheels===2?1-.49*v:1.12-.18*v);
        return [x,y-w*Math.sin(angle),z+w*Math.cos(angle)];
      };
      surface(wheel,wheelFinish,3,5,(u,v,i)=>edge(v,i<2?-1:1,i===0||i===3));
      if(wheels===0)path(wheel,silver,series(5,v=>edge(v,sign)),.0028);
    }
  }
  disk(wheel,wheelFinish,.069,.125,.046,28);
  disk(wheel,black,.032,.154,.015,18);
  disk(wheel,brass,.018,.163,.005,8);
  for(let j=0;j<5;j++){
    basic(wheel,silver,new THREE.CylinderGeometry(.008,.008,.011,6),...polar(.149,.049,Tau*j/5),0,0,pi/2);
  }
  // Taper the corner sections of both fascias. Use the same deformation
  // on their lamps, aperture surrounds and fins to avoid floating trim.
  function bumper(x,y,z){
    const t=sat((Math.abs(z)-1.825)/.505),w=t*t*(3-2*t);
    const corner=Math.max(0,Math.abs(x)-.25),side=corner*corner;
    if(z<0)return z+w*((supercar?.408:gt?.351:.273)*side+(y-.287)*.169);
    return z-w*(side*.212+Math.max(0,.49-y)*.109);
  }
  for(const g of groups)batch(g,[shell,nose,noise].includes(g)?bumper:null);
  for(const s of sides)for(const z of axles){
    const frontWheel=z===front;
    const wheelPivot=group(frontWheel?'Front wheel':'Rear wheel',root,[s*.835,.041,0]);
    const carrier=group('Steering',wheelPivot);
    carrier.position.set(s*(frontWheel?.862:.879),radius,z);
    const wheelCopy=wheel.clone(),hubCopy=hub.clone();
    carrier.scale.x=s;
    carrier.add(wheelCopy,hubCopy);
    rolling.push({carrier,wheelCopy,frontWheel});
  }
  // Small additive halos share a texture, so the lamp shape remains
  // legible from a distance without a full-screen bloom pass.
  const rearGlare=[];
  if(typeof document!=='undefined'){
    const c=document.createElement('canvas');c.width=c.height=128;
    const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [p,a] of [[0,1],[.12,.66],[.28,.28],[.5,.105],[.85,.015],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')');
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    const map=new THREE.CanvasTexture(c);
    const glow=(x,y,z,w,h,color,intensity)=>{
      const m=new THREE.SpriteMaterial({color,transparent:true,map,blending:THREE.AdditiveBlending,depthWrite:false,opacity:intensity});
      const o=new THREE.Sprite(m);o.position.set(x,y,z);o.scale.set(w,h,1);shell.add(o);
      return m;
    };
    for(const s of sides){
      const x=.63*s;
      rearGlare.push(glow(x,R-.118,bumper(x,R-.118,2.392),1.03,.58,0xff0723,.64));
      glow(x,H-.048,bumper(x,H,-2.376),.662,.373,0x80daff,.43);
      if(!muscle)glow(.733*s,H+.122,bumper(.733,H+.122,-2.225),.63,.31,0x8dceff,.34);
    }
  }
  const darkTail=tail.color.clone(),darkStop=stop.color.clone();
  function update(dt=0,speed=0,steer=0,braking=false) {
    for(const {carrier,wheelCopy,frontWheel} of rolling){
      if(frontWheel)carrier.rotation.y=-steer*.419;
      wheelCopy.rotation.x=(wheelCopy.rotation.x-dt*speed/radius)%Tau;
    }
    for(const m of rearGlare)m.opacity=braking?1:.64;
    tail.color.copy(darkTail).multiplyScalar(braking?2.6:1.06);
    stop.color.copy(darkStop).multiplyScalar(braking?3.2:1.06);
  }
  function explode(t){
    for(const [obj,offset] of movable)obj.position.fromArray(offset).multiplyScalar(sat(t));
  }
  return {root,update,explode};
}
