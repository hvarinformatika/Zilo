const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']});
 try{
 const ctx=await browser.newContext({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
 const topics=['News','Technology','Sport','Culture','Science','World affairs','Photography','Empty'];const subs=topics.slice(0,-1).flatMap((t,i)=>Array.from({length:3},(_,j)=>({name:t+' '+(j+1),url:'https://news.test/'+i+'/'+j,folder:t})));const now=Date.now();
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://zilo.test')return r.abort();if(u.pathname.startsWith('/vendor/'))return r.fulfill({body:fs.readFileSync('.'+u.pathname),contentType:'application/javascript'});if(u.pathname==='/api/fetch'){const feed=u.searchParams.get('url')||subs[0].url;const src=subs.find(s=>s.url===feed)||subs[0];return r.fulfill({body:'<rss><channel>'+Array.from({length:8},(_,i)=>'<item><title>'+src.name+' article '+i+' with a detailed news headline</title><link>'+src.url+'/'+i+'</link><description>Summary of story, some additional details</description><pubDate>'+new Date(now-i*60000).toUTCString()+'</pubDate></item>').join('')+'</channel></rss>',contentType:'text/xml'})}if(u.pathname==='/feeds.opml')return r.fulfill({body:'<opml><body/></opml>',contentType:'text/xml'});if(u.pathname==='/')return r.fulfill({body:fs.readFileSync('index.html','utf8'),contentType:'text/html'});return r.fulfill({body:'{}',contentType:'application/json'})});
 await ctx.addInitScript(({topics,subs})=>{if(localStorage.getItem('fixture'))return;localStorage.setItem('fixture','1');localStorage.setItem('zulse',JSON.stringify({layout:'magazine',rd:'dim',setup:1,libraryVersion:1,feedMigration:3,topics,order:topics,subs,pref:{News:50}}))},{topics,subs});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('https://zilo.test/?version=41');await page.waitForFunction(()=>typeof LOADED!=='undefined'&&LOADED&&!LP);await page.locator('.mag-grid .mag-card').first().waitFor();await page.waitForTimeout(500);
 const cdp=await ctx.newCDPSession(page);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y}]});
 async function drag(x,y,moves,{before,finish='touchEnd',pause=0}={}){await touch('touchStart',x,y);for(const [dx,dy] of moves){await touch('touchMove',x+dx,y+dy);await page.waitForTimeout(32)}if(before)await before();if(pause)await page.waitForTimeout(pause);await touch(finish,x,y);if(finish==='touchEnd'){const spec=await page.evaluate(()=>{const t=magazineTransition;return t?.next&&t.g.animation?{duration:t.g.animation.effect.getTiming().duration,easing:t.g.animation.effect.getTiming().easing}:null});if(spec)assert.deepEqual(spec,{duration:255,easing:'cubic-bezier(0.32, 0.24, 0.28, 1)'})}await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await page.waitForTimeout(70)}
 async function check(topic){assert.equal(await page.evaluate(()=>S.f),topic);const active=page.locator('.magazine-topics .chip[aria-pressed=true]');assert.equal(await active.getAttribute('data-f'),topic);const inside=await active.evaluate(el=>{const r=el.getBoundingClientRect(),s=el.parentElement.getBoundingClientRect();return r.left>=s.left-1&&r.right<=s.right+1});assert.equal(inside,true);assert.equal(await page.locator('.mag-preview,.mag-topic-indicator,.mag-title-next').count(),0);assert.equal(await page.evaluate(()=>RD.classList.contains('open')),false);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);assert.equal(await page.locator('.lt h1').innerText(),topic==='All'?'Top Stories':topic);assert.equal(await page.locator('#ht').innerText(),topic==='All'?'Top Stories':topic);assert.equal(await active.evaluate(e=>getComputedStyle(e).transitionDuration),'0s');assert.equal(await page.locator('.mag-page-track').evaluate(e=>new DOMMatrixReadOnly(getComputedStyle(e).transform).m41),0)}
 async function checkSync(){const v=await page.evaluate(()=>{const g=magazineGesture||magazineTransition.g,c=g.chrome,p=g.progress;return {p,ind:c.indicator.style.width,x:c.indicator.style.transform,w:c.pill.fromW+(c.pill.toW-c.pill.fromW)*p,expectedX:c.pill.fromX+(c.pill.toX-c.pill.fromX)*p,scroll:c.strip.scrollLeft,expectedScroll:c.start+(c.target-c.start)*p,title:Number(c.titles[0].next.style.opacity),header:Number(c.titles[1].next.style.opacity),old:Number(c.titles[0].old.style.opacity),seam:Math.abs(g.dir===1?g.page.getBoundingClientRect().right-g.preview.getBoundingClientRect().left:g.preview.getBoundingClientRect().right-g.page.getBoundingClientRect().left),track:g.page.parentNode===g.preview.parentNode}});assert.ok(v.p>0&&v.p<1);assert.ok(Math.abs(parseFloat(v.ind)-v.w)<.1);assert.ok(Math.abs(parseFloat(v.x.slice(12))-v.expectedX)<.1);assert.ok(Math.abs(v.scroll-v.expectedScroll)<2);assert.ok(Math.abs(Math.max(0,v.p*2-1)-v.title)<.00001);assert.ok(Math.abs(Math.max(0,v.p*2-1)-v.header)<.00001);assert.equal(v.old*v.title,0);assert.ok(v.seam<1);assert.equal(v.track,true)}
 async function tapTopic(topic){await page.evaluate(topic=>{document.querySelector('.magazine-topics [data-f="'+topic+'"]').click()},topic);await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await check(topic)}
 await check('All');
 // Even extreme legacy preference weights cannot crowd out every other topic.
 async function checkMixed(){const cards=await page.locator('.mag-page .mag-card .row').evaluateAll(nodes=>nodes.map(n=>REG[n.dataset.o].f));assert.equal(cards.length,36);assert.equal(cards[0],'News');assert.equal(new Set(cards.slice(0,7)).size,7);assert.equal(new Set(cards).size,7)}
 await checkMixed();const top=await page.locator('.mag-card .row').first().boundingBox();let y=top.y+Math.min(top.height/2,80);
 // Build adjacent previews ahead of interaction, then promote actual incoming DOM.
 assert.ok(await page.evaluate(()=>magazinePreviewCache.has('News')));
 await drag(305,y,[[-15,0],[-45,2],[-85,1],[-145,1]],{before:async()=>{assert.equal(await page.evaluate(()=>S.f),'All');assert.equal(await page.locator('.mag-preview').count(),1);await checkSync()}});await check('News');assert.equal(await page.locator('.mag-page .mag-card .row').evaluateAll(nodes=>nodes.every(n=>REG[n.dataset.o].f==='News')),true);
 await drag(95,y,[[15,0],[45,0],[85,1],[147,1]]);await check('All');await checkMixed();
 await drag(305,y,[[-15,0],[-30,1]],{pause:160});await check('All');
 await drag(95,y,[[25,0],[80,0],[145,1]]);await check('All');
 await drag(305,y,[[-15,0],[-85,0]],{finish:'touchCancel'});await check('All');
 await page.locator('.magazine-topics [data-f="News"]').tap();await page.waitForFunction(()=>!magazineTransition&&S.f==='News');await check('News');await drag(95,y,[[15,0],[65,0],[148,0]]);await check('All');
 // The tap and swipe are rendered by the same progress calculation.
 await page.evaluate(()=>{window.originalStrip=document.querySelector('.magazine-topics');document.querySelector('.magazine-topics [data-f="Photography"]').click();window.incomingPage=document.querySelector('.mag-preview')});await page.waitForTimeout(75);await checkSync();assert.deepEqual(await page.evaluate(()=>{const t=magazineTransition.g.animation.effect.getTiming();return {duration:t.duration,easing:t.easing}}),{duration:255,easing:'cubic-bezier(0.32, 0.24, 0.28, 1)'});await page.waitForFunction(()=>!magazineTransition);await check('Photography');
 assert.equal(await page.evaluate(()=>window.originalStrip===document.querySelector('.magazine-topics')&&window.incomingPage===document.querySelector('.mag-page')),true);
 // Rapid taps queue the most recent target and never jump to the intermediate page.
 await page.evaluate(()=>{document.querySelector('[data-f="Sport"]').click();document.querySelector('[data-f="News"]').click();window.queued=magazineTransition.queuedTopic});assert.equal(await page.evaluate(()=>window.queued),'News');await page.waitForFunction(()=>!magazineTransition&&S.f==='News');await check('News');
 // Catch a settling page with a touch, then release to resume the same snap.
 await page.evaluate(()=>document.querySelector('[data-f="Technology"]').click());await page.waitForTimeout(65);
 await touch('touchStart',200,y);await page.waitForTimeout(20);assert.equal(await page.evaluate(()=>magazineGesture?.caught),true);await touch('touchEnd',200,y);await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await check('Technology');
 // A fresh reverse gesture can pull an interrupted transition back.
 await page.evaluate(()=>document.querySelector('[data-f="Sport"]').click());await page.waitForTimeout(55);
 await touch('touchStart',70,y);await page.waitForTimeout(15);const base=await page.evaluate(()=>{if(!magazineGesture?.caught)throw Error('page was not caught');return Math.abs(magazineGesture.baseOffset)});for(const d of [Math.min(15,base),base*.45,base*.78,base]){await touch('touchMove',70+d,y);await page.waitForTimeout(30)}await touch('touchEnd',70+base,y);await page.waitForFunction(()=>!magazineTransition&&!magazineGesture);await check('Technology');
 // Empty topics and motion accessibility stay usable.
 await tapTopic('Empty');const empty=await page.locator('.mag-empty').boundingBox();y=empty.y+60;
 await page.emulateMedia({reducedMotion:'reduce'});await drag(95,y,[[15,0],[60,0],[150,0]],{before:async()=>assert.equal(await page.locator('.mag-preview').count(),0)});await check('Photography');
 await page.emulateMedia({reducedMotion:'no-preference'});const box=await page.locator('.mag-card .row').first().boundingBox();y=box.y+Math.min(box.height/2,80);
 await drag(200,y,[[0,-15],[1,-80],[0,-160],[1,-230]]);assert.equal(await page.evaluate(()=>S.f),'Photography');assert.ok(await page.evaluate(()=>scrollY)>0);
 // Opening articles still works after a transition. Preserve button/back behavior.
 await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(100);await page.locator('.mag-card .row').first().tap();await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>RD.classList.contains('open')),true);
 await page.locator('#rd [data-x]').tap();await page.waitForTimeout(550);assert.equal(await page.evaluate(()=>RD.classList.contains('open')),false);
 assert.equal(await page.evaluate(()=>S.rd),'dim');
 // Sorting controls are real per-layout settings and survive a reload.
 const section=async key=>{await page.locator("[data-settings-home]").first().click();await page.locator('[data-settings-section="'+key+'"]').click()};
 await page.locator('#hd [data-set]').click();await page.locator('[data-settings-section="feeds"]').click();await page.locator('[data-story-sort="latest"]').click();
 assert.equal(await page.evaluate(()=>storySortMode()),'latest');
 await section("layout");await page.locator('[data-layout-choice="modern"]').click();await section("feeds");
 assert.equal(await page.locator('[data-story-sort="recommended"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-story-sort="balanced"]').click();
 await section("layout");await page.locator('[data-layout-choice="mosaic"]').click();await section("feeds");
 assert.equal(await page.locator('[data-story-sort="recommended"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-story-sort="balanced"]').click();
 await page.locator('#set .sheet-close').click();await page.locator('[data-mosaic-today]').click();
 assert.match(await page.locator('.today-feed').getAttribute('aria-label'),/balanced/);
 await page.reload();await page.waitForFunction(()=>LOADED&&!LP);
 assert.deepEqual(await page.evaluate(()=>S.sortModes),{modern:'balanced',magazine:'latest',mosaic:'balanced'});
 assert.equal(await page.evaluate(()=>S.rd),'dim');
 await page.locator('#hd [data-set]').click();await page.locator('[data-settings-section="layout"]').click();await page.locator('[data-layout-choice="magazine"]').click();await section("feeds");
 assert.equal(await page.locator('[data-story-sort="latest"]').getAttribute('aria-pressed'),'true');
 await page.locator('#set .sheet-close').click();await tapTopic('All');
 assert.equal(await page.locator('.mag-page .mag-card .row').evaluateAll(nodes=>{const dates=nodes.map(n=>REG[n.dataset.o].ts);return dates.every((t,i)=>!i||t<=dates[i-1])}),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: mobile touch and tap shared compositor motion, moving indicator and synchronized titles, cached preview, preserved DOM, rapid tap queue, caught gesture, reduced motion, cancellation, boundaries, vertical scroll, reader and preferences, independent persisted sorting and chronological Magazine mode');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
