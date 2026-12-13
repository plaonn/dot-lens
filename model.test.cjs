const test=require('node:test');const assert=require('node:assert/strict');
require('./model.js');
const {row,groups,dock}=globalThis.dotLensModel;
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
