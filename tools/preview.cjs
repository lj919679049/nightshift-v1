// Sample actual WebGL frames with a fixed 25 Hz simulation clock, keeping
// recording overhead out of the physics. This preview intentionally has no audio.
const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
  process.chdir(path.join(__dirname,'..'))
  const browser=await chromium.launch({channel:'chrome',headless:true,args:process.platform==='darwin'?['--enable-gpu','--use-angle=metal']:[]})
  const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','25','-vcodec','mjpeg','-i','-','-an','-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-preset','veryfast','-crf','17','-movflags','+faststart','preview/霓虹夜驰-实机演示.mp4'],{stdio:['pipe','ignore','inherit']})
  const end=once(ff,'close')
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    page.on('pageerror',e=>console.error(e.message.slice(0,400)))
    await page.addInitScript(()=>{
      const frames=[]
      let now=600
      window.requestAnimationFrame=fn=>frames.push(fn)
      performance.now=()=>now
      window.advance=()=>{now+=40;frames.splice(0).forEach(fn=>fn(now))}
    })
    await page.goto(pathToFileURL(path.resolve('NIGHTSHIFT-霓虹夜驰.html')).href)
    await page.waitForTimeout(600)
    const click=id=>page.evaluate(id=>document.querySelector('[data-do="'+id+'"]').click(),id)
    const run=async(count,onStep)=>{
      for(let n=1;n<=count;n++){
        if(onStep)await onStep(n/count)
        await page.evaluate(()=>window.advance())
        const jpg=await page.screenshot({type:'jpeg',quality:95})
        if(!ff.stdin.write(jpg))await once(ff.stdin,'drain')
      }
    }
    const drag=async(x,y,dx,dy,frames)=>{
      await page.mouse.move(x,y);await page.mouse.down()
      await run(frames,t=>page.mouse.move(x+dx*t,y+dy*t))
      await page.mouse.up()
    }
    const key=k=>page.keyboard.press(k)
    await run(20);await drag(840,364,-62,30,29)
    await click('car:1');await run(23);await click('car:2');await run(23)
    await click('car:0');await run(14);await click('view:tune');await click('explode');await run(29)
    await click('part:wheels:1');await run(16);await click('part:kit:1');await run(16)
    await click('explode');await run(23)
    await click('view:blue');await run(10)
    await click('tile:24');await run(11);await click('tool:1');await click('tile:17');await run(12)
    await click('tool:2');await click('tile:10');await run(15)
    await click('view:scene');await run(25);await click('start');await run(12)
    await page.keyboard.down('w')
    await run(77);await key('c');await run(35);await key('c');await run(42)
    await key('c');await key('c');await page.keyboard.up('w')
    await run(12);await page.keyboard.down('Space');await page.keyboard.down('d');await run(16)
    await page.keyboard.up('Space');await page.keyboard.up('d');await run(9)
    await key('p');await drag(640,350,-103,23,44);await run(10)
  }finally{ff.stdin.end();await browser.close();if((await end)[0]!==0)throw Error('ffmpeg error')}
})()
