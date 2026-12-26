(function () {
  'use strict';
  function revealAnswer() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const answer = document.getElementById(id);
    if (answer && answer.matches('.ask-page details')) {
      answer.open = true;
      answer.scrollIntoView({ block: 'start' });
    }
  }
  revealAnswer();
  window.addEventListener('hashchange', revealAnswer);
  const card=document.querySelector('.reply-card');
  const picker=card?.querySelector('.reply-picker');
  if(!picker)return;
  const select=picker.querySelector('select'),preview=picker.querySelector('a');
  const attach=picker.querySelector('.community-action'),status=picker.querySelector('[role=status]');
  const art=preview.querySelector('span');
  let plates, pending, cancel;
  const current=()=>select.options[select.selectedIndex].text;
  window.SoyoSelect?.mount(select);
  function show(){
    if(plates?.[select.value])art.innerHTML=plates[select.value];
  }
  function choose(){
    cancel?.();
    status.textContent='';
    preview.hidden=attach.hidden=!select.value;
    art.replaceChildren();
    if(!select.value)return;
    preview.setAttribute('href',select.value);
    preview.querySelector('strong').textContent=current()+' ↗';
    if(plates)show();
    else if(!pending)pending=fetch(card.dataset.plates).then(r=>r.json()).then(data=>{plates=data.plates;show();}).catch(()=>{pending=null;});
  }
  picker.hidden=false;
  select.addEventListener('change',choose);
  choose();
  attach.addEventListener('click',()=>{
    const comments=document.getElementById('waline');
    if(!select.value||!comments)return;
    const title=current().replace(/[\r\n]+/g,' ').replace(/[\\[\]*_<>`]/g,c=>'\\'+c);
    const url=new URL(select.value,location.origin).href.replace(/\(/g,'%28').replace(/\)/g,'%29');
    const link='['+title+']('+url+')';
    const watcher=new MutationObserver(insert);
    const timer=setTimeout(()=>{cancel();status.textContent='评论尚未就绪，请加载后重试。';},12000);
    cancel=()=>{clearTimeout(timer);watcher.disconnect();attach.disabled=false;cancel=null;};
    function insert(){
      const editor=comments.querySelector('textarea.wl-editor');
      if(!editor||editor.disabled||editor.readOnly)return;
      cancel();
      if(editor.closest('.wl-card,.wl-reply')){status.textContent='请先退出回复，再附入文章。';return;}
      if(!editor.value.includes(link)){
        const text=(editor.value.endsWith('\n')||!editor.value?'':'\n')+link+'\n';
        if(editor.maxLength>=0 && editor.value.length+text.length>editor.maxLength){
          status.textContent='字数不足，请先精简留言。';return;
        }
        editor.setRangeText(text,editor.value.length,editor.value.length,'end');
        editor.dispatchEvent(new Event('input',{bubbles:true}));
        status.textContent='已附入草稿';
      }else status.textContent='草稿中已有这篇文章';
      editor.scrollIntoView({block:'center'});editor.focus({preventScroll:true});
    }
    attach.disabled=true;
    status.textContent='正在加载评论…';
    watcher.observe(comments,{childList:true,subtree:true});
    comments.querySelector(':scope > button.btn:not(:disabled)')?.click();
    insert();
  });
  window.addEventListener('pagehide',()=>cancel?.());
})();
