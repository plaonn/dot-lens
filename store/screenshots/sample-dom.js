// Replaces everything personal on a chatgpt.com/dots page with English sample data,
// so store screenshots never show real names, messages or thread titles.
// Only the DOM is edited, nothing is sent. Reload the page afterwards to undo.
// See README.md in this folder for how to load and run it.
(() => {
  if (globalThis.__dlSample) { globalThis.__dlSample.run(); return 'already installed'; }

  const AV = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7aa2f2"/><stop offset="1" stop-color="#2f5fd0"/></radialGradient></defs><circle cx="32" cy="32" r="22" fill="url(#g)"/><circle cx="25" cy="29" r="3" fill="#1f2a44"/><circle cx="39" cy="29" r="3" fill="#1f2a44"/></svg>');
  const ME = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#c9d3ea"/><circle cx="32" cy="25" r="11" fill="#6b7794"/><path d="M10 60c2-14 12-20 22-20s20 6 22 20z" fill="#6b7794"/></svg>');

  // Messages are assigned from the END of each list, so the visible bottom reads as one conversation.
  const USER = ["Can you pull together the open items from this week's planning notes?", "Yes, start with the checklist.", "I'll take the QA sign-off. Can you remind me tomorrow morning?", "Anything else blocking the launch?", "Thanks, that covers it."];
  const DOT = ["Sure. There are three: finalize the launch checklist, confirm the venue for the offsite, and send the budget draft to finance. Want me to start with the checklist?", "Done. I drafted it with owners and due dates. Two items still need your input: the QA sign-off and the press note.", "Reminder set for 9:00 tomorrow. I'll keep the press note in your Needs your reply list.", "Only one: the venue contract is still unsigned. I can draft a nudge to the venue if you'd like.", "Happy to help. I'll post a short summary here when the contract arrives."];
  const QUOTES = ["Start with the checklist", "Reminder set for 9:00 tomorrow", "The venue contract is unsigned"];
  const THREADS = ["Launch checklist", "Offsite planning", "Budget draft review", "Weekly team sync", "Travel to Lisbon", "Reading list", "Home renovation", "Newsletter ideas", "Meal planning", "Hiring pipeline", "Q1 roadmap notes", "Design feedback", "Support inbox triage", "Conference talk outline"];
  const KEEP = new Set(['새 채팅', '스페이스', '플러그인', '더 보기', '고정된 스레드', '프로젝트', 'Plus', '최근', 'Alex', 'Dot', '']);

  // Activity cards. Needs-your-reply cards are made from the first in-progress cards
  // when the real account has none, so that every group shows up.
  const TRACKING = [["Launch checklist review", "Drafting owners and due dates. QA sign-off and the press note are still open."], ["Offsite venue booking", "Comparing two venues. Waiting on a quote for the larger room."], ["Budget draft for finance", "Numbers consolidated. Final formatting remains."], ["Weekly team sync notes", "Collecting action items from this week's meeting."], ["Lisbon trip itinerary", "Flights shortlisted. Comparing hotel options near the venue."], ["Newsletter issue draft", "First draft ready. Needs a pass on the intro and links."]];
  const ATTENTION = [["Press note approval", "Needs your reply: approve the headline or suggest changes."], ["Venue contract signature", "Needs your reply: confirm the signing date with the venue."], ["QA sign-off", "Needs your reply: which build should be marked as final?"]];
  const COMPLETE = [["Q1 roadmap outline", "Draft shared with the team. No further action needed."], ["Hiring pipeline cleanup", "Archived 14 stale candidates and updated the tracker."], ["Support inbox triage", "Sorted 32 messages into three labels. Two flagged for follow-up."], ["Home renovation quotes", "Collected three quotes and summarized the differences."], ["Conference talk outline", "Outline finished with five sections and speaker notes."], ["Reading list digest", "Summarized six saved articles into a short digest."], ["Meal planning for next week", "Menu and shopping list prepared."], ["Design feedback summary", "Merged comments from three reviewers into one list."], ["Expense report check", "All receipts matched. Submitted for approval."], ["Calendar cleanup", "Removed duplicates and resolved two conflicts."]];

  function names() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const aside = document.querySelector('aside.app-shell-left-panel');
    let n, ti = 0; const nodes = [];
    while ((n = w.nextNode())) if (n.parentElement && !/SCRIPT|STYLE/.test(n.parentElement.tagName)) nodes.push(n);
    for (const t of nodes) {
      const s = t.textContent.trim();
      if (aside && aside.contains(t)) {
        if (!s || KEEP.has(s)) continue;
        const r = t.parentElement.getBoundingClientRect();
        if (/돗토리/.test(s)) { t.textContent = t.textContent.replace(/돗토리/g, 'Dot'); continue; }
        if (/plaonn/.test(s)) { t.textContent = t.textContent.replace(/plaonn(-craft)?/g, 'Alex'); continue; }
        if (r.top > 735) { if (r.top > 740 && r.top < 790 && s !== 'Alex') t.textContent = 'Alex'; continue; } // account row
        if (r.top > 280 && r.left >= 38 && !t.parentElement.closest('svg')) { // thread list
          const want = THREADS[(ti++) % THREADS.length];
          if (s !== want) t.textContent = want;
        }
        continue;
      }
      if (/돗토리|plaonn/.test(t.textContent)) t.textContent = t.textContent.replace(/돗토리/g, 'Dot').replace(/plaonn(-craft)?/g, 'Alex');
    }
    for (const e of document.querySelectorAll('[data-dot-quote-author]'))
      e.dataset.dotQuoteAuthor = /^(나|You)$/.test(e.dataset.dotQuoteAuthor) ? 'You' : 'Dot';
  }

  function avatars() {
    for (const i of document.querySelectorAll('img')) {
      if (i.dataset.dlAv || i.closest('.dl-ui')) continue;
      if (/^data:image\/(jpeg|png)|^blob:/.test(i.src)) {
        const own = !!i.closest('aside') && i.getBoundingClientRect().top > 700;
        i.dataset.dlAv = '1'; i.src = own ? ME : AV; i.srcset = '';
      }
    }
  }

  function messages() {
    for (const list of document.querySelectorAll('.message-list')) {
      const rows = [...list.querySelectorAll('.message-row')];
      let ui = 0, di = 0, q = 0;
      for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i], mine = row.classList.contains('self');
        const pool = mine ? USER : DOT, k = mine ? ui++ : di++;
        const txt = pool[pool.length - 1 - (k % pool.length)];
        const box = row.querySelector('.message-text > div');
        if (box && box.dataset.dlT !== txt) { box.innerHTML = '<p class="markdown-prose-text" dir="auto"><span>' + txt + '</span></p>'; box.dataset.dlT = txt; }
        for (const rr of row.querySelectorAll('.reply-reference')) {
          if (rr.dataset.dlQ) continue; rr.dataset.dlQ = '1';
          [...rr.querySelectorAll('*')].flatMap(e => [...e.childNodes]).filter(x => x.nodeType === 3 && x.textContent.trim())
            .forEach((x, j) => { x.textContent = j === 0 ? QUOTES[(q++) % QUOTES.length] : ''; });
        }
      }
    }
  }

  function activity() {
    const lis = [...document.querySelectorAll('li[data-dl-state]')];
    let ti = 0, ai = 0, ci = 0;
    for (const li of lis) {
      if (li.dataset.dlSample) continue; li.dataset.dlSample = '1';
      let pair;
      if (li.dataset.dlState === 'tracking') {
        if (ai < 3 && ti >= 2) { pair = ATTENTION[ai++]; li.dataset.dlState = 'attention'; li.style.setProperty('--dl-rank', '0'); }
        else pair = TRACKING[(ti++) % TRACKING.length];
      } else pair = COMPLETE[(ci++) % COMPLETE.length];
      const b = li.querySelector('button'); if (!b) continue;
      b.setAttribute('aria-label', pair[0]);
      const title = b.querySelector('span.font-medium'); if (title) title.textContent = pair[0];
      const note = b.querySelector('[data-dl-note]');
      if (note) {
        const st = note.querySelector('span');
        const label = li.dataset.dlState === 'attention' ? '답변 필요' : st.textContent; // Dot's own status wording
        st.textContent = label;
        for (const x of [...note.childNodes]) if (x.nodeType === 3) x.remove();
        note.append(' · ' + pair[1]); note.setAttribute('data-dl-note', label + ' · ' + pair[1]);
      }
      const img = b.querySelector('img'); if (img && /favicons/.test(img.src)) img.removeAttribute('src');
    }
    // The large profile avatar above the Activity tabs: a static dot instead of the 3D iframe.
    const big = [...document.querySelectorAll('img')].find(i => i.dataset.dlAv && i.getBoundingClientRect().width > 60 && i.getBoundingClientRect().top < 120);
    if (big) { big.style.transform = 'translateY(-2px) scale(.8)'; }
  }

  function run() { names(); avatars(); messages(); activity(); }

  if (!document.getElementById('shot-av')) {
    const st = document.createElement('style'); st.id = 'shot-av';
    st.textContent = '.reply-chain-dot iframe{display:none!important} .reply-chain-dot>span>span:nth-of-type(2){opacity:1!important} .reply-chain-dot>span>span:nth-of-type(3){display:none!important} .reply-chain-dot>span>span:nth-of-type(2) img{transform:translateY(8px) scale(.78)}';
    document.head.append(st);
  }

  let t0; const mo = new MutationObserver(() => {
    clearTimeout(t0);
    t0 = setTimeout(() => { mo.disconnect(); try { run(); } finally { mo.observe(document.body, { subtree: true, childList: true, characterData: true }); } }, 150);
  });
  globalThis.__dlSample = { run, mo };
  run();
  mo.observe(document.body, { subtree: true, childList: true, characterData: true });
  return 'installed';
})();
