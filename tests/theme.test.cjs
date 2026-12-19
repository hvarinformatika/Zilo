const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(js);
const ctx={Math,Number,Object,Array,Uint8ClampedArray,console};vm.createContext(ctx);
vm.runInContext(js.slice(js.indexOf('const clamp='),js.indexOf('let S=')),ctx);
const evalJs=x=>vm.runInContext(x,ctx);
const styles=evalJs('Object.keys(COLOR_STYLES)'),hues=evalJs('COLOR_PRESETS.map(x=>x[0])');
assert.equal(styles.length,6);assert.equal(hues.length,18);
const state={colorStyle:'tonal',seed:null,wallColors:[],w:0,hue:265,lt:'dyn',dk:'dyn',layout:'modern'};
let combinations=0;
for(const style of styles)for(const h of hues)for(const layout of ['modern','magazine','mosaic'])for(const dark of [false,true]){
  const s={...state,colorStyle:style,hue:h,layout,seed:{h,c:.22,l:.62}};
  const p=evalJs(`themePalette(${JSON.stringify(s)},${dark})`);
  for(const key of ['bg','s','line','ink','mute','ac','acc','onacc','secondary','secondary-container','onsecondary-container','tertiary','tertiary-container','ontertiary-container'])assert.match(p[key],/^#[\da-f]{6}$/i);
  for(const bg of ['bg','s']){
    for(const text of ['ink','mute','ac','secondary','tertiary'])assert.ok(evalJs(`contrast("${p[text]}","${p[bg]}")`)>=4.5-1e-8,`${style} ${h} ${layout} ${dark} ${text}/${bg}`);
  }
  for(const [bg,fg] of [['acc','onacc'],['secondary-container','onsecondary-container'],['tertiary-container','ontertiary-container']])assert.ok(evalJs(`contrast("${p[bg]}","${p[fg]}")`)>=4.5-1e-8);
  combinations++;
}
const seeds=evalJs('paletteFromPixels(new Uint8ClampedArray([255,0,0,255,255,0,0,255,0,120,255,255,0,120,255,255,0,255,0,255,0,255,0,255]),3,2)');
assert.ok(seeds.length>=3,JSON.stringify(seeds));const gray=evalJs('paletteFromPixels(new Uint8ClampedArray([100,100,100,255,210,210,210,255]),2,1)');assert.equal(gray.length,1);assert.equal(gray[0].c,0);
const w={...state,seed:{h:26,c:.20,l:.62},wallColors:[{h:26,c:.20,l:.62},{h:235,c:.18,l:.58},{h:142,c:.15,l:.6}],w:1};
const wall=evalJs(`themePalette(${JSON.stringify(w)},false)`);assert.notEqual(wall.secondary,wall.tertiary);assert.notEqual(wall.bg,evalJs('themePalette('+JSON.stringify(state)+',false)').bg);
const custom=evalJs('hexSeed("#3277db")');assert.ok(custom.c>.05);assert.equal(evalJs('hexSeed("javascript:alert(1)")'),null);
for(const dk of [false,true]){const mono=evalJs(`themePalette(${JSON.stringify({...state,colorStyle:'mono'})},${dk})`);assert.equal(mono.ac.slice(1,3),mono.ac.slice(3,5));assert.equal(mono.ac.slice(3,5),mono.ac.slice(5,7))}
assert.match(html,/data-color-style=/);assert.match(html,/id="customColor"/);assert.match(html,/id="wp" hidden/);assert.match(html,/wallColors:S.wallColors/);
assert.doesNotMatch(html,/<button[^>]*id="rf"/);assert.match(html,/await manualRefresh\(\)/);assert.match(html,/api\(url,0,null,false,fresh\)/);assert.match(html,/fetchFeed\(fd,fo,fresh,true\)/);
console.log(`PASS: ${combinations} light/dark palette combinations, text and role contrast, multi-color wallpaper sampling, neutral fallback, custom colors, saved palette state and fresh pull-to-refresh`);
