const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1],server=fs.readFileSync('server.js','utf8');
new vm.Script(js);
assert.match(html,/<title>Zilo<\/title>/);
assert.match(html,/name="application-name" content="Zilo"/);
assert.match(html,/name="apple-mobile-web-app-title" content="Zilo"/);
assert.match(html,/class="ver">Zilo \$\{VERSION\}/);
assert.match(html,/const VERSION="v43"/);
assert.match(html,/zilo-subscriptions\.opml/);
assert.match(html,/<title>Zilo subscriptions<\/title>/);
assert.equal(JSON.parse(fs.readFileSync('package.json','utf8')).name,'zilo');
// No migrations or new storage namespace: installed users keep their data.
for(const key of ['zulse','zulse-key','zulse-items','zulse-thumbs']){
  assert.ok(html.includes('localStorage.getItem("'+key+'")'));
  assert.ok(html.includes('localStorage.setItem("'+key+'",')||html.includes('writeCriticalStorage("'+key+'",'));
}
assert.match(html,/X-Zulse-Palette-Key/);
assert.match(server,/req\.headers\["x-zulse-palette-key"\]/);
assert.match(server,/"x-zulse-url"/);
assert.match(server,/zulse_oauth/);assert.match(server,/zulse_import/);
assert.match(server,/Zilo running on port/);
console.log('PASS: Zilo browser and install titles, visible branding, OPML filename, package, unchanged data and integration keys');
