const test=require('node:test');const assert=require('node:assert/strict');
require('./model.js');
const {stateOf,groups,dock,isDay,isActivityLabel,costlyRule}=globalThis.dotLensModel;
test('maps status labels and keeps unknown ones visible',()=>{
 assert.equal(stateOf('진행 중'),'tracking');assert.equal(stateOf('추적 중'),'tracking');
 assert.equal(stateOf('Needs attention'),'attention');assert.equal(stateOf(' 완료 '),'complete');
 assert.equal(stateOf('새로운 상태'),'other');
});
test('groups by urgency, keeps native order inside, drops empty groups',()=>{
 const list=[{state:'complete',n:4},{state:'tracking',n:3},{state:'other',n:5},{state:'attention',n:2},{state:'tracking',n:1}];
 assert.deepEqual(groups(list).map(([s,l])=>[s,l.map(x=>x.n)]),[['attention',[2]],['other',[5]],['tracking',[3,1]],['complete',[4]]]);
 assert.deepEqual(groups([{state:'complete'}]).map(([s])=>s),['complete']);
});
test('docks inside the chat area and below the header buttons',()=>{
 const pane={left:341,right:1261,top:0,height:1000},d=dock(pane,1600);
 assert.ok(d.x-pane.left>=508);assert.ok(d.x+d.width<=1257);assert.ok(d.top>=52);assert.ok(d.top+d.height<=1000);
 assert.equal(dock({left:0,right:850,top:0,height:860},850),null);
 assert.equal(dock({left:341,right:941,top:0,height:900},1280),null);
});
test('resizable divider clamps both panes and widens replies when asked',()=>{
 const pane={left:340,right:1710,top:0,height:865};
 const base=dock(pane,1710),wide=dock(pane,1710,.9),narrow=dock(pane,1710,.1);
 assert.ok(wide.width>base.width&&base.width>narrow.width);
 assert.equal(wide.width,wide.max);assert.equal(narrow.width,narrow.min);
 assert.ok(wide.x-pane.left>=508);
});
test('recognizes day headings without hiding topic titles',()=>{
 for(const x of ['오늘','어제','목요일','12월 3일','2025년 12월 3일','Today','Thursday','Dec 3'])assert.ok(isDay(x),x);
 for(const x of ['목요일 회의 준비','오늘 할 일','Today plan','완료'])assert.ok(!isDay(x),x);
});
test('finds the activity list but not its outer panel',()=>{
 for(const x of ['활동 내역','활동','Activity','Activity history'])assert.ok(isActivityLabel(x),x);
 for(const x of ['dot 패널','활동 필터링','',null])assert.ok(!isActivityLabel(x),String(x));
});
test('matches only the costly rule shape, whatever its class hashes',()=>{
 const sel='.aB1:not(:hover, :focus-within) .c-D2:has(> .e_F3) > :first-child';
 assert.equal(costlyRule(sel,'grid-column-end: -1;'),'c-D2');
 assert.equal(costlyRule(sel,'display: none;'),null);
 assert.equal(costlyRule('.a .b:has(> .c) > :first-child','grid-column-end: -1;'),null);
 assert.equal(costlyRule(sel+', .x','grid-column-end: -1;'),null);
});
test('reflow starts at the old edges for centered and fluid lists',()=>{
 const {reflow}=globalThis.dotLensModel;
 const old={left:100,width:750};
 assert.equal(reflow(old,{left:100,width:600}),'translateX(75px) scaleX(1.25)');
 assert.equal(reflow(old,{left:180,width:750}),'translateX(-80px) scaleX(1)');
 assert.equal(reflow(old,old),null);
 assert.equal(reflow(old,{left:100,width:0}),null);
});
test('typing status mirrors distinct emoji only and clears when idle',()=>{
 const {typingLabel}=globalThis.dotLensModel;
 assert.equal(typingLabel([]),'');
 assert.equal(typingLabel(['working']),'…');
 assert.equal(typingLabel(['👩🏽‍💻…','👩🏽‍💻','🤔']),'👩🏽‍💻🤔…');
});
test('follow appended and streaming messages only from the bottom',()=>{
 const {followTail}=globalThis.dotLensModel;
 const before={top:499.5,end:500,id:'a',height:30};
 const after={top:500,end:620,id:'b',height:120};
 assert.ok(followTail(before,after));
 assert.ok(followTail(before,{...after,id:'a'}));
 assert.ok(!followTail({...before,top:420},after));
 assert.ok(!followTail(before,{...after,top:420}));
 assert.ok(followTail(before,{...after,id:'a',height:30})); // animated gap only
 assert.ok(!followTail(before,{top:495,end:500}));
 assert.ok(!followTail(before,{...after,top:620}));
});
