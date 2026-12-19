const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(js);
const code='f'.repeat(64),token=crypto.createHash('sha256').update(code).digest('hex'),other='e'.repeat(64);
const client={crypto:crypto.webcrypto,TextEncoder,Uint8Array,Array};
vm.createContext(client);
vm.runInContext(js.slice(js.indexOf('async function easyShortcutURL('),js.indexOf('function shortcutHTML(')),client);
let handler,requests=[];
const item=(id,extra={})=>({id,colors:['#385f46','#a9bcc3'],purity:'sfw',category:'general',path:'https://w.wallhaven.cc/full/'+id.slice(0,2)+'/wallhaven-'+id+'.jpg',dimension_x:1440,dimension_y:3200,...extra});
const sandbox={process:{env:{ACCESS_KEY:'private-app-password'}},console,URL,URLSearchParams,Buffer,TextDecoder,AbortSignal,__dirname:process.cwd(),require:x=>x==='http'?{createServer:fn=>{handler=fn;return {listen(){}}}}:require(x),fetch:async(url)=>{
  requests.push(new URL(url));assert.equal(requests.at(-1).hostname,'wallhaven.cc');
  const data=[item('abc123'),item('def456',{path:'https://evil.example/full/de/wallhaven-def456.jpg'}),item('ghi789',{purity:'nsfw'}),item('xyz789',{dimension_y:800}),item('jkl123',{path:'https://w.wallhaven.cc/full/jk/wallhaven-dif321.jpg'}),item('abc456',{category:'anime'})];
  return new Response(JSON.stringify({data}),{headers:{'content-type':'application/json'}});
},Response};
vm.runInNewContext(fs.readFileSync('server.js','utf8'),sandbox);
const req=(url,method='GET',headers={})=>new Promise((resolve,reject)=>{
  const response={writeHead(status,headers){this.status=status;this.headers=headers||{}},end(body){resolve({status:this.status,headers:this.headers,body:JSON.parse(body)})}};
  Promise.resolve(handler({url,method,headers},response)).catch(reject)
});
const run=async()=>{
  const base='https://zulse.example',url=await vm.runInContext(`easyShortcutURL("${code}","${base}")`,client);
  assert.equal(url,base+'/api/palette/shortcut/'+token);assert.ok(!url.includes(code));
  assert.match(html,/id="paletteEasyUrl"/);assert.match(html,/data-copy-palette="paletteEasyUrl"/);assert.match(html,/first Get Contents of URL/);
  const link=new URL(url).pathname,sync='/api/palette/sync';
  const a=await req(link);assert.equal(a.status,200);assert.equal(a.headers['cache-control'],'no-store');assert.equal(a.headers['referrer-policy'],'no-referrer');
  assert.equal(a.body.data.length,1);assert.equal(a.body.data[0].id,'abc123');assert.equal(a.body.data[0].path,'https://w.wallhaven.cc/full/ab/wallhaven-abc123.jpg');
  assert.equal(requests.length,1);assert.equal(requests[0].pathname,'/api/v1/search');
  for(const [k,v] of Object.entries({categories:'100',purity:'100',sorting:'random',atleast:'1170x2532'}))assert.equal(requests[0].searchParams.get(k),v);
  assert.ok(['landscape','cityscape','nature'].includes(requests[0].searchParams.get('q')));
  const headers={'x-key':'private-app-password','x-zulse-palette-key':code};
  const b=await req(sync,'GET',headers);assert.equal(b.status,200);assert.equal(b.body.update.id,a.body.data[0].id);assert.deepEqual(b.body.update.colors,a.body.data[0].colors);assert.ok(b.body.update.revision);
  assert.equal((await req(sync,'GET',{'x-zulse-palette-key':token})).status,401);
  assert.equal((await req(sync,'GET',{'x-key':'private-app-password','x-zulse-palette-key':token})).body.update,null);
  assert.equal((await req(sync,'GET',{'x-key':'private-app-password','x-zulse-palette-key':other})).body.update,null);
  const retry=await req(link);assert.deepEqual(retry.body,a.body);assert.equal(requests.length,1);
  assert.equal((await req(sync,'GET',headers)).body.update.revision,b.body.update.revision);
  assert.equal((await req('/api/palette/shortcut/invalid')).status,404);assert.equal((await req(link,'POST')).status,405);
  assert.equal((await req('/api/palette/random')).status,401);
  const otherLink=await vm.runInContext(`easyShortcutURL("${other}","${base}")`,client);
  assert.notEqual(otherLink,url);
  const another=await req(new URL(otherLink).pathname);assert.equal(another.status,200);
  assert.equal((await req(sync,'GET',headers)).body.update.revision,b.body.update.revision);
  console.log('PASS: one-URL Shortcut format, same wallpaper and palette, original categories and dimensions, SFW/path validation, retry deduplication, separate write-only link, device isolation and unchanged access protection');
};run().catch(e=>{console.error(e);process.exit(1)});
