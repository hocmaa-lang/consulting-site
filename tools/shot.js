// usage: node tools/shot.js <url> <width> <out.png> [mobile]
const {spawn}=require('child_process');const fs=require('fs');
const [url,w,out,mob]=process.argv.slice(2);const port=9333+Math.floor(Math.random()*500);
const ch=spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--hide-scrollbars',`--remote-debugging-port=${port}`,'--user-data-dir='+require('os').tmpdir()+'/cdp'+port,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{let tabs;for(let i=0;i<40;i++){try{tabs=await (await fetch(`http://127.0.0.1:${port}/json`)).json();break}catch{await sleep(250)}}
const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend={};const logs=[];ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend[m.id]){pend[m.id](m);delete pend[m.id]}if(m.method==='Runtime.exceptionThrown')logs.push('EXC '+m.params.exceptionDetails.exception?.description);if(m.method==='Runtime.consoleAPICalled')logs.push('LOG '+m.params.args.map(a=>a.value).join(' '));if(m.method==='Log.entryAdded')logs.push('NET '+m.params.entry.text+' '+(m.params.entry.url||''))};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:+w,height:mob?844:900,deviceScaleFactor:1,mobile:!!mob});
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await send('Page.navigate',{url});await sleep(3500);
if(process.env.EVAL){const x=await send('Runtime.evaluate',{expression:process.env.EVAL,returnByValue:true});console.log('EVAL',JSON.stringify(x.result.result.value))}
const h=(await send('Runtime.evaluate',{expression:'document.documentElement.scrollHeight',returnByValue:true})).result.result.value;
if(process.env.SCROLL){await send('Runtime.evaluate',{expression:'window.scrollTo(0,'+process.env.SCROLL+')'});await sleep(800)}
if(!process.env.VP){await send('Emulation.setDeviceMetricsOverride',{width:+w,height:Math.min(h,16000),deviceScaleFactor:1,mobile:!!mob});await sleep(1200)}
const r=await send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync(out,Buffer.from(r.result.data,'base64'));console.log('h',h,logs.join('\n'));ws.close();ch.kill();process.exit(0)})().catch(e=>{console.error(e);ch.kill();process.exit(1)});
