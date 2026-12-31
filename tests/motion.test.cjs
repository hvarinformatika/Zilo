const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(js);
const state={open:true},calls=[],timers=[],card={isConnected:true,style:{opacity:'0'},closest:()=>({getBoundingClientRect:()=>({left:0,right:390,top:120,bottom:275})}),getBoundingClientRect:()=>({left:330,right:478,top:125,bottom:273})};
const makeNode=()=>({style:{},animate(frames,options){const anim={frames,options,cancelled:false,cancel(){this.cancelled=true},finished:new Promise(()=>{})};calls.push(anim);return anim}});
const RD=Object.assign(makeNode(),{dataset:{},classList:{contains:n=>n==='open'&&state.open,add(){},remove(){state.open=false}},replaceChildren(){},querySelectorAll:()=>[]});
const SC=makeNode();
const ctx={RD,SC,innerWidth:390,innerHeight:844,S:{cur:{id:'a'}},HID:card,returnCard:card,motionId:0,readerRun:0,closing:false,readerHistoryPending:false,prefetchTimer:0,closeAnimations:[],closeTimer:0,OPENED:['a'],reduced:()=>false,boxOf:()=>card,clearTimeout(){},setTimeout(fn,ms){timers.push({fn,ms});return timers.length},getComputedStyle:x=>x===RD?{transform:'matrix(0.94, 0, 0, 0.94, 78, 4)',opacity:'1'}:{opacity:'.25'},sweep:ids=>calls.push({sweep:[...ids]}),warmViews(){},pumpThumbnails(){},feedRefreshPending:false};
vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('function closeRect('),js.indexOf('function collapse(')),ctx);
const rect=vm.runInContext('closeRect(HID)',ctx);assert.equal(rect.width,60);assert.equal(rect.height,148);assert.match(vm.runInContext('closeTarget(closeRect(HID))',ctx),/scale\(0\.15[\d]+\)$/);
assert.match(vm.runInContext('closeTarget(null)',ctx),/scale\(0?\.96\)/);
vm.runInContext('closeR("zoom")',ctx);assert.equal(card.style.opacity,'');assert.equal(ctx.closing,true);assert.equal(calls.length,3);assert.equal(calls[0].frames[0].transform,'matrix(0.94, 0, 0, 0.94, 78, 4)');assert.equal(calls[0].options.duration,420);assert.equal(calls[1].frames[1].offset,.36);assert.equal(calls[1].frames.at(-1).opacity,0);
timers.find(t=>t.ms===505).fn();assert.equal(state.open,false);assert.equal(ctx.closing,false);assert.ok(calls.slice(0,3).every(a=>a.cancelled));assert.equal(calls.length,3);timers.find(t=>t.ms===130).fn();assert.deepEqual(calls.at(-1).sweep,['a']);
// A completed right swipe must be the *same* full animation as the button
// in every layout, never a partial finger-driven scale or shortened fade.
const buttonAnimations=calls.slice(0,3).map(a=>JSON.stringify([a.frames,a.options]));
ctx.document={getSelection:()=>({isCollapsed:true})};
ctx.openedAt=0;ctx.g=null;ctx.history={state:{r:1}};ctx.window={addEventListener(){}};ctx.$=()=>null;
ctx.nbr=()=>null;ctx.swapTo=()=>{throw Error('unexpected next article')};
vm.runInContext(js.slice(js.indexOf('function dismissArticle('),js.indexOf('// iOS may cancel pointer events')),ctx);
ctx.getComputedStyle=x=>x===RD?{transform:'matrix(0.94, 0, 0, 0.94, 78, 4)',opacity:'1'}:{opacity:'.25'};
const start=()=>{state.open=true;calls.length=0;timers.length=0;ctx.S.cur={id:'a'};ctx.HID=card;ctx.returnCard=card;ctx.OPENED=['a'];RD.style={};SC.style={};card.style.opacity='0';ctx.g=null;ctx.closing=false;};
ctx.target={closest:()=>null};ctx.event={cancelable:true,preventDefault(){this.prevented=true}};
for(const layout of ['modern','magazine','mosaic']){
  start();ctx.S.layout=layout;
  vm.runInContext('startReaderGesture(target,1,18,200);moveReaderGesture(1,135,202,event)',ctx);
  assert.equal(ctx.g.on,1);assert.equal(ctx.event.prevented,true);assert.equal(RD.style.transform,undefined);assert.equal(calls.length,0);
  vm.runInContext('endReaderGesture(1,false,135,202)',ctx);
  assert.deepEqual(calls.map(a=>JSON.stringify([a.frames,a.options])),buttonAnimations);
  assert.equal(calls[0].options.duration,420);
}
// A canceled or insufficient swipe never changes reader transforms or closes it.
start();ctx.S.layout='modern';vm.runInContext('startReaderGesture(target,1,50,200);moveReaderGesture(1,75,201,event);endReaderGesture(1,true)',ctx);
assert.equal(ctx.closing,false);assert.equal(calls.length,0);assert.equal(RD.style.transform,undefined);
start();vm.runInContext('startReaderGesture(target,1,50,200);moveReaderGesture(1,58,290,event);endReaderGesture(1,false,58,290)',ctx);assert.equal(ctx.closing,false);
assert.match(html,/function back\(\)\{dismissArticle\(\)\}/);assert.match(html,/if\(q\.on===1\)\{if\(!cancel.*?back\(\)/);
assert.equal(vm.runInContext('swipeMode("modern",false,90,8)',ctx),1);
assert.equal(vm.runInContext('swipeMode("magazine",false,90,8)',ctx),1);
assert.equal(vm.runInContext('swipeMode("mosaic",false,90,8)',ctx),1);
assert.equal(vm.runInContext('swipeMode("modern",false,-90,8)',ctx),2);
assert.equal(vm.runInContext('swipeMode("modern",false,40,90)',ctx),0);
// Reader actions share the feed's velocity and idle rules, including resets.
const classes=()=>{const set=new Set();return {contains:x=>set.has(x),toggle(x,on){if(on)set.add(x);else set.delete(x)}}};
const backButton={classList:classes()},toolbar={classList:classes()},pg={style:{}},readerClasses=classes();
let scrollHandler,clock=[],seq=0,now=0,alive=true;
const rs={scrollTop:0,scrollHeight:1600,clientHeight:700,addEventListener(n,fn){scrollHandler=fn}};
const scrollCtx={RD:{querySelector:()=>toolbar,classList:readerClasses},performance:{now:()=>now},requestAnimationFrame:fn=>{clock.push({fn,ms:0,id:++seq});return seq},setTimeout:(fn,ms)=>{clock.push({fn,ms,id:++seq});return seq},clearTimeout:id=>{clock=clock.filter(x=>x.id!==id)},toggleReaderAppearance(){},toggleSourceTray(){},rs,pg,backButton,Math,active:()=>alive};
vm.createContext(scrollCtx);
vm.runInContext(js.slice(js.indexOf('const FAB_IDLE_MS='),js.indexOf('let lastY=0,fabT=')),scrollCtx);
vm.runInContext(js.slice(js.indexOf('function installReaderScroll('),js.indexOf('// Keep the outgoing article')),scrollCtx);
const reveal=vm.runInContext('installReaderScroll(rs,pg,backButton,active,false)',scrollCtx);
const step=(y,t,hidden)=>{now=t;rs.scrollTop=y;scrollHandler();const frame=clock.find(x=>x.ms===0);clock=clock.filter(x=>x!==frame);frame.fn();assert.equal(toolbar.classList.contains('hid'),hidden);assert.equal(backButton.classList.contains('gone'),hidden)};
step(100,16,true);assert.match(pg.style.transform,/scaleX/);
step(130,32,true);step(124,48,false);step(160,64,true);
for(let i=1;i<=5;i++)step(160+i*2,64+i*20,i!==5);
step(220,180,true);assert.equal(clock.filter(x=>x.ms===170).length,1);clock.find(x=>x.ms===170).fn();assert.ok(!toolbar.classList.contains('hid'));
step(300,200,true);reveal();assert.ok(!backButton.classList.contains('gone'));
step(900,216,false);step(400,232,false);step(450,248,true);
readerClasses.toggle('page-framed',true);step(500,264,false);readerClasses.toggle('page-framed',false);
step(600,280,true);alive=false;clock.find(x=>x.ms===170).fn();assert.ok(toolbar.classList.contains('hid'));
assert.match(html,/RD.addEventListener\("touchmove",[\s\S]*?passive:false/);
assert.match(html,/function activateTab\(v\)/);
assert.match(html,/NV.addEventListener\("touchend"/);
assert.match(html,/\.filter\(vis\)\.sort\(newestStoryFirst\)\.slice\(0,10\)\.map\(\(a,i\)=>\{\s*const card=S\.layout==="mosaic"\?mosaicTile/);assert.match(html,/\.strip\{[^}]*overflow-x:auto/);
console.log('PASS: clipped card geometry, uniform scaling, identical full animation for all swipe/button paths, canceled swipes, shared speed-aware reader controls, coordinated fade/cleanup, delayed read-card sweep and ten-article source limit');
