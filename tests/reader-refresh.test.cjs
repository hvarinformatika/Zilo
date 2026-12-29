const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const html=fs.readFileSync("index.html","utf8"),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(js);
let now=1000000,requests=[],handler;
class FakeDate extends Date{static now(){return now}}
const publicURL="https://www.gamesradar.com/all-platforms/news/rss/",customURL="https://custom.example/private-feed";
const rss='<rss><channel><item><title>Story</title></item></channel></rss>';
const sandbox={Date:FakeDate,process:{env:{}},console,URL,URLSearchParams,Buffer,TextDecoder,AbortSignal,__dirname:process.cwd(),
 require:x=>x==="http"?{createServer:fn=>{handler=fn;return{listen(){}}}}:x==="dns"?{promises:{lookup:async()=>[{address:"93.184.216.34"}]}}:require(x),
 fetch:async(url,{headers})=>{requests.push({url,headers});return headers["if-none-match"]?new Response(null,{status:304}):new Response(rss,{headers:{etag:'"v1"',"last-modified":"Tue, 29 Dec 2026 10:00:00 GMT"}})}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync("server.js","utf8"),sandbox);
const read=(target,fresh=false)=>new Promise((resolve,reject)=>{const res={writeHead(status,headers){this.status=status;this.headers=headers},end(body){resolve({status:this.status,body,headers:this.headers})}};Promise.resolve(handler({url:"/api/fetch?kind=feed&url="+encodeURIComponent(target)+(fresh?"&fresh=1":""),headers:{},method:"GET"},res)).catch(reject)});
(async()=>{
 const first=await Promise.all([read(publicURL),read(publicURL)]);assert.equal(requests.length,1);assert.equal(first[0].body,rss);assert.equal(first[1].body,rss);
 await read(customURL);assert.equal(vm.runInContext("warmFeeds.size",sandbox),1);
 assert.equal(vm.runInContext("publicFeeds.has('https://www.motorsport.com/rss/all/news/')",sandbox),true);
 now+=121000;vm.runInContext("warmTick()",sandbox);await vm.runInContext("Promise.all([...feedInFlight.values()])",sandbox);
 assert.equal(requests.length,3);assert.equal(requests[2].url,publicURL);assert.equal(requests[2].headers["if-none-match"],'"v1"');
 now+=120000;const cached=await read(publicURL);assert.equal(cached.body,rss);assert.equal(requests.length,3);
 await read(publicURL,true);assert.equal(requests.length,4);assert.equal(requests[3].headers["if-modified-since"],"Tue, 29 Dec 2026 10:00:00 GMT");
 now+=25*60*60*1000;vm.runInContext("warmTick()",sandbox);assert.equal(vm.runInContext("warmFeeds.size",sandbox),0);
 const client=vm.createContext({S:{v:"home",layout:"magazine",f:"Gaming"},FO:()=>[{n:"News",feeds:[{url:"a"},{url:"b"}]},{n:"Gaming",feeds:[{url:"c"},{url:"d"}]}],orderedFeeds:g=>g.feeds});
 vm.runInContext(js.slice(js.indexOf("function feedJobs()"),js.indexOf("async function loadRun(")),client);
 assert.equal(vm.runInContext("feedJobs().map(x=>x[1].url).join(',')",client),"c,a,d,b");
 assert.equal(vm.runInContext("feedRowsChanged([{id:'a',t:'Story'}],[{id:'a',t:'Story',fh:'full'}])",client),false);
 assert.equal(vm.runInContext("feedRowsChanged([{id:'a',t:'Story'}],[{id:'a',t:'New'}])",client),true);
 assert.match(html,/data-pending\] > :not\(\.pb,h1,#readerPending\)/);
 assert.match(html,/readerFontReady\(\)\?"":"reader-system-serif"/);
 assert.match(html,/!cv\.closest\("\.art"\)\?\.hasAttribute\("data-pending"\)/);
 assert.match(html,/art\.removeAttribute\("data-pending"\);pending\.hidden=true;related\(\)/);
 assert.match(html,/AUTO_REFRESH_MS=2\*60e3/);
 console.log("PASS: concurrent RSS requests deduplicated, public-only background cache, conditional validation, warmed startup, manual refresh, expiry, visible-topic priority and stable reader reveal");
})().catch(e=>{console.error(e);process.exit(1)});
