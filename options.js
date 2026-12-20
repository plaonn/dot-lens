const boxes=[...document.querySelectorAll('input[type=checkbox]')];
chrome.storage.local.get(Object.fromEntries(boxes.map(b=>[b.id,true]))).then(saved=>{
  for(const b of boxes){b.checked=saved[b.id]!==false;b.disabled=false;}
});
for(const b of boxes)b.addEventListener('change',()=>chrome.storage.local.set({[b.id]:b.checked}));
