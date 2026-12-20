import * as THREE from '../lib/three.module.js';

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const approach = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
const spawns = [0, -200, 200];

export function stats({model = 0, wheels = 0, wing = 0, kit = 0} = {}) {
  const top = [316, 276, 298][model] + [0, 4, -3][wheels] + [0, -8, 4][wing] + [0, 5, 9][kit];
  const accel = [31, 39, 35][model] - [0, 2, 1][wheels] - [0, 1, 2][kit] + [0, 0, 1][wing];
  const grip = [84, 88, 77][model] + [0, 2, 5][wheels] + [0, 4, -4][wing] + [0, 1, 3][kit];
  return {top, accel: accel / 10, grip};
}

// Each turn marker sits just before its junction. The new marker is visible as the driver turns.
function sprint(spawn) {
  const x = spawns[spawn], side = x === 200 ? -1 : 1;
  const nodes = [[x,32],[x,-100],[x + 200*side,-100],[x + 200*side,100],
    [x + 100*side,100],[x + 100*side,200],[x,200],[x,0]];
  const points = nodes.slice(1).map(([x,z],i) => {
    const a = Math.sign(x - nodes[i][0]), b = Math.sign(z - nodes[i][1]);
    const next = nodes[i+2];
    const cross = next && a*(next[1]-z) - b*(next[0]-x);
    return {x: x - (next ? a * 17 : 0), z: z - (next ? b * 17 : 0), yaw: Math.atan2(-a, -b),
      turn: next ? (cross > 0 ? 'right' : 'left') : 'finish'};
  });
  return {points, index:0, started:false, elapsed:0, finished:false};
}

