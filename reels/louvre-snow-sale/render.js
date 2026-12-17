const {chromium}=require('playwright');const fs=require('fs');const {spawn}=require('child_process');
(async()=>{const dir=process.argv[2],out=process.argv[3],only=process.argv[4];
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:8765/reel.html');await p.evaluate(()=>window.ready);
if(only){for(const f of only.split(',')){const d=await p.evaluate(n=>draw(+n),f);fs.writeFileSync(`${dir}/f${f}.jpg`,Buffer.from(d.split(',')[1],'base64'))}await b.close();return}
const ff=spawn('ffmpeg',['-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-pix_fmt','yuv420p','-crf','18',out],{stdio:['pipe','ignore','inherit']});
for(let i=0;i<450;i++){const d=await p.evaluate(n=>draw(n),i);ff.stdin.write(Buffer.from(d.split(',')[1],'base64'))}
ff.stdin.end();await new Promise(r=>ff.on('close',r));await b.close()})()
