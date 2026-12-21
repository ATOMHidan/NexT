(() => {
  'use strict';
  const bar=document.querySelector('#layout-bar'),api=window.SoyoHomeLayout;
  if(!bar||!api)return;
  const body=document.body, entry=document.querySelector('.home-layout-entry');
  const undo=bar.querySelector('[data-undo]');
  const defaults={welcome:'full',density:'comfortable',profile:'show',music:'show',mainOrder:'welcome',sideOrder:'profile'};
  const options=[
    ['welcome','.home-welcome','欢迎区','完整','简洁','full','brief','mainOrder','welcome','posts'],
    ['density','#home-posts','文章列表','舒展','紧凑','comfortable','compact','mainOrder','posts','welcome'],
    ['profile','.sidebar-profile','个人资料','显示','收起','show','hide','sideOrder','profile','music'],
    ['music','.sidebar-music-player','音乐','显示','收起','show','hide','sideOrder','music','profile']
  ];
  const modules=options.map(([key,selector,label,first,second,a,b,order,self,other])=>({
    key,node:document.querySelector(selector),label,first,second,a,b,order,self,other
  })).filter(m=>m.node);
  let draft,drag,opener,scroll,previewing=false;
  // Enhance only the selected layout. Keep the original heading, metadata,
  // full article link, card back and public preview as the single source.
  const list=document.querySelector('#home-posts');
  const rows=[...list.querySelectorAll('.post-block[data-article-url]')];
  let active=rows[0], built=false, pending;
  function fold(row,open){
    const toggle=row.querySelector('.fan-toggle'),content=row.querySelector('.post-body');
    const card=row.querySelector('.article-card');
    if(!open&&card.classList.contains('is-open'))card.querySelector('[data-card-close]').click();
    row.classList.toggle('fan-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    content.inert=!open;
    card.querySelector('.article-cover-link').inert=!open;
  }
  function choose(row){
    if(draft)return;
    const previous=active;
    if(previous)fold(previous,false);
    active=previous===row?null:row;
    if(active)fold(active,true);
    row.querySelector('.fan-toggle').focus({preventScroll:true});
    clearTimeout(pending);
    // A preceding panel can close above the viewport.
    if(active)pending=setTimeout(()=>{
      if(active===row && list.classList.contains('fan-list') && row.getBoundingClientRect().top<0)
        row.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    },350);
  }
  function buildFan(){
    rows.forEach((row,i)=>{
      const toggle=document.createElement('button');
      toggle.type='button';toggle.className='fan-toggle';
      toggle.setAttribute('aria-label','展开或收起 · '+row.querySelector('.post-title').textContent.trim());
      toggle.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
      const content=row.querySelector('.post-body');
      content.id='fan-content-'+i;
      toggle.setAttribute('aria-controls',content.id);
      toggle.addEventListener('click',()=>choose(row));
      toggle.addEventListener('keydown',e=>{
        const dest={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:rows.length-1}[e.key];
        if(dest===undefined)return;
        e.preventDefault();rows[dest]?.querySelector('.fan-toggle').focus();
      });
      row.querySelector('.article-card').append(toggle);
      const wrap=document.createElement('div');
      wrap.className='fan-body';
      content.before(wrap);wrap.append(content);
    });
    built=true;
  }
  function syncFan(){
    const on=document.documentElement.dataset.homeDensity==='fan';
    if(on&&!built)buildFan();
    if(!built)return;
    list.classList.toggle('fan-list',on);
    for(const row of rows){
      if(on)fold(row,row===(draft?rows[0]:active));
      else{
        row.classList.remove('fan-open');
        row.querySelector('.post-body').inert=false;
        row.querySelector('.article-cover-link').inert=false;
      }
    }
  }
  document.addEventListener('home-layout-change',syncFan);
  syncFan();
  const historyStack=[];
  const partner=m=>modules.find(p=>m.order===p.order&&p.self===m.other);
  function position(state){
    for(const name of ['mainOrder','sideOrder']){
      const pair=modules.filter(m=>m.order===name);
      if(pair.length!==2)continue;
      const [first,last]=state[name]===pair[0].self?pair:pair.slice().reverse();
      // Move the profile rather than removing a playing audio element.
      const link=document.querySelector('.sidebar-blogroll');
      if(name==='sideOrder'&&link){
        const profile=modules.find(m=>m.key==='profile').node;
        const music=modules.find(m=>m.key==='music').node;
        if(first.node===profile && profile.nextElementSibling!==link){music.before(link);link.before(profile);}
        if(first.node===music && music.nextElementSibling!==link){music.after(link);link.after(profile);}
      }else if(!(first.node.compareDocumentPosition(last.node)&Node.DOCUMENT_POSITION_FOLLOWING)){
        last.node.before(first.node);
      }
    }
  }
  function render(){
    for(const [key,value] of Object.entries(draft))document.documentElement.setAttribute('data-home-'+key.toLowerCase(),value);
    position(draft);
    for(const m of modules){
      const before=draft[m.order]===m.self;
      m.swap.textContent=before?'↓':'↑';
      m.swap.setAttribute('aria-label',(before?'下移':'上移')+m.label);
      if(m.key==='density'){
        for(const b of m.toggle.children)b.setAttribute('aria-pressed',String(draft.density===b.dataset.density));
      }else{
      m.toggle.textContent=draft[m.key]===m.a?m.second:m.first;
      m.toggle.setAttribute('aria-label',m.label+' · '+m.toggle.textContent);
      }
      m.node.classList.toggle('layout-hidden',draft[m.key]==='hide');
    }
    undo.disabled=!historyStack.length;
    previewing=true;
    document.dispatchEvent(new CustomEvent('home-layout-change'));
    previewing=false;
  }
  function change(update,m){
    historyStack.push(draft);
    if(historyStack.length>40)historyStack.shift();
    draft={...draft,...update};
    render();
    m?.tools.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  function swap(m){
    change({[m.order]:draft[m.order]===m.self?m.other:m.self},m);
    m.swap.focus({preventScroll:true});
  }
  function endDrag(commit=false){
    if(!drag)return;
    const {m,target,ready}=drag;
    drag=null;
    m.node.classList.remove('layout-moving');
    target.node.classList.remove('layout-drop');
    m.tools.style.removeProperty('transform');
    if(commit && ready)swap(m);
  }
  function mount(m){
    const tools=m.tools=document.createElement('div');
    tools.className='layout-tools';
    tools.innerHTML='<span class="layout-grip" aria-hidden="true"><svg width="16" height="22" viewBox="0 0 16 22" stroke="currentColor" stroke-linecap="round" stroke-width="3"><path d="M5 5h0m6 0h0M5 11h0m6 0h0M5 17h0m6 0h0"/></svg></span><strong></strong><button type="button" class="layout-size"></button><button type="button" class="layout-move"></button>';
    tools.querySelector('strong').textContent=m.label;
    [m.toggle,m.swap]=tools.querySelectorAll('button');
    if(m.key==='density'){
      const group=document.createElement('div');
      group.className='layout-density';group.setAttribute('role','group');group.setAttribute('aria-label','文章列表布局');
      for(const [density,label] of [['comfortable','舒展'],['compact','紧凑'],['fan','折扇']]){
        const option=document.createElement('button');
        option.type='button';option.dataset.density=density;option.textContent=label;
        option.addEventListener('click',()=>{if(draft.density!==density)change({density},m);});
        group.append(option);
      }
      m.toggle.replaceWith(group);m.toggle=group;
    }else m.toggle.addEventListener('click',()=>change({[m.key]:draft[m.key]===m.a?m.b:m.a},m));
    m.swap.addEventListener('click',()=>swap(m));
    const target=partner(m);
    if(!target){
      m.swap.hidden=true;
      tools.querySelector('span').hidden=true;
    }else{
      tools.addEventListener('pointerdown',e=>{
        if(drag||e.button!==0||!e.isPrimary||e.target.closest('button'))return;
        e.preventDefault();
        tools.setPointerCapture(e.pointerId);
        drag={m,target,y:e.clientY,id:e.pointerId,ready:false};
        m.node.classList.add('layout-moving');
      });
      tools.addEventListener('pointermove',e=>{
        if(!drag||drag.id!==e.pointerId||drag.m!==m)return;
        const delta=e.clientY-drag.y;
        tools.style.transform='translateY('+delta+'px)';
        const r=target.node.getBoundingClientRect();
        drag.ready=e.clientY>=r.top-10&&e.clientY<=r.bottom+10&&Math.abs(delta)>18;
        target.node.classList.toggle('layout-drop',drag.ready);
      });
      tools.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)endDrag(true);});
      tools.addEventListener('lostpointercapture',()=>endDrag());
    }
    m.node.classList.add('layout-module');
    for(const child of m.node.children)if(!child.inert&&!child.matches('script')){child.inert=true;child.dataset.layoutInert='';}
    m.node.prepend(tools);
  }
  function open(){
    if(draft)return;
    opener=document.activeElement;
    document.querySelector('.blog-star-bubble:not([hidden]) .blog-star-close')?.click();
    scroll=scrollY;
    draft=api.get();
    modules.forEach(mount);
    body.classList.add('home-editing');
    bar.hidden=false;
    render();
    window.scrollTo({top:0,behavior:'instant'});
    bar.querySelector('[data-finish]').focus({preventScroll:true});
  }
  function finish(save,restore=true){
    if(!draft)return;
    endDrag();
    const next=draft;
    draft=null;historyStack.length=0;
    for(const m of modules){
      m.tools.remove();
      for(const child of m.node.querySelectorAll('[data-layout-inert]')){child.inert=false;delete child.dataset.layoutInert;}
      m.node.classList.remove('layout-module','layout-hidden');
      m.tools=m.swap=m.toggle=null;
    }
    body.classList.remove('home-editing');
    bar.hidden=true;
    if(save)api.set(next);
    else {
      const state=api.get();
      for(const [key,value] of Object.entries(state))document.documentElement.setAttribute('data-home-'+key.toLowerCase(),value);
      position(state);
      document.dispatchEvent(new CustomEvent('home-layout-change'));
    }
    if(location.hash==='#customize-home')history.replaceState(null,'',location.pathname+location.search);
    if(!restore)return;
    if(save){
      if(body.classList.contains('site-nav-on'))document.querySelector('.site-nav-toggle .toggle').click();
      const extras=entry?.closest('details');if(extras)extras.open=false;
      document.getElementById('home-posts')?.focus({preventScroll:true});
    }else opener?.focus({preventScroll:true});
    window.scrollTo({top:save?0:scroll,behavior:'instant'});
  }
  document.body.prepend(bar);
  entry?.addEventListener('click',e=>{e.preventDefault();open();});
  bar.querySelector('[data-finish]').onclick=()=>finish(true);
  bar.querySelector('[data-cancel]').onclick=()=>finish(false);
  bar.querySelector('[data-default]').onclick=()=>change(defaults);
  undo.onclick=()=>{if(historyStack.length){draft=historyStack.pop();render();}};
  document.addEventListener('keydown',e=>{
    if(!draft)return;
    if(e.key==='Escape'){e.preventDefault();if(drag)endDrag();else finish(false);}
    if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo.click();}
  });
  document.addEventListener('home-layout-change',()=>{
    if(previewing)return;
    if(draft)finish(false);
    else position(api.get());
  });
  window.addEventListener('pagehide',()=>finish(false,false));
  window.addEventListener('resize',()=>endDrag());
  position(api.get());
  if(location.hash==='#customize-home')open();
  window.addEventListener('hashchange',()=>{if(location.hash==='#customize-home')open();});
})();
