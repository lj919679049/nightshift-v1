import {createDrive} from './drive.js'
import {createWorld} from './world.js'
import {createCockpit} from './cockpit.js'
import {createHUD} from './hud.js'
import {paints,models,read,write,validate,fresh,weather} from './blueprint.js'
import {$,menu,driveScreen,popup,cameras,timeLabel} from './menu.js'
import {icon} from './icons.js'

const state={bp:read('current',fresh()),sound:true,cam:0,tool:0,slot:0,view:'garage',expand:false}
const drive=createDrive(), cockpit=createCockpit($('cockpit'))
const canvas=$('scene')
let world, hud, dialog='',best=0,previous=0,clock=0,toastTimer,invalidate=0,dialogParent=''
const config=()=>state.bp.cars[state.bp.selected]
const input={}, pointers=new Map()
const moving=()=>state.view==='drive'
function toast(msg){
  $('toast').textContent=msg;$('toast').classList.add('show')
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1500)
}
function save(){
  if(!write('current',state.bp))toast('浏览器无法保存，请从蓝图页导出')
}
function drawMenu(){
  menu(state,world)
  invalidate=performance.now()+1300
}
function clearInput(){
  for(const k of Object.keys(input))input[k]=0
  document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'))
  pointers.clear()
}
function resetOrbit(){ Object.assign(world.orbit,{yaw:2.25,height:0,zoom:1,streetAngle:0}) }
function openPage(view){
  delete document.body.dataset.photo
  dialog=dialogParent='';$('overlay').hidden=true;clearInput()
  drive.pause()
  state.view=view;document.body.dataset.view=view
  $('hud').hidden=moving()===false
  $('shell').hidden=moving()
  $('cockpit').hidden=true
  world.load(config())
  if(view==='scene'||moving()){
    drive.reset(config(),state.bp.district,state.bp.race)
    world.start(state.bp)
  }
  if(moving()){
    drive.setAudio(state.sound)
    driveScreen(state)
    hud=createHUD($('mini'),$('speed'))
    document.body.classList.remove('active-drive')
    if(state.bp.race)toast('踩下油门开始计时')
  }else drawMenu()
}
function show(type){
  clearInput()
  if(dialog==='pause'&&(type==='map'||type==='help'))dialogParent='pause'
  dialog=type
  if(type==='photo'){
    dialogParent=''
    document.body.dataset.photo='1'
    Object.assign(world.photo,{angle:2.25,zoom:1,tilt:.23})
  }else delete document.body.dataset.photo
  if(!type){$('overlay').hidden=true;return}
  drive.pause()
  popup(type,state,drive,best)
  if(type==='map')hud.big($('bigmap'),drive.state,state.bp)
}
function changeCamera(){
  state.cam=(state.cam+1)%cameras.length
  world.orbit.streetAngle=0
  toast(cameras[state.cam]);if(dialog)show(dialog)
}
function closeDialog(){
  if(dialog==='finish'){openPage('garage');return}
  const back=dialogParent;dialogParent=''
  show(back)
}
function carNext(delta=1){
  const bp=state.bp
  bp.selected=(bp.selected+3+delta)%3
  world.load(config());save()
  if(moving()){
    drive.changeCar(config())
    world.start(bp)
    toast(models[bp.selected][0])
    if(dialog)show(dialog)
  }else{resetOrbit();drawMenu()}
}
function action(str){
  const [id,a,b]=str.split(':'),k=+a,bp=state.bp
  switch(id){
    case 'view':openPage(a);return
    case 'start':case 'reset':openPage('drive');return
    case 'zoomIn':case 'zoomOut':
      world.photo.zoom=clamp(world.photo.zoom*(id==='zoomIn'?.89:1.125),.63,1.8);return
    case 'snap':{
      world.driving(0,clock,4,bp.weather)
      const link=document.createElement('a')
      link.href=canvas.toDataURL('image/jpeg',.97)
      link.download='Nightshift-'+models[bp.selected][0]+'-'+Date.now()+'.jpg'
      link.click();return
    }
    case 'photo':case 'pause':case 'help':case 'map':show(id);return
    case 'close':closeDialog();return
    case 'sound':
      state.sound=!state.sound
      if(moving())drive.setAudio(state.sound)
      if(dialog)show(dialog)
      if(!moving())drawMenu()
      toast(state.sound?'声音已开启':'声音已关闭');return
    case 'full':
      try{
        if(document.fullscreenElement)document.exitFullscreen()
        else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>toast('当前环境不支持全屏'))
        else toast('当前环境不支持全屏')
      }catch{toast('当前环境不支持全屏')}
      return
    case 'car':carNext(k-bp.selected);return
    case 'carNext':carNext();return
    case 'cam':changeCamera();return
    case 'weatherNext':
      bp.weather=(bp.weather+1)%3
      document.querySelector('.rain').innerHTML=icon(bp.weather===2?'moon':'rain')+weather[bp.weather]
      if(dialog)show(dialog)
      save();return
    case 'paint':config().color=paints[k];break
    case 'part':config()[a]=(config()[a]+3+Number(b))%3;break
    case 'explode':state.expand=!state.expand;drawMenu();return
    case 'district':case 'weather':case 'race':
      bp[id]=id==='race'?Boolean(k):k;save();openPage('scene');return
    case 'tool':state.tool=k;drawMenu();return
    case 'slot':state.slot=k;drawMenu();return
    case 'tile':
      if(state.tool===3||bp.tiles[k]===state.tool)delete bp.tiles[k]
      else bp.tiles[k]=state.tool
      break
    case 'clear':bp.tiles={};break
    case 'save':
      toast(write('slot'+state.slot,bp)?'蓝图已保存 · 0'+(state.slot+1):'本地保存失败，请导出文件');break
    case 'restore':{
      const found=read('slot'+state.slot)
      if(!found){toast('这个位置还没有蓝图');return}
      state.bp=found;toast('已载入蓝图 0'+(state.slot+1));break
    }
    case 'export':{
      const link=document.createElement('a')
      link.download='Nightshift-'+models[bp.selected][0]+'.json'
      link.href=URL.createObjectURL(new Blob([JSON.stringify(bp,null,2)],{type:'application/json'}))
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);return
    }
    case 'import':$('input').click();return
  }
  save();world.load(config());drawMenu()
}
$('input').onchange=async e=>{
  const file=e.target.files?.[0];if(!file)return
  try{
    if(file.size>100000)throw Error()
    state.bp=validate(JSON.parse(await file.text()))
    save();openPage('blue');toast('蓝图已导入')
  }catch{toast('蓝图无效，请检查 JSON 文件')}
  e.target.value=''
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-do]')
  if(btn){btn.blur();action(btn.dataset.do)}
  else if(e.target===$('overlay'))closeDialog()
})
const binds={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'drift'}
addEventListener('keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return
  const c=e.code
  if(c==='Tab'&&moving()||c in binds&&moving())e.preventDefault()
  if(e.repeat)return
  if(c==='Escape'){if(dialog)closeDialog();else if(moving())show('pause');else openPage('garage');return}
  if(dialog){if((c==='Tab'&&dialog==='map')||(c==='KeyP'&&dialog==='photo'))closeDialog();return}
  if(c==='KeyM'){action('sound');return}
  if(!moving()){
    if(document.activeElement?.tagName==='BUTTON'&&['Space','Enter'].includes(c))return
    if(c==='Enter')action('start')
    else if(state.view==='garage'&&['ArrowLeft','ArrowRight'].includes(c))carNext(c==='ArrowLeft'?-1:1)
    return
  }
  if(c in binds)input[binds[c]]=1
  else if(c==='KeyC')changeCamera()
  else if(c==='KeyG')carNext()
  else if(c==='KeyR')action('reset')
  else if(c==='Tab')show('map')
  else if(c==='KeyP')show('photo')
})
addEventListener('keyup',e=>{if(e.code in binds)input[binds[e.code]]=0})
document.addEventListener('pointerdown',e=>{
  const btn=e.target.closest('[data-key]')
  if(btn){
    e.preventDefault();btn.setPointerCapture(e.pointerId);input[btn.dataset.key]=1;btn.classList.add('held')
  }
})
function lift(e){
  const btn=e.target.closest?.('[data-key]')
  if(btn){input[btn.dataset.key]=0;btn.classList.remove('held')}
  pointers.delete(e.pointerId)
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,lift)
function pauseIfAway(){clearInput();if(moving()&&!dialog)show('pause')}
addEventListener('blur',pauseIfAway)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseIfAway()})
canvas.onpointerdown=e=>{
  if((dialog&&dialog!=='photo')||state.view==='blue')return
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,[e.clientX,e.clientY])
}
const gap=()=>{const [a,b]=pointers.values();return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
canvas.onpointermove=e=>{
  const prior=pointers.get(e.pointerId)
  if(!prior)return
  const before=pointers.size===2?gap():0
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  const dx=e.clientX-prior[0],dy=e.clientY-prior[1],o=world.orbit
  if(dialog==='photo'){
    const p=world.photo
    if(before)p.zoom=clamp(p.zoom*before/gap(),.63,1.8)
    else{p.angle+=dx*.009;p.tilt=clamp(p.tilt+dy*.004,.015,1.2)}
  }else if(state.view==='scene'||moving()){
    if(state.cam!==2||!moving())o.streetAngle-=dx*.009
  }else if(before)o.zoom=clamp(o.zoom*before/gap(),.79,1.19)
  else{o.yaw+=dx*.009;o.height=clamp(o.height+dy*.0011,-.098,.18)}
  invalidate=performance.now()+200
}
canvas.onwheel=e=>{
  e.preventDefault()
  if(dialog==='photo'){world.photo.zoom=clamp(world.photo.zoom+e.deltaY*.0009,.63,1.8);return}
  world.orbit.zoom=clamp(world.orbit.zoom+e.deltaY*.0006,.79,1.19);invalidate=performance.now()+200
}
canvas.ondblclick=()=>{resetOrbit();invalidate=performance.now()+350}
addEventListener('resize',()=>{
  world.resize();invalidate=performance.now()+500
  if(dialog==='map')show('map')
})
function updateHud(s){
  hud.draw(s,state.bp)
  $('score').textContent=s.score?'DRIFT  '+s.score:''
  $('drift').textContent=s.drift>1?'DRIFT  '+Math.round(s.drift):''
  const r=s.race
  if(r&&!r.finished){
    const p=r.points[r.index]
    $('lap').textContent=timeLabel(r.elapsed)+'   ·   '+(r.index+1)+'/7   '+Math.ceil(Math.hypot(s.x-p.x,s.z-p.z))+' m '+({left:'↰',right:'↱',finish:'🏁',straight:'↑'}[p.turn])
  }else $('lap').textContent=models[state.bp.selected][0]
  document.body.classList.toggle('active-drive',Math.abs(s.speed)>4)
}
function frame(now){
  const dt=Math.min(.09,(now-previous)*.001);previous=now
  const s=drive.state
  if(!dialog)clock+=dt
  if(moving()||state.view==='scene'){
    if(moving()&&!dialog){
      drive.update(dt,input)
      const msg=world.interact()
      if(msg)toast(msg)
      if(s.race?.finished){
        const key='ns1.best.'+state.bp.district
        best=s.race.elapsed
        try{best=Math.min(best,Number(localStorage.getItem(key))||Infinity);localStorage.setItem(key,String(best))}catch{}
        show('finish')
      }
    }
    if(!pointers.size&&moving())world.orbit.streetAngle*=Math.exp(-dt*5)
    const view=dialog==='photo'?4:moving()?state.cam:0
    world.driving(dialog?0:dt,clock,view,state.bp.weather,!moving())
    if(moving()){
      $('cockpit').hidden=view!==2
      if(view===2)cockpit.draw(s,config())
      updateHud(s)
    }
  }else if(now<invalidate)world.showroom(dt,state.view==='tune'&&state.expand)
  requestAnimationFrame(frame)
}
try{
  world=createWorld(canvas,drive)
  openPage('garage')
  frame(performance.now())
  $('loading').hidden=true
  window.addEventListener('load',()=>{invalidate=performance.now()+1600})
}catch(err){
  $('loading').querySelector('span').textContent='3D 初始化失败，请使用启用 WebGL 2 的浏览器。'
  console.error(err)
}
