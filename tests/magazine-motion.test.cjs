const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const context=vm.createContext({});
vm.runInContext(js.slice(js.indexOf('function magazineSwipeAxis('),js.indexOf('const magazineLabel=')),context);
const {magazineSwipeAxis:axis,magazineNeighbor:neighbor,magazineSwipeCommit:commit}=context;
assert.equal(axis(5,2),null);assert.equal(axis(-12,3),'x');assert.equal(axis(5,15),'y');assert.equal(axis(24,22),'y');
const topics=['All','News','Tech'];assert.equal(neighbor('All',topics,-60),'News');assert.equal(neighbor('News',topics,60),'All');assert.equal(neighbor('News',topics,-60),'Tech');assert.equal(neighbor('All',topics,60),null);assert.equal(neighbor('Tech',topics,-60),null);assert.equal(neighbor('All',topics,0),null);
assert.equal(commit(-90,402,-.2,80),true);assert.equal(commit(90,402,.2,80),true);assert.equal(commit(-35,402,-.8,20),true);assert.equal(commit(-35,402,-.8,135),false);assert.equal(commit(-35,402,.8,20),false);assert.equal(commit(25,402,2,20),false);
assert.match(html,/const preview=magazinePreparedPage\(topic\)/);assert.match(html,/page.innerHTML=html/);assert.match(html,/magStrip.scrollLeft=oldMagOffset\|\|0/);assert.match(html,/paintMagazineChrome\(g,g.progress\)/);assert.match(html,/c.strip.scrollLeft=magLerp\(c.start,c.target,p\)/);assert.match(html,/paintMagazineStage\(g,position.offset,!g.animation\)/);assert.match(html,/magazinePagePosition\(from,target,time,duration\)/);assert.match(html,/g.page.remove\(\)/);assert.match(html,/if\(reduced\(\)\|\|!g.window.isConnected\)/);
assert.match(html,/mag-page-window"><div class="mag-page-track"><div class="mag-page">/);
assert.match(html,/\.magazine-topics \.chip\{transition:none!important;transform:none!important\}/);
assert.match(html,/g.track.animate\(\[/);
// The exact same progress drives page translation, topic scroll, selection,
 // large heading and compact header. No secondary animation gets started.
vm.runInContext(js.slice(js.indexOf('const magazineLabel='),js.indexOf('const magazinePreviewCache=')),context);
vm.runInContext(js.slice(js.indexOf('function paintMagazineChrome('),js.indexOf('function clearMagazineStage(')),context);
vm.runInContext(js.slice(js.indexOf('function paintMagazineStage('),js.indexOf('function moveMagazineStage(')),context);
const style=()=>({setProperty(k,v){this[k]=v}});
const title=tag=>({el:{tagName:tag,style:style()},old:{style:style()},next:{style:style()},dir:1,height:50,oldHeight:50});
const c={strip:{scrollLeft:0},start:50,target:250,from:{style:style()},to:{style:style()},indicator:{style:style()},pill:{fromX:10,toX:220,fromW:76,toW:100,y:8,height:36},titles:[title('H1'),title('SPAN')]};
const g={width:400,next:'Tech',dir:1,track:{style:style()},page:{style:style()},preview:{style:style()},chrome:c};
for(const p of [0,.25,.5,.75,1]){
  context.paintMagazineStage(g,-p*400);
  assert.equal(g.progress,p);assert.equal(c.strip.scrollLeft,50+200*p);assert.equal(c.indicator.style.width,(76+24*p)+'px');assert.match(c.indicator.style.transform,new RegExp('^translate3d\\('+(10+210*p)+'px,8px,0\\)$'));
  assert.equal(parseFloat(c.to.style['--mag-selection']),100*p);
  assert.equal(parseFloat(c.from.style['--mag-selection']),100*(1-p));
  for(const t of c.titles){assert.equal(Number(t.next.style.opacity),Math.max(0,2*p-1));assert.equal(Number(t.old.style.opacity),Math.max(0,1-2*p));assert.equal(Number(t.next.style.opacity)*Number(t.old.style.opacity),0)}
  assert.equal(g.track.style.transform,`translate3d(${-400*p}px,0,0)`);assert.equal(g.preview.style.transform,undefined);
}
const ease=context.magazinePageEase,position=context.magazinePagePosition;
assert.equal(ease(0),0);assert.equal(ease(1),1);
assert.equal(position(0,-400,0).offset,0);assert.equal(position(-160,-400,0).offset,-160);
for(const [start,target] of [[0,-400],[-160,-400],[0,400],[-100,0],[-80,0]]){
  let previous=start;for(let t=0;t<=300;t+=8){const p=position(start,target,t);assert.ok(p.offset>=Math.min(start,target)-.001&&p.offset<=Math.max(start,target)+.001);assert.ok((p.offset-previous)*Math.sign(target-start)>=-.001);previous=p.offset}
  assert.equal(position(start,target,255).offset,target);
}
for(const t of [0,20,50,100,150,200,255]) {
  const full=position(0,-400,t).offset/-400,partial=(position(-160,-400,t).offset+160)/-240;
  assert.ok(Math.abs(full-partial)<1e-8);
}
assert.equal(commit(-90,402,.8,20),false);
assert.match(html,/settleMagazineStage\(g,true\)/);assert.match(html,/settleMagazineStage\(g,!!g.next&&magazineSwipeCommit\(dx,g.width,velocity,age\)\)/);assert.match(html,/magazineTransition.queuedTopic=topic;return/);
console.log('PASS: horizontal axis lock, ordered topic neighbors and boundaries, swipe distance/flick/reversal, reduced motion and synchronized scroll strip');
