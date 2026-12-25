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
  const current=()=>select.selectedOptions[0].text;
  // The server-rendered options remain the single source of titles and URLs.
  // Only build the visual list when the reader first opens the field.
  const field=picker.querySelector('.reply-field');
  const trigger=field.querySelector('#reply-trigger');
  const list=field.querySelector('#reply-options');
  let active, typed='', lastKey=0;
  function position(){
    const rect=trigger.getBoundingClientRect();
    const viewport=window.visualViewport;
    const top=viewport?.offsetTop || 0;
    const below=top+(viewport?.height || innerHeight)-rect.bottom-18;
    const above=rect.top-top-18;
    if(rect.bottom<top || rect.top>top+(viewport?.height || innerHeight)){
      close();
      return;
    }
    const up=below<Math.min(350,list.scrollHeight+list.offsetHeight-list.clientHeight) && above>below;
    list.classList.toggle('above',up);
    list.style.setProperty('--reply-space',Math.max(0,Math.floor(up?above:below))+'px');
  }
  function highlight(index,keyboard=true){
    active?.classList.remove('active');
    active=list.children[Math.max(0,Math.min(index,select.length-1))];
    active.classList.toggle('active',keyboard);
    trigger.setAttribute('aria-activedescendant',active.id);
    const offset=active.offsetTop, height=active.offsetHeight;
    if(offset<list.scrollTop)list.scrollTop=offset;
    else if(offset+height>list.scrollTop+list.clientHeight)
      list.scrollTop=offset+height-list.clientHeight;
  }
  function outside(event){
    if(!field.contains(event.target))close();
  }
  function open(keyboard){
    if(!list.childElementCount){
      const items=Array.from(select.options,option=>{
        const item=document.createElement('div');
        item.id='reply-item-'+option.index;
        item.setAttribute('role','option');
        item.setAttribute('aria-selected',String(option.selected));
        item.textContent=option.text;
        return item;
      });
      list.append(...items);
    }
    list.hidden=false;
    trigger.setAttribute('aria-expanded','true');
    position();
    if(list.hidden)return;
    highlight(select.selectedIndex,keyboard);
    document.addEventListener('pointerdown',outside,true);
    document.addEventListener('focusin',outside);
    window.addEventListener('scroll',position,{passive:true});
    window.addEventListener('resize',position);
    window.visualViewport?.addEventListener('resize',position);
  }
  function close(){
    if(list.hidden)return;
    list.hidden=true;
    typed='';
    trigger.setAttribute('aria-expanded','false');
    trigger.removeAttribute('aria-activedescendant');
    document.removeEventListener('pointerdown',outside,true);
    document.removeEventListener('focusin',outside);
    window.removeEventListener('scroll',position);
    window.removeEventListener('resize',position);
    window.visualViewport?.removeEventListener('resize',position);
  }
  function commit(item){
    const index=Array.prototype.indexOf.call(list.children,item);
    close();
    trigger.focus({preventScroll:true});
    if(index<0||index===select.selectedIndex)return;
    select.selectedIndex=index;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }
  trigger.addEventListener('click',()=>list.hidden?open(false):close());
  list.addEventListener('mousedown',event=>event.preventDefault());
  list.addEventListener('click',event=>{
    const option=event.target.closest('[role=option]');
    if(option)commit(option);
  });
  trigger.addEventListener('keydown',event=>{
    const key=event.key;
    if(event.isComposing||event.ctrlKey||event.metaKey)return;
    if(key==='Tab'){close();return;}
    if(key==='Escape'){
      if(!list.hidden){event.preventDefault();event.stopPropagation();close();}
      return;
    }
    const accept=key==='Enter'||key===' ';
    const step=key==='ArrowDown'?1:key==='ArrowUp'?-1:0;
    if(!step&&!accept&&key!=='Home'&&key!=='End'&&key.length!==1)return;
    event.preventDefault();
    if(accept){
      if(!event.repeat)list.hidden?open(true):commit(active);
      return;
    }
    if(list.hidden)open(true);
    if(list.hidden)return;
    if(step)highlight(Array.prototype.indexOf.call(list.children,active)+step);
    else if(key==='Home'||key==='End')highlight(key==='Home'?0:select.length-1);
    else {
      const now=Date.now();
      typed=(now-lastKey<700?typed:'')+key.toLowerCase();
      lastKey=now;
      const match=Array.from(select.options).find(o=>o.text.toLowerCase().startsWith(typed));
      if(match)highlight(match.index);
    }
  });
  function show(){
    if(plates?.[select.value])art.innerHTML=plates[select.value];
  }
  function choose(){
    close();
    trigger.querySelector('span').textContent=current();
    for(const [i,item] of Array.from(list.children).entries())
      item.setAttribute('aria-selected',String(i===select.selectedIndex));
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
  window.addEventListener('pagehide',()=>{close();cancel?.();});
})();
