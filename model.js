(() => {
  const rules = [
    ['attention', /^(?:답변 필요|내 답변 필요|사용자 응답 필요|확인 필요|조치 필요|주의 필요|Needs attention|Action required|Needs input)$/i],
    ['tracking', /^(?:추적 중|진행 중|작업 중|대기 중|Tracking|In progress|Working|Waiting)$/i],
    ['complete', /^(?:완료|Complete|Completed|Done)$/i]
  ];
  function row(text) {
    const ls = text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(ls.length < 2) return null;
    const badge = ls[1].split(/[·•]/u,1)[0].trim();
    const status = rules.find(([, re])=>re.test(badge));
    return status ? {title:ls[0], state:status[0], label:badge} : null;
  }
  function groups(rows) {
    return ["attention","tracking","complete"].map(state=>[state,rows.filter(r=>r.state===state)]);
  }
  function dock(thread, activity, viewport) {
    const right = Math.min(viewport - 8, activity && activity.left>thread.left ? activity.left-8 : Infinity);
    const width = Math.min(440, Math.max(340, Math.round((right-thread.left)*.36)));
    if(right-thread.left-width<540 || thread.height<460 || viewport<1060) return null;
    return {width, x:right-width, top:thread.top+12, height:thread.height-24,
      shrink:Math.max(0,Math.round(thread.right-(right-width)+8))};
  }
  globalThis.dotLensModel={row,groups,dock};
})();
