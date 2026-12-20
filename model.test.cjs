const test=require('node:test');const assert=require('node:assert/strict');
require('./model.js');
const {row,groups,dock,isDay,isActivityLabel,costlyRule}=globalThis.dotLensModel;
test('maps rendered status, not topic words',()=>{
 assert.deepEqual(row('완료 관련 논의\n추적 중 · 실제 작업 상태 미확인'),{title:'완료 관련 논의',state:'tracking',label:'추적 중'});
 assert.equal(row('그 다음은?\n완료라고 보이는 본문'),null);
 assert.equal(row('검토 요청\nNeeds attention · next').state,'attention');
 assert.equal(row('프로젝트\n완료 · 종료').state,'complete');
 assert.equal(row('미상\n새로운 상태 · details'),null);
});
test('priority groups preserve native latest-first within each group',()=>{
 const list=[{state:'complete',n:4},{state:'tracking',n:3},{state:'attention',n:2},{state:'tracking',n:1}];
 assert.deepEqual(groups(list).map(([s,l])=>[s,l.map(x=>x.n)]),[['attention',[2]],['tracking',[3,1]],['complete',[4]]]);
});
test('does not dock where either panel would be too narrow',()=>{
 const p={left:340,right:1710,top:0,height:865};
 const a=dock(p,{left:1362},1710);assert.ok(a.x>=880);assert.ok(a.x+a.width<1362);
 assert.equal(dock({left:0,right:850,top:0,height:860},null,850),null);
 assert.equal(dock(p,{left:1100},1710),null);
});test('resizable divider clamps both panes and widens replies when asked',()=>{const p={left:340,right:1710,top:0,height:865};
 const base=dock(p,null,1710),wide=dock(p,null,1710,.9),narrow=dock(p,null,1710,.1);
 assert.ok(wide.width>base.width&&base.width>narrow.width);
 assert.equal(wide.width,wide.max);assert.equal(narrow.width,narrow.min);
 assert.ok(wide.x-p.left>=508);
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
