// Nightshift · Procedural streets. Lighting is painted into a single atlas so
// that signs, glass and distant skylines can share one draw per block and LOD.
import * as THREE from '../lib/three.module.js';

function randomSource(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 4294967296;
  };
}

const inks = [
  ['#f5bb47','#26152c'],['#132343','#73faff'],['#f53662','#fff4ca'],['#243ea8','#d9fbff'],
  ['#341931','#ff6cba'],['#212635','#ffc669'],['#d7f8fe','#19364a'],['#156568','#96ffe8'],
  ['#362242','#ddd4ff'],['#963540','#ffc887'],['#283349','#edf4ff'],['#ed8f51','#441638']
];

const signs = [
  ['烧肉食堂','SUMIBI GRILL   /   24H',0],['雨港唱片','MIDNIGHT RECORDS',1],['星光剧场','STARDUST CINEMA',2],['蓝岛商店','BLUE MART  •  24H',3],
  ['電音基地','PULSE  /  B1F',4],['黑金寿司','KIN SUSHI',5],['东方百货','EASTERN MALL',6],['海风便利','OCEAN EXPRESS',7],
  ['月光咖啡','LUNA   /   COFFEE',8],['霓虹車庫','CUSTOM WORKS',9],['都市眼镜','METRO OPTICS',10],['日落汉堡','SUNSET BURGERS',11],
  ['花见小路','HANAMI ARCADE',4],['极光电器','AURORA  /  2F',3],['海岸酒店','COAST HOTEL',5],['深夜书局','BOOKS & MUSIC',1],
  ['九丁目','NO. 9   /   CLUB',2],['赤焰拉面','AKA RAMEN',9],['霧島茶寮','KIRI  /  TEA',6],['樱花百货','SAKURA CENTER',4],
  ['滨海商厦','MARINA PLAZA',10],['航站楼','TERMINAL   /   01',7],['银座药房','GINZA PHARMACY',6],['天际映画','SKYLINE CINEMA',8],
  ['海潮酒吧','WAVE BAR   /   3F',1],['聚光灯','SPOTLIGHT LIVE',2],['落日飞驰','AFTER HOURS',11],['狂热街机','ARCADE   /   B1',0]
];

