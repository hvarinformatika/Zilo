const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']});
 try{
 const ctx=await browser.newContext({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
 const topics=['News','Technology','Sport','Culture','Science','World affairs','Photography','Empty'];const subs=topics.slice(0,-1).flatMap((t,i)=>Array.from({length:3},(_,j)=>({name:t+' '+(j+1),url:'https://news.test/'+i+'/'+j,folder:t})));const now=Date.now();
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://zilo.test')return r.abort();if(u.pathname==='/api/fetch'){const feed=u.searchParams.get('url')||subs[0].url;const src=subs.find(s=>s.url===feed)||subs[0];return r.fulfill({body:'<rss><channel>'+Array.from({length:8},(_,i)=>'<item><title>'+src.name+' article '+i+' with a detailed news headline</title><link>'+src.url+'/'+i+'</link><description>Summary of story, some additional details</description><pubDate>'+new Date(now-i*60000).toUTCString()+'</pubDate></item>').join('')+'</channel></rss>',contentType:'text/xml'})}if(u.pathname==='/feeds.opml')return r.fulfill({body:'<opml><body/></opml>',contentType:'text/xml'});if(u.pathname==='/')return r.fulfill({body:fs.readFileSync('index.html','utf8'),contentType:'text/html'});return r.fulfill({body:'{}',contentType:'application/json'})});
 await ctx.addInitScript(({topics,subs})=>{if(localStorage.getItem('fixture'))return;localStorage.setItem('fixture','1');localStorage.setItem('zulse',JSON.stringify({layout:'magazine',rd:'dim',setup:1,libraryVersion:1,feedMigration:3,topics,order:topics,subs}))},{topics,subs});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('https://zilo.test/?version=37');await page.waitForFunction(()=>typeof LOADED!=='undefined'&&LOADED&&!LP);await page.locator('.mag-grid .mag-card').first().waitFor();await page.waitForTimeout(500);
 const cdp=await ctx.newCDPSession(page);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y}]});
 async function drag(x,y,moves,{before,finish='touchEnd',pause=0}={}){await touch('touchStart',x,y);for(const [dx,dy] of moves){await touch('touchMove',x+dx,y+dy);await page.waitForTimeout(32)}if(before)await before();if(pause)await page.waitForTimeout(pause);await touch(finish,x,y);await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await page.waitForTimeout(70)}
 async function check(topic){assert.equal(await page.evaluate(()=>S.f),topic);const active=page.locator('.magazine-topics .chip[aria-pressed=true]');assert.equal(await active.getAttribute('data-f'),topic);const inside=await active.evaluate(el=>{const r=el.getBoundingClientRect(),s=el.parentElement.getBoundingClientRect();return r.left>=s.left-1&&r.right<=s.right+1});assert.equal(inside,true);assert.equal(await page.locator('.mag-preview,.mag-topic-indicator,.mag-title-next').count(),0);assert.equal(await page.evaluate(()=>RD.classList.contains('open')),false);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.equal(await page.locator('.lt h1').innerText(),topic==='All'?'Top Stories':topic);assert.equal(await page.locator('#ht').innerText(),topic==='All'?'Top Stories':topic)}
 async function checkSync(){const v=await page.evaluate(()=>{const g=magazineGesture||magazineTransition.g,c=g.chrome,p=g.progress;return {p,ind:c.indicator.style.width,x:c.indicator.style.transform,w:c.pill.fromW+(c.pill.toW-c.pill.fromW)*p,expectedX:c.pill.fromX+(c.pill.toX-c.pill.fromX)*p,scroll:c.strip.scrollLeft,expectedScroll:c.start+(c.target-c.start)*p,title:Number(c.titles[0].next.style.opacity),header:Number(c.titles[1].next.style.opacity)}});assert.ok(v.p>0&&v.p<1);assert.ok(Math.abs(parseFloat(v.ind)-v.w)<.1);assert.ok(Math.abs(parseFloat(v.x.slice(12))-v.expectedX)<.1);assert.ok(Math.abs(v.scroll-v.expectedScroll)<2);assert.ok(Math.abs(v.p-v.title)<.00001);assert.ok(Math.abs(v.p-v.header)<.00001)}
 async function tapTopic(topic){await page.evaluate(topic=>{document.querySelector('.magazine-topics [data-f="'+topic+'"]').click()},topic);await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await check(topic)}
 await check('All');const top=await page.locator('.mag-card .row').first().boundingBox();let y=top.y+Math.min(top.height/2,80);
 // Build adjacent previews ahead of interaction, then promote actual incoming DOM.
 assert.ok(await page.evaluate(()=>magazinePreviewCache.has('News')));
 await drag(305,y,[[-15,0],[-45,2],[-85,1],[-145,1]],{before:async()=>{assert.equal(await page.evaluate(()=>S.f),'All');assert.equal(await page.locator('.mag-preview').count(),1);await checkSync()}});await check('News');
 await drag(95,y,[[15,0],[45,0],[85,1],[147,1]]);await check('All');
 await drag(305,y,[[-15,0],[-30,1]],{pause:160});await check('All');
 await drag(95,y,[[25,0],[80,0],[145,1]]);await check('All');
 await drag(305,y,[[-15,0],[-85,0]],{finish:'touchCancel'});await check('All');
 await page.locator('.magazine-topics [data-f="News"]').tap();await page.waitForFunction(()=>!magazineTransition&&S.f==='News');await check('News');await drag(95,y,[[15,0],[65,0],[148,0]]);await check('All');
 // The tap and swipe are rendered by the same progress calculation.
 await page.evaluate(()=>{window.originalStrip=document.querySelector('.magazine-topics');document.querySelector('.magazine-topics [data-f="Photography"]').click();window.incomingPage=document.querySelector('.mag-preview')});await page.waitForTimeout(75);await checkSync();await page.waitForFunction(()=>!magazineTransition);await check('Photography');
 assert.equal(await page.evaluate(()=>window.originalStrip===document.querySelector('.magazine-topics')&&window.incomingPage===document.querySelector('.mag-page')),true);
 // Rapid taps queue the most recent target and never jump to the intermediate page.
 await page.evaluate(()=>{document.querySelector('[data-f="Sport"]').click();document.querySelector('[data-f="News"]').click();window.queued=magazineTransition.queuedTopic});assert.equal(await page.evaluate(()=>window.queued),'News');await page.waitForFunction(()=>!magazineTransition&&S.f==='News');await check('News');
 // Catch a settling page with a touch, then release to resume the same snap.
 await page.evaluate(()=>document.querySelector('[data-f="Technology"]').click());await page.waitForTimeout(65);
 await touch('touchStart',200,y);await page.waitForTimeout(20);assert.equal(await page.evaluate(()=>magazineGesture?.caught),true);await touch('touchEnd',200,y);await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await check('Technology');
 // A fresh reverse gesture can pull an interrupted transition back.
 await page.evaluate(()=>document.querySelector('[data-f="Sport"]').click());await page.waitForTimeout(55);
 await drag(70,y,[[15,0],[75,0],[150,0],[230,0]],{before:async()=>assert.equal(await page.evaluate(()=>magazineGesture?.caught),true)});await check('Technology');
 // Empty topics and motion accessibility stay usable.
 await tapTopic('Empty');const empty=await page.locator('.mag-empty').boundingBox();y=empty.y+60;
 await page.emulateMedia({reducedMotion:'reduce'});await drag(95,y,[[15,0],[60,0],[150,0]],{before:async()=>assert.equal(await page.locator('.mag-preview').count(),0)});await check('Photography');
 await page.emulateMedia({reducedMotion:'no-preference'});const box=await page.locator('.mag-card .row').first().boundingBox();y=box.y+Math.min(box.height/2,80);
 await drag(200,y,[[0,-15],[1,-80],[0,-160],[1,-230]]);assert.equal(await page.evaluate(()=>S.f),'Photography');assert.ok(await page.evaluate(()=>scrollY)>0);
 // Opening articles still works after a transition. Preserve button/back behavior.
 await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(100);await page.locator('.mag-card .row').first().tap();await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>RD.classList.contains('open')),true);
 await page.locator('#rd [data-x]').tap();await page.waitForTimeout(550);assert.equal(await page.evaluate(()=>RD.classList.contains('open')),false);
 assert.equal(await page.evaluate(()=>S.rd),'dim');assert.deepEqual(errors,[]);
 console.log('PASS: mobile touch and tap shared spring, moving indicator and synchronized titles, cached preview, preserved DOM, rapid tap queue, caught gesture, reduced motion, cancellation, boundaries, vertical scroll, reader and preferences');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
