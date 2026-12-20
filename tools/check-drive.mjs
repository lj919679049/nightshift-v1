// Run from the project root with node tools/check-drive.mjs. No browser required.
import assert from 'node:assert/strict'
import {createDrive, stats} from '../src/drive.js'
import {fresh, districts, models} from '../src/blueprint.js'

const {state:s, reset, update} = createDrive()
const tick = (controls, frames = 1) => {
  for (let i=0; i<frames; i++) {
    update(1/60, controls)
    assert(Math.max(Math.abs(s.x), Math.abs(s.z)) <= 311, '超出地图边界')
    assert(s.rpm >= 0 && s.rpm <= 1 && Number.isFinite(s.speed), '车辆数据异常')
  }
}

for (const car of fresh().cars) {
  const base = stats(car)
  assert(stats({...car, wheels:1}).accel < stats({...car,wheels:0}).accel)
  assert(stats({...car, wing:1}).grip > stats({...car,wing:0}).grip)
  assert(stats({...car, kit:2}).top > stats({...car,kit:0}).top)
  reset(car)
  tick({gas:1}, Math.round(base.accel*60))
  assert(Math.abs(s.speed*3.6-100) < 3 && s.gear > 1, '百公里加速超出误差')
  tick({brake:1}, 180)
  assert(s.speed < 0 && s.gear === -1, '制动倒车失败')
  reset(car)
  tick({gas:1}, 205)
  tick({gas:1, right:1, drift:1}, 45)
  assert(s.drift > 0, '漂移未触发')
  tick({gas:1}, 120)
  assert(s.score > 0 && s.drift === 0, '漂移未结算')
  reset(car)
  let impact = false
  for (let i=0; i<1200; i++) {
    const speed = s.speed
    tick({gas:1})
    if (s.hit > .1 && s.speed < speed*.8) impact = true
  }
  assert(impact, '驶向边界未产生碰撞减速')

  // Aim for the junction 17 m beyond each gate using only normal player input.
  for (const [spawn,[district]] of districts.entries()) {
    reset(car,spawn,true)
    const race = s.race, name = models[car.model][0]+' / '+district
    tick({}, 60)
    assert.equal(race.elapsed,0)
    let target
    for (let i=0; i<60*120 && !race.finished; i++) {
      const p = race.points[race.index], d = p.turn === 'finish' ? 0 : 17
      if (!target || Math.hypot(s.x-target.x,s.z-target.z)<12)
        target = {x:p.x-d*Math.sin(p.yaw), z:p.z-d*Math.cos(p.yaw)}
      const dx=s.x-target.x, dz=s.z-target.z
      const a=Math.atan2(dx,dz)-s.yaw, err=Math.atan2(Math.sin(a),Math.cos(a))
      const limit = Math.abs(err)>.4 || Math.hypot(dx,dz)<35 ? 10 : 24
      tick({gas:s.speed<limit, brake:s.speed>limit+.6, left:err>.07, right:err<-.07})
    }
    assert(race.finished && race.index===7 && race.elapsed>0, name+' 未完成全部检查点')
    const result = race.elapsed
    tick({},60)
    assert.equal(race.elapsed,result)
    console.log(name, '7/7', result.toFixed(2)+' s')
  }
}