export function createDrive() {
  const root = new THREE.Group();
  const flow = traffic(root), gate = checkpoint(root);
  const state = {traffic: flow.cars};
  const audio = engineSound();
  let model, spec, hand, throttle, time, soundDelay, driftHold, velocityYaw, yawRate, impactCooldown;
  function reset(config = {}, spawn = 0, race = false) {
    model = config.model || 0;
    spec = stats(config);
    Object.assign(state, {
      x: spawns[spawn] - 2.4, z: 32, speed:0, yaw:0, steer:0, braking:false, slip:0,
      drift:0, score:0, gear:1, rpm:0.12, hit:0, race:race ? sprint(spawn) : null
    });
    hand = throttle = time = soundDelay = driftHold = velocityYaw = yawRate = impactCooldown = 0;
    flow.move(time);
    flow.display(state);
    gate.show(state.race);
  }

  function hit(force) {
    if (force < 1 || impactCooldown > 0) return;
    state.hit = clamp(force / 22, 0.12, 1);
    impactCooldown = 0.35;
    audio.hit(state.hit);
  }

  function step(dt, input) {
    const s = state;
    const gas = +input.gas || 0, brake = +input.brake || 0;
    const steer = (+input.right || 0) - (+input.left || 0);
    const speed = Math.abs(s.speed);
    const vmax = spec.top / 3.6;
    const grip = spec.grip / 86;
    const backwards = s.speed < 0;
    const reverse = brake && !gas && s.speed <= 0;
    const pedal = reverse ? brake : gas;
    const racing = s.race && !s.race.finished;
    time += dt;
    if (racing) {
      if (gas || brake) s.race.started = true;
      if (s.race.started) s.race.elapsed += dt;
    }
    soundDelay = Math.max(0, soundDelay - dt);
    impactCooldown -= dt;
    s.hit *= Math.exp(-6 * dt);
    throttle = approach(throttle, pedal, 9, dt);
    s.steer = approach(s.steer, steer, steer === 0 ? 12 : 7.5, dt);
    hand = approach(hand, input.drift && speed > 4 ? 1 : 0, 8, dt);
    s.braking = !!(brake || input.drift || (backwards && gas));
    if ((gas && backwards) || (brake && !backwards && !reverse)) {
      s.speed = Math.sign(s.speed) * Math.max(0, speed - dt * (15.8 * grip + hand * 4 + speed * 0.13));
    } else if (pedal) {
      const torque = reverse ? 6.4 : (29.0 / spec.accel) * (1 - Math.pow(speed / vmax, 2));
      const drag = hand * (3.6 + speed * 0.19) + s.steer ** 2 * speed * 0.105;
      const v = Math.max(0, speed + dt * (torque - drag));
      s.speed = reverse ? -Math.min(v, 12) : Math.min(v, vmax);
    } else {
      const drag = 1.35 + speed * 0.048 + hand * 9 + s.steer ** 2 * speed * 0.12;
      s.speed = Math.sign(s.speed) * Math.max(0, speed - drag * dt);
    }

    // Steering is progressive with speed. The rear axle lags the nose under handbrake.
    const rate = Math.min(speed / 5.35, 1.78 * Math.sqrt(grip) / (1 + speed * 0.021)) + hand * 0.8;
    yawRate = approach(yawRate, -s.steer * rate * Math.sign(s.speed), 17, dt);
    s.yaw += yawRate * dt;
    velocityYaw = approach(velocityYaw, s.yaw, (11.5 - hand * 8.6) * grip, dt);
    s.slip = s.yaw - velocityYaw;
    s.x -= Math.sin(velocityYaw) * s.speed * dt;
    s.z -= Math.cos(velocityYaw) * s.speed * dt;

    // Two collision probes follow the axles. Slide along a kerb and let the front turn away.
    const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    let nx = 0, nz = 0;
    for (const end of [-1.24, 1.24]) {
      const px = s.x - end * sin, pz = s.z - end * cos;
      const dx = px - Math.round(px / 100) * 100, dz = pz - Math.round(pz / 100) * 100;
      let pushX = clamp(px, -309.95, 309.95) - px, pushZ = clamp(pz, -309.95, 309.95) - pz;
      if (Math.abs(dx) > 9.95 && Math.abs(dz) > 9.95) {
        if (Math.abs(dx) < Math.abs(dz)) pushX = Math.sign(dx) * 9.95 - dx;
        else pushZ = Math.sign(dz) * 9.95 - dz;
      }
      s.x += pushX; s.z += pushZ;
      if (pushX) nx = Math.sign(pushX);
      if (pushZ) nz = Math.sign(pushZ);
    }
    if (nx || nz) {
      const normal = nx * sin + nz * cos;
      const strike = normal * s.speed;
      if (strike > 0) {
        if (impactCooldown <= 0 && strike > 2) s.speed *= 1 - 0.68 * Math.min(1, Math.abs(normal));
        hit(strike);
        const deflect = nz * sin - nx * cos;
        const sign = (Math.abs(deflect) > 0.05 ? Math.sign(deflect * s.speed) : steer > 0 ? -1 : 1);
        const align = sign * Math.min(Math.abs(normal), 2.15 * dt);
        s.yaw += align;
        velocityYaw += align;
        s.speed *= Math.exp(-dt * 1.4);
      }
    }

    flow.move(time);
    for (const npc of flow.cars) {
      if (Math.abs(npc.x - s.x) > 5 || Math.abs(npc.z - s.z) > 5) continue;
      // Closest of four capsule pairs, so a low-speed glancing hit needn't block the lane.
      let d2 = 1.91 ** 2, ax = 0, az = 0;
      for (const front of [-1.12, 1.12]) for (const axle of [-1.1,1.1]) {
        const dx = s.x - front * sin - npc.x - axle * npc.dx;
        const dz = s.z - front * cos - npc.z - axle * npc.dz;
        const d = dx*dx + dz*dz;
        if (d < d2) { ax = dx; az = dz; d2 = d; }
      }
      if (!ax && !az) continue;
      const d = Math.sqrt(d2);
      const closing = ((sin * s.speed + npc.dx * 10)*ax + (cos * s.speed + npc.dz * 10)*az) / d;
      if (closing > 1 && impactCooldown <= 0) {
        hit(closing);
        s.speed *= clamp(1 - closing / (speed + 6), 0.28, 0.94);
      }
      const depth = (1.91 - d) / d;
      s.x += ax * depth;
      s.z += az * depth;
    }

    if (hand > 0.25 && Math.abs(s.slip) > 0.11 && speed > 5) {
      s.drift += dt * 13 * speed * Math.abs(s.slip);
      driftHold = 0.85;
    } else if (s.drift > 0 && (driftHold -= dt) <= 0) {
      s.score += Math.round(s.drift);
      s.drift = 0;
    }

    const shift = [0, 0.21, 0.36, 0.51, 0.67, 0.84, 1.04];
    const pct = Math.abs(s.speed) / vmax;
    const gear = s.speed < -0.05 ? -1 : Math.max(1, s.gear);
    let next = gear;
    if (gear > 0) {
      if (pct > shift[gear] && gear < 6) next++;
      if (pct < shift[gear - 1] - 0.025 && gear > 1) next--;
    }
    if (next > s.gear && s.gear > 0) soundDelay = 0.09;
    s.gear = next;
    const revs = next < 0 ? Math.abs(s.speed) / 14 : pct / shift[next];
    s.rpm = approach(s.rpm, clamp(0.12 + revs * 0.81 + hand * 0.12 + throttle * 0.07, 0.12, 1), 17, dt);
    if (racing) {
      const race = s.race, p = race.points[race.index];
      const across = (s.x-p.x)*Math.cos(p.yaw) - (s.z-p.z)*Math.sin(p.yaw);
      const depth = (s.x-p.x)*Math.sin(p.yaw) + (s.z-p.z)*Math.cos(p.yaw);
      if (Math.abs(across) < 11.5 && Math.abs(depth) < 2.2) {
        race.finished = ++race.index === race.points.length;
        gate.show(race);
        audio.chime(race.finished);
      }
    }
  }
  function update(dt, input = {}) {
    dt = clamp(dt, 0, .15);
    const n = Math.ceil(dt * 100);
    for (let i = 0; i < n; i++) step(dt / n, input);
    flow.display(state);
    audio.update(state, model, soundDelay > 0 ? 0 : throttle, hand);
  }
  reset();
  return {root, state, reset, update, changeCar(config){ model=config.model; spec=stats(config); }, setAudio:audio.enable, pause:audio.pause};
}