function paintAtlas() {
  const rand = randomSource(742), pick = a=>a[Math.floor(rand()*a.length)];
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=2048;
  const c=atlas.getContext('2d'), rects={};
  function tile(key,x,y,w,h,paint) {
    rects[key]=[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048];
    c.save(); c.translate(x,y); c.beginPath(); c.rect(0,0,w,h); c.clip();
    paint(w,h); c.restore();
  }
  function fill(col,x,y,w,h) { c.fillStyle=col; c.fillRect(x,y,w,h); }
  function ring(col,x,y,r,stroke=0) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
    if(stroke){c.strokeStyle=col;c.lineWidth=stroke;c.stroke();}
    else {c.fillStyle=col;c.fill();}
  }
  function type(s,col,x,y,size,w,weight=900) {
    c.fillStyle=col; c.textAlign='center'; c.textBaseline='middle';
    c.font=weight+' '+size+'px "Arial Black", "PingFang SC", "Microsoft YaHei", sans-serif';
    c.fillText(s,x,y,w);
  }
  function gradient(x,y,x2,y2,cols) {
    const g=c.createLinearGradient(x,y,x2,y2);
    cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col)); return g;
  }
  for(let i=0;i<32;i++) tile('b'+i,512*(i%4),96*(i>>2),512,96,()=>{
    if(i>=28) {
      fill(['#155d73','#224d9b','#902d68','#425382'][i-28],0,0,512,96); c.strokeStyle='#a4d7ff'; c.lineWidth=3;c.strokeRect(7,7,498,82);
      type(['棕榈湾','霓虹中环','樱花町','国际码头'][i-28],'#ebffff',138,35,37,200);
      type(['PALM BAY','CENTRAL','SAKURA','PORT'][i-28],'#d9eeff',138,71,17,200);
      type('↰   ↑   ↱','#ffffff',339,49,47,160);ring('#e69147',464,48,29);type('0'+(i-27),'#222949',464,50,28,50);
      return;
    }
    const [title,sub,p]=signs[i], [bg,fg]=inks[p];
    fill(bg,0,0,512,96);fill(fg,0,4,512,2);fill(fg,0,90,512,2);
    if(i%3===0){
      ring(fg,60,48,36);type(title[0],bg,60,51,51,56);
      type(title.split('').join(' '),fg,299,36,49,369);
      type(sub,fg,299,74,17,370);
    } else if(i%3===1) {
      type(sub,fg,256,35,45,465);
      type(title.split('').join('   '),fg,256,73,21,434);
    } else {
      type(title,fg,169,51,64,283);
      fill(fg,327,18,2,60); type(sub.split(' / ')[0],fg,419,36,18,146);
      type('◈  0'+(i%8+1)+'F',fg,419,65,21,148);
    }
    for(let j=0;j<96;j+=3) fill('#06131c14',0,j,512,1);
    fill(gradient(0,0,0,96,['#ffffff33','#ffffff00','#020d223a']),0,0,512,96);
  });
  // Glazed office towers. Each tile repeats on a variable number of storeys.
  for(let k=0;k<8;k++) tile('f'+k,k*256,768,256,640,()=>{
    const base=['#111425','#1a243b','#1e2135','#24314a','#1b2137','#1c2943','#201f35','#121931'][k];
    fill(base,0,0,256,640);
    const n=[9,6,8,16,10,5,7,12][k],w=256/n;
    for(let j=0;j<16;j++){
      const bright=rand()<.18;
      const light=pick(['#d9b381','#7d9ab5','#a191a1','#7b909d','#b5bfc2']);
      const pad=k%3===0?1:4;
      for(let m=0;m<n;m++){
        const x=m*w+pad,y=40*j+4,h=k%3===1?21:30,b=w-pad*2,lit=rand()<(bright?.74:.11);
        const top=lit?light:pick(['#26324c','#212a42','#17243b','#29324a']);
        const bottom=lit?'#384157':'#111b33';
        fill(gradient(x,y,x+1,y+h,[top,bottom]),x,y,b,h);
        fill(lit?'#f6f5e799':'#39425b66',x,y+1,b,1.5);
        if(lit&&rand()<.7) fill('#1b1d3099',x,y,b,rand()*20);
        if(lit&&rand()<.55) fill('#1b2139b0',x+rand()*b*.6,y+h*.45,3,h*.55);
        if(k%2===1) fill('#0c142681',x+b*.5,y,1,h);
      }
      fill('#0c1426aa',0,j*40+37,256,3);
      fill('#35426088',0,j*40+35,256,1);
    }
    fill(gradient(0,0,240,0,['#14101c55','#2c487511','#82607d13','#02041660']),0,0,256,640);
    if(k===3||k===5) for(let i=0;i<=256;i+=64)fill('#4c5776aa',i,0,3,640);
  });
  for(let k=0;k<8;k++) tile('s'+k,k*256,1408,256,128,()=>{
    const light=['#faac6b','#8eeafa','#bd9af4','#f8db95','#84c6fb','#feb881','#e07586','#73ffd2'][k];
    fill(gradient(0,0,0,128,['#0d0e20',light,'#665464','#222339','#0c0f1e']),0,0,256,128);
    for(let row=0;row<3;row++){
      const y=46+row*18;
      for(let j=0;j<47;j++)fill(pick([light+'9e','#20243bba','#16213483','#ffffff38']),rand()*256,y+rand()*8,2+rand()*9,11);
      fill('#0f1422aa',0,y+15,256,3);
    }
    for(let j=0;j<6;j++){
      fill('#0f1627a3',2+j*43,27,37,1);
      fill(light,5+j*43,28,30,3);
      fill('#111b26',j*43,10,4,107);
      fill('#ffffff29',4+j*43,10,1,107);
      fill('#37476440',5+j*43,14,rand()*37,99);
    }
    fill('#151725',0,0,256,12);fill('#151725',0,103,256,25);
    fill('#0b1727',0,34,256,3);fill('#121929',100,25,56,100);
    fill('#70778b',103,29,50,86);fill('#172233',105,30,46,83);
    fill(light+'55',107,31,42,67);fill('#c7c3b9',128,34,1,78);fill('#fff8e8',120,71,16,2);
  });
  for(let i=0;i<12;i++) tile('v'+i,84*i,1536,84,512,()=>{
    const [word,,p]=signs[[0,1,2,3,13,5,9,12,17,20,24,27][i]],[bg,fg]=inks[p];
    fill(bg,0,0,84,512);
    c.strokeStyle=fg;c.lineWidth=2;c.strokeRect(6,6,72,500);
    ring(fg,42,47,23,3);
    type('✦',fg,42,49,34,45);
    for(let n=0;n<word.length;n++) type(word[n],fg,42,129+83*n,58,63);
    fill(fg,7,434,70,70);
    type(i===2?'B1':1+i%4+'F',bg,42,473,38,60);
  });
  for(let k=0;k<4;k++)tile('p'+k,1024+(k%2)*256,1536+(k>>1)*256,256,256,()=>{
    const [bg,fg]=inks[[4,1,0,3][k]];
    fill(gradient(0,0,256,256,[bg,'#141126']),0,0,256,256);
    c.translate(128,107);c.save();c.rotate(k*.4);
    for(let i=0;i<42;i++){ c.rotate(Math.PI/21);fill(fg+'a8',0,65,4,135); }
    c.restore();ring(bg,0,0,80); ring(fg,0,0,74,4);
    if(k===0){
      c.beginPath();c.moveTo(-50,4);c.lineTo(-44,-47);c.lineTo(-16,-29);c.lineTo(16,-29);c.lineTo(44,-47);c.lineTo(50,4);
      c.bezierCurveTo(50,57,-50,57,-50,4);c.fillStyle=fg;c.fill();
      for(let x of [-23,23])ring(bg,x,5,6); type('ω',bg,0,15,23,24);
    } else if(k===1) {
      ring(fg,0,-4,46);ring(bg,21,-17,40); type('✦',fg,26,-15,33,36);
    } else if(k===2) {
      type('忍',fg,0,4,105,114);
    } else {
      type('Ⅲ',fg,0,5,102,115);
    }
    fill(bg,-128,81,256,69);type(['NEKO','LUNAR','JIN','TRIPLEX'][k],fg,0,117,43,234);
    fill(fg,-119,87,238,2);
  });
  // Crossed, cut-out foliage cards. Both canopies and palm fronds come from
  // seeded paths in the atlas so the offline build has no external textures.
  for(let k=0;k<2;k++)tile('tree'+k,1536+256*k,1536,256,256,()=>{
    c.translate(128,0);
    c.lineCap='round';
    function branch(x,y,xx,yy,w,col){
      c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
    }
    if(k===0){
      for(let i=0;i<20;i++){
        const x=(rand()-.5)*158,y=50+rand()*115;
        branch(0,219,x*.41,y+34,6,'#1b1528');branch(x*.41,y+34,x,y,3,'#362039');
        const colors=['#665575','#8e769b','#9888a4','#abadc2','#cebfca','#f3e3f3'];
        for(let j=0;j<240;j++){
          const a=rand()*6.283,d=Math.sqrt(rand())*45,dx=Math.cos(a)*d,dy=Math.sin(a)*d*.86;
          const bright=Math.min(5,Math.max(0,Math.floor(2.1+rand()*1.9-dy*.075)));
          ring(colors[bright],x+dx,y+dy,rand()*4.5+1);
        }
      }
    } else {
      for(let i=0;i<19;i++){
        const dir=i%2?1:-1,len=(30+rand()*92)*dir,drop=rand()*111+20;
        const col=pick(['#12685e','#24745e','#439870','#64ad80','#18464f']);
        const px=t=>len*t,py=t=>104-257*t+(drop+180)*t*t;
        for(let j=0;j<52;j++){
          const t=j/52,xx=px(t),yy=py(t),s=Math.sin(t*Math.PI);
          branch(xx,yy,px(t+.02),py(t+.02),2,col);
          branch(xx,yy,xx+s*(5+rand()*17)*dir,yy+s*(21+rand()*13)+3,1+rand()*2,col);
        }
      }
    }
  });
  tile('pave',1536,1792,256,256,()=>{
    fill('#444760',0,0,256,256);
    for(let i=0;i<256;i+=32)for(let j=0;j<256;j+=64){
      fill(pick(['#373e56','#34384e','#353c56','#3a4058']),j+1,i+1,63,31);
      fill('#141828',j,i,64,1);fill('#171a2b',j,i,1,32);
    }
    for(let i=0;i<4900;i++)fill(rand()<.5?'#8892af33':'#060b1222',rand()*256,rand()*256,1,1);
  });
  tile('spot',1792,1792,256,128,()=>{
    c.scale(2,1); const g=c.createRadialGradient(64,64,0,64,64,62);
    for(const [t,a] of [[0,1],[.09,.68],[.2,.36],[.5,.1],[1,0]])g.addColorStop(t,'rgba(255,255,255,'+a+')');
    fill(g,0,0,128,128);
  });
  tile('disc',1792,1920,128,128,()=>ring('#fff',64,64,57));
  tile('flat',1920,1920,128,128,()=>fill('#fff',0,0,128,128));
  rects.flat=[.96875,.03,.96875,.03];
  const texture=new THREE.CanvasTexture(atlas);
  texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=4;
  return {texture, rects};
}

