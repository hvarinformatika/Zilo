// Zulse server: serves the app and a small proxy that fetches feeds/articles for the browser.
// No dependencies. Needs Node 18+. Optional: set ACCESS_KEY to require a key.
const http = require("http"), fs = require("fs"), path = require("path"), dns = require("dns").promises;
const PORT = process.env.PORT || 3000, KEY = process.env.ACCESS_KEY || "";
const PUB = __dirname, FILES = ["index.html", "feeds.opml", "icon.png"];
const MIME = { ".html": "text/html; charset=utf-8", ".opml": "text/xml; charset=utf-8", ".js": "text/javascript", ".png": "image/png" };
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
async function get(u, hops = 0) {
  await check(u);
  const r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(10000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; Zulse/1.0)", accept: "text/html, application/xhtml+xml, application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5" } });
  const loc = r.headers.get("location");
  if (r.status >= 300 && r.status < 400 && loc && hops < 5) { await r.body?.cancel(); return get(new URL(loc, u).href, hops + 1); }
  if (!r.ok) { await r.body?.cancel(); throw new Error("status " + r.status); }
  // Limit decompressed bytes while streaming, not after buffering the entire
  // response. Some legitimate article pages exceed the old 3 MB limit.
  const chunks=[];let size=0;
  if(r.body){for await(const chunk of r.body){size+=chunk.byteLength;if(size>MAX_BYTES)throw new Error("too large");chunks.push(Buffer.from(chunk))}}
  const b=Buffer.concat(chunks,size);
  const type = r.headers.get("content-type") || "";
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(b); }
  catch {
    const m = /charset=([\w-]+)/i.exec(type) || /encoding=["']([\w-]+)/i.exec(b.subarray(0, 200).toString("latin1")) || /<meta[^>]+charset=["']?([\w-]+)/i.exec(b.subarray(0, 2048).toString("latin1"));
    try { text = new TextDecoder(m ? m[1] : "windows-1252").decode(b); } catch { text = b.toString("latin1"); }
  }
  return {body:text,finalURL:r.url||u};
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

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/fetch") {
    if (KEY && (req.headers["x-key"] || "").trim().toLowerCase() !== KEY.trim().toLowerCase()) { res.writeHead(401); return res.end("key"); }
    const target = url.searchParams.get("url") || "";
    const hit = cache.get(target);
    try {
      let value;
      if (url.searchParams.get("fresh")!=="1" && hit && Date.now() - hit.t < 5 * 60e3) value = hit;
      else { value=await get(target);cachePut(target,value); }
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "x-zulse-url":encodeURIComponent(value.finalURL),"cache-control":"no-store" }); return res.end(value.body);
    } catch (e) { res.writeHead(502); return res.end("fetch failed"); }
  }
  if(url.pathname==="/api/config")return json(res,200,{ino:configured(providers.inoreader),fdl:configured(providers.feedly)});
  if(url.pathname.startsWith("/api/import/")){
    if(KEY&&(req.headers["x-key"]||"").trim().toLowerCase()!==KEY.trim().toLowerCase())return json(res,401,{error:"Access key needed"});
    if(url.pathname==="/api/import/start"&&req.method==="POST"){
      const kind=url.searchParams.get("provider"),p=providers[kind];if(!Object.hasOwn(providers,kind)||!configured(p))return json(res,400,{error:"Provider not configured"});
      try{const base=publicBase(req),redirect=base+`/auth/${kind}/callback`,state=nonce();prune(pendingAuth);pendingAuth.set(state,{kind,redirect,until:Date.now()+10*60e3});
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
    if(!configured(p)||!state||held!==state||session?.kind!==kind||session.until<Date.now())return json(res,400,{error:"Sign-in expired. Return to Zulse and try again."});
    pendingAuth.delete(state);const secure=session.redirect.startsWith("https:"),clear=cookie("zulse_oauth","",`/auth/${kind}/callback`,0,secure);
    if(url.searchParams.has("error")||!url.searchParams.get("code")){res.writeHead(303,{location:"/#import=denied","set-cookie":clear});return res.end()}
    try{
      const j=await providerJSON(p.token,"",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:url.searchParams.get("code"),client_id:p.id,client_secret:p.secret,redirect_uri:session.redirect,grant_type:"authorization_code"})});
      if(!j.access_token)throw Error("no token");const list=await getSubscriptions(kind,j.access_token),ticket=nonce();prune(imports);imports.set(ticket,{list,provider:kind==="feedly"?"Feedly":"Inoreader",secure,until:Date.now()+5*60e3});
      res.writeHead(303,{location:"/#import=ready","cache-control":"no-store","set-cookie":[clear,cookie("zulse_import",ticket,"/api/import/result",300,secure)]});return res.end();
    }catch(e){res.writeHead(303,{location:"/#import=error","cache-control":"no-store","set-cookie":clear});return res.end()}
  }
  const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!FILES.includes(name)) { res.writeHead(404); return res.end("Not found"); }
  const p = path.join(PUB, name);
  fs.readFile(p, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "content-type": MIME[path.extname(p)] || "application/octet-stream", "cache-control": "no-cache" }); res.end(data);
  });
}).listen(PORT, () => console.log("Zulse running on port " + PORT));