// Draw the entire traffic fleet in 3 passes per body style, including contact shadows.
// Paint is an instance tint, glass, wheels, lamps and chrome retain their own colours.
function vehicle(root, van, capacity) {
  const solids = [], colour = [], glow = [];
  const body = van ? 1.74 : 1.44;
  const nose = van ? -1.04 : -.82;
  const tail = van ? 1.85 : 1.21;
  const span = van ? 2.32 : 2.18;
  // Build a continuous body from transverse sections [z, half width, belt line, crown].
  const shell = [
    [-span,.74,.72,.8],[-span+.16,.87,.78,.88],[-1.4,.935,.85,.94],
    [nose,.932,.9,.97],[.4,.925,.93,.98],[1.39,.94,.96,1.016],
    [span-.18,.91,.923,.98],[span,.81,.85,.941]
  ];
  const point = (x,y,z) => [x,y,z];
  function triangle(out, c, a,b,d) {out.push([a,c],[b,c],[d,c]);}
  function quad(out,c,a,b,d,e) {triangle(out,c,a,b,d); triangle(out,c,a,d,e);}
  function box(out, c, x, y, z, w, h, l) {
    const a = x-w/2, b = x+w/2, u = y-h/2, v = y+h/2, q = z-l/2, r = z+l/2;
    quad(out,c,[a,u,q],[b,u,q],[b,v,q],[a,v,q]);
    quad(out,c,[a,u,r],[a,v,r],[b,v,r],[b,u,r]);
    quad(out,c,[a,u,q],[a,v,q],[a,v,r],[a,u,r]);
    quad(out,c,[b,u,q],[b,u,r],[b,v,r],[b,v,q]);
    quad(out,c,[a,v,q],[b,v,q],[b,v,r],[a,v,r]);
    quad(out,c,[a,u,q],[a,u,r],[b,u,r],[b,u,q]);
  }
  function loft(out, c, rows) {
    for (let i=0; i<rows.length-1; i++) {
      const row = rows[i], next = rows[i+1];
      for (let k=0; k<row.length-1; k++) quad(out,c,row[k],row[k+1],next[k+1],next[k]);
    }
  }
  const sides = shell.map(([z,w,h,t]) => [
    [-w+.06,.22,z], [-w,.37,z], [-w,.57,z], [-w+.022,h,z],[-w+.132,t,z],
    [0,t+.024,z], [w-.132,t,z],[w-.022,h,z],[w,.57,z],[w,.37,z],[w-.06,.22,z]
  ]);
  loft(colour,0xffffff,sides);
  for (const end of [sides[0],sides.at(-1)]) {
    for(let i=0;i<end.length-1;i++) triangle(colour,0xffffff, [0,.5,end[0][2]],end[i],end[i+1]);
  }
  const roofZ1 = nose+.64, roofZ2 = tail - (van ? .17 : .52);
  const roof = [
    [nose-.07,.86,.88], [nose+.2,.8,1.12], [roofZ1,.725,body-.052],
    [roofZ1+.14,.701,body], [roofZ2-.12,.696,body], [roofZ2,.72,body-.05], [tail+.13,.83,.936]
  ].map(([z,w,h])=>[[-.874,.87,z],[-w,h-.046,z],[-w+.09,h,z],[w-.09,h,z],[w,h-.046,z],[.874,.87,z]]);
  loft(solids,0x172c42,roof);
  loft(colour,0xffffff,roof.slice(2,6).map(r=>r.slice(1,5).map(([x,y,z])=>[x,y+.008,z])));
  box(solids,0x121922,0,.26,0,1.79,.18,2*span-.03);
  box(solids,0x151e29,0,.526,-span-.012,1.22,.35,.035);
  box(solids,0x090f13,0,.347,-span-.025,1.55,.155,.03);
  box(solids,0x10151a,0,.316,span+.002,1.45,.146,.036);
  box(glow,0xbad9db,0,.59,span+.02,.44,.135,.032);
  box(glow,0xfec05a,0,.456,-span-.035,.42,.13,.029);
  box(glow,0x13161a,0,.598,span+.039,.31,.048,.008);
  for (let i=0;i<4;i++) box(solids,0x536477,0,.56+i*.04,-span-.033,.72,.009,.027);
  for(const dir of [-1,1]) {
    const line = (y1,z1,w1,y2,z2,w2,thick,c,target) =>
      quad(target,c,[dir*w1,y1,z1],[dir*w2,y2,z2],[dir*w2,y2,z2+thick],[dir*w1,y1,z1+thick]);
    line(.88,nose-.085,.888,body-.05,roofZ1-.043,.742,.084,0xffffff,colour);
    line(.89,tail-.145,.879,body-.045,roofZ2-.095,.73,.18,0xffffff,colour);
    line(.9,.23,.887,body-.035,.23,.727,.106,0x121720,solids);
    box(solids,0x8294a3,dir*.897,.914,(tail+nose)/2,.022,.022,tail-nose-.17);
    box(solids,0x222b33,dir*.932,.298,0,.022,.096,2.08);
    for(const z of [.12,1.012]) box(solids,0x89979c,dir*.92,.793,z,.033,.042,.19);
    box(solids,0x101921,dir*.939,.98,nose+.19,.259,.12,.139);
    box(colour,0xffffff,dir*.942,1.037,nose+.15,.225,.053,.104);
    box(glow,0xf91826,dir*.545,.757,span+.02,.44,.137,.038);
    box(glow,0xff5042,dir*.625,.758,span+.044,.233,.043,.012);
    box(glow,0xd5f4ff,dir*.568,.718,-span-.03,.403,.109,.05);
    box(glow,0xff9234,dir*.765,.663,-span-.025,.058,.095,.055);
    box(solids,0x67788b,dir*.566,.278,span+.043,.174,.076,.119);
    for(const z of [-1.394,1.455]) {
      const edge = (x,r,i) => point(dir*x,.344+r*Math.sin(i*Math.PI/7),z+r*Math.cos(i*Math.PI/7));
      for (let i=0;i<14;i++) {
        quad(solids,0x0a0e14,edge(.77,.345,i),edge(.962,.345,i),edge(.962,.345,i+1),edge(.77,.345,i+1));
        quad(solids,0x10131a,edge(.962,.345,i),edge(.962,.22,i),edge(.962,.22,i+1),edge(.962,.345,i+1));
        triangle(solids,0x3d4553,edge(.962,.22,i),edge(.962,.22,i+1),edge(.962,0,0));
        if (i%2===0) triangle(solids,0xa1acb9,edge(.963,.208,i),edge(.963,.208,i+1),edge(.963,0,0));
      }
    }
  }
  function mesh(data, basic, roughness=.32) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(data.flatMap(v=>v[0]),3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(data.flatMap(v=>new THREE.Color(v[1]).toArray()),3));
    geom.computeVertexNormals();
    const opts = {vertexColors:true,side:THREE.DoubleSide};
    const mat = basic ? new THREE.MeshBasicMaterial(opts) :
      new THREE.MeshStandardMaterial({...opts, roughness, metalness:.57, envMapIntensity:1.3});
    const obj = new THREE.InstancedMesh(geom, mat, capacity);
    obj.frustumCulled = false;
    obj.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(obj);
    return obj;
  }
  const paint = mesh(colour,false,.195), details = mesh(solids,false,.31), lights = mesh(glow,true);
  const parts = [paint,details,lights];
  const matrix = new THREE.Matrix4();
  let count = 0;
  return {
    add(car) {
      matrix.makeRotationY(Math.atan2(-car.dx,-car.dz));
      matrix.setPosition(car.x,0,car.z);
      for (const part of parts) part.setMatrixAt(count,matrix);
      paint.setColorAt(count++,car.color);
    },
    commit() {
      for (const part of parts) {
        part.count = count;
        part.instanceMatrix.needsUpdate = true;
      }
      if (paint.instanceColor) paint.instanceColor.needsUpdate = true;
      count = 0;
    }
  };
}

