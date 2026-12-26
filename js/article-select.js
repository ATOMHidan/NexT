// Native options remain authoritative. Enhance only explicitly mounted fields.
(() => {
  'use strict';
  const mounted=new WeakMap();
  window.SoyoSelect={mount};
  function mount(select){
    if(mounted.has(select))return mounted.get(select)();
    const id=select.id==='reply-article'?'reply':select.id;
    const field=document.createElement('div');
    field.className='article-field';
    const trigger=document.createElement('button'),list=document.createElement('div');
    trigger.type='button';
    trigger.id=id+'-trigger';
    trigger.className='article-trigger';
    trigger.setAttribute('role','combobox');
    trigger.setAttribute('aria-expanded','false');
    trigger.innerHTML='<span></span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    list.id=id+'-options';
    list.className='article-options';
    list.setAttribute('role','listbox');
    list.hidden=true;
    if(list.showPopover)list.popover='manual';
    trigger.setAttribute('aria-controls',list.id);
    const label=select.labels?.[0];
    if(!label)return;
    label.id ||= id+'-label';
    label.htmlFor=trigger.id;
    for(const node of [trigger,list])node.setAttribute('aria-labelledby',label.id);
    field.append(trigger,list);
    select.after(field);
    select.hidden=true;
    select.dataset.enhanced='';
    let active, typed='', lastKey=0;
    function position(event){
      if(event?.target===list)return;
      const rect=trigger.getBoundingClientRect();
      const viewport=window.visualViewport;
      const top=viewport?.offsetTop || 0;
      const left=viewport?.offsetLeft || 0, width=viewport?.width || innerWidth;
      const w=Math.min(width-24,Math.max(170,rect.width));
      list.style.width=w+'px';
      list.style.left=Math.max(left+12,Math.min(rect.left,left+width-w-12))+'px';
      const below=top+(viewport?.height || innerHeight)-rect.bottom-18;
      const above=rect.top-top-18;
      if(rect.bottom<top || rect.top>top+(viewport?.height || innerHeight) || !trigger.isConnected){
        close();
        return;
      }
      const up=below<Math.min(350,list.scrollHeight+list.offsetHeight-list.clientHeight) && above>below;
      list.classList.toggle('above',up);
      list.style.setProperty('--list-space',Math.max(0,Math.floor(up?above:below))+'px');
      list.style.top=(up?rect.top-8-list.offsetHeight:rect.bottom+8)+'px';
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
      if(!select.length)return;
      if(!list.childElementCount){
        const items=Array.from(select.options,option=>{
          const item=document.createElement('div');
          item.id=id+'-item-'+option.index;
          item.setAttribute('role','option');
          item.setAttribute('aria-selected',String(option.selected));
          item.textContent=option.text;
          return item;
        });
        list.append(...items);
      }
      list.hidden=false;
      list.showPopover?.();
      trigger.setAttribute('aria-expanded','true');
      position();
      if(list.hidden)return;
      highlight(select.selectedIndex,keyboard);
      document.addEventListener('pointerdown',outside,true);
      document.addEventListener('focusin',outside);
      window.addEventListener('scroll',position,true);
      window.visualViewport?.addEventListener('scroll',position);
      window.addEventListener('resize',position);
      window.visualViewport?.addEventListener('resize',position);
    }
    function close(){
      if(list.hidden)return;
      list.hidePopover?.();
      list.hidden=true;
      typed='';
      trigger.setAttribute('aria-expanded','false');
      trigger.removeAttribute('aria-activedescendant');
      document.removeEventListener('pointerdown',outside,true);
      document.removeEventListener('focusin',outside);
      window.removeEventListener('scroll',position,true);
      window.visualViewport?.removeEventListener('scroll',position);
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
    trigger.addEventListener('click',()=>{
      trigger.focus({preventScroll:true});
      if(list.hidden)open(false);else close();
    });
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
      event.stopPropagation();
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
    function update(){
      close();
      trigger.querySelector('span').textContent=select.options[select.selectedIndex]?.text || '';
      trigger.disabled=select.disabled || !select.length;
      for(const [i,item] of Array.from(list.children).entries())
        item.setAttribute('aria-selected',String(i===select.selectedIndex));
    }
    function refresh(){
      list.replaceChildren();
      update();
    }
    mounted.set(select,refresh);
    select.addEventListener('change',update);
    select.closest('dialog')?.addEventListener('close',close);
    window.addEventListener('pagehide',close);
    window.addEventListener('pageshow',update);
    refresh();
  }
})();
