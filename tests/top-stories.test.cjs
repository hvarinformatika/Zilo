const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const now=Date.now(),story=(f,src,i,age=1,extra={})=>({id:f+'/'+src+'/'+i,f,src,t:'Headline '+i,ts:now-age*3600000,...extra});
const rows=[...Array.from({length:18},(_,p)=>Array.from({length:6},(_,i)=>story('Croatia','Croatia '+p,i,i/10))).flat(),
  ...Array.from({length:5},(_,p)=>Array.from({length:4},(_,i)=>story('Sport','Sport '+p,i,1+i/10))).flat(),
  ...Array.from({length:4},(_,i)=>story('Tech','Tech publisher',i,2+i/10)),
  story('Culture','Culture publisher',0,12),story('Hidden','Hidden publisher',0,0,{hidden:true}),story('Undated','Undated publisher',0,0,{ts:0})];
rows.push({...rows[0]});
const ctx=vm.createContext({Date,Map,Set,S:{f:'All',pref:{Croatia:100},taste:{sources:{},topics:{},votes:{}}},vis:a=>!a.hidden,rows,now});
vm.runInContext(js.slice(js.indexOf('const tasteKey='),js.indexOf('function magazinePageHTML(')),ctx);
const rank=(topic='All',publisher='')=>Array.from(vm.runInContext('magazineRank(rows,now,'+JSON.stringify(topic)+','+JSON.stringify(publisher)+')',ctx));
let mixed=rank();
assert.equal(mixed.length,36);assert.equal(mixed[0].f,'Croatia');
assert.equal(new Set(mixed.slice(0,4).map(a=>a.f)).size,4);
assert.equal(new Set(mixed.map(a=>a.id)).size,mixed.length);
assert.ok(mixed.every(a=>a.f!=='Hidden'&&a.f!=='Undated'));
const countBy=(xs,key)=>xs.reduce((m,a)=>(m[a[key]]=(m[a[key]]||0)+1,m),{});
assert.ok(Object.values(countBy(mixed,'src')).every(n=>n<=3));
assert.ok(mixed.filter(a=>a.f==='Sport').length>=10);
assert.ok(mixed.filter(a=>a.f==='Tech').length===3);
assert.ok(rank('Croatia').every(a=>a.f==='Croatia'));
assert.equal(rank('Tech','feed:tech').length,4);
assert.equal(rank('Absent').length,0);
// The topic order can't affect diversity; scoring still decides the lead.
ctx.rows=[...rows].reverse();assert.equal(new Set(rank().slice(0,4).map(a=>a.f)).size,4);
ctx.S.pref={Sport:200};assert.equal(rank()[0].f,'Sport');
ctx.S.pref={};ctx.S.taste.topicPrefs={'$Tech':1};assert.equal(rank()[0].f,'Tech');
// Caps must apply to the actually selected articles, including duplicate publisher names across topics.
ctx.rows=['A','B','C','D'].flatMap(f=>Array.from({length:4},(_,i)=>story(f,'Shared publisher',i,0)));
ctx.rows.push(story('D','Independent publisher',0,1));
mixed=rank();assert.equal(mixed.length,4);assert.equal(new Set(mixed.map(a=>a.f)).size,4);
assert.equal(countBy(mixed,'src')['Shared publisher'],3);
ctx.rows=[];assert.equal(rank().length,0);
console.log('PASS: cross-topic Top Stories despite extreme preference and volume, balanced rounds, retained rankings, source cap, visibility, section/publisher filters, duplicates and empty feeds');
