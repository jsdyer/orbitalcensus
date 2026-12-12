// Both views share the same shell. Only load the larger CelesTrak catalogue on demand.
const $=id=>document.getElementById(id);
let periods=null, loading=null;
const isPeriod=()=>new URLSearchParams(location.search).get('view')==='periods';
const catalogueUrl=isPeriod()?'./':location.href;
const initialTitle=document.title;
function switchView(){
  const show=isPeriod();
  $('catalogue').hidden=show;
  $('period-explorer').hidden=!show;
  $('source-link').href=show?'#period-method':'#method';
  $('edition-credit').textContent='Orbital Census · '+(show && $('named-mode').getAttribute('aria-pressed')!=='true'?'USSPACECOM via Space-Track.org':'CelesTrak source data');
  document.querySelector('.skip').href=show?'#period-title':'#explore';
  document.querySelector('.skip').textContent=show?'Skip to orbit times':'Skip to catalogue';
  document.title=show?'Orbit Times · Orbital Census · CoolCode':initialTitle;
  const active=show?'period-tab':'catalogue-tab';
  for(const tab of $('census-nav').querySelectorAll('a')){
    if(tab.id===active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
  }
  if(show){
    if(!loading)loading=import('./periods.mjs').then(m=>m.start()).then(api=>{periods=api;})
      .catch(()=>{loading=null;$('period-status').textContent='The saved edition is unavailable. Please reload or use Launch catalogue.';});
  }else{
    periods?.pause();
    import('./app.mjs').catch(()=>{$('status').textContent='Catalogue unavailable. Please reload to try again.';});
  }
}
$('catalogue-tab').href=catalogueUrl;
if(isPeriod())$('period-tab').href=location.href;
for(const tab of $('census-nav').querySelectorAll('a')){
  tab.addEventListener('click',event=>{
    if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
    event.preventDefault();
    if(tab.hasAttribute('aria-current'))return;
    history.pushState(null,'',tab.href);
    switchView();
  });
}
addEventListener('popstate',switchView);
switchView();
