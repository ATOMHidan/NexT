(function () {
  'use strict';
  const gallery = document.getElementById('article-gallery');
  const node = document.getElementById('gallery-data');
  if (!gallery || !node) return;
  let data;
  try { data = JSON.parse(node.textContent); } catch { return; }
  if (!data.rooms?.length || !Array.isArray(data.articles)) return;
  const stage = document.getElementById('gallery-stage');
  const exhibits = document.getElementById('gallery-exhibits');
  const tabs = [...gallery.querySelectorAll('[data-room]')];
  const prevRoom = gallery.querySelector('[data-room-prev]'), nextRoom = gallery.querySelector('[data-room-next]');
  const prevPage = gallery.querySelector('[data-page-prev]'), nextPage = gallery.querySelector('[data-page-next]');
  const positions = new Map();
  let room = 0, page = 0;
  const size = 2;
  function element(tag, cls, text) { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  const reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : {matches:false};
  const controllers = new Set();
  function artController(art, motif) {
    const svg=art.querySelector('svg'), landscape=art.querySelector('.cover-landscape'), geometry=art.querySelector('.cover-geometry');
    if (!svg?.createSVGPoint || !svg.getCTM || !landscape || !geometry) return null;
    const ns='http://www.w3.org/2000/svg', controls=[], motion=[], stationary=[];
    let animations=[], revision=0;
    const make=(tag,attrs={})=>{const e=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);return e;};
    const wrap=node=>{const g=make('g');node.before(g);g.append(node);return g;};
    const inside=node=>{const g=make('g');g.append(...node.childNodes);node.append(g);return g;};
    function control(style,kind,nodes,parts,label,extra={}) {
      const button=element('button','gallery-art-control');button.type='button';button.hidden=true;
      button.setAttribute('aria-label',label);button.dataset.artKind=kind;
      const item={style,kind,nodes,parts,button,label,...extra};controls.push(item);art.append(button);
      button.addEventListener('click',event=>{event.stopPropagation();if(event.defaultPrevented || button.hidden || !art.isConnected || button.getAttribute('aria-disabled')==='true')return;activate(item);});
      return item;
    }
    // Keep cutouts and nested SVG transforms together. Tiles, petals and paper
    // pieces can move individually; rings/portals move as coherent motifs.
    let base=geometry;
    if(base.children.length===1 && base.firstElementChild.tagName.toLowerCase()==='g')base=base.firstElementChild;
    const forms=[...base.children].filter(e=>e.tagName.toLowerCase()==='g');
    if(forms.length){
      const first=forms[0];let pieces=first;
      while(pieces.children.length===1 && pieces.firstElementChild.tagName.toLowerCase()==='g')pieces=pieces.firstElementChild;
      const split=[2,3,5,6,8,11,13].includes(motif);
      const parts=split ? [...pieces.children].filter(e=>!e.classList.contains('cover-line')).map(wrap) : forms.map(inside);
      motion.push(...parts);control('geometry','geometry',[first],parts,'拨动几何图案');
    }
    const scene=Number(landscape.dataset.landscape), windows=[...landscape.querySelectorAll('.scene-window,.scene-lantern')];
    if(scene===6){
      const sail=landscape.querySelector('.scene-sail');
      if(sail){const rotor=inside(sail.parentElement);motion.push(rotor);control('landscape','wind',[sail], [rotor],'轻转风车');}
    } else if(windows.length){
      const clusters=scene===2 ? [...landscape.querySelectorAll('.scene-window-group')].map(group=>windows.filter(e=>group.contains(e))) : [windows];
      clusters.filter(nodes=>nodes.length).forEach(nodes=>{
        const groups=nodes.map(node=>{const g=wrap(node);g.classList.add('gallery-light');g.prepend(make('circle',{class:'gallery-halo',r:0}));return g;});
        let ray;
        if(scene===1){const beam=landscape.querySelector('.scene-beam');if(beam){beam.setAttribute('data-original-beam','');ray=make('path',{class:'gallery-light-ray',d:beam.getAttribute('d')});landscape.append(ray);}}
        stationary.push(...groups,...(ray?[ray]:[]));
        control('landscape','light',nodes,groups,scene===3?'切换提灯':scene===1?'切换灯塔灯光':'切换窗灯',{ray});
      });
    } else {
      const waves=[...landscape.querySelectorAll('.scene-wave')];
      if(waves.length){const parts=waves.map(wrap);motion.push(...parts);control('landscape','water',waves,parts,'轻拨水纹');}
    }
    function stop(){
      revision++;animations.forEach(a=>a.cancel());animations=[];
      art.classList.remove('is-light-change');
      controls.forEach(c=>{c.button.removeAttribute('aria-disabled');if(c.kind!=='light')c.button.removeAttribute('aria-pressed');});
      motion.forEach(p=>p.classList.remove('gallery-still'));
    }
    function bounds(nodes){
      const root=svg.getCTM();if(!root)return null;const points=[];
      for(const node of nodes){const b=node.getBBox(),ctm=node.getCTM();if(!ctm)continue;const matrix=root.inverse().multiply(ctm);
        for(const [x,y] of [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]]){const p=svg.createSVGPoint();p.x=x;p.y=y;points.push(p.matrixTransform(matrix));}}
      if(!points.length)return null;const x=Math.min(...points.map(p=>p.x)),y=Math.min(...points.map(p=>p.y));
      return {x,y,width:Math.max(...points.map(p=>p.x))-x,height:Math.max(...points.map(p=>p.y))-y};
    }
    function light(item,on){item.parts.forEach(g=>g.dataset.lit=String(on));if(item.ray)item.ray.dataset.lit=String(on);item.button.setAttribute('aria-pressed',String(on));}
    function activate(item){
      if(item.kind==='light'){art.classList.add('is-light-change');light(item,item.button.getAttribute('aria-pressed')!=='true');return;}
      if(reduced.matches || !item.parts[0]?.animate){
        const on=item.button.getAttribute('aria-pressed')!=='true';item.parts.forEach(p=>p.classList.toggle('gallery-still',on));item.button.setAttribute('aria-pressed',String(on));return;
      }
      const ticket=++revision;item.button.setAttribute('aria-disabled','true');
      // One finite response per activation, never an idle loop or queued spins.
      animations=item.parts.map((part,i)=>{
        let frames,duration;
        if(item.kind==='wind'){part.style.transformOrigin='0px 0px';frames=[{transform:'rotate(0deg)'},{transform:'rotate(90deg)'}];duration=1100;}
        else if(item.kind==='water'){frames=[{transform:'translateX(0)'},{transform:'translateX(9px)',offset:.45},{transform:'translateX(0)'}];duration=1000;}
        else {const box=part.getBBox();part.style.transformOrigin=`${box.x+box.width/2}px ${box.y+box.height/2}px`;const sign=i%2?-1:1;frames=[{transform:'translate(0,0) rotate(0deg)'},{transform:`translate(${sign*7}px,${(i%3-1)*5}px) rotate(${sign*(item.parts.length>1?7:13)}deg)`,offset:.44},{transform:'translate(0,0) rotate(0deg)'}];duration=800;}
        return part.animate(frames,{duration,easing:'cubic-bezier(.22,.7,.2,1)'});
      });
      Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(ticket!==revision)return;animations.forEach(a=>a.cancel());animations=[];item.button.removeAttribute('aria-disabled');});
    }
    function refresh(){
      stop();const style=document.documentElement.dataset.coverStyle==='landscape'?'landscape':'geometry';
      controls.forEach(item=>{
        item.button.hidden=item.style!==style;
        item.button.removeAttribute('aria-pressed');
        item.button.setAttribute('aria-label',reduced.matches&&item.kind!=='light'?'切换图案配色':item.label);
        if(item.kind==='light')light(item,document.documentElement.dataset.theme==='dark');
        if(item.button.hidden)return;
        try{if(item.kind==='light')item.nodes.forEach((node,i)=>{const b=node.getBBox(),halo=item.parts[i].querySelector('.gallery-halo');halo.setAttribute('cx',b.x+b.width/2);halo.setAttribute('cy',b.y+b.height/2);halo.setAttribute('r',Math.max(b.width,b.height)*.85);});
          const box=bounds(item.nodes);if(!box || !Number.isFinite(box.x+box.y+box.width+box.height) || !box.width || !box.height){item.button.hidden=true;return;}
          item.button.style.setProperty('--art-x',((box.x+box.width/2)/8)+'%');item.button.style.setProperty('--art-y',((box.y+box.height/2)/2.4)+'%');
          item.button.style.setProperty('--art-w',Math.min(44,(box.width+16)/8)+'%');item.button.style.setProperty('--art-h',Math.min(75,(box.height+16)/2.4)+'%');
        }catch{item.button.hidden=true;}
      });
    }
    return {refresh,stop};
  }
  // Render independent local palettes only while inspecting a single work.
  let closeSplit;
  // Work from the original SVG, before gallery lights and animation wrappers.
  const box=document.createElement('dialog');
  box.className='art-layers';
  box.innerHTML='<button type="button" class="layers-close" aria-label="关闭拆解"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2"/></svg></button><div class="layers-paper"></div><div class="layers-track"><button class="layers-fold" type="button" aria-label="合拢图层"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m3 12 9-4 9 4-9 4ZM8 2l4 3 4-3M8 22l4-3 4 3"/></svg></button><input type="range" min="0" max="100" aria-label="图层间距"><button type="button" class="layers-expand" aria-label="分开图层"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="m3 6 9-4 9 4-9 4ZM3 12l9 4 9-4M3 18l9 4 9-4"/></svg></button></div>';
  gallery.append(box);
  const paper=box.querySelector('.layers-paper'), depth=box.querySelector('input');
  let planes=[], opener=null;
  let frame=0;
  function cancelSpread(){cancelAnimationFrame(frame);frame=0;}
  function moveTo(value){
    cancelSpread();
    if(reduced.matches || document.hidden){unfold(value);return;}
    const from=depth.valueAsNumber,start=performance.now();
    function step(time){
      const t=Math.min(1,Math.max(0,(time-start)/420));
      unfold(Math.round(value+(from-value)*(1-t)**3));
      frame=t<1?requestAnimationFrame(step):0;
    }
    frame=requestAnimationFrame(step);
  }
  function unfold(value){
    depth.value=value;
    const t=depth.valueAsNumber/100;
    if(box.classList.contains('is-pleated')){
      const frame=paper.firstElementChild,handle=frame.querySelector('input');
      handle.value=depth.value;
      frame.style.setProperty('--ridge',(4*(1-t))+'%');
      frame.style.setProperty('--shade',4*t*(1-t));
      frame.dataset.flat=t===0?'geometry':t===1?'landscape':'';
      const description='形色 '+(100-depth.valueAsNumber)+'%，山海 '+depth.value+'%';
      for(const range of [handle,depth])range.setAttribute('aria-valuetext',description);
      return;
    }
    const scale=1-.15*t;
    planes.forEach((g,i)=>{
      const offset=i/(planes.length-1)-.5;
      const x=500-400*scale+offset*184*t;
      const y=335-120*scale+offset*412*t;
      g.setAttribute('transform','translate('+x+' '+y+') scale('+scale+') skewX('+(-14*t)+') translate('+(120*Math.tan(14*t*Math.PI/180))+' 0)');
      g.lastElementChild.setAttribute('opacity',t*.9);
    });
    depth.setAttribute('aria-valuetext',value+'%');
  }
  function dismiss(){
    if(!box.open)return;
    cancelSpread();box.close();paper.replaceChildren();planes=[];
    if(box.classList.contains('is-pleated')){
      box.classList.remove('is-pleated');
      box.querySelector('.layers-fold').setAttribute('aria-label','合拢图层');
      box.querySelector('.layers-expand').setAttribute('aria-label','分开图层');
      depth.setAttribute('aria-label','图层间距');
    }
    opener?.focus({preventScroll:true});opener=null;
  }
  box.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
  box.addEventListener('click',e=>{
    e.stopPropagation();
    if(e.target===box || e.target.closest('.layers-close'))dismiss();
    else if(e.target.closest('.layers-fold'))moveTo(0);
    else if(e.target.closest('.layers-expand'))moveTo(100);
  });
  depth.addEventListener('pointerdown',cancelSpread);
  depth.addEventListener('input',()=>{cancelSpread();unfold(depth.value);});
  reduced.addEventListener?.('change',cancelSpread);
  document.addEventListener('visibilitychange',cancelSpread);
  function layers(button,article,controller){
    closeSplit?.();controller?.stop();
    const style=document.documentElement.dataset.coverStyle==='landscape'?'landscape':'geometry';
    paper.innerHTML=article.cover;
    const cover=paper.firstElementChild, svg=cover.querySelector('svg');
    cover.dataset.coverPreview=style;
    const art=svg.querySelector('.cover-'+style);
    svg.replaceChildren(art);
    svg.setAttribute('viewBox','0 0 1000 670');
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    const group=()=>document.createElementNS(svg.namespaceURI,'g');
    const landscape=style==='landscape';
    let slices;
    if(landscape){
      const setting=art.querySelector('.scene-setting'),subject=art.querySelector('.scene-subject');
      const children=[...art.children],sky=children.slice(0,children.indexOf(setting));
      const ground=[...setting.children],front=children.slice(children.indexOf(subject)+1);
      // Keep doors/windows, sails and trees in their original coordinate systems.
      slices=[sky,[ground[0]],ground.slice(1),[subject,...front]];
    }else{
      // Distribute the motif's paths in paint order. Retain parent transforms on
      // each slice, including mirrored layouts and rotations of individual tiles.
      const pieces=[...art.querySelectorAll('path,circle,rect,ellipse,polygon,line')];
      const count=Math.min(4,pieces.length);
      slices=Array.from({length:count},()=>[]);
      pieces.forEach((piece,i)=>{
        let leaf=piece.cloneNode(true);
        for(let p=piece.parentElement;p!==art;p=p.parentElement){
          const parent=p.cloneNode(false);parent.append(leaf);leaf=parent;
        }
        slices[Math.floor(i*count/pieces.length)].push(leaf);
      });
    }
    art.replaceChildren();
    planes=slices.filter(row=>row.length).map(row=>{
      const g=group(), sheet=group();
      sheet.innerHTML='<rect x="1" y="5" width="798" height="236" rx="12" fill="var(--md-text)" opacity=".025"/><rect width="800" height="240" rx="12" fill="var(--md-container)" fill-opacity=".07" stroke="var(--gallery-ink)" stroke-width="2" stroke-opacity=".5"/>';
      const viewport=document.createElementNS(svg.namespaceURI,'svg');
      viewport.setAttribute('width',800);viewport.setAttribute('height',240);
      viewport.setAttribute('overflow','hidden');
      viewport.append(...row);
      g.append(viewport,sheet);art.append(g);return g;
    });
    opener=button;
    box.setAttribute('aria-label','插画拆解 · '+article.title);
    unfold(0);box.showModal();depth.focus({preventScroll:true});moveTo(84);
  }
  // Both faces use the same local, undistorted 800×240 view box. Vary
  // the visible fraction of every vertical pleat with one shared mask.
  function lenticular(button,article,controller){
    closeSplit?.();controller?.stop();
    const frame=element('div','pleated-cover');
    for(const style of ['geometry','landscape']){
      const layer=element('div','pleat-'+style);
      layer.innerHTML=article.cover;
      const cover=layer.firstElementChild;
      cover.dataset.coverPreview=style;
      cover.querySelector(style==='geometry'?'.cover-landscape':'.cover-geometry').remove();
      frame.append(layer);
    }
    const handle=element('input','pleat-drag');
    handle.type='range';handle.min=0;handle.max=100;handle.value=50;
    handle.setAttribute('aria-label','左右滑动切换形色和山海');
    frame.append(handle);paper.replaceChildren(frame);
    box.classList.add('is-pleated');
    box.setAttribute('aria-label','双面光栅画 · '+article.title);
    for(const [icon,label] of [['fold','显示形色'],['expand','显示山海']]){
      box.querySelector('.layers-'+icon).setAttribute('aria-label',label);
    }
    depth.setAttribute('aria-label','光栅视角');
    handle.oninput=()=>{cancelSpread();unfold(handle.value);};
    opener=button;
    unfold(50);box.showModal();depth.focus({preventScroll:true});
  }
  function compare(art, article, controller) {
    if (!window.SoyoAppearance || !window.CSS?.supports('clip-path','inset(0)')) return;
    const button=element('button','gallery-compare');
    button.type='button';
    button.setAttribute('aria-label','对照昼夜 · '+article.title);
    button.setAttribute('aria-pressed','false');
    button.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path fill="currentColor" d="M12 3a9 9 0 0 1 0 18Z"/></svg>';
    const strip=element('div','gallery-compare-strip');
    if(typeof box.showModal==='function'){
      const separate=element('button','gallery-disassemble');
      separate.type='button';
      separate.setAttribute('aria-label','拆解插画 · '+article.title);
      separate.setAttribute('aria-haspopup','dialog');
      separate.innerHTML=box.querySelector('.layers-expand').innerHTML;
      separate.addEventListener('click',e=>{e.stopPropagation();layers(separate,article,controller);});
      if(CSS.supports('mask-image','repeating-linear-gradient(90deg,transparent 0 2%,#000 2% 4%)')){
        const lens=element('button','gallery-lens');
        lens.type='button';lens.setAttribute('aria-label','双面光栅画 · '+article.title);
        lens.setAttribute('aria-haspopup','dialog');
        lens.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"><path d="M2 5l5-2 5 2 5-2 5 2v16l-5-2-5 2-5-2-5 2Zm5-2v16m5 2V5m5-2v16"/></svg>';
        lens.addEventListener('click',e=>{e.stopPropagation();lenticular(lens,article,controller);});
        strip.append(lens);
      }
      strip.append(separate,button);
    }else strip.append(button);
    art.after(strip);
    button.addEventListener('click',event=>{
      event.stopPropagation();
      const open=button.getAttribute('aria-pressed')==='true';
      closeSplit?.();
      if(open)return;
      controller?.stop();
      const panel=element('div','gallery-split');
      const {custom,coverStyle}=SoyoAppearance.get();
      for(const mode of ['light','dark']){
        const layer=element('div',mode==='light'?'split-day':'split-night');
        layer.innerHTML=article.cover;
        const cover=layer.firstElementChild;
        cover.dataset.coverPreview=coverStyle;
        if(custom) SoyoAppearance.roles.forEach((role,i)=>layer.style.setProperty('--md-'+role,custom[mode][i]));
        panel.append(layer);
      }
      const range=element('input','split-range'),marker=element('span','split-rule');
      range.type='range'; range.min='0'; range.max='100'; range.value='50';
      range.setAttribute('aria-label','白昼占比 · '+article.title);
      marker.setAttribute('aria-hidden','true');
      marker.innerHTML='<svg width="24" height="20" viewBox="0 0 24 20"><path d="M8 6l-4 4 4 4m8-8 4 4-4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      function paint(){
        panel.style.setProperty('--split',range.value+'%');
        range.setAttribute('aria-valuetext',range.value+'% 白昼');
      }
      paint();
      range.addEventListener('input',paint);
      panel.addEventListener('click',e=>e.stopPropagation());
      panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSplit?.();}});
      panel.append(range,marker);
      art.classList.add('is-split');
      art.append(panel);
      button.setAttribute('aria-pressed','true');
      range.focus({preventScroll:true});
      closeSplit=()=>{
        closeSplit=null;
        if(panel.contains(document.activeElement))button.focus({preventScroll:true});
        panel.remove();
        art.classList.remove('is-split');
        button.setAttribute('aria-pressed','false');
      };
    });
  }
  function exhibit(article, number) {
    let url;
    try { url = new URL(article.url, location.href); } catch { return null; }
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return null;
    const card = element('article', 'gallery-exhibit'), detail=element('details','gallery-details'), summary = element('summary', '');
    // Only build-generated decorative SVG enters this HTML slot. All article text uses textContent.
    const art = element('div', 'gallery-art'); art.innerHTML = article.cover;
    const order = element('span', 'gallery-art-number', String(number).padStart(2, '0')); order.setAttribute('aria-hidden', 'true'); art.append(order);
    const label = element('div', 'gallery-label'), date = element('time', '', article.date); date.dateTime = article.date;
    const reveal = element('span', 'gallery-reveal', '展品资料 '); reveal.setAttribute('aria-hidden', 'true'); reveal.append(element('span', '', '＋')); label.append(date, reveal);
    summary.append(label, element('h3', '', article.title), element('p', 'gallery-intro', article.summary));
    const info = element('div', 'gallery-information');
    if (article.headings.length) {
      const list = element('ol', ''); article.headings.forEach(text => list.append(element('li', '', text)));
      info.append(element('p', 'gallery-caption', '文章里的章节'), list);
      if (article.more) info.append(element('p', 'gallery-caption', `另有 ${article.more} 个章节`));
    }
    const facts = [article.time ? `约 ${article.time}` : '', article.chapters ? `${article.chapters} 个章节` : '', article.code ? `${article.code} 段代码` : ''].filter(Boolean);
    const link = element('a', 'gallery-read', '阅读文章'); link.href = url.href;
    const arrow = element('span', '', '↗'); arrow.setAttribute('aria-hidden', 'true'); link.append(arrow);
    info.append(element('p', 'gallery-facts', facts.join(' · '))); detail.append(summary, info);card.append(art,detail,link);
    try{const controller=artController(art,article.motif);if(controller)controllers.add(controller);compare(art,article,controller);}catch{/* Static artwork and native reading links remain available. */}
    return card;
  }
  function render(announce = true) {
    const current = data.rooms[room], pages = Math.max(1, Math.ceil(current.articles.length / size));
    page = Math.max(0, Math.min(page, pages - 1)); positions.set(room, page);
    tabs.forEach((tab,i) => tab.setAttribute('aria-pressed', String(i === room)));
    gallery.dataset.roomTone = String(room % 3);
    document.getElementById('gallery-room-name').textContent = current.name;
    document.getElementById('gallery-room-number').textContent = `ROOM ${String(room + 1).padStart(2,'0')}`;
    document.getElementById('gallery-room-count').textContent = `${current.articles.length} 件作品`;
    dismiss();closeSplit?.();
    controllers.forEach(c=>c.stop());controllers.clear();exhibits.replaceChildren();
    current.articles.slice(page * size, (page + 1) * size).forEach((index,i) => { const card = exhibit(data.articles[index], page * size + i + 1); if (card) exhibits.append(card); });
    controllers.forEach(c=>c.refresh());
    document.getElementById('gallery-page').textContent = `${page + 1} / ${pages}`;
    prevPage.disabled = page === 0; nextPage.disabled = page === pages - 1;
    prevRoom.disabled = room === 0; nextRoom.disabled = room === data.rooms.length - 1;
    gallery.querySelector('.gallery-pagination').hidden = pages <= 1;
    exhibits.classList.remove('is-changing'); void exhibits.offsetWidth; exhibits.classList.add('is-changing');
    if (announce) document.getElementById('gallery-status').textContent = `${current.name}，${current.articles.length} 件作品，第 ${page + 1} 组，共 ${pages} 组。`;
  }
  function choose(index, focus = false) {
    if (index < 0 || index >= data.rooms.length || index === room) return;
    room = index; page = positions.get(room) || 0; render();
    const strip = gallery.querySelector('.gallery-rooms');
    const tabRect = tabs[room].getBoundingClientRect(), stripRect = strip.getBoundingClientRect();
    strip.scrollLeft += tabRect.left - stripRect.left - (strip.clientWidth - tabRect.width) / 2;
    if (focus) stage.focus({preventScroll:true});
  }
  tabs.forEach((tab,i) => tab.addEventListener('click', () => choose(i)));
  prevRoom.addEventListener('click', () => choose(room - 1, true)); nextRoom.addEventListener('click', () => choose(room + 1, true));
  function paginate(delta) { page += delta; render(); stage.focus({preventScroll:true}); stage.scrollIntoView?.({block:'start', behavior:'instant'}); }
  prevPage.addEventListener('click', () => paginate(-1)); nextPage.addEventListener('click', () => paginate(1));
  stage.addEventListener('keydown', event => {
    if (event.target !== stage || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); choose(room + (event.key === 'ArrowRight' ? 1 : -1), true); }
  });
  let touch, suppressClickUntil = 0;
  stage.addEventListener('click', event => {
    if (event.detail > 0 && Date.now() < suppressClickUntil) { event.preventDefault(); event.stopPropagation(); }
  }, true);
  stage.addEventListener('touchstart', event => {
    touch = event.touches.length === 1 && !event.target.closest('a,button,.gallery-information,.gallery-split') ? {x:event.touches[0].clientX, y:event.touches[0].clientY, time:Date.now()} : null;
  }, {passive:true});
  stage.addEventListener('touchend', event => {
    if (!touch || event.changedTouches.length !== 1) { touch = null; return; }
    const dx = event.changedTouches[0].clientX - touch.x, dy = event.changedTouches[0].clientY - touch.y;
    if (Date.now() - touch.time < 700 && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && !String(window.getSelection?.() || '')) {
      const target = room + (dx < 0 ? 1 : -1);
      if (target >= 0 && target < data.rooms.length) { suppressClickUntil = Date.now() + 350; choose(target); }
    }
    touch = null;
  }, {passive:true});
  stage.addEventListener('touchcancel', () => { touch = null; }, {passive:true});
  document.addEventListener('soyo-appearance-before-change',()=>{dismiss();closeSplit?.();controllers.forEach(c=>c.stop());});
  document.addEventListener('soyo-appearance-change',()=>controllers.forEach(c=>c.refresh()));
  reduced.addEventListener?.('change',()=>controllers.forEach(c=>c.refresh()));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)controllers.forEach(c=>c.stop());});
  window.addEventListener('pagehide',()=>{dismiss();controllers.forEach(c=>c.stop());});
  gallery.querySelector('.gallery-tools').hidden = false;
  stage.setAttribute('aria-label', '展品区：左右方向键切换展厅');
  render(false);
})();
