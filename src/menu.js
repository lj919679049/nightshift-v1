import {icon as i,btn as b,iconBtn as ib,tabs} from './icons.js'
import {models,paints,parts,districts,weather,modules,read} from './blueprint.js'
import {stats} from './drive.js'
export const $=id=>document.getElementById(id)
const logo='<div class="logo"><i></i>NIGHTSHIFT</div>'
const active=(a,b)=>a===b?' on':''
const pill=(label,action,on)=>b(action,label,'pill'+(on?' on':''))
const label=t=>'<h3>'+t+'</h3>'
export const timeLabel=time=>Math.floor(time/60)+':'+(time%60).toFixed(2).padStart(5,'0')
function info(config,view){
  const [name,style,engine,motor,,grade]=models[config.model]
  const {top,accel,grip}=stats(config)
  const bars=[['speed','最高时速',top,'km/h',top/345],['timer','零百加速',accel.toFixed(1),'s',1.27-accel/7],['grip','抓地力',grip,'%',grip/100]]
  const statsHTML=bars.map(([ic,key,n,u,v])=>'<div class="stat">'+i(ic,17)+key+'<em>'+n+' <small>'+u+'</small></em><div class="bar"><div style="width:'+v*100+'%"></div></div></div>').join('')
  return '<section class="info"><div class="class"><b>'+grade+'</b>'+style+'<span>/</span>0'+(config.model+1)+' </div><h1>'+name+'</h1><p class="spec">'+motor+'<span></span>'+engine+'</p><div class="stats">'+statsHTML+'</div>'+
  '<div class="paints">'+paints.map((c,k)=>b('paint:'+k,'<span style="background:'+c+'"></span>','paint'+active(config.color,c),['日落橙','绯红','金黄','翡翠','湛蓝','紫晶','珍珠白','曜石黑'][k])).join('')+'</div></section>'+
  '<div class="orbit">'+i('spin',21)+'拖动旋转<span>·</span>滚轮缩放</div>'+
  (view==='tune'?'<div class="explode">'+b('explode',i('layers')+'<span id="explodeText"></span>','outline')+'</div>':'')
}
function garageCards(bp,world){
  return '<div class="cars">'+bp.cars.map((config,k)=>b('car:'+k,
    '<img src="'+world.portrait(config)+'" alt=""><div><span>0'+(k+1)+'</span>'+models[k][0]+'</div>'+(k===bp.selected?'<b>'+i('check',15)+'</b>':''),
    'card'+active(k,bp.selected))).join('')+'</div>'
}
function tuneCards(config){
  return '<div class="parts">'+parts.map(([code,title,options])=>'<div class="part">'+label(title)+b('part:'+code+':-1',i('back'),'left','上一个'+title)+'<strong>'+options[config[code]]+'</strong>'+b('part:'+code+':1',i('next'),'right','下一个'+title)+'<div class="dots">'+options.map((_,n)=>'<span class="'+active(n,config[code])+'"></span>').join('')+'</div></div>').join('')+'</div>'
}
const modes=['自由驾驶','霓虹冲刺']
function sceneInfo(bp){
  return '<section class="info settings"><div class="eyebrow">'+i('pin',17)+districts[bp.district][1]+'</div><h1>'+districts[bp.district][0]+'</h1>'+
    label('天气')+'<div class="options">'+weather.map((w,n)=>pill(w,'weather:'+n,n===bp.weather)).join('')+'</div>'+
    label('驾驶模式')+'<div class="options">'+modes.map((w,n)=>pill(w,'race:'+n,n===+bp.race)).join('')+'</div>'+
    '<p class="sub">'+(bp.race?'1.03 km &nbsp; / &nbsp; 7 个计时门':'探索街区，漂移得分')+'</p></section>'
}
function destinations(bp){
  return '<div class="cars districts">'+districts.map(([name,en],k)=>b('district:'+k,
    '<small>0'+(k+1)+' &nbsp;/&nbsp; '+en+'</small><strong>'+name+'</strong>',
    'card'+active(k,bp.district))).join('')+'</div>'
}
function editor(bp,tool,slot){
  const start=[24,22,26][bp.district]
  const tiles=Array.from({length:49},(_,k)=>{
    const m=modules[bp.tiles[k]]
    return b('tile:'+k,'<span style="--color:'+(m?m[1]:'')+'">'+(m?i(m[2],19):'')+'</span>'+(k===start?'<b>▲</b>':''),'tile'+(m?' filled':''),'路口 '+(k+1)+(m?' · '+m[0]:''))
  }).join('')
  const slots=[0,1,2].map(k=>{
    const item=read('slot'+k)
    return b('slot:'+k,'<small>0'+(k+1)+'</small><span>'+(item?models[item.selected][0]+' · '+districts[item.district][0]:'空蓝图')+'</span>','slot'+active(k,slot))
  }).join('')
  const tools=[...modules,['橡皮擦','#eee','erase']].map(([name,c,ic],k)=>b('tool:'+k,'<span style="color:'+c+'">'+i(ic,22)+'</span>'+name,'module'+active(k,tool))).join('')
  return '<section class="editor"><div class="plan"><div class="cap"><h2>街区蓝图</h2><small><b>▲</b> 出发点</small></div><div class="grid">'+tiles+'</div><div class="axis">棕榈湾<span>霓虹中环</span>樱花町</div></div>'+
    '<div class="edit-tools"><h2>场景模块</h2><p>选择模块，再点路口放置或移除。</p><div class="toolbox">'+tools+'</div>'+
    '<div class="line"><span>已放置 '+Object.keys(bp.tiles).length+' 个</span>'+b('clear','清空地图','text')+'</div>'+
    '<h2>我的蓝图</h2><p>'+models[bp.selected][0]+' · '+districts[bp.district][0]+' · '+weather[bp.weather]+' · '+modes[+bp.race]+'</p>'+
    '<div class="slots">'+slots+'</div><div class="actions">'+b('save',i('save',17)+' 保存到 0'+(slot+1),'pill on')+b('restore','读取','pill')+ib('export','down','导出当前蓝图')+ib('import','up','导入蓝图')+'</div></div></section>'
}
export function menu(state,world){
  const {bp,view,sound,tool,slot,expand}=state
  const config=bp.cars[bp.selected]
  $('header').innerHTML=logo+'<nav>'+tabs.map(([id,title,ic])=>b('view:'+id,i(ic)+title,'tab'+active(view,id))).join('')+'</nav><aside>'+ib('help','help','操作说明')+ib('sound',sound?'sound':'mute',sound?'关闭声音':'打开声音')+ib('full','expand','切换全屏')+'</aside>'
  $('page').innerHTML=view==='scene'?sceneInfo(bp):view==='blue'?editor(bp,tool,slot):info(config,view)
  if(view==='tune')$('explodeText').textContent=expand?'合拢组件':'拆解展示'
  const options=view==='tune'?tuneCards(config):view==='scene'?destinations(bp):view==='garage'?garageCards(bp,world):''
  const point=view==='scene'?b('view:blue',i('layers')+'编辑蓝图','location'):b('view:scene',i('pin')+'<div>'+districts[bp.district][0]+'<small>'+weather[bp.weather]+' · '+modes[+bp.race]+'</small></div>'+i('next',15),'location')
  $('dock').innerHTML=options+'<div class="start-row">'+point+b('start',(bp.race?'开始竞速':'开始驾驶')+i('arrow',26),'start')+'</div>'
}
const keyHelp='<div class="controls"><span><kbd>W A S D</kbd> 驾驶</span><span><kbd>空格</kbd> 漂移</span><span><kbd>C</kbd> 视角</span><span><kbd>G</kbd> 换车</span><span><kbd>Tab</kbd> 地图</span><span><kbd>Esc</kbd> 菜单</span></div>'
export function driveScreen(state){
  const {bp}=state
  const key=(action,label)=>'<button class="pad" data-key="'+action+'" aria-label="'+action+'">'+label+'</button>'
  $('hud').innerHTML='<div class="hudtop">'+logo+'<div class="event">'+i('flag')+'<div><strong>'+(bp.race?'霓虹冲刺':'自由驾驶')+'</strong><div id="lap"></div></div></div></div>'+
    '<div class="hudright">'+b('weatherNext',i(bp.weather===2?'moon':'rain')+weather[bp.weather],'rain')+ib('map','map','城市地图')+ib('cam','camera','切换视角')+ib('pause','pause','暂停游戏')+'<div id="score"></div></div>'+
    '<canvas id="mini"></canvas><canvas id="speed"></canvas><div id="drift"></div>'+keyHelp+
    '<div class="touch"><div>'+key('left',i('back',30))+key('right',i('next',30))+'</div><div>'+key('drift','漂移')+key('brake','刹车')+key('gas','油门')+'</div></div>'
}
export function popup(type,state,drive,best){
  const {bp}=state
  const close=ib('close','close','关闭')
  if(type==='photo'){
    $('overlay').innerHTML='<section class="shoot">'+b('close',i('back',18)+'继续驾驶','outline')+'<div>'+ib('zoomIn','boost','拉近镜头')+ib('zoomOut','boost','拉远镜头')+b('snap',i('camera')+'保存照片','pill on')+'</div></section>'
    $('overlay').hidden=false;return
  }
  const help='<h2>操作说明</h2><div class="keys">'+[['W / ↑','油门'],['S / ↓','刹车，停稳后倒车'],['A D / ← →','左右转向'],['空格 + 转向','手刹漂移'],['C / G','切换视角 / 切换车辆'],['R / Tab','重新出发 / 城市地图'],['P / M / Esc','摄影 / 声音 / 暂停菜单']].map(([k,v])=>'<div><kbd>'+k+'</kbd>'+v+'</div>').join('')+'</div><p>触屏可同时按住油门和方向键。车库内拖动旋转，双指缩放，双击复位。</p>'
  const pause='<div class="eyebrow">NIGHTSHIFT &nbsp; / &nbsp; '+models[bp.selected][0]+'</div><h2>暂停驾驶</h2><div class="choices">'+[
    ['close','继续驾驶'],['reset','重新出发'],['cam','切换视角 · '+cameras[state.cam]],['carNext','切换车辆 · '+models[bp.selected][0]],['weatherNext','天气 · '+weather[bp.weather]],['sound','声音 · '+(state.sound?'开':'关')],['photo','街头摄影'],['map','城市地图'],['help','操作说明'],['view:garage','返回车库']
  ].map(([a,t])=>b(a,t+i('next',16))).join('')+'</div>'
  const finish=type==='finish'?'<div class="eyebrow">SPRINT &nbsp; / &nbsp; FINISH</div><h2>冲刺完成</h2><h1>'+timeLabel(drive.state.race.elapsed)+'</h1><p>个人最佳 '+timeLabel(best)+' &nbsp; · &nbsp; 漂移 '+drive.state.score+' 分</p><div class="choices">'+b('reset','再跑一趟')+b('view:garage','返回车库')+'</div>':''
  $('overlay').innerHTML='<section class="popup '+type+'">'+(type==='finish'?'':close)+(type==='help'?help:type==='pause'?pause:type==='map'?'<canvas id="bigmap"></canvas>':finish)+'</section>'
  $('overlay').hidden=false
}
export const cameras=['追车','广角','驾驶舱','鸟瞰']
