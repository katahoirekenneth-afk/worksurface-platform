/* Presentation preference only; no work records are modified. */
(function(){
 const key='worksurface-gux-theme-v1',mq=matchMedia('(prefers-color-scheme: dark)');
 let choice='system';
 try{const v=localStorage.getItem(key);if(['system','light','dark'].includes(v))choice=v}catch{}
 function apply(){document.documentElement.dataset.theme=choice==='system'?(mq.matches?'dark':'light'):choice;document.querySelectorAll('[data-gux-theme]').forEach(s=>s.value=choice)}
 function init(){apply();document.querySelectorAll('[data-gux-theme]').forEach(s=>s.addEventListener('change',()=>{choice=s.value;try{localStorage.setItem(key,choice)}catch{}apply()}))}
 mq.addEventListener('change',apply);
 // Apply before rendering when deferred scripts run, even on login.
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
