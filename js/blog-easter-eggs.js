(function () {
  'use strict';
  const star = document.querySelector('.blog-star');
  if (star) {
    const trigger = star.querySelector('.blog-star-trigger');
    const bubble = star.querySelector('.blog-star-bubble');
    const lines = ['有什么事吗？', '这里没有隐藏的课程答案。', '……真的没有。', '好吧，你发现了一个正在摸鱼的博主。'];
    let step = -1;
    function close(restoreFocus) {
      bubble.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      star.classList.remove('blog-star-finished');
      step = -1;
      if (restoreFocus) trigger.focus({preventScroll: true});
    }
    trigger.addEventListener('click', () => {
      if (step === lines.length - 1) { close(false); return; }
      step++;
      bubble.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      bubble.querySelector('p').textContent = lines[step];
      bubble.querySelector('small').textContent = step === lines.length - 1 ? '再点一下星标，收起对白' : '再点一下星标，继续聊聊';
      star.classList.toggle('blog-star-finished', step === lines.length - 1);
    });
    star.querySelector('.blog-star-close').addEventListener('click', () => close(true));
    document.addEventListener('click', event => { if (!bubble.hidden && !star.contains(event.target)) close(false); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !bubble.hidden) close(star.contains(document.activeElement)); });
  }
  const dialog = document.getElementById('blog-guide-dialog');
  if (!dialog) return;
  const opener = document.getElementById('blog-guide-open');
  const ask = document.getElementById('blog-guide-ask');
  const reply = document.getElementById('blog-guide-reply');
  opener.addEventListener('click', () => {
    dialog.classList.remove('blog-guide-answered');
    reply.hidden = true;
    ask.hidden = false;
    dialog.showModal();
  });
  function close() { dialog.close(); }
  document.getElementById('blog-guide-close').addEventListener('click', close);
  document.getElementById('blog-guide-ok').addEventListener('click', close);
  ask.addEventListener('click', () => {
    dialog.classList.add('blog-guide-answered');
    reply.hidden = false;
    ask.hidden = true;
    document.getElementById('blog-guide-ok').focus({preventScroll: true});
  });
  dialog.addEventListener('close', () => opener.focus({preventScroll: true}));
  dialog.addEventListener('click', event => {
    const box = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) close();
  });
})();

// Article card backs reuse this script and the already-rendered HTML.
(() => {
  document.querySelectorAll('[data-article-card]').forEach(card => {
    const front = card.querySelector('[data-card-front]');
    const back = card.querySelector('[data-card-back]');
    const open = card.querySelector('[data-card-open]');
    const close = card.querySelector('[data-card-close]');
    if (!front || !back || !open || !close) return;
    open.hidden = false;
    function setOpen(value) {
      front.hidden = value;
      back.hidden = !value;
      card.classList.toggle('is-open', value);
      open.setAttribute('aria-expanded', String(value));
      (value ? close : open).focus({preventScroll:true});
    }
    open.addEventListener('click', () => setOpen(true));
    close.addEventListener('click', () => setOpen(false));
    card.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !back.hidden) { event.preventDefault(); setOpen(false); }
    });
  });
})();