function traffic(root) {
  const routes = [[-300,-300,300,300],[-100,-100,100,100],[0,-200,200,0],[-200,0,0,200]];
  const livery = [0xc2cbdb,0x655472,0x233747,0x963134,0xb69663,0x576273,0x24505e,0xdde3e2,0x172433];
  const cars = [];
  routes.forEach(([x,z,u,v],route) => {
    for (const clock of [1,-1]) {
      const nodes = [[x,z],[u,z],[u,v],[x,v]];
      if (clock < 0) nodes.reverse();
      const length = (u-x)*4;
      const lane = clock === 1 ? 6.45 : 5.2;
      for (let i=0; i<length/100; i++) {
        if ((i + route*2 + clock) % 4 === 0) continue;
        const color = new THREE.Color(livery[(cars.length*5+route)%livery.length]);
        cars.push({nodes, size:u-x, lane, color, van:cars.length%3===0,
          offset: i*100 + (route===1 ? 55 : 5) + clock*5, x:0,z:0,dx:0,dz:0});
      }
    }
  });
  const sedan = vehicle(root,false,cars.length), wagon = vehicle(root,true,cars.length);

  // Vertex alpha provides fades even in a standalone file with no image resources.
  const pos = [], shade = [];
  function ellipse(x,z,w,h,c,alpha) {
    const color = new THREE.Color(c);
    const emit = (x,z,a) => {pos.push(x,.037,z); shade.push(color.r,color.g,color.b,a);};
    for (let i=0;i<16;i++) {
      const a = i*Math.PI/8,b=(i+1)*Math.PI/8;
      emit(x,z,alpha);
      emit(x+w*Math.cos(a),z+h*Math.sin(a),0);
      emit(x+w*Math.cos(b),z+h*Math.sin(b),0);
    }
  }
  ellipse(0,0,1.58,3.22,0x010611,.96);
  for (const d of [-1,1]) {
    ellipse(d*.57,2.2,.52,1.74,0xff1029,.43);
    ellipse(d*.65,-3.55,1.42,4.26,0xb8e4ff,.34);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(shade,4));
  const shadow = new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, side:THREE.BackSide
  }),cars.length);
  shadow.frustumCulled = false;
  root.add(shadow);
  const m = new THREE.Matrix4();
  return {
    cars,
    move(t) {
      for (const car of cars) {
        const d = t*10+car.offset, seg = car.size;
        const i = Math.floor((d+12)/seg)%4, u = (d+12)%seg-12;
        const [x,z] = car.nodes[i], [x0,z0] = car.nodes[(i+3)%4], [x1,z1] = car.nodes[(i+1)%4];
        const ax=(x-x0)/seg, az=(z-z0)/seg, bx=(x1-x)/seg, bz=(z1-z)/seg;
        if (u < 12) {
          const f = (u+12)/24, g=1-f;
          const l = car.lane, r = 12 + l * (ax*bz-az*bx);
          car.x=x + (az+bz)*l + r*(f*f*bx-g*g*ax);
          car.z=z - (ax+bx)*l + r*(f*f*bz-g*g*az);
          const n = Math.sqrt(f*f+g*g);
          car.dx=(g*ax+f*bx)/n;
          car.dz=(g*az+f*bz)/n;
        } else {
          car.x = x + u*bx + bz*car.lane;
          car.z = z + u*bz - bx*car.lane;
          car.dx = bx;
          car.dz = bz;
        }
      }
    },
    display(s) {
      let count = 0;
      for (const car of cars) {
        if ((car.x-s.x)**2+(car.z-s.z)**2 > 157**2) continue;
        (car.van ? wagon : sedan).add(car);
        m.makeRotationY(Math.atan2(-car.dx,-car.dz));
        shadow.setMatrixAt(count++,m.setPosition(car.x,0,car.z));
      }
      shadow.count = count;
      shadow.instanceMatrix.needsUpdate = true;
      sedan.commit(); wagon.commit();
    }
  };
}

