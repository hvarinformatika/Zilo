// Zilo server: serves the app and a small proxy that fetches feeds/articles for the browser.
// No dependencies. Needs Node 18+. Optional: set ACCESS_KEY to require a key.
const http = require("http"), fs = require("fs"), path = require("path"), dns = require("dns").promises;
const PORT = process.env.PORT || 3000, KEY = process.env.ACCESS_KEY || "";
const PUB = __dirname, FILES = ["index.html", "feeds.opml", "icon.png", "pwa-icon-192.png", "pwa-icon-512.png", "pwa-maskable-512.png", "pwa-worker.js", "vendor/readability-0.5.0.js", "vendor/dompurify-3.5.2.js"];
const MIME = { ".html": "text/html; charset=utf-8", ".opml": "text/xml; charset=utf-8", ".js": "text/javascript", ".png": "image/png" };
const WEB_EDITIONS = {ios:{name:"Zilo for iPhone",short:"Zilo iPhone",theme:"#F2F4F8"},android:{name:"Zilo for Android",short:"Zilo Android",theme:"#F2F4F8"}};
function editionPath(edition){return Object.hasOwn(WEB_EDITIONS,edition)?"/"+edition:"/"}
function editionManifest(edition){
  const e=WEB_EDITIONS[edition],start=editionPath(edition);
  return {id:start,name:e.name,short_name:e.short,description:"Your personal RSS reader",start_url:start,scope:start,display:"standalone",background_color:e.theme,theme_color:e.theme,icons:[
    {src:"/pwa-icon-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
    {src:"/pwa-icon-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
    {src:"/pwa-maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}
  ]};
}
function editionHTML(data,edition){
  const e=WEB_EDITIONS[edition];
  return data.toString("utf8").replace('<html lang="en">','<html lang="en" data-edition="'+edition+'">')
    .replace("<title>Zilo</title>","<title>"+e.name+"</title>")
    .replace('name="application-name" content="Zilo"','name="application-name" content="'+e.short+'"')
    .replace('name="apple-mobile-web-app-title" content="Zilo"','name="apple-mobile-web-app-title" content="'+e.short+'"')
    .replace("</head>",'<link rel="manifest" href="/manifest-'+edition+'.webmanifest"></head>');
}
const cache = new Map();
const MAX_BYTES=6*1024*1024, CACHE_BYTES=48*1024*1024;let cachedBytes=0;
function cachePut(key,value){if(cache.has(key)){cachedBytes-=cache.get(key).bytes;cache.delete(key)}const bytes=Buffer.byteLength(value.body);cache.set(key,{...value,bytes,t:Date.now()});cachedBytes+=bytes;while(cache.size>600||cachedBytes>CACHE_BYTES){const old=cache.keys().next().value;cachedBytes-=cache.get(old).bytes;cache.delete(old)}}

const isPrivate = ip => /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd|fe80)/i.test(ip);
async function check(u) {
  const x = new URL(u);
  if (!/^https?:$/.test(x.protocol)) throw new Error("bad protocol");
  const r = await dns.lookup(x.hostname, { all: true });
  if (r.some(a => isPrivate(a.address))) throw new Error("blocked");
}
async function get(u, hops = 0, previous = null) {
  await check(u);
  const headers={ "user-agent": "Mozilla/5.0 (compatible; Zulse/1.0)", accept: "text/html, application/xhtml+xml, application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5" };
  if(previous?.finalURL===u){if(previous.etag)headers["if-none-match"]=previous.etag;if(previous.modified)headers["if-modified-since"]=previous.modified}
  const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10000), headers });
  if(r.status===304&&previous?.finalURL===u){await r.body?.cancel();return previous}
  const loc = r.headers.get("location");
  if (r.status >= 300 && r.status < 400 && loc && hops < 5) { await r.body?.cancel(); return get(new URL(loc, u).href, hops + 1, previous); }
  if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error("upstream status " + r.status),{upstreamStatus:r.status}); }
  // Limit decompressed bytes while streaming, not after buffering the entire
  // response. Some legitimate article pages exceed the old 3 MB limit.
  const chunks=[];let size=0;
  if(r.body){for await(const chunk of r.body){size+=chunk.byteLength;if(size>MAX_BYTES)throw Object.assign(new Error("too large"),{fetchReason:"large"});chunks.push(Buffer.from(chunk))}}
  const b=Buffer.concat(chunks,size);
  const type = r.headers.get("content-type") || "";
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(b); }
  catch {
    const m = /charset=([\w-]+)/i.exec(type) || /encoding=["']([\w-]+)/i.exec(b.subarray(0, 200).toString("latin1")) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(b.subarray(0, 2048).toString("latin1"));
    try { text = new TextDecoder(m ? m[1] : "windows-1252").decode(b); } catch { text = b.toString("latin1"); }
  }
  // Do not defeat publisher framing policy. Client may display the sandboxed
  // original only when these response headers do not prohibit framing.
  const xfo=(r.headers.get("x-frame-options")||"").trim(),csp=r.headers.get("content-security-policy")||"";
  const ancestors=[...csp.matchAll(/(?:^|[;,])\s*frame-ancestors\s+([^;,]+)/gi)];
  const framePolicy=xfo||ancestors.some(m=>m[1].trim()!=="*")?"blocked":"allowed";
  return {body:text,finalURL:r.url||u,framePolicy,etag:r.headers.get("etag")||"",modified:r.headers.get("last-modified")||""};
}

