import {models, districts, modules, position} from './blueprint.js';

const tau = Math.PI*2;
const gold = '#ffb340';
const ice = '#bcd5ee';
const panel = '#071323';
const white = '#f8fbff';
const colors = ['#76e2db','#8ebdfa','#f69dc5'];
const areas = [districts[1],districts[0],districts[2]];
const district = x => x< -50?0:x>50?2:1;
const active = s => s.race && !s.race.finished ? s.race : null;
function clear(canvas,size) {
  const pixels = Math.ceil((canvas.clientWidth || size) * Math.min(2.4,Math.max(1.6,devicePixelRatio || 1)));
  if (canvas.width !== pixels || canvas.height !== pixels) canvas.width=canvas.height=pixels;
  const c = canvas.getContext('2d');
  c.setTransform(pixels/size,0,0,pixels/size,0,0);
  c.clearRect(0,0,size,size);
  c.lineJoin='round'; c.lineCap='round';
  return c;
}
function circle(c,x,y,r,fill,stroke,width=1) {
  c.beginPath(); c.arc(x,y,r,0,tau);
  if (fill) {c.fillStyle=fill; c.fill();}
  if (stroke) {c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function line(c,points,color,width=1) {
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function text(c,str,x,y,size,color=white,font='800',family='Arial, "PingFang SC", sans-serif',align='center') {
  c.fillStyle=color;c.font=font+' '+size+'px '+family;
  c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
}
function label(c,str,x,y,size,spacing,col=white) {
  c.save();
  c.shadowBlur=5;c.shadowColor='#000';c.shadowOffsetY=2;
  if ('letterSpacing' in c) c.letterSpacing=spacing+'px';
  text(c,str,x,y,size,col,'italic 900');
  c.restore();
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'#060d1900');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function player(c,x,y,yaw,scale=1) {
  c.save();c.translate(x,y);c.rotate(-yaw);c.scale(scale,scale);
  c.beginPath();c.moveTo(0,-15);c.lineTo(10,11);c.lineTo(0,6);c.lineTo(-10,11);c.closePath();
  c.strokeStyle='#08111e';c.lineWidth=6;c.stroke();
  c.strokeStyle=white;c.lineWidth=2;c.stroke();c.fillStyle=gold;c.fill();
  c.restore();
}
function modulePin(c,x,y,kind,scale=1) {
  const color=modules[kind][1];
  c.save();c.translate(x,y);c.scale(scale,scale);
  circle(c,0,0,13,panel,color,2);
  if (kind===0) {
    line(c,[[-6,6],[-6,-5],[6,-5],[6,6]],color,3);
  } else if (kind===1) {
    for (const y of [-3,3]) line(c,[[-6,y+2],[0,y-2],[6,y+2]],color,3);
  } else {
    line(c,[[-5,5],[0,-7],[5,5],[-5,5]],color,2.5);
    line(c,[[-7,6],[7,6]],color,2.5);
  }
  c.restore();
}
function racePin(c,x,y,col=gold,scale=1) {
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(Math.PI*.25);
  c.fillStyle=panel;c.fillRect(-11,-11,22,22);
  c.strokeStyle=col;c.lineWidth=3;c.strokeRect(-10,-10,20,20);
  c.fillStyle=col;c.fillRect(-5,-5,10,10);
  c.restore();
}
function route(c,s,big) {
  const race=active(s);
  if(!race)return;
  const points=race.points;
  const path=[];
  for (let i=big?0:race.index;i<points.length;i++) {
    const p=points[i];
    const length=p.turn==='finish'?0:17;
    const corner=[p.x-Math.sin(p.yaw)*length,p.z-Math.cos(p.yaw)*length];
    if (!path.length) {
      const prev=points[i-1];
      path.push(prev ? [prev.x-Math.sin(prev.yaw)*17,prev.z-Math.cos(prev.yaw)*17]
        : [p.x+Math.sin(p.yaw)*115,p.z+Math.cos(p.yaw)*115]);
    }
    path.push([p.x,p.z],corner);
  }
  line(c,path,'#261e20',big?12:8);
  line(c,path,gold,big?6:4);
  if(big) {
    points.forEach((p,i)=>{
      if (i===race.index) return;
      const col = i<race.index?'#778ba1':white;
      circle(c,p.x,p.z,11,panel,col,2);
      text(c,''+(i+1),p.x,p.z,14,col);
    });
  }
}
function tiles(c,s,bp,big) {
  for(const [id,kind] of Object.entries(bp.tiles||{})) {
    const {x,z}=position(+id);
    if (!big && Math.hypot(s.x-x,s.z-z)>121) continue;
    modulePin(c,x,z,kind,big?1:.73);
  }
  if (big) {
    const race=active(s);
    if (race) {
      const p = race.points[race.index];
      racePin(c,p.x,p.z);
    }
  }
}

function mini(canvas,s,bp) {
  const c=clear(canvas,256);
  const area=areas[district(s.x)];
  c.save();
  c.translate(128,111);
  c.shadowBlur=9;c.shadowColor='#010511ae';
  circle(c,0,0,105,'#030814ac','#090e18d9',3);
  c.shadowBlur=0;
  circle(c,0,0,102,'#102538d4','#d0e1f8ad',1.7);
  c.save();
  c.clip();
  c.rotate(s.yaw);c.scale(.87,.87);c.translate(-s.x,-s.z);
  const nearX=Math.round(s.x/100)*100, nearZ=Math.round(s.z/100)*100;
  const strokes=[];
  c.fillStyle='#152033';
  c.fillRect(s.x-130,s.z-130,260,260);
  for (let i=-1;i<=1;i++) {
    const x=nearX+i*100, z=nearZ+i*100;
    if (Math.abs(x)<=300) strokes.push([[x,-300],[x,300]]);
    if (Math.abs(z)<=300) strokes.push([[-300,z],[300,z]]);
  }
  for(let x=nearX-200;x<=nearX+100;x+=100) for(let z=nearZ-200;z<=nearZ+100;z+=100) {
    if (x< -300||x>=300||z< -300||z>=300) continue;
    c.beginPath();c.roundRect(x+14,z+14,72,72,12);c.fillStyle='#182b3c';c.fill();
    c.beginPath();c.roundRect(x+23,z+23,54,54,17);
    c.fillStyle=['#19737179','#22665e85','#88556960'][district(x+50)];c.fill();
  }
  for (const [color,width] of [['#09101d',19],['#a4b7ce',11],['#8196ad',7]]) {
    for (const p of strokes) line(c,p,color,width);
  }
  route(c,s,false);
  for(const car of s.traffic||[]) if (Math.abs(s.x-car.x)<120&&Math.abs(s.z-car.z)<120)
    circle(c,car.x,car.z,2.45,'#e3eeffcc','#122038',1);
  tiles(c,s,bp,false);
  c.restore();
  circle(c,0,0,101,null,'#0b101c95',4);
  circle(c,0,0,102,null,'#cad9edcb',1.5);
  const x=101*Math.sin(s.yaw),y=-101*Math.cos(s.yaw);
  circle(c,x,y,10,'#071526','#becfe5',1.3);
  text(c,'N',x,y,12,white,'900');
  const race=active(s);
  if (race) {
    const p=race.points[race.index];
    const dx=p.x-s.x,dz=p.z-s.z,angle=Math.atan2(dz,dx)+s.yaw;
    const r=Math.min(89,Math.hypot(dx,dz)*.87);
    racePin(c,Math.cos(angle)*r,Math.sin(angle)*r,gold,.82);
  }
  player(c,0,0,0,1.03);
  c.restore();
  label(c,area[1]+'  /  '+area[0],128,237,15,1.54);
}

function speedometer(canvas,s,bp) {
  const c=clear(canvas,280);
  const speed=Math.min(999,Math.round(Math.abs(s.speed)*3.6));
  const rpm=Math.max(.1,Math.min(1,s.rpm||0));
  const gear=s.gear<0?'R':String(s.gear||1);
  c.save();
  c.translate(140,137);
  const g=c.createRadialGradient(0,0,20,0,0,139);
  g.addColorStop(0,'#07101aab');g.addColorStop(.73,'#07101ac2');g.addColorStop(1,'#05081200');
  circle(c,0,0,138,g);
  const start=2.58, span=4.29;
  for(let i=0;i<72;i++) {
    const f=i/71;
    const col=f>.838?'#ff5361':gold;
    c.save();c.rotate(start+span*f);
    c.fillStyle=f<=rpm?col:col+'53';
    c.fillRect(114,-2.48,10,4.96);
    c.restore();
  }
  for(let i=0;i<=45;i++) {
    c.save();
    const a=start+span*i/45;
    c.rotate(a);
    c.fillStyle=i>37?'#fa465d':'#e1edf8c0';
    c.fillRect(i%5===0?102:107,-.72,i%5===0?8:3,1.44);
    c.restore();
    if (i%5===0) text(c,String(i/5),Math.cos(a)*92,Math.sin(a)*92,11,i>37?'#ff626b':ice,'italic 800');
  }
  c.save();c.rotate(start+span*rpm);
  c.shadowColor=white;c.shadowBlur=5;
  c.fillStyle=white;c.fillRect(98,-2,33,4);c.restore();
  const num=String(speed).padStart(3,'0');
  for(let i=0;i<3;i++) {
    const dim=i===0&&speed<100||i===1&&speed<10;
    c.shadowBlur=7;c.shadowColor='#050711cc';c.shadowOffsetY=3;
    text(c,num[i],(i-1)*51-2,4,80,dim?'#8491a455':white,'italic 1000','"Arial Black", Arial, sans-serif');
  }
  c.shadowBlur=0;c.shadowOffsetY=0;
  label(c,'KM/H',-26,62,16,1.5,'#e0e5ef');
  c.transform(1,0,-.22,1,0,0);
  c.fillStyle=rpm>.83?'#ff5c57':gold;c.fillRect(31,46,39,30);
  text(c,gear,50,62,24,'#151322','1000');
  c.restore();
  label(c,models[bp.selected][0],140,257,16,3.1);
}

function overview(canvas,s,bp) {
  const c=clear(canvas,768);
  c.fillStyle='#071322f5';c.fillRect(0,0,768,768);
  c.save();
  c.translate(384,382);
  for (let i=0;i<3;i++) {
    const x=(i-1)*218,col=colors[i],a=areas[i];
    glow(c,x,-270,275,col+'1f');
    text(c,a[0],x,-342,26,col);
    line(c,[[x-55,-321],[x+55,-321]],col+'70',3);
  }
  for(let j=0;j<2;j++) {
    c.save();c.rotate(j*Math.PI/2);
    for(let i=-350;i<=350;i+=25) {
      line(c,[[i,-350],[i,350]],'#b3dcea0b',1);
    }
    c.restore();
  }
  for(let x=-300;x<300;x+=100) for(let z=-300;z<300;z+=100) {
    const col=colors[district(x+50)];
    c.beginPath();c.roundRect(x+13,z+13,74,74,10);c.fillStyle=col+'22';c.fill();
    c.strokeStyle=col+'36';c.lineWidth=1;c.stroke();
    c.fillStyle=col+'16';
    const a=(x/100+z/100)%2===0;
    c.fillRect(x+20,z+20,a?60:26,a?26:60);
    c.fillRect(x+(a?20:54),z+(a?54:20),26,26);
    c.fillRect(x+54,z+54,26,26);
  }
  for(let i=-300;i<=300;i+=100) {
    const col='#677c95';
    line(c,[[i,-300],[i,300]],col,10);
    line(c,[[-300,i],[300,i]],col,10);
  }
  route(c,s,true);
  for (const t of s.traffic||[]) circle(c,t.x,t.z,2.35,'#bfd5f8a0');
  tiles(c,s,bp,true);
  glow(c,s.x,s.z,32,'#ffc359bd');
  player(c,s.x,s.z,s.yaw,1.24);
  circle(c,339,-342,19,panel,ice,1.5);
  text(c,'N',339,-342,20,ice);
  c.restore();
  line(c,[[28,709],[740,709]],'#d1deef4a',1.5);
  const entries=[['当前车辆',gold],...modules];
  if(active(s))entries.push(['检查点',gold]);
  const gap=744/entries.length;
  entries.forEach(([str,col],i)=>{
    const x=12+gap*(i+.5),y=737;
    const pin=x-str.length*10-8;
    if(i===0)player(c,pin,y,0,.84);
    else if(i<=3)modulePin(c,pin,y,i-1,.96);
    else racePin(c,pin,y,col,.8);
    text(c,str,x+16,y,22,col);
  });
}
export function createHUD(mapCanvas,speedCanvas) {
  return {
    draw(state,blueprint) {
      mini(mapCanvas,state,blueprint);
      speedometer(speedCanvas,state,blueprint);
    },
    big:overview
  };
}