function checkpoint(root) {
  const group = new THREE.Group();
  const amber = new THREE.MeshBasicMaterial({color:0xffbf38,fog:false});
  const haze = new THREE.MeshBasicMaterial({color:0xff950b,transparent:true,opacity:.21,depthWrite:false,blending:THREE.AdditiveBlending});
  const black = new THREE.MeshBasicMaterial({color:0x101621});
  const white = new THREE.MeshBasicMaterial({color:0xe8fdff});
  const unit = new THREE.BoxGeometry(1,1,1);
  const bar = (x,y,z,w,h,d,m,parent=group) => {
    const box = new THREE.Mesh(unit,m);
    box.scale.set(w,h,d);
    box.position.set(x,y,z);
    parent.add(box);
    return box;
  };
  for (const side of [-1,1]) {
    bar(side*10,3,0,.12,6,.12,amber);
    bar(side*10,3,0,.65,6,.55,haze);
    for(let y=0;y<3;y++) bar(side*9.7,y*.6+4.5,0,.72,.27,.15,amber).rotation.z=side*.62;
  }
  bar(0,.041,0,20,.014,.18,amber);
  bar(0,.032,0,20,.014,2.2,haze);
  bar(0,6,0,20,.08,.08,amber);
  bar(0,6,0,5.6,1.7,.1,black);
  const arrow = new THREE.Group(), checker = new THREE.Group();
  for (const x of [-1.35,0,1.35]) {
    for (const j of [-1,1]) bar(x,6+.263*j,.1,1.02,.25,.14,amber,arrow).rotation.z = -j*.67;
  }
  for (let i=0;i<12;i++) for(let j=0;j<3;j++) if ((i+j)%2 === 0)
    bar((i-5.5)*.44,6+(j-1)*.44,.1,.44,.44,.1,white,checker);
  group.add(arrow,checker);
  root.add(group);
  return {
    show(race) {
      group.visible = !!(race && !race.finished);
      if (!group.visible) return;
      const p = race.points[race.index];
      group.position.set(p.x,0,p.z);
      group.rotation.y = p.yaw;
      checker.visible = p.turn === 'finish';
      arrow.visible = !checker.visible;
      arrow.scale.x = p.turn === 'left' ? -1 : 1;
    }
  };
}

