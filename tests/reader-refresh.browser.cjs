const {chromium}=require("playwright"),fs=require("node:fs"),assert=require("node:assert/strict");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--no-zygote"]});
 try{
 const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:2});
 const subs=Array.from({length:11},(_,i)=>({name:"Source "+i,folder:"News",url:"https://publisher.test/feed"+i}));
 const story="https://publisher.test/story",headline="A very detailed headline for a test article",now=Date.now();
 await context.addInitScript(({subs,story,headline,now})=>{localStorage.setItem("zulse",JSON.stringify({layout:"magazine",setup:1,libraryVersion:1,feedMigration:4,topics:["News"],order:["News"],subs,rd:"dim"}));localStorage.setItem("zulse-items",JSON.stringify({[subs[0].url]:[{id:story,link:story,t:headline,src:subs[0].name,feedURL:subs[0].url,f:"News",ts:now,sum:"OLD FEED SUMMARY",img:"https://publisher.test/cover.png"}]}))},{subs,story,headline,now});
 let releaseSlow;const slow=new Promise(r=>releaseSlow=r);let releaseArticle;const article=new Promise(r=>releaseArticle=r);
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==","base64");
 await context.route("**/*",async r=>{const u=new URL(r.request().url());if(u.origin==="https://publisher.test"){if(u.pathname==="/cover.png"){await sleep(600);return r.fulfill({contentType:"image/png",body:png})}return r.abort()}if(u.origin!=="https://zilo.test")return r.abort();
 if(u.pathname==="/")return r.fulfill({contentType:"text/html",body:fs.readFileSync("index.html","utf8")});
 if(u.pathname.startsWith("/vendor/"))return r.fulfill({contentType:"text/javascript",body:fs.readFileSync("."+u.pathname)});
 if(u.pathname==="/feeds.opml")return r.fulfill({contentType:"text/xml",body:"<opml><body/></opml>"});
 if(u.pathname==="/api/fetch"){const target=u.searchParams.get("url");if(target===story){await article;return r.fulfill({contentType:"text/html",body:"<html><head><meta property='og:image' content='https://publisher.test/cover.png'></head><body><article><h1>"+headline+"</h1><ul><li></li><li>Email</li><li>Instagram</li></ul><p>FINAL FULL ARTICLE. This is the real editorial content, with a much longer paragraph that should appear all at once and should not be replaced after the article opening animation has ended.</p><p>Here is another complete paragraph of useful editorial prose, with enough text to ensure the article is treated as a full story.</p></article></body></html>",headers:{"x-zulse-url":encodeURIComponent(story),"x-zilo-frame":"blocked"}})}
 const n=subs.findIndex(s=>s.url===target);if(n===10)await slow;const link=n===0?story:"https://publisher.test/story"+n;return r.fulfill({contentType:"text/xml",body:"<rss><channel><item><title>"+(n===0?headline:"New story "+n)+"</title><link>"+link+"</link><description>OLD FEED SUMMARY</description><pubDate>"+new Date(now-n*60000).toUTCString()+"</pubDate><enclosure url='https://publisher.test/cover.png' type='image/png'/></item></channel></rss>"})}
 return r.fulfill({contentType:"application/json",body:"{}"})});
 const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto("https://zilo.test/");await page.waitForFunction(()=>typeof LP!=="undefined"&&LP&&!!REG["https://publisher.test/story"]);await page.waitForFunction(()=>Object.keys(ITEMS).length>4&&document.querySelectorAll(".mag-card").length>1);
 assert.equal(await page.evaluate(()=>!!LP),true,"fast feeds displayed before final slow feed");
 await page.evaluate(story=>{void openR(REG[story],null,0)},story);
 await page.waitForTimeout(475);
 assert.equal(await page.locator("#readerPending").isVisible(),true);assert.equal(await page.locator("#body").isVisible(),false);
 const before=await page.locator("#rs .art > h1").boundingBox();assert.ok(before);
 releaseArticle();await page.waitForFunction(()=>!document.querySelector("#rs .art").hasAttribute("data-pending"));await page.waitForTimeout(200);
 assert.equal(await page.locator("#readerPending").isVisible(),false);assert.match(await page.locator("#body").innerText(),/FINAL FULL ARTICLE/);assert.equal(await page.locator("#body ul").count(),0);
 const after=await page.locator("#rs .art > h1").boundingBox();assert.equal(after.y,before.y);assert.equal(after.height,before.height);
 const coverBefore=await page.locator("#cv").boundingBox();await page.waitForTimeout(700);const coverAfter=await page.locator("#cv").boundingBox();assert.equal(coverBefore?.height,coverAfter?.height);
 releaseSlow();await page.waitForFunction(()=>!LP);assert.deepEqual(errors,[]);
 console.log("PASS: cached startup, progressive refresh despite slow source, no summary flash, stable headline and fixed cover geometry, social menu removed");

 }catch(e){throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
