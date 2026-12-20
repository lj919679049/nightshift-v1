// The portable blueprint contains only values, never scene graphs or HTML.
export const models=[
  ['VORTEX','超级跑车','中置后驱','V8 双涡轮','#ff6225','S'],
  ['KAIRO','街头跑车','前置四驱','直列六缸','#dfe8f2','A'],
  ['RAVEN','美式肌肉','前置后驱','V8 自然吸气','#7638bf','A']
]
export const paints=['#ff6225','#dd163c','#f5c434','#1fd8c5','#2968ed','#7638bf','#dfe8f2','#242635']
export const parts=[
  ['wheels','轮毂',['石墨双五辐','金色密辐','银色六辐']],
  ['wing','尾翼',['原厂低翼','赛道高翼','无尾翼']],
  ['kit','包围',['原厂套件','街头碳纤','赛道风刀']]
]
export const districts=[['霓虹中环','CENTRAL',0],['棕榈湾','PALM BAY',-200],['樱花町','SAKURA',200]]
export const weather=['小雨','暴雨','晴夜']
export const modules=[['霓虹门','#ff67b9','arch'],['加速带','#4beee0','boost'],['路锥阵','#ffbc55','cones']]
export const position=i=>({x:i%7*100-300,z:Math.floor(i/7)*100-300})
export function fresh(){
  return {version:1,selected:0,cars:models.map((m,model)=>({model,color:m[4],wheels:model,wing:model,kit:model})),district:0,weather:0,race:false,tiles:{}}
}
export function validate(raw){
  const within=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
  if(raw?.version!==1||!within(raw.selected,3)||!within(raw.weather,3)||!within(raw.district,3)||typeof raw.race!=='boolean'||!Array.isArray(raw.cars)||raw.cars.length!==3||!raw.tiles||typeof raw.tiles!=='object'||Array.isArray(raw.tiles))throw Error('蓝图格式不匹配')
  const cars=raw.cars.map(({model,color,wheels,wing,kit},i)=>{
    if(i!==model||!paints.includes(color)||![wheels,wing,kit].every(x=>within(x,3)))throw Error('未知车辆配置')
    return {model,color,wheels,wing,kit}
  })
  const tiles={}
  for(const [key,type] of Object.entries(raw.tiles)){
    if(!within(+key,49)||String(+key)!==key||!within(type,modules.length))throw Error('未知场景模块')
    tiles[key]=type
  }
  return {version:1,selected:raw.selected,cars,district:raw.district,weather:raw.weather,race:raw.race,tiles}
}
export function read(key,def=null){
  try{return validate(JSON.parse(localStorage.getItem('ns1.'+key)))}catch{return def}
}
export function write(key,value){
  try{localStorage.setItem('ns1.'+key,JSON.stringify(value));return true}catch{return false}
}
