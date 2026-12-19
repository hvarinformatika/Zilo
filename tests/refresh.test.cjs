const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(js);
const a='https://example.test/a',b='https://example.test/b',old='https://www.theguardian.com/uk/sport/rss',mirror='https://feeds.theguardian.com/theguardian/uk/sport/rss';
let persisted=0,refreshes=0,globalLoads=0;const ctx={URL,Date,Map,Set,S:{rd:'dim',read:{a:100,b:100,c:300},hide:{},saved:{a:{id:'a'}},readCutoff:0,sourceReadCutoff:{}},VER:0,persist(){persisted++},validReadMode:v=>["hide","dim","show"].includes(v),restoringBackup:false,READ_MODE_KEY:"zulse-read-mode",writeCriticalStorage:()=>true,readStoredMode:()=>null,refreshFeedView(){refreshes++},load(){globalLoads++;return Promise.resolve()},window:{BADKEY:false},LOADED:false,ITEMS:{[a]:[],[b]:[]},feedHealth:new Map()};
vm.createContext(ctx);
const slice=(a,b)=>vm.runInContext(js.slice(js.indexOf(a),js.indexOf(b)),ctx);
const run=x=>vm.runInContext(x,ctx);
slice('const readAt=','const ago=');
ctx.articleA={id:'a',feedURL:a};ctx.articleB={id:'b',feedURL:b};ctx.articleC={id:'c',feedURL:a};
for(const layout of ['modern','magazine','mosaic']){ctx.S.layout=layout;assert.equal(run('rdc(articleA)'),' rd');assert.ok(run('vis(articleA)'))}
run('clearSourceReads(articleA.feedURL,200)');assert.equal(run('vis(articleA)'),false);assert.equal(run('vis(articleB)'),true);assert.equal(run('rdc(articleB)'),' rd');assert.ok(run('vis(articleC)'));
run('setReadMode("show")');assert.equal(run('rdc(articleB)'),'');assert.ok(run('vis(articleB)'));run('setReadMode("hide")');assert.equal(run('vis(articleB)'),false);run('setReadMode("dim")');assert.ok(run('vis(articleB)'));
assert.equal(ctx.S.saved.a.id,'a');
run('clearReadOnRefresh(250)');assert.equal(run('vis(articleB)'),false);assert.ok(run('vis(articleC)'));assert.deepEqual(Object.keys(ctx.S.sourceReadCutoff),[]);
vm.runInContext(js.match(/const safeURL=.*?;\n/)[0],ctx);slice('function canonicalFeedURL','function canonicalFeedRecord');
assert.equal(run('canonicalFeedURL('+JSON.stringify(old)+')'),mirror);assert.equal(run('canonicalFeedURL("https://feeds.guardian.co.uk/theguardian/sport/rss")'),mirror);
ctx.fd={name:'Guardian',url:mirror};let targets=[];ctx.api=async u=>{targets.push(u);if(u===mirror)throw Error('unavailable');return '<rss/>'};ctx.parse=(xml,fd,topic)=>[{id:'g',feedURL:fd.url,topic}];slice('const GUARDIAN_SPORT_FEED=','function parse(');
(async()=>{
assert.equal((await run('fetchFeed(fd,"Sport",true)'))[0].feedURL,mirror);assert.deepEqual(targets,[mirror,old]);
slice('function gestureAxis(','function startRowGesture(');
assert.equal(run('gestureAxis(4,3)'),null);assert.equal(run('gestureAxis(13,5)'),'x');assert.equal(run('gestureAxis(8,19)'),'y');assert.ok(run('commitRowSwipe(-58,400)'));assert.ok(run('commitRowSwipe(35,50)'));assert.equal(run('commitRowSwipe(24,60)'),false);
slice('function showSourceRow(','function sourceRowHTML(');assert.equal(run('showSourceRow(articleA.feedURL)'),false);ctx.ITEMS[a]=[{id:'test'}];assert.equal(run('showSourceRow(articleA.feedURL)'),true);assert.equal(run('showSourceRow("https://not-yet.test/")'),true);
let switched=[],top=0;ctx.viewY=new Map();ctx.lastY=100;ctx.NV=ctx.FB={classList:{remove(){}}};ctx.scrollTo=()=>top++;ctx.activateTab=v=>switched.push(v);ctx.tabWanted=null;ctx.S.v='src';slice('function tapTab(','function activateTab(');run('tapTab("home")');assert.deepEqual(switched,['home']);assert.equal(globalLoads,0);ctx.S.v='home';run('tapTab("home")');assert.equal(top,1);assert.equal(globalLoads,1);assert.equal(ctx.viewY.get('home'),0);
assert.match(html,/data-inline-media="auto" aria-pressed=/);assert.match(html,/data-reader-back="gesture" aria-pressed=/);assert.match(html,/sourceReadCutoff:S.sourceReadCutoff/);
console.log('PASS: shared read mode, independent source refresh cutoffs, saved preservation, Guardian official fallback, swipe axis and commit thresholds, hide empty shelves, tab reselect refresh and explicit reader settings.');
})().catch(e=>{console.error(e);process.exit(1)});
