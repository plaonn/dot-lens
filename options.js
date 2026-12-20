const box=document.getElementById('easeStutter');
chrome.storage.local.get({easeStutter:true}).then(({easeStutter})=>{box.checked=easeStutter!==false;box.disabled=false;});
box.addEventListener('change',()=>chrome.storage.local.set({easeStutter:box.checked}));