// A separate bounded feed cache keeps frequently checked RSS documents hot
// even when a phone's PWA is suspended. Only explicitly catalogued public
// URLs are eligible for background polling, never custom/private feeds.
const FEED_TTL=3*60e3, FEED_RETRY=2*60e3, FEED_ACTIVE=24*60*60e3;
const feedCache=new Map(), feedInFlight=new Map(), warmFeeds=new Map();let feedBytes=0, warming=0;
const canonicalPublicURL=raw=>{try{const u=new URL(raw.replace(/&amp;/g,"&"));return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:""}catch{return ""}};
const publicFeeds=new Set();
for(const m of fs.readFileSync(path.join(PUB,"feeds.opml"),"utf8").matchAll(/xmlUrl="([^"]+)"/g)){const u=canonicalPublicURL(m[1]);if(u)publicFeeds.add(u)}
const catalog=fs.readFileSync(path.join(PUB,"index.html"),"utf8").split("const CAT=[")[1]?.split("];")[0]||"";
for(const m of catalog.matchAll(/\["[^"]*","[^"]*","(https?:[^"]+)"\]/g)){const u=canonicalPublicURL(m[1]);if(u)publicFeeds.add(u)}
function isFeedDocument(body){return /<(?:rss\b|(?:[\w.-]+:)?feed\b|rdf:RDF\b)/i.test(body.slice(0,2000))}
function feedPut(key,value){
  if(feedCache.has(key)){feedBytes-=feedCache.get(key).bytes;feedCache.delete(key)}
  const bytes=Buffer.byteLength(value.body);feedCache.set(key,{...value,bytes,t:Date.now()});feedBytes+=bytes;
  while(feedCache.size>180||feedBytes>24*1024*1024){const old=feedCache.keys().next().value;feedBytes-=feedCache.get(old).bytes;feedCache.delete(old)}
}
function noteWarmFeed(target){
  if(!publicFeeds.has(target))return;
  const previous=warmFeeds.get(target),now=Date.now();warmFeeds.delete(target);warmFeeds.set(target,{seen:now,attempt:previous?.attempt||now});
  while(warmFeeds.size>128)warmFeeds.delete(warmFeeds.keys().next().value)
}
async function cachedFeed(target,fresh=false,background=false){
  const hit=feedCache.get(target),active=warmFeeds.get(target);
  if(!background&&active)noteWarmFeed(target);
  if(!fresh&&hit&&Date.now()-hit.t<FEED_TTL)return hit;
  if(feedInFlight.has(target))return feedInFlight.get(target);
  if(warmFeeds.has(target))warmFeeds.get(target).attempt=Date.now();
  const task=(async()=>{const value=await get(target,0,hit);
    // Keep an HTML error page from becoming a long-lived RSS cache entry.
    if(isFeedDocument(value.body)){feedPut(target,value);if(!background)noteWarmFeed(target)}
    return value;
  })().finally(()=>feedInFlight.delete(target));
  feedInFlight.set(target,task);return task
}
function warmTick(){
  const now=Date.now();
  for(const [target,info] of warmFeeds){
    if(now-info.seen>FEED_ACTIVE){warmFeeds.delete(target);continue}
    if(warming>=8)break;
    if(feedInFlight.has(target)||now-info.attempt<FEED_RETRY||now-(feedCache.get(target)?.t||0)<FEED_RETRY)continue;
    info.attempt=now;warming++;cachedFeed(target,true,true).catch(()=>{}).finally(()=>warming--);
  }
}

// Do not forward upstream authorization status as our own access-key 401.
// The client only needs a coarse category; never expose response bodies,
// credentials, URLs or network internals to the reader UI.
function fetchFailure(e){
  const status=e?.upstreamStatus;
  if(status===401)return "publisher-auth";
  if(status===402)return "publisher-payment";
  if(status===403||status===451)return "publisher-denied";
  if(status===404||status===410)return "not-found";
  if(status===429)return "rate-limited";
  if(status>=500)return "upstream";
  if(e?.fetchReason==="large")return "large";
  if(["TimeoutError","AbortError"].includes(e?.name)||["ETIMEDOUT","UND_ERR_CONNECT_TIMEOUT","UND_ERR_HEADERS_TIMEOUT","UND_ERR_BODY_TIMEOUT"].includes(e?.cause?.code))return "timeout";
  if(["ECONNRESET","ECONNREFUSED","EAI_AGAIN","UND_ERR_SOCKET"].includes(e?.cause?.code||e?.code))return "network";
  return "unknown";
}

const crypto = require("crypto");
const imports = new Map(), pendingAuth = new Map();
const providers = {
  inoreader: {id:process.env.INOREADER_ID,secret:process.env.INOREADER_SECRET,auth:"https://www.inoreader.com/oauth2/auth",token:"https://www.inoreader.com/oauth2/token",scope:"read"},
  feedly: {id:process.env.FEEDLY_ID,secret:process.env.FEEDLY_SECRET,auth:"https://cloud.feedly.com/v3/auth/auth",token:"https://cloud.feedly.com/v3/auth/token",scope:"https://cloud.feedly.com/subscriptions"}
};
const configured = p => !!(p?.id && p?.secret);
const cookies = req => Object.fromEntries((req.headers.cookie||"").split(";").map(x=>x.trim().split("=")).filter(x=>x.length===2));
const json = (res,status,value,headers={}) => {res.writeHead(status,{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers});res.end(JSON.stringify(value))};
const nonce = () => crypto.randomBytes(24).toString("hex");
const prune = map => {const t=Date.now();for(const [k,v] of map)if(v.until<t)map.delete(k);while(map.size>=200)map.delete(map.keys().next().value)};
function publicBase(req){
  const base=process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||((req.headers["x-forwarded-proto"]||"http").split(",")[0]+"://"+req.headers.host);
  return new URL(base).origin;
}
function cookie(name,value,path,maxAge,secure){return `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure?"; Secure":""}`}
async function providerJSON(url,token,options={}){
  const r=await fetch(url,{...options,redirect:"error",signal:AbortSignal.timeout(12000),headers:{accept:"application/json",...(token?{authorization:"Bearer "+token}:{}),...options.headers}});
  if(!r.ok)throw Error("Provider returned "+r.status);return r.json();
}
function normalizedSubscriptions(rows){
  const list=[],seen=new Set();for(const x of rows){let url;try{const u=new URL(String(x.id||x.url||"").replace(/^feed\//,""));if(!/^https?:$/.test(u.protocol)||u.username||u.password)continue;url=u.href}catch(e){continue}
    if(seen.has(url))continue;seen.add(url);list.push({url,name:String(x.title||x.name||x.website||url).slice(0,200),folder:String(x.folder||x.categories?.[0]?.label||"Imported").slice(0,100)})}
  return list.slice(0,2500);
}
async function getSubscriptions(kind,token){
  if(kind==="inoreader"){
    const j=await providerJSON("https://www.inoreader.com/reader/api/0/subscription/list?output=json",token);return normalizedSubscriptions(j.subscriptions||[]);
  }
  // Feedly's collection endpoint retains folders; the subscriptions endpoint is a legacy fallback for older OAuth clients.
  for(const host of ["api.feedly.com","cloud.feedly.com"]){
    try{const j=await providerJSON(`https://${host}/v3/collections`,token);if(Array.isArray(j)){const rows=j.flatMap(c=>(c.feeds||[]).map(f=>({...f,folder:c.label})));if(rows.length)return normalizedSubscriptions(rows)}}catch(e){}
    try{const j=await providerJSON(`https://${host}/v3/subscriptions`,token);if(Array.isArray(j))return normalizedSubscriptions(j)}catch(e){}
  }
  throw Error("No accessible Feedly subscriptions");
}
async function readJSON(req){let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>8192)throw Error("body too large");chunks.push(chunk)}return JSON.parse(Buffer.concat(chunks).toString("utf8")||"{}");}

// Wallpaper colors only: a fixed Wallhaven API integration, no arbitrary
// image download/remote URL proxy, and no wallpaper files or photos stored.
const NATURE_TERMS={nature:"nature",earth:"earth",forest:"forest",mountains:"mountains",ocean:"ocean",desert:"desert"};
const palettePools=new Map(),paletteUpdates=new Map(),paletteWrites=new Map(),paletteDetails=new Map();
const PALETTE_FILE=process.env.PALETTE_SYNC_FILE||"";
const PALETTE_TTL=30*24*60*60e3;
let wallhavenCalls=[];
const SHORTCUT_THEMES=["landscape","cityscape","nature"], shortcutPools=new Map(), shortcutRecent=new Map(), shortcutInFlight=new Map();
let shortcutCalls=[];
function paletteColors(input){
  if(typeof input==="string")input=input.split(/[\s,;]+/).filter(Boolean);
  if(!Array.isArray(input)||input.length>12)return [];
  const out=[];for(const value of input){if(typeof value!=="string"||!/^#?[\da-f]{6}$/i.test(value))return [];const color="#"+value.replace(/^#/,"").toLowerCase();if(!out.includes(color))out.push(color)}
  return out.slice(0,5);
}
function wallhavenID(raw){
  if(typeof raw!=="string"||raw.length>1000)return "";
  raw=raw.trim();if(/^[a-z0-9]{6}$/i.test(raw))return raw.toLowerCase();
  try{
    const u=new URL(raw);if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.port)return "";
    const host=u.hostname.toLowerCase(),p=u.pathname;
    if(["wallhaven.cc","www.wallhaven.cc","whvn.cc","www.whvn.cc"].includes(host))return p.match(/^\/(?:w\/|api\/v1\/w\/)?([a-z0-9]{6})\/?$/i)?.[1]?.toLowerCase()||"";
    if(host==="w.wallhaven.cc")return p.match(/\/(?:wallhaven-)([a-z0-9]{6})\.(?:png|jpe?g|webp)$/i)?.[1]?.toLowerCase()||"";
    if(host==="th.wallhaven.cc")return p.match(/\/([a-z0-9]{6})\.(?:png|jpe?g|webp)$/i)?.[1]?.toLowerCase()||"";
  }catch(e){}return "";
}
const wallSource=id=>id?{id,url:"https://wallhaven.cc/w/"+id,source:"Wallhaven"}:{id:"",url:"",source:"Shortcut"};
function wallpaperRecord(data,onlyGeneral=false){
  if(!data||data.purity!=="sfw"||onlyGeneral&&data.category!=="general")return null;
  const id=wallhavenID(data.id),colors=paletteColors(data.colors);
  if(!id||!colors.length)return null;
  return {...wallSource(id),colors};
}
function channelKey(req){
  const token=typeof req.headers["x-zulse-palette-key"]==="string"?req.headers["x-zulse-palette-key"].trim():"";
  if(typeof token!=="string"||!(/^[a-f0-9]{64}$/i).test(token))return "";
  return crypto.createHash("sha256").update(token.toLowerCase()).digest("hex");
}
function trimPaletteMap(map,age,cap){
  const now=Date.now();for(const [k,v] of map)if(now-(v.at||v.updatedAt||0)>age)map.delete(k);
  while(map.size>cap)map.delete(map.keys().next().value);
}
function loadPaletteFile(){
  if(!PALETTE_FILE)return;
  try{
    const stat=fs.statSync(PALETTE_FILE);if(stat.size>500000)return;
    const rows=JSON.parse(fs.readFileSync(PALETTE_FILE,"utf8"));
    for(const [key,v] of Array.isArray(rows)?rows:[]){
      if(!/^[a-f\d]{64}$/.test(key)||!v||!Number.isFinite(v.updatedAt)||!/^\w{16,80}$/.test(v.revision||"")||Date.now()-v.updatedAt>PALETTE_TTL)continue;
      const colors=paletteColors(v.colors);if(colors.length)paletteUpdates.set(key,{...wallSource(wallhavenID(v.id)),colors,updatedAt:v.updatedAt,revision:v.revision});
    }
    trimPaletteMap(paletteUpdates,PALETTE_TTL,500);
  }catch(e){if(e.code!=="ENOENT")console.warn("Could not read palette sync store")}
}
function savePaletteFile(){
  if(!PALETTE_FILE)return;
  try{const temp=PALETTE_FILE+".tmp";fs.writeFileSync(temp,JSON.stringify([...paletteUpdates]),{mode:0o600});fs.renameSync(temp,PALETTE_FILE)}catch(e){console.warn("Could not persist palette sync store")}
}
loadPaletteFile();
async function wallhavenJSON(pathname,query){
  const now=Date.now();wallhavenCalls=wallhavenCalls.filter(t=>now-t<60000);if(wallhavenCalls.length>=30)throw Object.assign(Error("Wallpaper service is busy. Try again shortly."),{status:429});wallhavenCalls.push(now);
  const target="https://wallhaven.cc/api/v1/"+pathname+(query?"?"+new URLSearchParams(query):"");
  const r=await fetch(target,{redirect:"error",signal:AbortSignal.timeout(10000),headers:{accept:"application/json","user-agent":"Zulse/1.0 (personal wallpaper palette)"}});
  if(!r.ok)throw Object.assign(Error(r.status===429?"Wallpaper service is busy. Try again shortly.":"Wallpaper service unavailable."),{status:r.status===429?429:502});
  if(r.headers?.get&&Number(r.headers.get("content-length"))>1000000)throw Error("Wallpaper response too large");
  const j=await r.json();return j;
}
async function wallhavenDetail(id){
  const cached=paletteDetails.get(id);if(cached&&Date.now()-cached.at<24*60*60e3)return cached.value;
  const value=wallpaperRecord((await wallhavenJSON("w/"+id)).data);
  if(!value)throw Object.assign(Error("No safe public palette found for that wallpaper."),{status:404});
  paletteDetails.set(id,{at:Date.now(),value});trimPaletteMap(paletteDetails,24*60*60e3,300);return value;
}
async function randomNature(theme){
  if(!Object.hasOwn(NATURE_TERMS,theme))throw Object.assign(Error("Unknown nature category."),{status:400});
  let pool=palettePools.get(theme);
  if(!pool||Date.now()-pool.at>10*60e3||!pool.rows.length){
    const j=await wallhavenJSON("search",{q:NATURE_TERMS[theme],categories:"100",purity:"100",sorting:"random",seed:crypto.randomBytes(3).toString("hex")});
    const rows=(Array.isArray(j.data)?j.data:[]).map(x=>wallpaperRecord(x,true)).filter(Boolean);
    if(!rows.length)throw Object.assign(Error("No nature palettes found. Try another category."),{status:404});
    pool={at:Date.now(),rows};palettePools.set(theme,pool);
  }
  return {...pool.rows.splice(crypto.randomInt(pool.rows.length),1)[0],theme};
}
// The one-edit Shortcut URL is a write-only capability derived from the
// existing random sync code. The resulting link token cannot be used as the sync/read code
// or as the server access key. This public route only returns a single SFW
// public Wallhaven result, never existing private channel records.
function shortcutWallpaperRecord(data){
  const record=wallpaperRecord(data,true);
  if(!record||typeof data.path!=="string"||wallhavenID(data.path)!==record.id)return null;
  let u;try{u=new URL(data.path)}catch(e){return null}
  if(u.protocol!=="https:"||u.hostname!=="w.wallhaven.cc"||u.username||u.password||u.port||u.search||u.hash||!/^\/full\/[a-z0-9]{2}\/wallhaven-[a-z0-9]{6}\.(?:png|jpe?g|webp)$/i.test(u.pathname))return null;
  if(Number(data.dimension_x)<1170||Number(data.dimension_y)<2532||!Number.isFinite(Number(data.dimension_x))||!Number.isFinite(Number(data.dimension_y)))return null;
  return {...record,path:u.href};
}
async function shortcutWallpaper(theme,avoid){
  let pool=shortcutPools.get(theme);
  if(!pool||Date.now()-pool.at>10*60e3||!pool.rows.length){
    const j=await wallhavenJSON("search",{q:theme,categories:"100",purity:"100",sorting:"random",atleast:"1170x2532",seed:crypto.randomBytes(3).toString("hex")});
    const rows=(Array.isArray(j.data)?j.data:[]).slice(0,100).map(shortcutWallpaperRecord).filter(Boolean);
    if(!rows.length)throw Object.assign(Error("No suitable wallpapers in that category."),{status:404});
    pool={at:Date.now(),rows};shortcutPools.set(theme,pool);
  }
  const eligible=pool.rows.map((v,i)=>v.id!==avoid?i:-1).filter(i=>i>=0);
  const index=eligible.length?eligible[crypto.randomInt(eligible.length)]:crypto.randomInt(pool.rows.length);
  return pool.rows.splice(index,1)[0];
}
function storePaletteUpdate(channel,value){
  const old=paletteUpdates.get(channel);
  if(old&&old.id===value.id&&JSON.stringify(old.colors)===JSON.stringify(value.colors))return old;
  const update={...wallSource(value.id),colors:value.colors,revision:nonce(),updatedAt:Date.now()};
  paletteUpdates.delete(channel);paletteUpdates.set(channel,update);trimPaletteMap(paletteUpdates,PALETTE_TTL,500);savePaletteFile();
  return update;
}
async function selectShortcutWallpaper(channel){
  const last=shortcutRecent.get(channel);
  // Network retries must not change the image selected by the first request.
  if(last&&Date.now()-last.at<8000)return last.value;
  const now=Date.now();shortcutCalls=shortcutCalls.filter(t=>now-t<60000);
  if(shortcutCalls.length>=20)throw Object.assign(Error("Wallpaper link is busy. Try again shortly."),{status:429});
  shortcutCalls.push(now);
  const avoid=paletteUpdates.get(channel)?.id;
  const themes=SHORTCUT_THEMES.slice(),chosen=themes.splice(crypto.randomInt(themes.length),1)[0];
  themes.unshift(chosen);let record;
  for(const theme of themes){try{record=await shortcutWallpaper(theme,avoid);break}catch(e){if(e.status!==404)throw e}}
  if(!record)throw Object.assign(Error("No suitable wallpapers found. Try again later."),{status:404});
  // Store the exact same candidate that the Shortcut will download.
  storePaletteUpdate(channel,record);
  const value={data:[{id:record.id,path:record.path,colors:record.colors}]};
  shortcutRecent.set(channel,{at:Date.now(),value});trimPaletteMap(shortcutRecent,60000,300);
  return value;
}
async function handleShortcutWallpaper(req,res,url){
  const match=url.pathname.match(/^\/api\/palette\/shortcut\/([a-f0-9]{64})$/);
  if(!match)return json(res,404,{error:"Invalid wallpaper link"});
  if(req.method!=="GET")return json(res,405,{error:"Use GET"});
  const channel=match[1];
  try{
    let request=shortcutInFlight.get(channel);
    if(!request){if(shortcutInFlight.size>=20)return json(res,429,{error:"Wallpaper link is busy"});request=selectShortcutWallpaper(channel);shortcutInFlight.set(channel,request)}
    try{return json(res,200,await request,{"referrer-policy":"no-referrer"})}
    finally{if(shortcutInFlight.get(channel)===request)shortcutInFlight.delete(channel)}
  }catch(e){return json(res,e.status||502,{error:e.status?e.message:"Wallpaper service is unavailable. Try again later."})}
}
async function handlePalette(req,res,url){
  // This narrowly scoped write-only route serves only public wallpapers.
  // All other palette requests still require the regular server access key.
  if(url.pathname.startsWith("/api/palette/shortcut/"))return handleShortcutWallpaper(req,res,url);
  if(KEY&&(req.headers["x-key"]||"").trim().toLowerCase()!==KEY.trim().toLowerCase())return json(res,401,{error:"Access key needed"});
  if(url.pathname==="/api/palette/random"&&req.method==="GET"){
    try{return json(res,200,{palette:await randomNature(url.searchParams.get("theme")||"nature")})}catch(e){return json(res,e.status||502,{error:e.status?e.message:"Wallpaper service is unavailable. Try again later."})}
  }
  if(url.pathname!=="/api/palette/sync")return json(res,404,{error:"Not found"});
  const channel=channelKey(req);if(!channel)return json(res,400,{error:"A valid Zilo palette sync code is required."});
  trimPaletteMap(paletteUpdates,PALETTE_TTL,500);
  if(req.method==="GET")return json(res,200,{update:paletteUpdates.get(channel)||null},{"vary":"X-Zulse-Palette-Key, X-Key"});
  if(req.method==="DELETE"){paletteUpdates.delete(channel);savePaletteFile();return json(res,200,{ok:true})}
  if(req.method!=="POST")return json(res,405,{error:"Use GET, POST or DELETE"});
  try{
    const incoming=await readJSON(req);
    if(!incoming||typeof incoming!=="object"||Array.isArray(incoming))return json(res,400,{error:"Send a JSON wallpaper URL, ID or list of colors."});
    // Shortcuts text fields can retain an invisible trailing space in their
    // JSON key. Normalize only the known palette fields, never arbitrary keys.
    const body=Object.create(null);
    for(const [key,value] of Object.entries(incoming)){
      const field=key.trim().toLowerCase();
      if(!["wallpaper","url","id","colors"].includes(field))continue;
      if(Object.hasOwn(body,field))return json(res,400,{error:"Duplicate palette field: "+field});
      body[field]=value;
    }
    const raw=body.wallpaper??body.url??body.id, id=raw===undefined||raw===""?"":wallhavenID(raw);
    if(raw&&(!id||typeof raw!=="string"))return json(res,400,{error:"Use a Wallhaven wallpaper URL or six-character ID."});
    const supplied=body.colors===undefined?[]:paletteColors(body.colors);
    if(body.colors!==undefined&&!supplied.length)return json(res,400,{error:"Colors must be RGB hex strings, e.g. #3277db."});
    if(!id&&!supplied.length)return json(res,400,{error:"Include wallpaper (URL/ID) or colors."});
    const old=paletteUpdates.get(channel);
    if(old&&id&&old.id===id&&!supplied.length)return json(res,200,{ok:true,update:old});
    const last=paletteWrites.get(channel);if(last&&Date.now()-last.at<2000)return json(res,429,{error:"Wait a moment before sending another palette."});
    paletteWrites.set(channel,{at:Date.now()});trimPaletteMap(paletteWrites,60000,1000);
    const value=supplied.length?{...wallSource(id),colors:supplied}:await wallhavenDetail(id);
    return json(res,200,{ok:true,update:storePaletteUpdate(channel,value)});
  }catch(e){return json(res,e.status||400,{error:e.status?e.message:"Could not read the wallpaper request. Use a valid URL or colors."})}
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if(url.pathname.startsWith("/api/palette/"))return handlePalette(req,res,url);
  if (url.pathname === "/api/fetch") {
    if (KEY && (req.headers["x-key"] || "").trim().toLowerCase() !== KEY.trim().toLowerCase()) { res.writeHead(401); return res.end("key"); }
    const target = url.searchParams.get("url") || "";
    const hit = cache.get(target);
    try {
      let value;
      if(url.searchParams.get("kind")==="feed")value=await cachedFeed(target,url.searchParams.get("fresh")==="1");
      else if (url.searchParams.get("fresh")!=="1" && hit && Date.now() - hit.t < 5 * 60e3) value = hit;
      else { value=await get(target);cachePut(target,value); }
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "x-zulse-url":encodeURIComponent(value.finalURL),"x-zilo-frame":value.framePolicy||"unknown","cache-control":"no-store" }); return res.end(value.body);
    } catch (e) { res.writeHead(502,{"x-zilo-fetch-error":fetchFailure(e),"cache-control":"no-store"}); return res.end("fetch failed"); }
  }
  if(url.pathname==="/api/config")return json(res,200,{ino:configured(providers.inoreader),fdl:configured(providers.feedly)});
  if(url.pathname.startsWith("/api/import/")){
    if(KEY&&(req.headers["x-key"]||"").trim().toLowerCase()!==KEY.trim().toLowerCase())return json(res,401,{error:"Access key needed"});
    if(url.pathname==="/api/import/start"&&req.method==="POST"){
      const kind=url.searchParams.get("provider"),p=providers[kind];if(!Object.hasOwn(providers,kind)||!configured(p))return json(res,400,{error:"Provider not configured"});
      try{const base=publicBase(req),redirect=base+`/auth/${kind}/callback`,state=nonce();prune(pendingAuth);pendingAuth.set(state,{kind,redirect,returnPath:editionPath(url.searchParams.get("edition")),until:Date.now()+10*60e3});
        const auth=p.auth+"?"+new URLSearchParams({client_id:p.id,redirect_uri:redirect,response_type:"code",scope:p.scope,state});
        return json(res,200,{url:auth},{"set-cookie":cookie("zulse_oauth",state,`/auth/${kind}/callback`,600,base.startsWith("https:"))});
      }catch(e){return json(res,400,{error:"Invalid public URL"})}
    }
    if(url.pathname==="/api/import/result"&&req.method==="GET"){
      prune(imports);const key=cookies(req).zulse_import,result=imports.get(key);if(!result)return json(res,404,{error:"Import expired. Reconnect your account."});imports.delete(key);
      return json(res,200,{list:result.list,provider:result.provider},{"set-cookie":cookie("zulse_import","","/api/import/result",0,result.secure)});
    }
    if(url.pathname==="/api/import/feedly-token"&&req.method==="POST"){
      try{const {token}=await readJSON(req);if(typeof token!=="string"||!token.trim())return json(res,400,{error:"Token required"});return json(res,200,{list:await getSubscriptions("feedly",token.trim()),provider:"Feedly"})}catch(e){return json(res,502,{error:"Feedly did not return subscriptions. Check API access and token."})}
    }
    return json(res,404,{error:"Not found"});
  }
  const callback=/^\/auth\/(inoreader|feedly)\/callback$/.exec(url.pathname);
  if(callback){
    const kind=callback[1],p=providers[kind],state=url.searchParams.get("state"),session=pendingAuth.get(state),held=cookies(req).zulse_oauth;
    if(!configured(p)||!state||held!==state||session?.kind!==kind||session.until<Date.now())return json(res,400,{error:"Sign-in expired. Return to Zilo and try again."});
    pendingAuth.delete(state);const returnPath=editionPath(String(session.returnPath||"/").slice(1)),secure=session.redirect.startsWith("https:"),clear=cookie("zulse_oauth","",`/auth/${kind}/callback`,0,secure);
    if(url.searchParams.has("error")||!url.searchParams.get("code")){res.writeHead(303,{location:returnPath+"#import=denied","set-cookie":clear});return res.end()}
    try{
      const j=await providerJSON(p.token,"",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:url.searchParams.get("code"),client_id:p.id,client_secret:p.secret,redirect_uri:session.redirect,grant_type:"authorization_code"})});
      if(!j.access_token)throw Error("no token");const list=await getSubscriptions(kind,j.access_token),ticket=nonce();prune(imports);imports.set(ticket,{list,provider:kind==="feedly"?"Feedly":"Inoreader",secure,until:Date.now()+5*60e3});
      res.writeHead(303,{location:returnPath+"#import=ready","cache-control":"no-store","set-cookie":[clear,cookie("zulse_import",ticket,"/api/import/result",300,secure)]});return res.end();
    }catch(e){res.writeHead(303,{location:returnPath+"#import=error","cache-control":"no-store","set-cookie":clear});return res.end()}
  }
  const edition=/^\/(ios|android)\/?$/.exec(url.pathname)?.[1];
  const manifest=/^\/manifest-(ios|android)\.webmanifest$/.exec(url.pathname)?.[1];
  if(manifest){res.writeHead(200,{"content-type":"application/manifest+json; charset=utf-8","cache-control":"no-cache"});return res.end(JSON.stringify(editionManifest(manifest)))}
  const name = url.pathname === "/" || edition ? "index.html" : url.pathname.slice(1);
  if (!FILES.includes(name)) { res.writeHead(404); return res.end("Not found"); }
  const p = path.join(PUB, name);
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream", "cache-control": "no-cache" }); res.end(edition?editionHTML(data,edition):data);
  });
}).listen(PORT, () => console.log("Zilo running on port " + PORT));
if(typeof setInterval==="function")setInterval(warmTick,10000).unref();
