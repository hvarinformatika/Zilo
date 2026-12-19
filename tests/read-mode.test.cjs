const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const preference=js.slice(js.indexOf('const READ_MODE_KEY='),js.indexOf('S.rd=initializeReadMode();'));
const behavior=js.slice(js.indexOf('function setReadMode('),js.indexOf('function clearSourceReads('));
class Storage{
 constructor(initial={},reject=()=>false){this.data=new Map(Object.entries(initial));this.reject=reject}
 getItem(k){return this.data.get(k)??null}
 setItem(k,v){const error=this.reject(k,v,this.data);if(error)throw error;this.data.set(k,v)}
 removeItem(k){this.data.delete(k)}
}
function mk(initial={},reject){
 const storage=new Storage(initial,reject),state={rd:'dim'},messages=[];
 const ctx=vm.createContext({localStorage:storage,S:state,restoringBackup:false,VER:0,persist(){},toast:m=>messages.push(m)});vm.runInContext(preference+behavior,ctx);
 return {storage,state,messages,run:code=>vm.runInContext(code,ctx)};
}
const legacy=mk();assert.equal(legacy.run('initializeReadMode()'),'dim');assert.equal(legacy.storage.getItem('zulse-read-mode'),'dim');
const authoritative=mk({'zulse-read-mode':'show'});assert.equal(authoritative.run('initializeReadMode()'),'show');
assert.equal(authoritative.run('setReadMode("hide")'),true);assert.equal(authoritative.state.rd,'hide');assert.equal(authoritative.storage.getItem('zulse-read-mode'),'hide');
assert.equal(authoritative.run('setReadMode("unknown")'),false);assert.equal(authoritative.state.rd,'hide');
authoritative.storage.setItem('zulse-read-mode','dim');assert.equal(authoritative.run('syncReadMode()'),true);assert.equal(authoritative.state.rd,'dim');assert.equal(authoritative.run('syncReadMode()'),false);
const quota=()=>Object.assign(Error('quota'),{name:'QuotaExceededError'});
const initial={'zulse':'profile','zulse-key':'private','zulse-items':'cache','zulse-thumbs':'thumbs',unrelated:'safe'};
const full=mk(initial,(k,v,keys)=>k==='zulse-read-mode'&&keys.has('zulse-items')?quota():null);
assert.equal(full.run('setReadMode("show")'),true);assert.equal(full.storage.getItem('zulse-items'),null);assert.equal(full.storage.getItem('zulse-thumbs'),'thumbs');assert.equal(full.storage.getItem('zulse'),'profile');assert.equal(full.storage.getItem('zulse-key'),'private');assert.equal(full.storage.getItem('unrelated'),'safe');
const blocked=mk(initial,()=>Object.assign(Error('blocked'),{name:'SecurityError'}));assert.equal(blocked.run('setReadMode("show")'),false);assert.equal(blocked.state.rd,'dim');assert.match(blocked.messages[0],/Could not save/);assert.deepEqual(Object.fromEntries(blocked.storage.data),initial);
assert.match(html,/rd:readStoredMode\(\)\|\|S\.rd,read:S\.read/);
assert.match(html,/syncReadMode\(\);selOff\(\);S\.mosaicToday=false;S\.layout=layout/);
assert.match(html,/d\.mk==="hide"\)\{clearReadOnRefresh\(\);draw\(\);toast\("Read articles hidden · preference unchanged"\)/);
assert.match(html,/\["zulse-read-mode",p\.profile\.rd\]/);
console.log('PASS: context-independent read mode migration, persistent explicit changes, stale-tab synchronization, quota recovery, non-destructive failure, layout switch and quick-hide independence');
