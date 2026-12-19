const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(js);
const ctx={};vm.createContext(ctx);
vm.runInContext(js.slice(js.indexOf('const FAB_IDLE_MS='),js.indexOf('let lastY=0,fabT=')),ctx);
const step=(position,now)=>vm.runInContext(`motion=nextFabMotion(motion,${position},${now});motion.hidden`,ctx);
ctx.motion={y:100,at:0,hidden:false,down:0,up:0,slowSince:null};
assert.equal(step(103,16),false,'tiny scroll should not hide');
assert.equal(step(125,32),true,'fast meaningful downward scroll hides button');
assert.equal(step(145,48),true);
assert.equal(step(142,64),true,'small direction jitter should not show');
assert.equal(step(137,80),false,'upward movement promptly shows');
assert.equal(step(160,96),true,'fast downward movement hides again');
assert.equal(step(162,116),true);
assert.equal(step(164,136),true);
assert.equal(step(166,156),true);
assert.equal(step(168,176),true);
assert.equal(step(170,196),false,'slow downward movement shows before scroll stops');
assert.equal(step(4,212),false,'top always visible');
assert.equal(vm.runInContext('FAB_IDLE_MS',ctx),170);
vm.runInContext(js.slice(js.indexOf('function settingsIcon('),js.indexOf('function colorSettings(')),ctx);
for(const [icon,attr] of [['add','data-add'],['manage','data-ord'],['export','data-export-opml'],['refresh','data-refresh-feeds'],['nature','data-nature-palette'],['shortcut','data-shortcut-palette']]){
 const row=vm.runInContext(`settingsAction(${JSON.stringify(icon)},"Action",${JSON.stringify(attr)},"",true)`,ctx);
 assert.match(row,/class="settings-action"/);assert.ok(row.includes(attr));assert.match(row,/<svg viewBox="0 0 24 24">/);
}
assert.match(html,/class="settings-actions" role="group" aria-label="Sources"/);
assert.match(html,/class="settings-actions settings-palette-actions" role="group" aria-label="Wallpaper and custom colors"/);
assert.match(html,/Discover Wallhaven palette/);assert.match(html,/Wallpaper Shortcut/);
console.log('PASS: consistent source and palette settings rows, retained action attributes, fast-down hide, upward reveal, slow-scroll reveal, top visibility and shorter idle delay');
