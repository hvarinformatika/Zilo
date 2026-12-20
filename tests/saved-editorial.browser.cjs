const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote']});
 try{
 const ctx=await browser.newContext({viewport:{width:402,height:874},isMobile:true,hasTouch:true,deviceScaleFactor:2,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
 const now=Date.now(),a=(n,src,f,pub,saved)=>({id:'https://news.test/story/'+n,link:'https://news.test/story/'+n,t:'Story '+n,src,f,ts:now-pub*36e5,savedAt:saved===null?undefined:now-saved*36e5,img:'',sum:'A preview of this story',feedURL:'https://news.test/rss'});
 const stories=[a('Alpha','Daily','News',3,1),a('Beta','Sport Daily','Sport',1,3),a('Gamma','Daily','News',4,null),a('Delta','Daily','News',2,2)];
 const headline=stories[0].t,lead='https://news.test/photos/lead-story-pic.jpg',extra='https://news.test/photos/extra-story-pic.jpg';
 const para='This is an original detailed paragraph with a carefully described subject, enough substantive prose for the editorial parser to recognize its content. ';
 const publisherHtml=`<!doctype html><html><head><title>${headline}</title><meta name="author" content="News Author"><meta property="og:image" content="${lead}"><meta property="og:description" content="An editorial description that introduces the subject."></head><body><main><article><div class="article-body" style="display:grid;columns:2"><h1>${headline}</h1><div class="article-meta">Header details that must not appear</div><figure><img src="${lead}"><figcaption>Original lead caption</figcaption></figure><figure><img src="${lead}"></figure><div style="position:absolute;left:8px;width:30px"><span>${para}<strong>Important emphasis</strong> <a href="/reference">Reference link</a><br><br>${para}Second paragraph.</span></div><h2>Section heading</h2><p>${para}Third paragraph.</p><div><img src="${extra}"><p>${para}Fourth paragraph.</p></div><blockquote><p>A quotation in its original form.</p></blockquote><p><iframe src="https://www.youtube.com/embed/uc0qjGA3PpY"></iframe></p><table><thead><tr><th>Label</th><th>Value</th></tr></thead><tbody><tr><td>Example</td><td>42</td></tr></tbody></table><aside>Related advertising block</aside><script>window.injected=true</script></div></article></main></body></html>`;
 const restricted='<!doctype html><html><head><title>Login required</title><script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":false}</script></head><body><article><p>Restricted text fixture must not appear.</p></article></body></html>';
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0uUAAAAASUVORK5CYII=','base64');
 await ctx.route('**/*',async r=>{const u=new URL(r.request().url());if(u.hostname==='cdn.jsdelivr.net'){
   const path=u.pathname.includes('purify')?process.env.DOMPURIFY_JS:process.env.READABILITY_JS;
   return path?r.fulfill({body:fs.readFileSync(path),contentType:'application/javascript'}):r.continue();
 }if(u.hostname==='news.test'&&u.pathname.includes('/photos/'))return r.fulfill({body:png,contentType:'image/png'});
 if(u.hostname==='news.test'&&u.pathname.startsWith('/story/'))return r.fulfill({body:'<html><body><h1>Publisher page fixture</h1></body></html>',contentType:'text/html'});
 if(u.origin!=='https://zilo.test')return r.abort();
 if(u.pathname==='/api/fetch'){const target=u.searchParams.get('url');if(target.endsWith('/rss'))return r.fulfill({body:'<rss><channel>'+stories.map(a=>'<item><title>'+a.t+'</title><link>'+a.link+'</link><description>'+a.sum+'</description><pubDate>'+new Date(a.ts).toUTCString()+'</pubDate></item>').join('')+'</channel></rss>',contentType:'text/xml'});
 return r.fulfill({body:target.endsWith('/Beta')?restricted:publisherHtml,contentType:'text/html',headers:{'x-zilo-frame':target.endsWith('/Beta')?'blocked':'allowed'}});}
 if(u.pathname==='/feeds.opml')return r.fulfill({body:'<opml><body/></opml>',contentType:'text/xml'});
 if(u.pathname==='/')return r.fulfill({body:fs.readFileSync('index.html','utf8'),contentType:'text/html'});return r.fulfill({body:'{}',contentType:'application/json'})});
 await ctx.addInitScript(stories=>{if(window.top!==window)return;if(localStorage.getItem('saved-test'))return;localStorage.setItem('saved-test','1');localStorage.setItem('zulse',JSON.stringify({layout:'magazine',v:'saved',setup:1,libraryVersion:1,feedMigration:3,topics:['News','Sport'],order:['News','Sport'],subs:[{name:'Daily',url:'https://news.test/rss',folder:'News'}],rd:'dim',inlineMedia:false,saved:Object.fromEntries(stories.map(s=>[s.id,s]))}))},stories);
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('https://zilo.test/?version=41');await page.waitForFunction(()=>LOADED&&!LP&&window.DOMPurify&&window.Readability);
 if(await page.evaluate(()=>S.v)!=='saved')await page.locator('#nav [data-v="saved"]').tap();
 const rows=()=>page.locator('.saved-card').evaluateAll(nodes=>nodes.map(n=>n.dataset.savedRow.split('/').pop()));
 assert.deepEqual(await rows(),['Alpha','Delta','Beta','Gamma']);
 await page.locator('#savedSort').selectOption('published-new');assert.deepEqual(await rows(),['Beta','Delta','Alpha','Gamma']);
 await page.locator('#savedTopic').selectOption('Sport');assert.deepEqual(await rows(),['Beta']);
 await page.locator('#savedTopic').selectOption('');await page.locator('#savedPublisher').selectOption('Daily');assert.deepEqual(await rows(),['Delta','Alpha','Gamma']);
 await page.locator('#savedPublisher').selectOption('');await page.locator('#savedSearch').fill('Gamma');assert.deepEqual(await rows(),['Gamma']);await page.locator('#savedSearch').fill('');
 await page.locator('#savedSort').selectOption('saved-new');
 const cdp=await ctx.newCDPSession(page);
 const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y}]});
 async function gesture(row,dx,hold=0){const box=await row.boundingBox(),x=box.x+box.width*.83,y=box.y+Math.min(45,box.height/2);await touch('touchStart',x,y);if(hold)await page.waitForTimeout(hold);for(const factor of dx?[.25,.5,.75,1]:[]){await touch('touchMove',x+dx*factor,y);await page.waitForTimeout(35)}await touch('touchEnd',x+dx,y);await page.waitForTimeout(230)}
 const card=n=>page.locator('.saved-card[data-saved-row$="/'+n+'"]');
 await gesture(card('Alpha'),-100);assert.equal(await card('Alpha').getAttribute('class'),'saved-card saved-revealed');
 await card('Alpha').locator('[data-remove-saved]').tap();assert.equal(await card('Alpha').count(),0);
 await page.locator('#toast [data-undo]').tap();assert.deepEqual(await rows(),['Alpha','Delta','Beta','Gamma']);
 await gesture(card('Alpha'),-240);assert.equal(await card('Alpha').count(),0);
 await page.locator('#toast [data-undo]').tap();assert.equal(await card('Alpha').count(),1);
 await gesture(card('Alpha'),0,650);assert.equal(await page.locator('#sheetHost [data-remove-saved]').count(),1);
 await page.locator('#set .sheet-close').tap();await page.waitForTimeout(380);
 await page.locator('#savedSort').selectOption('published-old');assert.deepEqual(await rows(),['Gamma','Alpha','Delta','Beta']);
 await page.reload();await page.waitForFunction(()=>LOADED&&!LP&&window.DOMPurify);
 if(await page.evaluate(()=>S.v)!=='saved')await page.locator('#nav [data-v="saved"]').tap();assert.equal(await page.locator('#savedSort').inputValue(),'published-old');
 await card('Alpha').locator('[data-o]').tap();await page.waitForFunction(()=>document.querySelector('#readerMagazine')?.dataset.state==='full');
 const body=page.locator('#body');assert.equal(await body.locator('h1').count(),0);assert.equal(await body.locator('strong').innerText(),'Important emphasis');
 assert.equal(await body.locator('a[href="https://news.test/reference"]').count(),1);
 assert.equal(await body.locator('img[src="'+lead+'"]').count(),0);assert.equal(await body.locator('figure img[src="'+extra+'"]').count(),1);
 assert.equal(await page.locator('#leadCaption').innerText(),'Original lead caption');
 assert.equal(await body.locator('.embed-card').count(),1);assert.equal(await body.locator('.table-scroll table').count(),1);
 assert.equal(await body.locator('[style],script,.article-meta,aside').count(),0);
 assert.doesNotMatch(await body.innerText(),/Header details|Related advertising/);
 assert.equal(await page.evaluate(()=>window.injected),undefined);
 assert.ok(await body.locator(':scope > p').count()>=3);
 assert.equal(await body.evaluate(b=>b.scrollWidth<=b.clientWidth+1),true);
 assert.equal(await page.locator('#cv').evaluate(el=>getComputedStyle(el).aspectRatio),'16 / 10');
 // The reaction changes to a solid accent without rerendering this article.
 const like=page.locator('#rd [data-rate="1"]');await like.tap();assert.equal(await like.getAttribute('aria-pressed'),'true');
 await page.waitForTimeout(420);
 assert.equal(await like.evaluate(el=>{const test=document.createElement('span');test.style.color='var(--ac)';document.body.append(test);const same=getComputedStyle(el).backgroundColor===getComputedStyle(test).color;test.remove();return same}),true);
 await like.tap();assert.equal(await like.getAttribute('aria-pressed'),'false');
 await page.locator('#readerMagazine').tap();assert.equal(await page.locator('#readerPage').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#readerMagazine').getAttribute('aria-pressed'),'false');
 await page.waitForFunction(()=>document.querySelector('#pageFrame iframe')?.getAttribute('src')?.endsWith('/Alpha'));
 assert.equal(await page.locator('#pageFrame iframe').getAttribute('sandbox'),'allow-scripts allow-forms allow-popups allow-presentation');
 await page.frameLocator('#pageFrame iframe').locator('h1').waitFor();
 await page.locator('#pageBar [data-page-preview]').tap();assert.equal(await page.locator('#pageFrame iframe').count(),0);
 assert.match(await page.locator('#pageBar .page-info').innerText(),/Page preview/);
 await page.locator('#readerMagazine').tap();assert.equal(await page.locator('#readerMagazine').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#pageBar').isVisible(),false);
 assert.equal(await body.locator('strong').innerText(),'Important emphasis');
 await page.locator('#rd [data-x]').tap();await page.waitForFunction(()=>!RD.classList.contains('open')&&!closing);await page.waitForTimeout(250);
 const imageless=await page.evaluate(({para})=>extractEditorial('<html><head><title>A public article without a photo</title></head><body><article>'+Array.from({length:6},(_,i)=>'<p>'+para+' Paragraph '+i+'.</p>').join('')+'</article></body></html>',{link:'https://news.test/story/no-photo',t:'A public article without a photo',src:'Daily'}),{para});
 assert.ok(imageless.ch.includes('Paragraph 5'));assert.equal(imageless.image,'');
 await card('Beta').locator('[data-o]').tap();await page.waitForFunction(()=>document.querySelector('#readerMagazine')?.dataset.state==='restricted',{},{timeout:5000});
 assert.doesNotMatch(await page.locator('#body').innerText(),/Restricted text fixture/);assert.match(await page.locator('#readStatus').innerText(),/restricted/);
 assert.equal(await page.locator('#retryArticle').isVisible(),false);
 await page.locator('#readerPage').tap();assert.equal(await page.locator('#readerPage').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#pageFrame iframe').count(),0);assert.match(await page.locator('#pageBar .page-info').innerText(),/Page preview/);
 assert.equal(await page.locator('#pageBar a').getAttribute('href'),stories[1].link);
 assert.deepEqual(errors,[]);
 const check=await page.evaluate(({para})=>{
  const root='<div class="article__lead_text"><p>Public deck.</p></div><div class="article__content article_content_container"><p>'+para+'</p><p>'+para+' Last paragraph.</p></div>';
  const publicGallery='<script type="application/ld+json">'+JSON.stringify({"@type":"NewsArticle",isAccessibleForFree:true})+'</script><script type="application/ld+json">'+JSON.stringify({"@type":"ImageGallery",associatedMedia:[{contentUrl:"https://cdn.test/photo-one.jpg"},{contentUrl:"https://cdn.test/photo-two.jpg"}]})+'</script><div class="article__lead_text">Gallery introduction.</div><div class="article-type-gallery"></div>';
  const unrelated='<main>'+Array.from({length:15},()=>'<p>Unrelated homepage cards '+para+'</p>').join('')+'</main>';
  const tportal='<div class="js_articleText"><div class="article-content"><p>'+para+'</p><div class="related-news"><p>Unrelated card '+para+'</p></div><p>'+para+' Final public paragraph.</p></div></div>';
  const read=(html,domain)=>extractEditorial({html,base:"https://www."+domain+"/story"},{link:"https://www."+domain+"/story",t:"Fixture",src:domain});
  const news=read(root+unrelated,"24sata.hr"),gallery=read(publicGallery+unrelated,"24sata.hr"),tp=read(tportal+unrelated,"tportal.hr");
  return {news:news.ch,full:!news.preview,photos:gallery.gallery?.length,galleryFull:!gallery.preview,tp:tp.ch,tpFull:!tp.preview};
 },{para});
 assert.equal(check.full,true);assert.match(check.news,/Last paragraph/);assert.doesNotMatch(check.news,/Unrelated homepage/);assert.equal(check.photos,2);assert.equal(check.galleryFull,true);assert.equal(check.tpFull,true);assert.match(check.tp,/Final public paragraph/);assert.doesNotMatch(check.tp,/Unrelated/);

 console.log('PASS: saved timestamps and legacy fallback, sorting/search/topic/source, swipe reveal/full delete, Undo, hold menu, reload, real DOMPurify editorial block normalization, preserved links/captions/video/table, duplicate hero removal, restricted preview, solid reactions, exclusive Page/Magazine and sandboxed frame, Croatian publisher roots and gallery');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
