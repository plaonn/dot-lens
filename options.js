document.documentElement.lang=chrome.i18n.getUILanguage();
for(const el of document.querySelectorAll('[data-i18n]'))el.textContent=chrome.i18n.getMessage(el.dataset.i18n);
const boxes=[...document.querySelectorAll('input[type=checkbox]')];
chrome.storage.local.get(Object.fromEntries(boxes.map(b=>[b.id,true]))).then(saved=>{
  for(const b of boxes){b.checked=saved[b.id]!==false;b.disabled=false;}
});
for(const b of boxes)b.addEventListener('change',()=>chrome.storage.local.set({[b.id]:b.checked}));
