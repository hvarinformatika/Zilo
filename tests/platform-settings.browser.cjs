const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const palette=(dark=false)=>({bg:dark?'#121714':'#f6faf3',s:dark?'#202820':'#ffffff',line:dark?'#414d42':'#d6ddd4',ink:dark?'#ecf5eb':'#182219',mute:dark?'#c3d2c2':'#4a584a',ac:dark?'#b4d9af':'#2f6331',acc:dark?'#315032':'#d7eed1',onacc:dark?'#ecf5eb':'#143718',secondary:dark?'#d8d9ae':'#545c28','secondary-container':dark?'#454b28':'#eaedbc','onsecondary-container':dark?'#f2f3dd':'#292e12',tertiary:dark?'#aecde0':'#285e7c','tertiary-container':dark?'#294960':'#cfe8f7','ontertiary-container':dark?'#e7f4fc':'#163d53'});
 try{
  for(const [kind,ua] of [['ios','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'],['android-web','Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/130.0 Mobile'],['android-native','Mozilla/5.0 (Linux; Android 15; Pixel 8) Chrome/130.0 Mobile'],['android-fallback','Mozilla/5.0 (Linux; Android 11) Chrome/130.0 Mobile']]){
   const context=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,userAgent:ua,colorScheme:'light'});const errors=[];
   await context.addInitScript(({kind,pal})=>{if(!localStorage.getItem('zulse'))localStorage.setItem('zulse',JSON.stringify({setup:1,layout:'modern',rd:'dim',seed:{h:215,c:.15,l:.6},hue:215,libraryVersion:1,feedMigration:3,subs:[],topics:[]}));if(kind.startsWith('android-')&&kind!=='android-web'){window.fixturePalette=kind==='android-native'?pal:null;window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',Plugins:{ZiloMonet:{getPalette:async()=>window.fixturePalette}}}}},{kind,pal:{light:palette(),dark:palette(true)}});
   await context.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin!=='https://zilo.test')return r.abort();if(u.pathname==='/')return r.fulfill({body:fs.readFileSync('index.html','utf8'),contentType:'text/html'});if(u.pathname.startsWith('/vendor/'))return r.fulfill({body:fs.readFileSync('.'+u.pathname),contentType:'application/javascript'});if(u.pathname==='/feeds.opml')return r.fulfill({body:'<opml><body/></opml>',contentType:'text/xml'});return r.fulfill({body:'{}',contentType:'application/json'})});
   const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('https://zilo.test/');await page.waitForFunction(()=>typeof S!=='undefined'&&typeof settingsSection!=='undefined');
   await page.evaluate(()=>sheet(setHTML()));assert.equal(await page.locator('[data-settings-section]').count(),8);
   await page.locator('[data-settings-section="design"]').click();
   assert.equal(await page.locator('[data-shortcut-palette]').count(),kind==='ios'?1:0);
   if(kind==='android-native'){
    await page.waitForFunction(()=>usingAndroidColors());assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--bg')),palette().bg);
    assert.equal(await page.locator('.settings-detail [data-color-style]').count(),0);
    await page.locator('[data-mode="dark"]').click();assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--bg')),palette(true).bg);
    await page.locator('[data-android-colors="custom"]').click();assert.equal(await page.locator('.settings-detail [data-color-style]').count(),6);
    await page.locator('[data-android-colors="system"]').click();assert.equal(await page.evaluate(()=>S.seed.h),215);
    await page.evaluate(async()=>{window.fixturePalette.dark.bg='#192018';await refreshAndroidColors()});assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--bg')),'#192018');
   }else if(kind==='android-fallback'){await page.waitForFunction(()=>androidPaletteChecked);assert.equal(await page.locator('.settings-detail [data-color-style]').count(),6);assert.match(await page.locator('.settings-detail').innerText(),/unavailable/)}
   await page.locator('[data-settings-home]').first().click();await page.locator('[data-settings-section="feeds"]').click();assert.equal(await page.locator('[data-rd="dim"]').getAttribute('aria-pressed'),'true');
   await page.locator('[data-rd="show"]').click();await page.locator('[data-settings-home]').first().click();await page.locator('[data-settings-section="layout"]').click();await page.locator('[data-layout-choice="mosaic"]').click();assert.equal(await page.evaluate(()=>S.rd),'show');
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('zulse')).layout),'mosaic');
   await page.reload();await page.waitForFunction(()=>S.layout==='mosaic');assert.equal(await page.evaluate(()=>S.rd),'show');
   if(kind==='ios'){
    const result=await page.evaluate(()=>{
     const article={id:'https://news.google.com/rss/articles/fixture',link:'https://news.google.com/rss/articles/fixture',src:'Example (via Google News)',t:'Example',f:'News',ts:Date.now(),fh:'<p>Publisher feed preview.</p>'};
     return {bad:photoCandidate('https://lh3.googleusercontent.com/opaque',article.link),good:photoCandidate('https://publisher.test/photo.jpg',article.link),gstatic:photoCandidate('https://www.gstatic.com/news/img/branding.png'),wrapper:extractEditorial({base:article.link,html:'<article><p>Google navigation should never be the article.</p></article>'},article)};
    });assert.equal(result.bad,'');assert.equal(result.gstatic,'');assert.equal(result.good,'https://publisher.test/photo.jpg');assert.equal(result.wrapper.aggregatorPreview,true);assert.match(result.wrapper.ch,/Publisher feed preview/);assert.doesNotMatch(result.wrapper.ch,/Google navigation/);
   }
   assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS: eight settings categories, iOS Shortcut, Android browser fallback, native mock Monet light/dark/live refresh, older Android fallback, preferences across layouts/reload, Google News preview and photo rejection.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