// The garden shares this existing footer script: no additional initial request.
(() => {
  'use strict';
  const garden = document.querySelector('.footer-garden');
  if (!garden) return;
  // A local-time accent, refreshed only on arrival / returning to this tab.
  // The article's geometry stays stable. No timer, weather API or animation.
  function updateClimate() {
    const now = new Date();
    const seasons = ['winter','spring','summer','autumn'];
    const resolved = document.documentElement.dataset.season;
    const season = seasons.indexOf(resolved);
    const night = now.getHours() < 6 || now.getHours() >= 18;
    garden.dataset.gardenSeason = season >= 0 ? resolved : seasons[Math.floor((now.getMonth() + 1) % 12 / 3)];
    garden.dataset.gardenTime = night ? 'night' : 'day';
    const label = garden.querySelector('[data-garden-climate]');
    if (label) label.textContent = resolved === 'off' ? garden.dataset.gardenName : `${garden.dataset.gardenName} · ${['冬','春','夏','秋'][seasons.indexOf(garden.dataset.gardenSeason)]}${night ? '夜' : '日'}`;
  }
  updateClimate();
  document.addEventListener('soyo-appearance-change', updateClimate);
  window.addEventListener('pageshow', updateClimate);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const status = garden.querySelector('.garden-status');
  const animations = new Set();
  const wheel = garden.querySelector('.garden-wheel-disc');
  const tiles = [...garden.querySelectorAll('.garden-tile')];
  let tile = Number(garden.dataset.gardenTile), layouts;
  try { layouts = JSON.parse(garden.dataset.gardenLayouts); } catch { layouts = []; }
  function cancel(element) {
    for (const animation of animations) if (!element || animation.effect?.target === element) animation.cancel();
  }
  function animate(element, frames, duration) {
    cancel(element);
    if (reduced.matches || document.hidden || !element.animate) return;
    const animation = element.animate(frames, {duration, easing:'cubic-bezier(.2,0,0,1)'});
    animations.add(animation);
    animation.finished.catch(() => {}).finally(() => animations.delete(animation));
  }
  garden.querySelector('[data-garden-flower]').addEventListener('click', event => {
    const button = event.currentTarget;
    const open = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(open));
    button.setAttribute('aria-label', open ? '收起纸花' : '展开纸花');
    button.title = open ? '收起纸花' : '展开纸花';
    status.textContent = open ? '花开了。再点一下，可以收起。' : '纸花合上了，留待下一次绽放。';
  });
  garden.querySelector('[data-garden-wheel]').addEventListener('click', () => {
    animate(wheel, [
      {transform:'translateX(0) rotate(0deg)'},
      {transform:'translateX(16px) rotate(120deg)',offset:.33},
      {transform:'translateX(-16px) rotate(240deg)',offset:.67},
      {transform:'translateX(0) rotate(360deg)'}
    ], 700);
    status.textContent = reduced.matches ? '圆盘在这里，陪你歇一会儿。' : '圆盘绕了一圈，又回到了这里。';
  });
  garden.querySelector('[data-garden-papers]').addEventListener('click', () => {
    if (!Array.isArray(layouts) || layouts.length !== 3) return;
    tile = (tile + 1) % layouts.length;
    garden.dataset.gardenTile = tile;
    tiles.forEach((element, i) => {
      const from = getComputedStyle(element).transform;
      const [x,y,angle] = layouts[tile][i];
      const to = `translate(${x}px,${y}px) rotate(${angle}deg)`;
      element.style.transform = to;
      animate(element, [{transform:from},{transform:to}], 360);
    });
    status.textContent = ['纸片排成了小方阵。','纸片围成了一枚菱形。','纸片错落叠在了一起。'][tile];
  });
  reduced.addEventListener('change', () => cancel());
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); else updateClimate(); });
  garden.querySelector('[data-garden-top]').addEventListener('click', event => {
    event.preventDefault();
    document.querySelector('.header .brand')?.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:reduced.matches ? 'instant':'smooth'});
  });
  if (document.getElementById('site-search')) garden.querySelector('[data-garden-search]').hidden = false;

  const random = garden.querySelector('[data-garden-random]');
  let request, loading = false;
  const fallback = random.href;
  function canonical(url) { return new URL(url,location.href).pathname.replace(/\/$/,''); }
  function loadArticles() {
    if (!request) request = fetch(random.dataset.gardenIndex).then(response => {
      if (!response.ok) throw new Error('Garden index unavailable');
      return response.json();
    }).then(data => {
      if (!Array.isArray(data.urls)) throw new Error('Invalid garden index');
      return [...new Set(data.urls.filter(value => typeof value === 'string').map(value => {
        try {
          const url = new URL(value, location.href);
          return url.origin === location.origin && /^https?:$/.test(url.protocol) && !url.search && !url.hash ? url.href : null;
        } catch { return null; }
      }).filter(Boolean))];
    }).catch(error => { request = undefined; throw error; });
    return request;
  }
  random.addEventListener('click', async event => {
    if (event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (loading) return;
    loading = true; random.setAttribute('aria-busy','true');
    status.textContent = '找一篇文章，继续逛逛。';
    let target = fallback;
    try {
      let choices = (await loadArticles()).filter(url => canonical(url) !== canonical(location.href));
      if (choices.length > 1) choices = choices.filter(url => url !== random.href);
      if (choices.length) target = choices[Math.floor(Math.random()*choices.length)];
      else if (canonical(fallback) === canonical(location.href)) target = new URL(random.dataset.gardenArchive,location.href).href;
    } catch { status.textContent = '先从这篇文章开始吧。'; }
    finally { loading = false; random.removeAttribute('aria-busy'); }
    random.href = target;
    location.assign(target);
  });
})();