function engineSound() {
  let ctx, output, intake, block, tone, turbo, tire, road, skid, thump, enabled = false;
  function connect(src, dst, gain) {
    const volume = ctx.createGain();
    volume.gain.value = gain;
    src.connect(volume).connect(dst);
    return volume;
  }
  function filter(type, freq, q = .7) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }
  function oscillator(type, levels) {
    const node = ctx.createOscillator();
    if (levels) {
      node.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(levels.length), new Float32Array(levels)));
    } else node.type = type;
    node.start();
    return node;
  }
  function setup() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    output = ctx.createGain();
    output.gain.value = 0;
    output.connect(ctx.destination);
    intake = filter('lowpass',400,1.8);
    block = oscillator(null,[0,.27,.76,.14,.34,.23,.05,.09,.17,.05,.03,.022,.046]);
    tone = oscillator(null,[0,.55,.22,.043,.086,.14,.08,.072,.014,.051]);
    turbo = oscillator('sine');
    block.connect(intake);
    connect(tone,intake,.49);
    connect(turbo,intake,.06);
    intake.level = connect(intake,output,.13);
    const noise = ctx.createBuffer(1,Math.floor(ctx.sampleRate*2.07),ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i=0;i<samples.length;i++) samples[i] = Math.random()*2-1;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.start();
    const roadNoise = filter('bandpass',560,.69);
    const tireNoise = filter('bandpass',2650,1.5);
    skid = filter('bandpass',970,16);
    source.connect(roadNoise); source.connect(tireNoise); source.connect(skid);
    thump = filter('lowpass',320,1.9);
    source.connect(thump);
    thump.level = connect(thump,output,0);
    road = connect(roadNoise,output,0);
    tire = connect(tireNoise,output,0);
    skid.level = connect(skid,output,0);
  }
  function aim(param, val, rate=.042) {
    param.setTargetAtTime(val,ctx.currentTime,rate);
  }
  const pause = () => { if (ctx) aim(output.gain,0,.023); };
  return {
    enable(on) {
      enabled = !!on;
      if (!enabled) return pause();
      if (!ctx) setup();
      if (ctx && ctx.state !== 'running') ctx.resume().catch(()=>{});
    },
    pause,
    update(state,model,pedal,slide) {
      if (!ctx || !enabled) return;
      const speed = Math.min(1,Math.abs(state.speed)/60);
      const vibration = Math.sin(ctx.currentTime * 31) * 1.05 + Math.sin(ctx.currentTime*44)*.62;
      const pitch = 13 + state.rpm * [222,187,151][model] + vibration;
      aim(output.gain,.49);
      aim(block.frequency,pitch);
      aim(tone.frequency,pitch * [1.504,1.246,1.013][model]);
      aim(turbo.frequency,pitch * 4.06);
      aim(intake.frequency,210 + 2490*state.rpm + 580*pedal);
      aim(intake.level.gain,.081 + pedal*.086 + state.rpm*.046);
      aim(road.gain,.018 + .23 * speed);
      aim(tire.gain,.009 + .065*speed + slide*.102);
      aim(skid.frequency,840 + Math.abs(state.slip)*410 + vibration*46);
      aim(skid.level.gain,Math.min(.46,2.2*speed*slide));
    },
    hit(intensity) {
      if (!ctx || !enabled) return;
      const t = ctx.currentTime, level = thump.level.gain;
      level.cancelScheduledValues(t);
      level.setValueAtTime(.4 + 1.7 * intensity, t);
      level.exponentialRampToValueAtTime(.0001,t+.39);
    },
    chime(finish) {
      if (!ctx || !enabled) return;
      for (const [i,f] of (finish ? [554,659,831,1109] : [740,988]).entries()) {
        const t = ctx.currentTime + .071*i;
        const note = ctx.createOscillator();
        note.frequency.value = f;
        const v = connect(note,output,0);
        v.gain.setValueAtTime(0,t);
        v.gain.linearRampToValueAtTime(.143,t+.009);
        v.gain.exponentialRampToValueAtTime(.0001,t+.39);
        note.start(t); note.stop(t+.41);
      }
    }
  };
}
