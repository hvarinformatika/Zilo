const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),net=require('node:net'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
(async()=>{
 const listener=net.createServer();await new Promise(r=>listener.listen(0,"127.0.0.1",r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const origin="http://127.0.0.1:"+port,server=spawn(process.execPath,["server.js"],{env:{...process.env,PORT:String(port),ACCESS_KEY:"fixture"},stdio:["ignore","pipe","inherit"]});
 const wrong=crypto.randomBytes(32).toString("hex"),right=crypto.randomBytes(32).toString("hex"),empty=crypto.randomBytes(32).toString("hex");
 const post=async(code,colors)=>{const response=await fetch(origin+"/api/palette/sync",{method:"POST",headers:{"x-key":"fixture","x-zulse-palette-key":code,"content-type":"application/json"},body:JSON.stringify({colors})});assert.equal(response.status,200);return (await response.json()).update};
 try{
  await new Promise((resolve,reject)=>{server.stdout.once("data",resolve);server.once("exit",()=>reject(Error("server exited")))});
  const first=await post(right,["#bd2450","#f1b6c8"]);
  const nodes={"#set":{classList:{contains:()=>true}},"#paletteEasyStatus":{},"#paletteSyncStatus":{},"#sheetHost [data-palette-check]":{},"#sheetHost .sync-state small":{},"#paletteExistingCode":{value:empty}};
  const ctx={Math,Number,Object,Array,Set,Date,console,AbortController,setTimeout,clearTimeout,document:{hidden:false},$:q=>nodes[q],fetch:(url,opts)=>fetch(origin+url,opts)};
  vm.createContext(ctx);
  const run=x=>vm.runInContext(x,ctx);
  run(js.slice(js.indexOf('const clamp='),js.indexOf('let S=')));
  run(`let S={hue:265,lt:"dyn",dk:"dyn",colorStyle:"tonal",paletteSyncCode:"${wrong}",paletteSyncEnabled:true,paletteSyncRevision:"",paletteSyncLast:0};
    let VER=0,paletteSyncBusy=null,paletteSyncStatus="",restoringBackup=false,KEY="fixture",SEL=null,lastFeedScroll=0,shortcutEasyFor="",shortcutEasyURL="",shortcutEasyError="",currentTheme;
    const RD={classList:{contains:()=>false}},shortcutAvailable=()=>true;
    function persist(){} function theme(){currentTheme=themePalette(S,false)} function refreshFeedView(){} function toast(){} function showShortcutSettings(){}
    async function importRequest(url,opts){const r=await fetch(url,{...opts,headers:{...opts.headers,"x-key":KEY}});const j=await r.json();if(!r.ok)throw Error(j.error);return j}
  `);
  run(js.slice(js.indexOf('function paletteRecord('),js.indexOf('function paletteSwatches(')));
  run(js.slice(js.indexOf('function setRemoteColors('),js.indexOf('function applyNaturePalette(')));
  run(js.slice(js.indexOf('function onShortcutScreen('),js.indexOf('function disconnectShortcut(')));
  await run('checkShortcutPalette(true)');assert.match(nodes["#paletteSyncStatus"].textContent,/No palette received/);
  await run('reconnectShortcutPalette()');assert.equal(run('S.paletteSyncCode'),wrong);
  nodes["#paletteExistingCode"].value=right;await run('reconnectShortcutPalette()');
  assert.equal(run('S.paletteSyncCode'),right);assert.equal(run('S.paletteSyncRevision'),first.revision);const color=run('currentTheme.acc');
  run('S.seed={h:230,c:.2,l:.6};S.hue=230;S.w=0;S.colorOrigin="preset";theme()');assert.notEqual(run('currentTheme.acc'),color);
  await run('checkShortcutPalette()');assert.equal(run('S.colorOrigin'),"preset");
  await run('checkShortcutPalette(true)');assert.equal(run('currentTheme.acc'),color);assert.equal(run('S.colorOrigin'),"wallpaper");
  assert.equal(nodes["#sheetHost [data-palette-check]"].disabled,false);
  await new Promise(r=>setTimeout(r,2050));const second=await post(right,["#216fa1","#80bfdb"]);
  await run('checkShortcutPalette()');assert.equal(run('S.paletteSyncRevision'),second.revision);assert.notEqual(run('currentTheme.acc'),color);
  assert.match(nodes["#paletteSyncStatus"].textContent,/applied/);assert.match(html,/\["focus","pageshow","online"\]/);
  assert.match(html,/setInterval\(\(\)=>checkShortcutPalette\(\),15000\)/);
  assert.doesNotMatch(fs.readFileSync('pwa-worker.js','utf8'),/ASSETS=.*api\/palette/);
  console.log("PASS: actual local HTTP POST/GET, mismatch diagnostic, verified reconnect, same-revision reapplication, auto sync, dynamic theme computation and no API caching");
 }finally{server.kill()}
})().catch(e=>{console.error(e);process.exit(1)});
