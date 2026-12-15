const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file:///home/user/DA/ai-models-dec15/infographic.html');await p.waitForTimeout(500);
const dur=await p.evaluate(()=>DURATION);const fps=30;const only=process.argv[2];
const n=Math.round(dur*fps);
for(let f=0;f<n;f++){const t=f/fps;if(only&&!only.split(',').map(Number).some(x=>Math.abs(x-t)<1e-6))continue;
 await p.evaluate(t=>setTime(t),t);
 await p.screenshot({path:`/tmp/claude-0/s/299928906027/scratchpad/frames/f${String(f).padStart(4,'0')}.png`})}
await b.close()})();
