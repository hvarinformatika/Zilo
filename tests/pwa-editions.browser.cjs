const fs=require("node:fs"),assert=require("node:assert/strict"),net=require("node:net"),{spawn}=require("node:child_process"),{chromium}=require("playwright");
(async()=>{
 const listener=net.createServer();await new Promise(r=>listener.listen(0,"127.0.0.1",r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const origin="http://127.0.0.1:"+port,server=spawn(process.execPath,["server.js"],{env:{...process.env,PORT:String(port),ACCESS_KEY:"",PUBLIC_URL:origin,INOREADER_ID:"fixture",INOREADER_SECRET:"fixture"},stdio:["ignore","pipe","inherit"]});
 let browser;
 try{
  await new Promise((resolve,reject)=>{server.stdout.once("data",resolve);server.once("exit",()=>reject(Error("server exited")))});
  for(const [path,name] of [["/","Zilo"],["/ios","Zilo for iPhone"],["/android","Zilo for Android"],["/ios/","Zilo for iPhone"],["/android/","Zilo for Android"]]){
   const response=await fetch(origin+path);assert.equal(response.status,200);assert.match(await response.text(),new RegExp("<title>"+name+"</title>"));
  }
  for(const edition of ["ios","android"]){
   const response=await fetch(origin+"/manifest-"+edition+".webmanifest");assert.match(response.headers.get("content-type"),/application\/manifest\+json/);
   const m=await response.json();assert.equal(m.id,"/"+edition);assert.equal(m.start_url,"/"+edition);assert.equal(m.scope,"/"+edition);assert.equal(m.display,"standalone");
   for(const i of m.icons){const r=await fetch(origin+i.src);assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.readUInt32BE(16),Number(i.sizes.split("x")[0]));assert.equal(b.readUInt32BE(20),Number(i.sizes.split("x")[1]))}
  }
  assert.equal((await fetch(origin+"/ios/unknown")).status,404);
  // OAuth state binds the return route; arbitrary return destinations are never honored.
  for(const [edition,expected] of [["ios","/ios"],["android","/android"],["https://evil.example","/"]]){
   const start=await fetch(origin+"/api/import/start?provider=inoreader&edition="+encodeURIComponent(edition),{method:"POST"});assert.equal(start.status,200);
   const state=new URL((await start.json()).url).searchParams.get("state"),cookie=start.headers.get("set-cookie").split(";")[0];
   const denied=await fetch(origin+"/auth/inoreader/callback?error=denied&state="+state,{redirect:"manual",headers:{cookie}});
   assert.equal(denied.status,303);assert.equal(denied.headers.get("location"),expected+"#import=denied");
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
  const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,colorScheme:"light",userAgent:"Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/130.0 Mobile"});
  await context.addInitScript(()=>{if(!localStorage.getItem("zulse"))localStorage.setItem("zulse",JSON.stringify({setup:1,layout:"modern",rd:"dim",seed:{h:215,c:.15,l:.6},hue:215,libraryVersion:1,feedMigration:3,subs:[],topics:[],paletteSyncCode:"a".repeat(64),paletteSyncEnabled:false,saved:{"fixture":{id:"fixture",link:"https://example.test/fixture",t:"Saved fixture",src:"Fixture",f:"News",ts:1}},read:{fixture:1}}))});
  await context.route("https://**/*",r=>r.abort());
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/");await page.waitForFunction(()=>typeof S!=="undefined"&&typeof settingsSection!=="undefined");
  assert.equal(await page.evaluate(()=>ziloEdition),"universal");assert.equal(await page.locator('link[rel="manifest"]').count(),0);
  await page.goto(origin+"/ios");await page.waitForFunction(()=>typeof S!=="undefined"&&typeof settingsSection!=="undefined");
  assert.equal(await page.evaluate(()=>ziloPlatform),"ios");assert.equal(await page.locator('link[rel="manifest"]').getAttribute("href"),"/manifest-ios.webmanifest");
  await page.evaluate(()=>sheet(setHTML()));assert.equal(await page.locator("[data-settings-section]").count(),8);await page.locator('[data-settings-section="design"]').click();
  assert.equal(await page.locator("[data-shortcut-palette]").count(),1);assert.equal(await page.evaluate(()=>S.paletteSyncCode),"a".repeat(64));
  await page.locator('[data-settings-home]').first().click();await page.locator('[data-settings-section="feeds"]').click();await page.locator('[data-rd="show"]').click();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.goto(origin+"/android");await page.waitForFunction(()=>typeof S!=="undefined"&&typeof settingsSection!=="undefined");
  assert.equal(await page.evaluate(()=>ziloPlatform),"android-web");assert.equal(await page.evaluate(()=>S.rd),"show");assert.equal(await page.evaluate(()=>S.saved.fixture.t),"Saved fixture");assert.equal(await page.evaluate(()=>S.read.fixture),1);
  await page.evaluate(()=>sheet(setHTML()));await page.locator('[data-settings-section="design"]').click();
  assert.equal(await page.locator("[data-shortcut-palette]").count(),0);assert.match(await page.locator(".settings-detail").innerText(),/cannot read the system Monet/);
  const old=await page.evaluate(()=>S.seed.h);
  const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=64;c.height=64;const x=c.getContext("2d");x.fillStyle="#d72b45";x.fillRect(0,0,64,64);return c.toDataURL("image/png").split(",")[1]});
  await page.locator("#wp").setInputFiles({name:"wallpaper.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await page.waitForFunction(()=>S.colorOrigin==="wallpaper"&&S.wallColors.length>0);assert.notEqual(await page.evaluate(()=>S.seed.h),old);
  assert.equal(await page.evaluate(()=>S.paletteSyncCode),"a".repeat(64));
  const androidRadius=await page.locator(".settings-actions").first().evaluate(x=>getComputedStyle(x).borderRadius);assert.equal(androidRadius,"22px");
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.evaluate(()=>fetch("/api/config"));const keys=await page.evaluate(async()=>{const out=[];for(const k of await caches.keys())out.push(...(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname));return out});
  assert.ok(keys.includes("/ios")&&keys.includes("/android"));assert.ok(!keys.some(k=>k.startsWith("/api/")));
  // Offline only the static shell is available, not live API or new articles.
  await context.setOffline(true);await page.reload();await page.waitForFunction(()=>typeof S!=="undefined"&&S.colorOrigin==="wallpaper");
  assert.equal(await page.title(),"Zilo for Android");assert.equal(await page.evaluate(()=>S.saved.fixture.t),"Saved fixture");
  await context.setOffline(false);await page.goto(origin+"/");await page.waitForFunction(()=>typeof S!=="undefined"&&S.colorOrigin==="wallpaper");assert.equal(await page.evaluate(()=>S.rd),"show");assert.deepEqual(errors,[]);
  await context.close();
  console.log("PASS: live local HTTP routes and manifests, icon sizes, OAuth return validation, eight settings, Shortcut, Android wallpaper extraction, shared preferences/saved/read, edition style, service-worker offline shell and API exclusion");
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exit(1)});
