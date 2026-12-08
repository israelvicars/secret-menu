// Capture real extension pages, then frame those captures for Chrome Web Store.
// Run with a dedicated Chrome for Testing profile and CDP only on loopback.
// CDP_PORT=9342 SITE_URL=https://trysecretmenu.dev node scripts/launch-screenshots.mjs /absolute/output
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
const out=resolve(process.argv[2] || 'evidence/launch');mkdirSync(out,{recursive:true});
const base=`http://127.0.0.1:${process.env.CDP_PORT || 9342}`;
const extension=process.env.EXTENSION_ID || 'jfeobmnppdjonobichecmfkabddogeim';
const site=process.env.SITE_URL || 'https://trysecretmenu.dev';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function open(url) {return (await fetch(base+'/json/new?'+encodeURIComponent(url),{method:'PUT'})).json();}
async function connect(target) {
 const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let id=0;const pending=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}};
 const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;const timer=setTimeout(()=>{pending.delete(key);reject(Error('CDP timeout: '+method))},10000);pending.set(key,m=>{clearTimeout(timer);m.error?reject(Error(JSON.stringify(m.error))):resolve(m.result)});ws.send(JSON.stringify({id:key,method,params}))});
 const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
 return {send,evaluate,close:()=>ws.close()};
}
const ctl=await connect(await open(`chrome-extension://${extension}/popup.html`));
const tabId=await ctl.evaluate(`(async()=>{const tabs=await chrome.tabs.query({});return tabs.find(t=>t.url?.startsWith(${JSON.stringify(site)}))?.id})()`);
if(!tabId)throw Error('Open the demo in the dedicated test Chrome first');ctl.close();
const shots=[
 {name:'01-discover-tools',path:`popup.html?tab=${tabId}`,theme:'light',title:'See what a page can do.',caption:'Discover WebMCP tools with the Chrome extension. No agent setup needed.'},
 {name:'02-understand-tools',path:`popup.html?tab=${tabId}`,theme:'light',expand:true,title:'Look inside an ability.',caption:'See the exact tool names, safety labels, and a prompt to take to your agent.'},
 {name:'03-dark-mode',path:`popup.html?tab=${tabId}`,theme:'dark',expand:true,title:'A quieter view.',caption:'Explore the same tools in light, dark, or system appearance.'},
 {name:'04-hand-off',path:`handoff.html?tab=${tabId}`,theme:'light',wide:true,title:'Take it to your agent.',caption:'Review what the agent can do, then copy a prompt.'},
 {name:'05-discover-sites',path:'discover.html',theme:'light',wide:true,title:'Find somewhere to start.',caption:'Explore known WebMCP sites and the sites you have explained locally.'},
];
for(const shot of shots){
 const target=await open(`chrome-extension://${extension}/${shot.path}`);const c=await connect(target);
 await c.send('Emulation.setDeviceMetricsOverride',{width:shot.wide?1080:380,height:shot.wide?620:600,deviceScaleFactor:2,mobile:false});
 await pause(300);await c.evaluate(`chrome.storage.local.set({'secretMenu.theme':${JSON.stringify(shot.theme)}})`);await c.send('Page.reload');
 for(let i=0;i<40;i++){await pause(100);if(await c.evaluate(`!!document.querySelector('[data-state="ready"]') || !!document.querySelector('[data-testid="handoff-prompt"]')`))break;}
 await c.evaluate('document.fonts.ready');
 if(shot.name==='04-hand-off') await c.evaluate(`(()=>{const el=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Make this page comfortable to read: dark background, larger text, and a narrower column.');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 if(shot.expand)await c.evaluate(`document.querySelector('[data-testid="ability-row"] > button')?.click()`);
 await pause(250);
 // Discover sites: end the capture just below the last row that fully fits, so no row is cut mid-way.
 const fitRows = shot.name==='05-discover-sites' ? await c.evaluate(`(()=>{const r=[...document.querySelectorAll('[data-testid="site-row"]')].map(e=>e.getBoundingClientRect().bottom).filter(b=>b<=600);return r.length?Math.ceil(Math.max(...r))+16:0})()`) : 0;
 const height = fitRows || (shot.wide ? 620 : Math.min(600, await c.evaluate('Math.ceil(document.querySelector("#root").getBoundingClientRect().height)')));
 const png=(await c.send('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:shot.wide?1080:380,height,scale:1}})).data;
 writeFileSync(join(out,shot.name+'-raw.png'),Buffer.from(png,'base64'));
 writeFileSync(join(out,shot.name+'.html'),`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;width:1280px;height:800px;background:#f5f5f5;color:#242424;font-family:Arial,sans-serif;overflow:hidden}h1{font-size:${shot.wide?38:56}px;font-weight:500;letter-spacing:-2px;line-height:1.06;margin:0 0 24px}p{font-size:21px;line-height:1.5;color:#595959;margin:0}.copy{position:absolute;left:70px;top:${shot.wide?36:210}px;width:${shot.wide?1140:500}px}.brand{font-size:16px;font-weight:700;margin-bottom:34px}.screen{position:absolute;${shot.wide?'left:100px;top:175px;width:1080px;':`right:120px;top:${shot.expand?80:220}px;width:400px;`}border:1px solid #dedede;border-radius:16px;box-shadow:0 20px 60px #00000012;overflow:hidden}.screen img{display:block;width:100%}</style><div class="copy">${shot.wide?'':'<div class="brand">Secret Menu · WebMCP</div>'}<h1>${shot.title}</h1><p>${shot.caption}</p></div><div class="screen"><img src="data:image/png;base64,${png}"></div>`);
 await c.send('Page.navigate',{url:'file://'+join(out,shot.name+'.html')});await c.send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});await pause(300);
 writeFileSync(join(out,shot.name+'.png'),Buffer.from((await c.send('Page.captureScreenshot',{format:'png'})).data,'base64'));
 c.close();await fetch(base+'/json/close/'+target.id);
 console.log('Captured',shot.name);
}
