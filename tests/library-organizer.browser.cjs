const fs=require("node:fs"),assert=require("node:assert/strict"),{chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,colorScheme:"dark"});
  const urls=["https://fixture.test/alpha","https://fixture.test/beta","https://fixture.test/gamma"];
  await context.addInitScript(urls=>{if(!localStorage.getItem("zulse"))localStorage.setItem("zulse",JSON.stringify({setup:1,layout:"modern",libraryVersion:1,feedMigration:3,subs:[{name:"Alpha News",url:urls[0],folder:"News"},{name:"Beta Sports",url:urls[1],folder:"Sport"},{name:"Gamma News",url:urls[2],folder:"News"}],topics:["News","Sport","Empty"],order:["News","Sport","Empty"],feedOrder:urls,saved:{saved:{id:"saved",link:"https://fixture.test/story",t:"Saved story",src:"Alpha News",f:"News",ts:1}},read:{saved:4}}))},urls);
  await context.route("**/*",route=>{const u=new URL(route.request().url());if(u.origin!=="https://zilo.test")return route.abort();if(u.pathname==="/")return route.fulfill({body:fs.readFileSync("index.html","utf8"),contentType:"text/html"});if(u.pathname.startsWith("/vendor/"))return route.fulfill({body:fs.readFileSync("."+u.pathname),contentType:"application/javascript"});if(u.pathname==="/feeds.opml")return route.fulfill({body:"<opml><body/></opml>",contentType:"text/xml"});if(u.pathname==="/api/fetch")return route.fulfill({body:"<rss><channel/></rss>",headers:{"x-zulse-url":encodeURIComponent(u.searchParams.get("url"))}});return route.fulfill({body:"{}",contentType:"application/json"})});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto("https://zilo.test/");await page.waitForFunction(()=>window.DOMPurify&&FO().length===3);
  await page.evaluate(()=>sheet(setHTML()));await page.locator('[data-settings-section="sources"]').click();assert.match(await page.locator(".settings-detail").innerText(),/3 topics · 3 sources/);
  await page.locator('.settings-detail [data-ord]').click();assert.equal(await page.locator("[data-sort-key]").count(),3);
  await page.locator("#organizerSearch").fill("beta");assert.equal(await page.locator("[data-sort-key]:visible").count(),1);assert.equal(await page.locator("[data-sort-key]:visible").getAttribute("data-sort-key"),"Sport");assert.equal(await page.locator("[data-sort-key]:visible [data-sort-handle]").isDisabled(),true);
  await page.locator("[data-toggle-reorder]").click();assert.equal(await page.locator("#organizerSearch").count(),0);
  await page.locator('[data-sort-key="Sport"] [data-move-organizer="-1"]').click();assert.deepEqual(await page.evaluate(()=>FO().map(x=>x.n)),["Sport","News","Empty"]);
  await page.locator("[data-toggle-reorder]").click();await page.locator('[data-organize-topic="News"]').click();await page.locator("[data-toggle-reorder]").click();
  await page.locator('[data-sort-key="https://fixture.test/gamma"] [data-move-organizer="-1"]').click();assert.deepEqual(await page.evaluate(()=>orderedFeeds(FO().find(g=>g.n==="News")).map(x=>x.name)),["Gamma News","Alpha News"]);
  await page.locator('[data-toggle-reorder]').click();await page.locator('[data-add-topic="News"]').click();assert.equal(await page.locator("#addTopicSelect").inputValue(),"News");
  await page.locator("#catalogCategory").selectOption("Sport");assert.ok(await page.locator(".discover-sheet .cr[data-c=Sport]:visible").count());assert.equal(await page.locator(".discover-sheet .cr[data-c=News]:visible").count(),0);
  await page.locator("#q").fill("Sports Illustrated");assert.ok(await page.locator(".discover-sheet .cr:visible").count());await page.locator(".discover-sheet .cr:visible button").first().click();assert.ok(await page.evaluate(()=>S.subs.some(x=>x.name.includes("Sports Illustrated")&&x.folder==="News")));
  await page.locator("[data-manage-add-back]").click();assert.equal(await page.locator(".library-organizer h2").innerText(),"News");
  await page.locator('[data-sort-key="https://fixture.test/gamma"] [data-manage-feed]').last().click();await page.locator("#sourceFolder").selectOption("Sport");await page.locator("[data-save-feed]").click();assert.ok(await page.evaluate(()=>S.subs.some(x=>x.name==="Gamma News"&&x.folder==="Sport")));
  await page.locator("[data-organize-back]").click();await page.locator("[data-new-topic]").click();await page.locator("#topicName").fill("Tennis");await page.locator("[data-save-topic]").click();assert.ok(await page.locator('[data-organize-topic="Tennis"]').count());
  await page.locator("[data-organizer-exit]").click();assert.equal(await page.locator('.settings-detail[data-section="sources"]').count(),1);
  // Same organizer reachable from Magazine and Mosaic; no duplicated state.
  await page.evaluate(()=>{shut();switchLayout("magazine");sheet(magazineSectionsHTML(),"side")});await page.locator(".mag-sections [data-ord]").click();assert.equal(await page.locator(".library-organizer").count(),1);
  await page.locator("[data-organizer-exit]").click();assert.equal(await page.locator(".mag-sections").count(),1);
  await page.evaluate(()=>{shut();switchLayout("mosaic");sheet(sourceDirectoryHTML())});await page.locator('[data-organizer-open-topic="Sport"]').click();assert.equal(await page.locator(".library-organizer h2").innerText(),"Sport");
  // Verified exact SI Google Discover SVG, even without alt text or enclosing anchor.
  const result=await page.evaluate(()=>{
   const logo="https://assets.minutemediacdn.com/platform/google_discover_icon.svg",photo="https://images2.minutemediacdn.com/editorial/game-photo.jpg",base="https://www.si.com/nfl/story",p="The teams prepared for the next game and reviewed their strategy. ".repeat(20);
   const html='<article><div itemprop="articleBody"><p>'+p+' BEFORE</p><div><img src="'+logo+'"></div><figure><img src="'+photo+'"><figcaption>Real game photo</figcaption></figure><p>Add us as a preferred source on Google</p><p>'+p+' AFTER</p></div></article>';
   const a={id:base,link:base,t:"Sports fixture",src:"Sports Illustrated",f:"Sport",ts:Date.now(),img:logo,leadImg:logo};
   const data=extractEditorial({html,base},a);
   return {body:data.ch,rejected:data.rejectedImages,logo:photoCandidate(logo,base),variant:photoCandidate("https://cdn.example/google-discover-icon.png",base),photo:photoCandidate(photo,base),editorial:photoCandidate("https://media.thenextweb.com/2026/10/amazon-logo-smartphone-wooden-table-1.jpg",base)};
  });
  assert.equal(result.logo,"");assert.equal(result.variant,"");assert.ok(result.rejected.includes("https://assets.minutemediacdn.com/platform/google_discover_icon.svg"));assert.doesNotMatch(result.body,/google_discover_icon|Add us as a preferred source/);assert.match(result.body,/BEFORE/);assert.match(result.body,/AFTER/);assert.ok(result.photo&&result.editorial);
  assert.equal(await page.evaluate(()=>S.read.saved),4);assert.equal(await page.evaluate(()=>S.saved.saved.t),"Saved story");assert.deepEqual(errors,[]);
  console.log("PASS: topic/source search, reorder, subscribe into selected topic, category filter, move and create, origin navigation in all layouts, preserved saved/read state and exact Sports Illustrated promotion removal");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
