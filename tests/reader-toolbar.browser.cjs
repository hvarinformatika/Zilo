const assert=require("node:assert/strict"),net=require("node:net"),{spawn}=require("node:child_process"),{chromium}=require("playwright");
(async()=>{
 const listener=net.createServer();await new Promise(r=>listener.listen(0,"127.0.0.1",r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const origin="http://127.0.0.1:"+port,server=spawn(process.execPath,["server.js"],{env:{...process.env,PORT:String(port),ACCESS_KEY:""},stdio:["ignore","pipe","inherit"]});
 const story="https://publisher.test/story",headline="A long article to test scrolling",para="The editorial reader preserves the visible position of every paragraph while the floating toolbar appears and disappears. Reading smoothly across different themes and screen sizes is important. ";
 let browser;
 try{
  await new Promise((resolve,reject)=>{server.stdout.once("data",resolve);server.once("exit",()=>reject(Error("server exited")))});
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
  for(const [path,layout,viewport,mobile,scheme] of [
   ["/","modern",{width:1100,height:800},false,"light"],
   ["/ios","magazine",{width:393,height:852},true,"light"],
   ["/android","mosaic",{width:360,height:800},true,"dark"]
  ]){
   const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,colorScheme:scheme});
   await context.addInitScript(layout=>{if(window===window.top)localStorage.setItem("zulse",JSON.stringify({layout,setup:1,libraryVersion:1,feedMigration:4,subs:[],topics:[],rd:"dim",readerBack:true}))},layout);
   let framePolicy="blocked";
   await context.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin&&u.pathname==="/api/fetch")return r.fulfill({contentType:"text/html",body:"<html><body><article><h1>"+headline+"</h1>"+Array.from({length:75},(_,i)=>"<p>"+i+". "+para+"</p>").join("")+"</article></body></html>",headers:{"x-zulse-url":encodeURIComponent(story),"x-zilo-frame":framePolicy}});
    if(u.origin===origin)return r.continue();
    if(u.origin==="https://publisher.test"&&u.pathname==="/story")return r.fulfill({contentType:"text/html",body:"<p>Publisher page</p>"});
    return r.abort();
   });
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(origin+path);
   await page.waitForFunction(()=>typeof openR==="function"&&typeof S!=="undefined");
   const article={id:story,link:story,t:headline,src:"Fixture",f:"News",ts:Date.now(),sum:para};
   await page.evaluate(a=>openR(a,null,0),article);
   await page.waitForFunction(()=>RD.classList.contains("open")&&!RD.classList.contains("moving")&&document.querySelector("#body").innerText.length>5000);
   const geometry=()=>page.evaluate(()=>{const rs=document.querySelector("#rs"),tb=document.querySelector(".tb"),rr=rs.getBoundingClientRect(),r=RD.getBoundingClientRect(),style=getComputedStyle(tb);return {bottom:rr.bottom,edge:r.bottom,height:rs.clientHeight,scrollHeight:rs.scrollHeight,blur:style.backdropFilter,background:style.backgroundColor,toolbarBottom:tb.getBoundingClientRect().bottom}});
   const before=await geometry();assert.equal(before.bottom,before.edge);assert.match(before.blur,/blur\(20px\)/);assert.match(before.background,/0\.66|66%/);assert.ok(before.toolbarBottom<before.bottom);
   const scroll=async(delta,frames)=>page.evaluate(async({delta,frames})=>{const rs=document.querySelector("#rs");for(let i=0;i<frames;i++){rs.scrollTop+=delta;await new Promise(requestAnimationFrame)}},{delta,frames});
   const hidden=()=>page.locator(".tb").evaluate(e=>e.classList.contains("hid"));
   await scroll(40,34);assert.equal(await hidden(),true,path+" fast down");assert.equal(await page.locator(".tb").evaluate(e=>getComputedStyle(e).pointerEvents),"none");
   const during=await geometry();assert.equal(during.height,before.height);assert.equal(during.scrollHeight,before.scrollHeight);assert.equal(during.bottom,before.bottom);
   await scroll(1,12);assert.equal(await hidden(),false,path+" slow down");
   await scroll(42,8);assert.equal(await hidden(),true);await scroll(-20,3);assert.equal(await hidden(),false,path+" reverse");
   await scroll(45,8);assert.equal(await hidden(),true);await page.waitForFunction(()=>!document.querySelector(".tb").classList.contains("hid"));await page.waitForTimeout(380);
   await page.locator(".tb [data-aa]").click();assert.equal(await page.locator(".aa").isVisible(),true);await page.locator(".aa [data-s='1']").click();await page.locator(".tb [data-aa]").click();
   await page.locator(".tb [data-sv]").click();assert.equal(await page.locator(".tb [data-sv]").getAttribute("aria-pressed"),"true");
   await page.locator("#readerPage").click();assert.equal(await page.locator("#pageBar").isVisible(),true);assert.equal(await page.locator("#pageFrame").isVisible(),false);
   await page.locator("#readerMagazine").click();assert.equal(await page.locator("#pageBar").isVisible(),false);
   await page.evaluate(()=>{const rs=document.querySelector("#rs");rs.scrollTop=rs.scrollHeight});await page.waitForFunction(()=>!document.querySelector(".tb").classList.contains("hid"));await page.waitForTimeout(360);
   const last=await page.locator("#more").boundingBox(),back=await page.locator(".back").boundingBox(),tb=await page.locator(".tb").boundingBox();assert.ok(last.y+last.height<=Math.min(back.y,tb.y)+1,"last article action stays above both floating controls");
   // Reopen with an allowed cross-origin publisher iframe: controls stay available.
   framePolicy="allowed";const second={...article,id:story+"2",link:story+"?2"};
   await page.evaluate(a=>openR(a,null,0),second);await page.locator("#readerPage").click();await page.waitForFunction(()=>RD.classList.contains("page-framed"));assert.equal(await hidden(),false);assert.equal(await page.locator("#pageFrame").isVisible(),true);
   await page.locator("[data-page-preview]").click();assert.equal(await page.locator("#pageFrame").isVisible(),false);
   await page.locator(".back").click();await page.waitForFunction(()=>!RD.classList.contains("open"));assert.deepEqual(errors,[]);
   console.log("PASS",path,layout,scheme,"overlay, velocity, reverse, idle, end clearance, text size, save, Page/Magazine and iframe fallback");
   await context.close();
  }
 }finally{if(browser)await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exit(1)});
