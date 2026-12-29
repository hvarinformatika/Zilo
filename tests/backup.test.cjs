const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const html=fs.readFileSync('index.html','utf8');
const profile=html.slice(html.indexOf('let S={'),html.indexOf('let existingProfile='));
const serializer=html.slice(html.indexOf('const profileData='),html.indexOf('const persist='));
const crypto=html.slice(html.indexOf('const BACKUP_FORMAT='),html.indexOf('let backupFileDraft='));
const origin='https://zilo.test',url='https://news.test/feed',id='https://news.test/article';
const c=vm.createContext({readStoredMode:()=>null,crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,btoa,atob,URL,location:{origin},safeURL:v=>{try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:""}catch{return ""}},validSeed:s=>s&&['h','c','l'].every(k=>Number.isFinite(s[k]))?s:null,console});
vm.runInContext(profile+serializer+crypto,c);
const run=x=>vm.runInContext(x,c);
const testArticle={id,link:id,t:'Story',src:'Example',f:'News',feedURL:url,fh:'<p>Full feed text</p>',savedAt:124};
Object.assign(c,{url,id,testArticle});
const payload=run(`S.layout="mosaic";S.sortModes={modern:"latest",magazine:"balanced",mosaic:"recommended"};S.savedSort="published-old";S.rd="dim";S.topics=["News","Empty"];S.order=["Empty","News"];S.subs=[{url,name:"Example",folder:"News"}];S.feedOrder=[url];S.read[id]=123;S.saved[id]=testArticle;S.sourceReadCutoff[url]=120;S.taste.sources["$Example"]=3;S.paletteSyncCode="a".repeat(64);S.paletteSyncEnabled=true;S.paletteSyncRevision="original";S.paletteSyncLast=100;S.paletteSource={id:"test01",source:"Wallhaven",url:"https://wallhaven.cc/w/test01"};S.w=1;S.seed={h:135,c:.17,l:.6};S.wallColors=[S.seed];({format:BACKUP_FORMAT,version:BACKUP_VERSION,createdAt:new Date().toISOString(),origin:location.origin,profile:{...profileData(),v:"home",f:"News"},accessKey:"private-access-key",items:{[url]:[testArticle]},thumbs:[[id,"https://news.test/image.jpg"]]})`);
c.payload=payload;
class Storage{
 constructor(initial={},reject=()=>false){this.data=new Map(Object.entries(initial));this.reject=reject}
 getItem(k){return this.data.get(k)??null}
 setItem(k,v){if(this.reject(k,v))throw Error('quota');this.data.set(k,v)}
 removeItem(k){this.data.delete(k)}
}
(async()=>{
 const envelope=await run('sealBackup(payload,"backup-password")');c.envelope=envelope;
 const raw=JSON.stringify(envelope);
 assert.ok(!raw.includes('private-access-key')&&!raw.includes('a'.repeat(64))&&!raw.includes('Example'));
 assert.notEqual(envelope.salt,(await run('sealBackup(payload,"backup-password")')).salt);
 const restored=await run('openBackup(envelope,"backup-password")');
 assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(JSON.stringify(payload)));
 await assert.rejects(run('openBackup(envelope,"wrong-password")'),/Incorrect password/);
 c.broken={...envelope,data:(envelope.data[0]==='A'?'B':'A')+envelope.data.slice(1)};
 await assert.rejects(run('openBackup(broken,"backup-password")'),/Incorrect password or damaged/);
 c.broken={...envelope,rounds:1e10};await assert.rejects(run('openBackup(broken,"backup-password")'),/not a supported/);
 c.location.origin='https://different.test';await assert.rejects(run('openBackup(envelope,"backup-password")'),/different Zilo address/);c.location.origin=origin;
 assert.throws(()=>run('backupJSON(\'{"__proto__":{}}\')'),/Invalid backup/);
 c.legacy={...restored,profile:{...restored.profile}};delete c.legacy.profile.sortModes;delete c.legacy.profile.savedSort;delete c.legacy.profile.androidColors;
 assert.deepEqual(JSON.parse(JSON.stringify(run('validateBackup(legacy).profile.sortModes'))),{modern:"recommended",magazine:"recommended",mosaic:"recommended"});
 assert.equal(run('validateBackup(legacy).profile.savedSort'),'saved-new');
 assert.equal(run('validateBackup(legacy).profile.androidColors'),'system');
 c.bad={...restored,profile:{...restored.profile,sortModes:{modern:"broken"}}};assert.throws(()=>run('validateBackup(bad)'),/invalid or incomplete/);
 c.bad={...restored,profile:{...restored.profile,subs:[{name:'bad',folder:'News',url:'javascript:alert(1)'}]}};assert.throws(()=>run('validateBackup(bad)'),/invalid or incomplete/);
 const initial={'zulse':'old-profile','zulse-key':'old-key','zulse-read-mode':'hide','zulse-items':'old-items','zulse-thumbs':'old-thumbs',other:'untouched'};
 c.storage=new Storage(initial);c.restored=restored;
 assert.equal(run('restoreBackupStorage(restored,storage)'),true);
 assert.equal(c.storage.getItem('zulse-key'),payload.accessKey);
 assert.equal(c.storage.getItem('zulse-read-mode'),'dim');
 assert.equal(JSON.parse(c.storage.getItem('zulse')).paletteSyncCode,payload.profile.paletteSyncCode);
 assert.deepEqual(JSON.parse(c.storage.getItem('zulse')).sortModes,JSON.parse(JSON.stringify(payload.profile.sortModes)));
 assert.equal(JSON.parse(c.storage.getItem('zulse')).savedSort,'published-old');
 assert.equal(JSON.parse(c.storage.getItem('zulse')).saved[id].savedAt,124);
 assert.deepEqual(JSON.parse(c.storage.getItem('zulse-items')),JSON.parse(JSON.stringify(payload.items)));
 assert.equal(c.storage.getItem('other'),'untouched');
 c.storage=new Storage(initial,(k,v)=>k==='zulse-key'&&v===payload.accessKey);
 assert.throws(()=>run('restoreBackupStorage(restored,storage)'),/previous data was kept/);
 assert.deepEqual(Object.fromEntries(c.storage.data),initial);
 c.storage=new Storage(initial,k=>k==='zulse-items');
 assert.equal(run('restoreBackupStorage(restored,storage)'),false);
 assert.equal(c.storage.getItem('zulse-key'),payload.accessKey);
 assert.equal(c.storage.getItem('zulse-items'),null);
 assert.match(html,/const persist=\(\)=>\{if\(restoringBackup\)return/);
 assert.match(html,/if\(restoringBackup\)return;try\{localStorage.setItem\("zulse-items"/);
 console.log('PASS: encrypted local backup, all profile and connection keys, wrong password, tampering, malformed schema, origin binding, transactional restore, quota fallback and reload protection');
})().catch(e=>{console.error(e);process.exit(1)});