// One small article ribbon, reusing the already rendered cover and request.
(() => {
  'use strict';
  const ribbon = document.querySelector('.article-bookmark');
  const source = document.querySelector('.article-entry-cover .article-cover');
  const button = ribbon?.querySelector('.bookmark-touch');
  if (!source || !button || typeof Element.prototype.animate !== 'function') return;
  const art = source.cloneNode(true);
  const syncStyle = () => { art.dataset.coverPreview = document.documentElement.dataset.coverStyle === 'landscape' ? 'landscape' : 'geometry'; };
  syncStyle();
  art.querySelectorAll('[id], [data-cover-interlude]').forEach(node => {
    if (node.hasAttribute('data-cover-interlude')) node.remove();
    else node.removeAttribute('id');
  });
  art.querySelector('svg')?.setAttribute('preserveAspectRatio','xMidYMid meet');
  const picture = ribbon.querySelector('.bookmark-picture');
  picture.querySelector('.bookmark-fallback').replaceWith(art);
  ribbon.classList.add('bookmark-ready');
  button.hidden = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');
  const print = matchMedia('print');
  let current = null;
  function stop() {
    if (!current) return;
    const run = current; current = null;
    run.forEach(animation => animation.cancel());
  }
  button.addEventListener('click', event => {
    // Keep the site's legacy page-click hearts out of this quiet interaction.
    event.stopPropagation();
    stop();
    if (document.hidden || reduced.matches || forced.matches || print.matches) return;
    const run = []; current = run;
    const play = (node,frames,duration) => run.push(node.animate(frames,{duration,easing:'cubic-bezier(.4,0,.2,1)'}));
    if (document.documentElement.dataset.coverStyle === 'landscape') {
      for (const [selector,sign] of [['.bookmark-shutter-left',-1],['.bookmark-shutter-right',1]]) {
        play(ribbon.querySelector(selector),[
          {transform:'translateX(0)'},
          {transform:'translateX('+sign*105+'%)',offset:.3},
          {transform:'translateX('+sign*105+'%)',offset:.7},
          {transform:'translateX(0)'}
        ],1000);
      }
    } else {
      play(art.querySelector('svg'),[
        {transform:'scaleX(1) rotate(0deg)'},
        {transform:'scaleX(.12) rotate(-7deg)',offset:.32},
        {transform:'scaleX(1.04) rotate(2deg)',offset:.72},
        {transform:'scaleX(1) rotate(0deg)'}
      ],760);
    }
    Promise.allSettled(run.map(animation => animation.finished)).then(() => {
      if (current !== run) return;
      stop();
    });
  });
  document.addEventListener('soyo-appearance-before-change',stop);
  document.addEventListener('soyo-appearance-change',syncStyle);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageswap',stop);
  window.addEventListener('resize',stop);
  for (const media of [reduced,forced,print]) media.addEventListener('change',stop);
})();

