// Interior is composed over a live first-person camera. Static trim is rasterised once per resize.
export function createCockpit(canvas) {
  const ctx = canvas.getContext('2d');
  const panel = document.createElement('canvas');
  const wheel = document.createElement('canvas');
  const paths = new Map();
  let c, width=0, height=0, previous='', sx=1, sy=1, offset=0;
  function line(x,y,u,v,...stops) {
    const paint = c.createLinearGradient(x,y,u,v);
    stops.forEach((color,i)=>paint.addColorStop(i/(stops.length-1),color));
    return paint;
  }
  const satin = (y,dy) => line(0,y,0,y+dy,'#667184','#4b475b','#141722','#0a0d18','#202330');
  function shape(s,fill,stroke,thick=1) {
    if (!paths.has(s)) paths.set(s,new Path2D(s));
    const path=paths.get(s);
    if (fill) {c.fillStyle=fill;c.fill(path);}
    if (stroke) {c.strokeStyle=stroke;c.lineWidth=thick;c.stroke(path);}
    return path;
  }
  const trace = (s,color,w) => shape(s,null,color,w);
  function rect(x,y,w,h,r,color) {
    c.fillStyle=color; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  }
  function circle(x,y,r,color,edge,weight=1) {
    c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
    if (color) { c.fillStyle=color; c.fill(); }
    if (edge) {c.strokeStyle=edge; c.lineWidth=weight; c.stroke();}
  }
  function type(str,x,y,size,col='#eaf9ff',weight='700') {
    c.font=weight+' '+size+'px Arial, sans-serif';
    c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=col; c.fillText(str,x,y);
  }
  function halo(col,blur) { c.shadowColor=col;c.shadowBlur=blur*sx; }
  function mirror(s, x, y, w, h) {
    c.save();
    c.clip(shape(s));
    c.clearRect(x,y,w,h);
    c.fillStyle=line(x,y,x+w,y+h,'#90dfff16','#03091915','#1527394a')
    c.fillRect(x,y,w,h);
    c.restore();
  }
  function cabin(color,model) {
    // Hood and screen vents
    shape('M0 504 Q255 384 525 487 H933 Q1020 416 1201 465 L1600 695 V930 H0Z',color);
    shape('M0 504 Q255 384 525 487 H933 Q1020 416 1201 465 L1600 695 V930 H0Z',line(0,446,0,514,'#110f2380','#0907155a','#443b4ba4','#080d1cdd'));
    trace('M134 463 Q306 413 518 487 M948 481 Q1043 422 1164 465','#fff5e593',3);
    trace('M227 477 Q387 429 508 489 M986 484 Q1083 449 1135 472','#100c1ad9',4);
    shape('M0 479 L312 521 H456 L0 422Z M956 487 L603 508 L925 508Z','#070b14');
    // Ceiling liner, A pillars, and a narrow coloured trim line
    shape('M0 0 H1600 V174 Q1278 178 1098 268 Q824 145 0 169Z',line(670,0,701,259,'#04070d','#090b14','#141624','#080b14'));
    trace('M1160 300 Q854 132 0 161','#060710b2',12);
    trace('M1080 253 Q760 127 0 167','#454d6e55',2);
    shape('M0 97 Q12 268 102 470 L0 497Z',line(20,320,71,299,'#080b13','#111627','#292b38','#101322'));
    shape('M956 511 Q1016 250 1184 168 L1573 -5 H1600 V272 Q1412 286 1163 370 Q1094 395 1018 535Z',line(1171,180,1244,352,'#080c16','#242639','#101424','#090d18','#1e2330'));
    trace('M970 499 Q1041 238 1212 157 L1573 -5','#4e53674d',8);
    trace('M1108 389 Q1320 305 1600 276','#b8c9f564',3);
    trace('M1101 247 Q1323 105 1600 6',color+'87',7);
    trace('M1117 239 Q1355 92 1599 4','#fff4e81f',2);
    // Rear-view mirror, then the wing mirror beyond the pillar
    shape('M252 154 L256 241 H296 L299 156Z','#0a0d15');
    shape('M85 200 Q99 188 402 193 Q445 194 450 217 L447 275 Q445 298 424 302 L107 299 Q75 296 74 275 L72 219 Q72 205 85 200',satin(194,49),'#070912',6);
    mirror('M97 208 Q280 197 409 208 Q430 209 430 226 V272 Q430 286 412 286 L111 284 Q91 283 91 266 V220 Q91 208 97 208',89,202,345,88);
    circle(410,294,2,'#57e9b8');
    shape('M1211 578 Q1194 500 1228 479 Q1170 443 1208 412 Q1274 361 1464 407 Q1522 440 1483 479 Q1403 505 1257 496 Q1230 508 1252 596Z',satin(375,141),'#111522',6);
    shape('M1208 448 Q1191 414 1254 395 Q1363 375 1469 413 Q1344 385 1208 448',line(1211,413,1451,421,'#251a26',color,'#664047','#130e16','#e3dadb'));
    mirror('M1244 448 Q1261 399 1446 413 Q1497 419 1474 471 Q1385 486 1255 476 Q1235 475 1244 448',1232,404,250,76);
    shape('M1030 465 L1600 705 V913 H1196Z',line(1200,523,1113,675,'#0e1120','#343040','#191b27','#02040c'));
    trace('M1071 508 L1600 731',color+'8a',27);
    trace('M1066 501 L1600 725','#ffecd45e',2);
    // Dash moulding and stitching
    shape('M0 501 Q328 484 979 499 L1519 905 H0Z',line(0,492,0,857,'#222333','#121420','#080910','#0e1019','#03050a'));
    shape('M0 553 Q361 541 1008 553 L1259 751 H0Z',line(0,537,0,648,'#33313d','#1f1d2b','#070a13','#0c0d16'));
    trace('M0 558 Q410 538 1014 555 L1443 896',line(0,0,1150,0,'#e3a17d44','#474155','#191c29','#222534'),5);
    c.setLineDash([4,5]);
    trace('M0 565 Q410 547 1014 563 L1443 904','#8f798c6d',1.5);
    c.setLineDash([]);
    trace('M0 644 L555 626 M1040 579 L1481 909',color+'81',5);
    rect(227,633,315,76,16,satin(626,74));
    rect(231,637,307,67,13,'#060811');
    for(let j=0;j<6;j++) rect(239,644+j*10,290,3,1,'#191c28');
    rect(316,657,63,9,2,satin(657,10));
    for(let j=0;j<9;j++) {
      rect(280+j*29,735,26,45,3,satin(735,37));
      rect(286+j*29,749,14,3,1,j===2 ? color : '#a7f4ff');
    }
    type(['V8  •  TT','GT  •  L6','V8  •  NA'][model] || 'SPORT',335,608,14,'#8c929f','italic 800');
    shape('M426 844 L483 624 Q501 510 800 507 Q1102 511 1124 630 L1185 872Z',line(0,508,0,609,'#353340','#181725','#0d101b','#02040b'));
    shape('M494 813 L533 649 Q570 548 800 544 Q1040 553 1064 652 L1098 817Z','#03050d','#1a202e',6);
    rect(550,727,500,89,14,'#10131c');
    for(let i=0;i<3;i++) dial(i);
  }

  function dial(i) {
    const x = 800+(i-1)*121, y = i===1?654:662, r=i===1?72:49;
    circle(x,y,r+6,'#060811',satin(y-r,y+r),3);
    circle(x,y,r,line(0,y-r,0,y+r,'#2a3446','#0b101c','#070913'),'#3b3a49',2);
    const count=i===1?10:6;
    for(let j=0;j<=count*4;j++) {
      const a=2.38+j/(count*4)*4.66, long=j%4===0;
      const color=j>count*3.18?'#ff6b4f':long?'#ecfaff':'#667f99';
      c.save(); c.translate(x,y); c.rotate(a); rect(r-(long?12:7),long?-2:-1,long?9:5,long?4:2,1,color); c.restore();
      if(long) type(i===1?j/4:(i===0?j/4*50:j/4*20+20),x+Math.cos(a)*(r-22),y+Math.sin(a)*(r-22),i===1?10:8,color);
    }
    type(['KM/H','× 1000','°C'][i],x,y+r*.51,9,'#91a8bb');
  }
  function needle(x,y,r,t) {
    c.save();
    c.translate(x,y);c.rotate(2.38 + clamp01(t)*4.66);
    if (r<72) c.scale(.73,.73);
    halo('#ff572e',7);
    shape('M-11 -2 L0 -3 L50 -1 L50 1 L0 3 L-11 2Z',r===72?'#ff9b58':'#ff7055');
    halo('#000',0);
    circle(0,0,6,'#252b35','#585764',1);
    c.restore();
  }
  const clamp01 = t => Math.max(0,Math.min(1,t));
  function steering(color) {
    const ring = c.createRadialGradient(0,0,197,0,0,254);
    ['#080912','#222637','#0f111a','#100f19','#262938','#0a0c15'].forEach((s,i)=>ring.addColorStop(i/5,s));
    circle(0,0,228,null,ring,56);
    circle(0,0,250,null,line(0,-249,0,0,'#f2c4d336','#47455312','#100e1b4a'),4);
    c.setLineDash([4,4]);circle(0,0,206,null,'#b4c6dc48',2);c.setLineDash([]);
    shape('M-10 -257 L10 -257 L8 -198 L-8 -198Z',color);
    for (let dir of [-1,1]) {
      c.save();c.scale(dir,1);
      shape('M78 -26 L218 -68 L216 -1 L78 62Z',satin(-64,125),'#181c2b',4);
      shape('M85 -12 L202 -38 L198 -6 L75 30Z','#0e111c');
      rect(121,-19,42,13,3,satin(-19,14));
      rect(131,-16,19,2,1,'#beeef5');
      shape('M9 34 L66 63 L87 213 L26 224Z',satin(52,176));
      c.restore();
    }
    circle(0,0,107,satin(-104,188),'#03050c',8);
    circle(0,0,92,line(0,-90,0,91,'#242535','#121420','#0b0d15'),'#2e3340',1.5);
    shape('M-44 -19 H-22 L0 5 L22 -19 H44 L0 24Z',line(0,-20,0,26,'#f0f3f5','#667684','#bfbccc'));
  }

  // Articulated gloves pivot with the rim. Their forearms angle out beyond the frame.
  function glove(dir,theta,color) {
    c.save();
    c.translate(800,811);
    c.rotate(theta);
    c.scale(dir,1); c.translate(196,-112);
    c.rotate(-dir*theta*.72);
    shape('M-40 18 Q-16 -14 34 -15 Q64 13 71 59 L248 385 H64 L-8 118Z',line(-22,4,87,-54,'#111725','#262e40','#10111a','#332e3d','#0b0d18'),'#050811',5);
    shape('M-13 8 Q28 -39 62 37 L88 103 Q45 68 -12 118 L-27 78Z',satin(12,66));
    shape('M-9 105 Q28 70 84 87 L157 245 Q92 206 42 264Z',line(0,131,101,86,'#191d28','#080e18','#1e1d28','#33333b','#131521'));
    trace('M-13 113 Q18 81 81 94 M34 237 Q93 176 142 211',color,11);
    trace('M6 112 L41 221 M79 102 L123 195','#737b8e',3);
    c.setLineDash([7,6]);trace('M20 121 L50 209','#9ca0a474',2);c.setLineDash([]);
    shape('M50 156 L66 123 L99 141 L72 137Z','#b8b2a7');
    shape('M-27 56 Q-51 22 -50 -5 L-49 -33 Q-51 -47 -36 -46 L-20 -32 L-2 -61 Q8 -78 27 -68 Q44 -67 49 -46 Q67 -26 52 5 L42 30Z',
      line(-43,-44,33,54,'#222a39','#090b15','#2c3442','#050a10'),'#090c17',4);
    shape('M-32 30 Q-33 -23 -16 -27 L17 -48 Q41 -53 52 -17 L32 17Z',line(-15,-29,18,10,'#8c97a8','#435061','#171d2a'));
    shape('M-47 15 Q-63 -31 -46 -44 Q-29 -47 -24 -12 L-28 11Z',line(-54,-12,-24,-24,'#151925','#566274','#161b2a'));
    trace('M-31 29 Q-43 5 -30 -23 M-25 -28 Q-8 -62 19 -60','#9facb9',3);
    trace('M-27 -1 Q-15 -40 22 -45','#dee9fa6c',4);
    trace('M-32 45 Q6 4 42 20','#151523',12);
    trace('M-32 45 Q6 4 42 20',color,5);
    halo('#38e8ff',8);
    trace('M-21 84 C-15 61 27 31 63 56 M-44 21 L-52 -8','#57edff',5);
    halo('#000',0);
    c.restore();
  }
  function draw(state,config = {}) {
    const dpr = Math.min(globalThis.devicePixelRatio || 1,1.6);
    const w = Math.round(canvas.clientWidth*dpr), h = Math.round(canvas.clientHeight*dpr);
    if (w<4 || h<4) return;
    const paint = config.color || '#ff6128';
    const key = paint+'_'+config.model;
    if (w!==width || h!==height || previous!==key) {
      previous=key;
      canvas.width=panel.width=width=w;
      canvas.height=panel.height=height=h;
      sy=h/900;
      sx=Math.max(w/1600,sy*.57);
      offset=(w-sx*1600)/2;
      c=panel.getContext('2d');
      c.setTransform(sx,0,0,sy,offset,0);
      cabin(paint,config.model || 0);
      wheel.width=wheel.height=Math.ceil(530*Math.max(sx,sy));
      c=wheel.getContext('2d');
      c.setTransform(wheel.width/530,0,0,wheel.width/530,wheel.width/2,wheel.height/2);
      steering(paint);
    }
    c=ctx;
    c.setTransform(1,0,0,1,0,0);
    c.clearRect(0,0,w,h);
    c.drawImage(panel,0,0);
    c.setTransform(sx,0,0,sy,offset,0);
    const rpm = state.rpm || .12;
    const speed = Math.abs(state.speed||0)*3.6;
    needle(679,662,49,speed/300);
    needle(800,654,72,rpm*.91);
    needle(921,662,49,.49+.17*rpm);
    const theta = (state.steer||0)*.54;
    for (const side of [-1,1]) {
      const x = 800+side*172;
      rect(x-13,680,26,121,8,satin(680,142));
      type(side<0?'−':'+',x,694,16);
    }
    c.save();
    c.translate(800,811);
    c.rotate(theta);
    c.drawImage(wheel,-265,-265,530,530);
    c.restore();
    for (const side of [-1,1]) glove(side,theta,paint);
  }
  return {draw};
}