const palette = new Map();
function linear(hex){
  if(!palette.has(hex)) palette.set(hex,new THREE.Color(hex).toArray());
  return palette.get(hex);
}

// Build merged indexed geometry directly. A block is described once from its
// south side, then the local coordinate frame advances by a quarter-turn.
class Batch {
  constructor(rects){
    this.rects=rects;this.pos=[];this.rgb=[];this.uv=[];this.index=[];this.face(0);
  }
  face(i){ this.x=[1,0,-1,0][i];this.z=[0,1,0,-1][i]; }
  quad(a,b,c,d,tex='flat',color=0xffffff,shade=1,top=shade,flip=false){
    const i=this.pos.length/3,[r,g,l]=linear(color);
    for(const p of [a,b,c,d]) {
      this.pos.push(this.x*p[0]+this.z*p[2],p[1],this.x*p[2]-this.z*p[0]);
    }
    for(const s of [shade,shade,top,top]) this.rgb.push(r*s,g*s,l*s);
    const [u,v,U,V]=this.rects[tex];
    if(flip)this.uv.push(U,v,u,v,u,V,U,V);
    else this.uv.push(u,v,U,v,U,V,u,V);
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  front(x,y,z,w,h,...args){
    w/=2;h/=2;
    this.quad([x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],...args);
  }
  side(x,y,z,d,h,...args){
    d/=2;h/=2;
    this.quad([x,y-h,z+d],[x,y-h,z-d],[x,y+h,z-d],[x,y+h,z+d],...args);
  }
  deck(x,y,z,w,d,...args){
    w/=2;d/=2;
    this.quad([x-w,y,z+d],[x+w,y,z+d],[x+w,y,z-d],[x-w,y,z-d],...args);
  }
  box(x,y,z,w,h,d,color,top=1,sides=.69){
    this.front(x,y,z+d/2,w,h,'flat',color);
    this.front(x,y,z-d/2,w,h,'flat',color,.8);
    this.side(x-w/2,y,z,d,h,'flat',color,sides);
    this.side(x+w/2,y,z,d,h,'flat',color,sides);
    this.deck(x,y+h/2,z,w,d,'flat',color,top);
    this.deck(x,y-h/2,z,w,d,'flat',color,.48);
  }
  build(material){
    const geometry=new THREE.BufferGeometry();
    for(const [name,arr,n] of [['position',this.pos,3],['color',this.rgb,3],['uv',this.uv,2]]){
      geometry.setAttribute(name,new THREE.Float32BufferAttribute(arr,n));
    }
    geometry.setIndex(this.index);geometry.computeBoundingSphere();
    return new THREE.Mesh(geometry,material);
  }
}

function buildBlock(district,variation,rects,solid,light) {
  const detail=randomSource(729119+3029*variation+772*district);
  const rand=randomSource(3045001+2129*variation+3487*district);
  const int=n=>Math.floor(rand()*n), pick=a=>a[int(a.length)];
  const far=new Batch(rects), near=new Batch(rects), glow=new Batch(rects);
  const azure=0x62ffff,pink=0xff5f9b,amber=0xffb564,white=0xe8fbff;
  const colors=[[azure,0x35cccc,0x4188ff,amber],[azure,amber,0x91cbff,pink],[pink,amber,0xff514a,0xffb4e9]][district];
  const streetColor=[0x34ffe5,0x3bdcfe,0xff748e][district];
  const towerPos=[-26.25,-8.75,8.75,26.25];
  const exposure=[.8,.94,.69,1];

  function tower(x,z,w,d,base,h,style,crown){
    const tint=pick([0xe4e7ff,0xffe5fa,0xe1f6ff,0xf4efff,0xffffff]);
    const n=Math.ceil(h/55), height=h/n;
    for(let j=0;j<n;j++){
      const y=base+(j+.5)*height;
      const bottom=j===0?.52:.89,top=j===n-1?1.1:.89;
      far.front(x,y,z+d/2,w,height,style,tint,bottom,top);
      far.front(x,y,z-d/2,w,height,style,tint,bottom*.88,top*.88);
      far.side(x-w/2,y,z,d,height,style,tint,bottom*.73,top*.77);
      far.side(x+w/2,y,z,d,height,style,tint,bottom*.81,top*.8);
    }
    const y=base+h;
    far.deck(x,y,z,w,d,'flat',0x252943);
    if(crown){
      far.box(x,y+.75,z,w*.72,1.5,d*.72,0x1b2137);
      far.box(x,y-.4,z,w+.09,.19,d+.09,crown);
      if(rand()<.59){
        far.box(x+.3,y+4,z,.11,8,.11,0x3a4354);
        far.box(x+.3,y+8,z,.26,.28,.26,0xff3458);
      }
    }
  }
  if(district!==0||variation%2===0){
    tower(1,2,30+int(6),28,0,60+int(94),'f'+int(8),pick(colors));
  }
  far.box(0,.058,0,78,.116,78,0x51526b);
  for(let row=0;row<4;row++){
    far.face(row);near.face(row);glow.face(row);
    const sideAccent=pick(colors);
    const usedBlades=new Set(),usedBanners=new Set();
    function distinct(choice,used,count){
      while(used.has(choice))choice=(choice+5)%count;
      used.add(choice);
      return choice;
    }
    const towerH=district===0?23:district===1?46:31;
    for(let j=0;j<4;j++){
      const x=towerPos[j],w=17.46;
      // The far right tower belongs to the next street's left corner.
      if(j!==3) {
        let h=17+int(towerH)+(rand()<.18?26:0);
        tower(x,26.25,w,w,0,h,'f'+int(8),rand()<.52?sideAccent:null);
      }
      const banner=distinct(pick([int(28),int(28),[pick([24,14,7,20,26]),pick([3,10,21,6,1]),pick([0,12,16,17,19])][district]]),usedBanners,28);
      const hue=inks[signs[banner][2]], col=hue[0], lit=hue[1];
      const brightHue=linear(col).reduce((a,b)=>a+b)>0.6?col:lit;
      far.front(x,2.03,35.02,w,3.77,'s'+int(8),0xffffff,exposure[row]*.43,exposure[row]*1.14);
      far.front(x,4.23,35.42,w,1.82,'flat',0x161728);
      const exposureScale=[6,10].includes(signs[banner][2])?.69:1.11;
      far.front(x,4.3,35.45,16.94,1.48,'b'+banner,0xffffff,exposureScale,exposureScale*1.16);
      glow.front(x,4.27,35.7,31,8.7,'spot',brightHue,.39);
      glow.deck(x,.17,37.15,16,6,'spot',brightHue,.44);
      near.box(x,3.35,35.5,w,.16,1.1,0x262c42);
      near.front(x,3.29,36.07,16,.045,'flat',lit,1.7);
      near.box(x,5.21,35.22,w,.14,.55,0x393a52);
      near.box(x,1.8,35.12,.21,3.4,.37,0x16182a);
      near.box(x-8.46,2.54,35.12,.48,5.08,.87,0x252638);
      near.front(x-8.46,2.72,35.58,.084,4,'flat',streetColor,1.3);
      const upperSign=j>0&&rand()>.49;
      if(upperSign){
        const num=distinct(int(28),usedBanners,28);
        far.front(x,8.3,35.13,16.9,2.27,'b'+num,0xffffff,.88,1.11);
        far.front(x,6.97,35.21,w,.12,'flat',0x5c5261);
        glow.front(x,8.2,35.3,24,7,'spot',inks[signs[num][2]][1],.15);
      }
      for(let k=0;k<3;k++){
        near.front(x,6.6+3.8*k,35.16,w,.1,'flat',0x373b52);
      }
      // Backlit blade signs turn toward approaching traffic on both sides.
      if(j===0||j===3||rand()>.23){
        const sx=x+(j===3?7:-7.15), sz=36.03;
        const length=7+rand()*5,sy=5.4+length/2+(rand()<.3?5:0);
        const blade=distinct(int(12),usedBlades,12),v='v'+blade;
        const neon=pick(colors);
        far.box(sx,sy,sz,.41,length+.21,2.29,0x151828);
        far.side(sx+.22,sy,sz,2.09,length,v,0xffffff,1.3,1.6);
        far.side(sx-.22,sy,sz,2.09,length,v,0xffffff,1.3,1.6,true);
        far.front(sx,sy,sz+1.16,.09,length-.16,'flat',neon,1.13);
        for(let side of [-1,1])glow.side(sx+side*.24,sy,sz,7,length*1.8,'spot',neon,.19);
      }
      if((j===1||j===2)&&rand()<.42){
        const y=(upperSign?14.5:11.5)+(rand()<.5?0:2.5),bill='p'+int(4);
        far.box(x,y,35.08,9.6,9.6,.25,0x111523);
        far.front(x,y,35.24,9.3,9.3,bill,0xffffff,1.5,1.35);
        glow.front(x,y,35.36,17,17,'spot',sideAccent,.16);
      }
      if(rand()<.38){
        const sx=x+6.14;
        far.front(sx,14.7,35.41,.19,18,'flat',sideAccent,.84);
        far.front(sx+.35,14.7,35.41,.05,18,'flat',sideAccent,.93);
      }
      // Street-level displays, fold-out fabric shades and steel façade ribs.
      const canopy=detail()<[.52,.36,.64][district];
      for(const dir of [-1,1]){
        const edge=x+dir*7.91;
        near.box(edge,10.91,35.1,.22,11.4,.38,0x31384f);
        near.front(edge+.07,10.91,35.31,.043,11.4,'flat',0x515671);
        const windowX=x+dir*4.78;
        if(canopy){
          const left=windowX-3.45,right=windowX+3.45;
          near.quad([left,2.93,36.31],[right,2.93,36.31],[right,3.33,35.23],[left,3.33,35.23],
            'flat',col,.3,.59);
          near.front(windowX,2.84,36.32,6.92,.23,'flat',col,.56);
          near.front(windowX,2.78,36.33,6.93,.036,'flat',lit,.87);
        }
        if(detail()<.6){
          const px=x+dir*(2.51+detail()*1.94);
          near.front(px,1.65,35.073,1.24,1.51,'p'+Math.floor(detail()*4),0xffffff,.55);
          near.front(px,2.29,35.11,1.23,.22,'b'+Math.floor(detail()*28),0xffffff,.81);
        }
        if(detail()<.34){
          near.box(edge,.65,35.87,.74,1.11,.38,0x1e2137);
          near.front(edge,.71,36.08,.62,.79,'v'+Math.floor(detail()*12),0xffffff,.67);
        }
      }
      if(rand()<.46){
        // Vending machine, door and display panel.
        const xx=x+(int(2)?1:-1)*5.24;
        near.box(xx,1.11,35.55,1.39,1.95,.97,0x384764);
        near.front(xx,1.44,36.05,1.22,.95,'s'+int(8),0xffffff,2.24);
        near.front(xx,.4,36.05,1.08,.21,'flat',0x111222);
        near.front(xx,.77,36.05,1.09,.27,'b'+int(28),0xffffff,1.27);
      }
      if(rand()<.42&&!canopy){
        // Short lantern strings outside night-market restaurants.
        for(let k=-2;k<=2;k++) {
          const xx=x+2.85*k;
          near.box(xx,2.83,35.79,.43,.62,.4,0xf34a35);
          near.front(xx,2.87,36.01,.35,.49,'flat',0xfe7152);
          near.front(xx,2.48,36.01,.33,.08,'flat',0x151729);
          glow.front(xx,2.83,36.03,1.7,1.7,'spot',0xff6134,.85);
        }
      }
    }
    for(let i=-4;i<=4;i++)near.deck(i*8.5,.139,37.06,8.5,3.88,'pave',0xffffff,.62);
    far.front(0,.073,39.01,77.95,.14,'flat',0x747688);
    near.deck(0,.145,38.86,77.98,.27,'flat',0x737184);
    for(let i of [-1,1]){
      near.front(i*18,.084,39.02,28,.04,'flat',streetColor,1.22);
      // Stagger planting so there are some open views across shop entrances.
      const x=i*(9+int(15)),z=37.84,palm=district===0, ht=palm?6.6+rand()*1.76:4.8+rand()*1.73;
      const tree=palm?'tree1':'tree0';
      const color=palm?0xddffff:district===1?pick([0x4bba97,0x53a67d,0xf16399]):pick([0xff5a96,0xf087ac,0xea497b]);
      near.box(x,.31,z,1.28,.34,1.2,0x303448);
      const trunk=ht*(palm?.91:.62);
      near.box(x,trunk*.5,z,.26,trunk,.25,0x453744);
      near.front(x-.108,trunk*.5,z+.14,.043,trunk*.91,'flat',0x8a7272);
      near.front(x,ht*.78,z,5.9,5.55,tree,color,.37,1.36);
      near.side(x,ht*.78,z,5.94,5.61,tree,color,.39,1.26);
      near.quad([x-2.3,ht*.78-2.32,z+1.65],[x+2.3,ht*.78-2.32,z-1.65],
        [x+2.3,ht*.78+2.49,z-1.65],[x-2.3,ht*.78+2.49,z+1.65],tree,color,.45,1.1,true);
      glow.deck(x,.16,z,3.8,2.2,'spot',streetColor,.21);
      const px=i*30.8;
      near.box(px,.52,38.5,11.5,.078,.08,0x8890a1);
      for(let k=-2;k<=2;k++){
        const xx=px+k*2.79;
        near.box(xx,.45,38.5,.085,.66,.09,0x454e61);
        near.front(xx,.71,38.56,.084,.083,'flat',amber);
      }
    }
    // Arched sodium lamps with LED poles.
    for(let px of [-27,0,27]){
      const pz=38.41, lamp=pick([white,white,0xffe8c5]);
      near.box(px,.71,pz,.36,1.21,.35,0x252437);
      near.box(px,3.71,pz,.142,7.12,.148,0x687088);
      near.front(px,2.8,pz+.084,.059,4.09,'flat',streetColor,1.49);
      near.side(px+.08,2.8,pz,.066,4.09,'flat',streetColor,1.49);
      near.side(px-.08,2.8,pz,.066,4.09,'flat',streetColor,1.49);
      for(const off of [-.07,.07]) near.quad([px+off,7.1,pz],[px+off,7.85,pz+1.53],
        [px+off,8.03,pz+1.53],[px+off,7.3,pz],'flat',0x8b91a1);
      near.box(px,7.92,pz+2.03,.4,.19,1.47,0x88899d);
      near.box(px,7.78,pz+2.13,.37,.087,1.21,lamp);
      glow.side(px,7.75,pz+2.12,4.76,2.59,'spot',lamp,.58);
      glow.front(px,7.75,pz+2.12,3.55,2.65,'spot',lamp,.56);
      glow.deck(px,.162,pz,8.7,3.22,'spot',lamp,.21);
    }
    // One signal at each corner. Viewed from either direction along its lane.
    const px=-37.48,pz=38.03;
    near.box(px,3.36,pz,.22,6.56,.22,0x42465a);
    near.box(px,6.56,pz+3.68,.17,.17,7.53,0x4f576c);
    near.box(px,6.19,pz+6.71,.34,.72,2.09,0x171b29);
    const green=(row+variation)%2===1;
    for(let i=-1;i<2;i++) {
      const on=green?i===1:i===-1,lamp=on?green?0x18ffc2:0xff314b:0x363244;
      const z=pz+6.71+i*.62;
      for(const side of [-1,1]) {
        near.side(px+side*.177,6.19,z,.58,.58,'disc',0x090d1b);
        near.side(px+side*.186,6.19,z,.46,.46,'disc',lamp,1.67);
        if(on) {
          glow.side(px+side*.20,6.19,z,3.73,3.73,'spot',lamp,1.42);
          glow.side(px+side*.21,6.19,z,1.2,1.2,'spot',lamp,1.68);
        }
      }
    }
    if(row%2===0){
      // A pair of sagging utility cables over the sidewalk.
      for(const dy of [0,.21]) for(let i=-4;i<4;i++){
        const xx=i*9.35,yy=9+dy+i*i*.12,yy2=9+dy+(i+1)*(i+1)*.12;
        near.quad([xx,yy,37.1],[xx+9.35,yy2,37.1],[xx+9.35,yy2+.034,37.1],[xx,yy+.034,37.1],'flat',0x111425);
      }
    }
  }
  return [far.build(solid),near.build(solid),glow.build(light)];
}

function crossing(rects,material,type) {
  const b=new Batch(rects), frame=0x3d475e;
  if(type<4){
    const edge=[0x34e0df,0x538afa,0xff5dab,0x87afff][type];
    for(let i of [-1,1]){
      b.box(i*11.56,4.34,0,.23,8.56,.23,frame);
      b.box(i*11.56,6.3,.13,.044,3.48,.03,edge);
      b.box(i*11.56,6.3,-.13,.044,3.48,.03,edge);
      b.box(0,8.43,i*.2,23.14,.18,.2,frame);
      b.box(i*4.4,7.61,i*.12,.17,2.03,.2,frame);
    }
    b.box(0,7.41,0,9.89,2.04,.41,0x25283b);
    b.box(0,8.56,0,23.1,.071,.32,edge);
    if(type===2) {
      // Festival entrance, lit lanterns and a dark tiled lintel.
      b.box(0,8.91,0,26.81,.35,1.12,0x3a2238);
      b.box(0,9.15,0,25.61,.14,.84,0x1a2139);
      for(const dir of [-1,1]){
        b.box(dir*11.63,4.38,0,.59,8.8,.61,0x862442);
        b.box(dir*11.63,.82,0,.74,1.64,.74,0x232339);
        for(let i=0;i<4;i++){
          const x=dir*(5.83+i*1.45);
          b.box(x,7.73,0,.066,1.4,.066,frame);
          b.box(x,7.14,0,.59,.89,.59,0xfa5c66);
          b.box(x,6.65,0,.46,.11,.46,0xffbd80);
          b.box(x,7.64,0,.46,.11,.46,0xffbd80);
        }
      }
    }
    if(type===0){
      for(const dir of [-1,1]){
        b.box(dir*11.68,4.88,0,.41,9.64,.51,0x21505e);
        b.box(dir*11.68,5.72,.29,.1,7.94,.055,edge);
        b.box(dir*11.68,5.72,-.29,.1,7.94,.055,edge);
        for(let k=0;k<3;k++) b.box(dir*9.21,8.92+k*.45,0,5.59-1.41*k,.17,.5,k===1?0xff9e67:edge);
      }
    }

    b.front(0,7.41,.22,9.64,1.86,'b'+(28+type),0xffffff,1.17);
    b.front(0,7.41,-.22,9.64,1.86,'b'+(28+type),0xffffff,1.17,1.17,true);
  } else {
    b.box(0,7.8,0,31,.64,4.36,0x373749);
    b.box(0,11.94,0,31,.39,4.36,frame);
    b.box(0,9.94,0,31,3.84,3.7,0x253454);
    for(let i of [-1,1]){
      b.front(0,9.93,i*1.89,30,3.54,'s3',0xadcbff,.35,.62);
      b.front(0,7.88,i*2.2,30,.073,'flat',0x7ccfff);
      for(let n=-5;n<=5;n++){
        const x=n*2.75;
        b.box(x,9.91,i*2,.19,3.98,.22,frame);
        b.quad([x,8,i*2],[x+.23,8,i*2],[x+2.99,11.84,i*2],[x+2.76,11.84,i*2],'flat',frame);
      }
      b.box(12.28*i,3.8,0,1.07,7.6,3.71,frame);
    }
  }
  return b.build(material);
}

// Keep geometry counts and draw calls bounded. Reuse the same templates but
// rotate and offset their distribution between districts.
export function createCity() {
  const root=new THREE.Group();root.name='Nightshift / streets';
  const {texture,rects}=paintAtlas();
  const params={map:texture,vertexColors:true,side:THREE.DoubleSide,toneMapped:false};
  const solid=new THREE.MeshBasicMaterial({...params,alphaTest:.45});
  const light=new THREE.MeshBasicMaterial({...params,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false});
  light.forceSinglePass=true;
  const blocks=[],crossings=[],templates=new Map(),spans=new Map(),rand=randomSource(593167);
  function span(x,z,rot,type) {
    if(!spans.has(type)) spans.set(type,crossing(rects,solid,type));
    const mesh=spans.get(type).clone();mesh.position.set(x,0,z);
    mesh.rotation.y=rot*Math.PI*.5;
    root.add(mesh);crossings.push(mesh);
  }
  for(let i=-4;i<4;i++)for(let j=-4;j<4;j++) {
    const x=100*i+50,z=100*j+50,d=i< -1?0:i>0?2:1;
    const v=((i*37+j*23+i*j*17)%4+4)%4,key=d*4+v;
    if(!templates.has(key))templates.set(key,buildBlock(d,v,rects,solid,light));
    const parts=templates.get(key).map(mesh=>mesh.clone());
    const rot=((v+2*((i+j)&1))&3)*Math.PI/2;
    for(const mesh of parts){
      mesh.position.set(x,0,z);mesh.rotation.y=rot;root.add(mesh);
    }
    blocks.push({x,z,parts});
    if(i>=-3&&j>=-3){
      if(j===-1&&i%2===0) span(x-50,z+9,0,d);
      else if((i*7+j+5)%3===0)span(x-50,z+7,0,(i+j)%2===0?4:d);
      if((i*5-j+1)%3===0)span(x-5,z-50,1,rand()<.45?4:d);
    }
  }
  // Reflective barriers follow the physical limits of the map. A separate
  // façade masks the empty strip between each pair of outer corner towers.
  const edge=new Batch(rects);
  for(let side=0;side<4;side++){
    edge.face(side);
    for(let j=-3;j<=3;j++){
      const x=j*100;
      edge.front(x,3.1,318,23,6.2,'s'+(j+3),0xb9cbfb,.57,.85);
      edge.front(x,6.44,317.97,22,.78,'flat',0x262b40);
      edge.front(x,7.81,318,16.9,2.35,'b'+((side*7+j+3)%28),0xffffff,.85,.95,true);
      edge.front(x,22.5,318.1,22,33,'f'+(j+3),0xbec5ef,.84,1,true);
      edge.box(x,.36,311.38,22,.72,.71,0x697185);
      edge.front(x,.58,311.015,22,.053,'flat',0xf6c475);
      for(let k=-5;k<=5;k++){
        const cx=x+k*1.96;
        edge.front(cx,.32,311.011,.92,.33,'flat',0x242439);
        edge.front(cx,.32,311.009,.62,.14,'flat',0xf8bc32);
        if(k%2===0){
          edge.front(cx,1.04,311.02,.11,.7,'flat',0x626678);
          edge.front(cx,1.31,311.015,.25,.21,'flat',0xff5b27,1.7);
        }
      }
    }
  }
  root.add(edge.build(solid));
  // Close the horizon at each end of the playable grid.
  const horizon=new Batch(rects);
  for(let side=0;side<4;side++){
    horizon.face(side);
    for(let i=-17;i<=17;i++){
      const x=i*24,h=26+rand()*83,w=17+rand()*6;
      horizon.front(x,h/2,406,w,h,'f'+Math.floor(rand()*8),0xffffff,.45,.63);
      horizon.front(x,h,406,w,.67,'flat',0x8dc4ff);
      horizon.front(x,h+2,406,w*.62,4,'flat',0x161e39);
      if(rand()<.58) {
        horizon.front(x,h+6,406,.58,7,'flat',0x313d5e);
        horizon.front(x,h+10,406,1.35,1.42,'flat',0xff4478);
      }
    }
  }
  const silhouette=solid.clone();
  // Keep a few dim windows readable on the horizon beyond the local fog.
  silhouette.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      '\n#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb, fogColor, .77);\n#endif\n');
  };
  root.add(horizon.build(silhouette));
  let lx=Infinity,lz=Infinity,high=false;
  function update(x,z,aerial=false) {
    if(high===aerial&&Math.abs(x-lx)+Math.abs(z-lz)<2)return;
    high=aerial;
    lx=x;lz=z;
    for(const {x:cx,z:cz,parts} of blocks){
      const dx=Math.max(0,Math.abs(cx-x)-39),dz=Math.max(0,Math.abs(cz-z)-39),d2=dx*dx+dz*dz;
      parts[0].visible=d2<249*249;
      parts[1].visible=d2<114*114;
      parts[2].visible=d2<104*104;
    }
    for(const mesh of crossings){
      const r2=(mesh.position.x-x)**2+(mesh.position.z-z)**2;
      mesh.visible=r2<187*187&&(!aerial||r2>18*18);
    }
  }
  update(-2.2,32);
  return {root,update};
}
