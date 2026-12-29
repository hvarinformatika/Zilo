const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage(),requested=[],origin="https://zilo.test",host="https://apnews.com/article/fixture",wrap="https://news.google.com/rss/articles/fixture";
  await page.route("**/*",route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
   if(u.pathname==="/")return route.fulfill({body:fs.readFileSync("index.html","utf8"),contentType:"text/html"});
   if(u.pathname.startsWith("/vendor/"))return route.fulfill({body:fs.readFileSync("."+u.pathname),contentType:"application/javascript"});
   if(u.pathname==="/api/fetch"){const target=u.searchParams.get("url");requested.push(target);
    if(target===wrap)return route.fulfill({body:'<meta property="og:url" content="'+host+'"><nav>GOOGLE NAVIGATION</nav>',headers:{"x-zulse-url":encodeURIComponent(target),"x-zilo-frame":"allowed"}});
    if(target===host)return route.fulfill({body:'<article><p>'+("Public original editorial prose. ".repeat(80))+'PUBLISHER END</p></article>',headers:{"x-zulse-url":encodeURIComponent(target),"x-zilo-frame":"blocked"}});
   }
   return route.fulfill({body:"<opml><body/></opml>",contentType:"text/xml"});
  });
  await page.goto(origin);await page.waitForFunction(()=>window.DOMPurify&&typeof fetchPublisherArticle==="function");
  const result=await page.evaluate(async({host,wrap})=>{
   const feed={url:"https://news.google.com/rss/search?q=when:7d+site:apnews.com",name:"AP"};
   const a=parse('<rss><channel><item><title>Fixture article with public text</title><link>'+wrap+'</link><source url="https://apnews.com">AP</source><description>Feed preview</description></item></channel></rss>',feed,"News")[0];
   const p=await fetchPublisherArticle(a);const data=extractEditorial(p,a);
   const html=x=>new DOMParser().parseFromString(x,"text/html");
   const legacy="https://news.google.com/rss/articles/"+btoa(String.fromCharCode(8,19,34,host.length)+host).replace(/=+$/,"").replace(/\+/g,"-").replace(/\//g,"_");
   const ambiguous=explicitPublisherLink(html('<meta property="og:url" content="'+host+'"><link rel="canonical" href="https://apnews.com/article/other">'),"apnews.com",wrap,a.t);
   const fake=publisherDestination("https://apnews.com.evil.example/article/fixture","apnews.com",wrap);
   const home=publisherDestination("https://apnews.com/","apnews.com",wrap);
   const direct=parse('<rss><channel><item><title>Fixture article with public text</title><link>'+wrap+'</link><source url="https://apnews.com">AP</source><description><![CDATA[<a href="'+host+'">Fixture article with public text</a>]]></description></item></channel></rss>',feed,"News")[0];
   await openR(a,null,0,[a.id]);document.querySelector("#readerPage").click();
   return {id:a.id,publisher:a.publisherURL,body:data.ch,base:p.base,direct:direct.publisherURL,ambiguous,fake,home,legacy:legacyPublisherLink(legacy,"apnews.com"),wrongLegacy:legacyPublisherLink(legacy,"different.example"),original:document.querySelector("#pageBar a").href,status:document.querySelector("#pageBar .page-info").textContent,frame:!!document.querySelector("#pageFrame iframe")};
  },{host,wrap});
  assert.equal(result.id,wrap);assert.equal(result.publisher,host);assert.equal(result.base,host);assert.equal(result.original,host);assert.match(result.body,/PUBLISHER END/);assert.doesNotMatch(result.body,/GOOGLE NAVIGATION/);assert.equal(result.direct,host);assert.equal(result.legacy,host);assert.equal(result.wrongLegacy,"");assert.equal(result.ambiguous,"");assert.equal(result.fake,"");assert.equal(result.home,"");assert.equal(result.frame,false);assert.ok(requested.includes(host));assert.ok(requested.includes(wrap));
  console.log("PASS: public wrapper resolution, preserved IDs, RSS and legacy destinations, domain validation, ambiguous rejection, original link and blocked embedding");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