// Only decorate an intentional tap on a noninteractive surface.
(() => {
  const buttons = [...document.querySelectorAll('#appearance-panel [data-click-art]')];
  if (!buttons.length) return;
  const key = 'soyo-click-art', active = new Set();
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const shapes = {
    geometry:['M3 3h10v10H3Z','M8 1l7 13H1Z','M2 14V2h12A12 12 0 0 1 2 14Z'],
    leaf:['M2 14Q0 2 14 2 16 14 2 14M2 14l8-8'],
    star:['M8 0Q9 7 16 8 9 9 8 16 7 9 0 8 7 7 8 0'],
    heart:['M8 15 2 9C-3 4 4-2 8 4 12-2 19 4 14 9Z']
  };
  const colors = ['#1abc9c','#3498db','#9b59b6','#e74c3c','#f1c40f','#2ecc71','#e91e63','#00bcd4'];
  let mode;
  function stop() { for(const item of [...active])item.remove(); }
  function select(value) {
    stop();
    mode = ['off','heart'].includes(value) ? value : 'theme';
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.clickArt===mode));
  }
  try { select(localStorage.getItem(key)); } catch { select(); }
  buttons.forEach(b=>b.addEventListener('click',()=>{
    select(b.dataset.clickArt);
    try { localStorage.setItem(key,mode); } catch {}
  }));
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null)select(e.newValue);});
  quiet.addEventListener?.('change',stop);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',stop);
  document.addEventListener('soyo-appearance-before-change',stop);
  const skip='a,button,input,select,textarea,label,summary,dialog,video,audio,iframe,pre,code,img,[role="button"],[contenteditable],.gallery,.home-editing,.book-edge,.footer-garden,.article-bookmark,.blog-star,.article-card,.music-player-slot,.site-nav,.live2d-widget-container,.layout-tools,.comments,#waline,.sidebar-toggle,.back-to-top,.medium-zoom-overlay';
  document.addEventListener('click',event=>{
    if(mode==='off'||quiet.matches||!Element.prototype.animate||document.hidden||event.defaultPrevented||
       event.detail!==1||event.button!==0||event.target.closest(skip)||!getSelection()?.isCollapsed)return;
    const root=document.documentElement.dataset;
    const type=mode==='heart'?'heart':root.coverStyle!=='landscape'?'geometry':root.theme==='dark'?'star':'leaf';
    const heart=type==='heart', leaf=type==='leaf';
    const ns='http://www.w3.org/2000/svg';
    for(let i=0;i<(heart?1:3);i++){
      if(active.size>=9)active.values().next().value.remove();
      const svg=document.createElementNS(ns,'svg'), path=document.createElementNS(ns,'path');
      svg.setAttribute('viewBox','0 0 16 16');
      svg.setAttribute('aria-hidden','true');
      svg.setAttribute('class','tap-art tap-'+type);
      path.setAttribute('d',shapes[type][i%shapes[type].length]);
      path.setAttribute('fill',heart?colors[Math.floor(Math.random()*colors.length)]:['var(--md-primary)','var(--md-tertiary)','var(--md-secondary)'][i]);
      svg.style.cssText='position:fixed;z-index:30;pointer-events:none;width:14px;height:14px;left:'+(event.clientX-7)+'px;top:'+(event.clientY-7)+'px';
      svg.append(path);document.body.append(svg);
      const x=heart?0:[-28,4,29][i],y=heart?-62:leaf?[32,50,26][i]:[-19,-42,-10][i];
      const anim=svg.animate([
        {transform:'scale(.38)',opacity:0},
        {transform:'translate('+x*.6+'px,'+(leaf?-10:y*.44)+'px) rotate('+(heart?0:25*i)+'deg) scale('+(heart?1.16:.78)+')',opacity:1,offset:.32},
        {transform:'translate('+x+'px,'+y+'px) rotate('+(heart?0:leaf?145:75)+'deg) scale('+(heart?1.4:.42)+')',opacity:0}
      ],{duration:heart?770:510+i*36,easing:'ease-out'});
      const item={remove(){active.delete(item);anim.onfinish=null;anim.cancel();svg.remove();}};
      active.add(item);anim.onfinish=()=>item.remove();
    }
  });
})();
