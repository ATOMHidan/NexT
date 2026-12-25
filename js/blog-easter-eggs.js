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

// One small paper theatre per page. Only the assigned set is in the DOM.
(() => {
  'use strict';
  const garden = document.querySelector('.footer-garden');
  if (!garden) return;
  const find = selector => garden.querySelector(selector);
  const all = selector => [...garden.querySelectorAll(selector)];
  const stage = find('.garden-scene'), main = find('.garden-feature');
  const kind = Number(stage.dataset.scene);
  const sky = find('.garden-sky'), flower = find('[data-garden-flower]');
  const wheel = find('.garden-wheel-disc'), papers = find('[data-garden-papers]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tiles = all('.garden-tile'), grass = all('.gp-grass');
  const clamp = v => Math.max(0, Math.min(1, v));
  const effects = new Map();
  let visible = true, drag, frame, nextPoint, suppressClick = false;
  const still = () => reduced.matches || !visible || document.hidden;

  // Each node has at most one transient animation. The underlying pose is
  // always the final pose, so cancellation needs no timer or cleanup frame.
  function play(node, keyframes, duration, delay=0, easing='cubic-bezier(.22,.7,.26,1)') {
    effects.get(node)?.cancel();
    if (still() || !node.animate) return;
    const anim = node.animate(keyframes, {duration, delay, easing, fill:'backwards'});
    effects.set(node,anim);
    anim.finished.catch(()=>{}).finally(()=>{
      if (effects.get(node) === anim) effects.delete(node);
    });
  }
  function pose(node, transform, duration=0, delay=0) {
    const from = duration && !still() ? getComputedStyle(node).transform : '';
    effects.get(node)?.cancel();
    node.style.transform = transform;
    if (from) play(node,[{transform:from},{transform}],duration,delay);
  }
  function climate() {
    const now = new Date(), hour = now.getHours();
    const phase = hour<6 || hour>=18 ? 'night' : hour<9 ? 'morning' : hour>=17 ? 'evening' : 'day';
    const seasons = ['winter','spring','summer','autumn'];
    const chosen = document.documentElement.dataset.season;
    const season = chosen==='off' || seasons.includes(chosen) ? chosen : seasons[Math.floor((now.getMonth()+1)%12/3)];
    garden.dataset.gardenSeason = season;
    garden.dataset.gardenPhase = phase;
    garden.dataset.gardenTime = phase==='night' ? 'night':'day';
    sky.setAttribute('aria-label',phase==='night'?'轻触月亮':'拨动阳光');
    const time = {morning:'晨',day:'日',evening:'暮',night:'夜'};
    find('[data-garden-climate]').textContent = garden.dataset.gardenName +
      (season==='off' ? '' : ' · '+['冬','春','夏','秋'][seasons.indexOf(season)]+time[phase]);
  }
  climate();
  document.addEventListener('soyo-appearance-change',climate);
  window.addEventListener('pageshow',climate);

  // Reuse six paper cutouts, created only on the first gust or moon sequence.
  function scatter(anchor, direction, light=false) {
    if (still()) return;
    const rect=anchor.getBoundingClientRect(), box=stage.getBoundingClientRect();
    if (!find('.gp-fleck')) {
      for (let i=0;i<6;i++) {
        const piece=document.createElement('span');
        piece.className='gp-fleck';
        piece.setAttribute('aria-hidden','true');
        stage.append(piece);
      }
    }
    all('.gp-fleck').forEach((piece,i)=>{
      piece.classList.toggle('gp-glow',light);
      const x=light ? rect.width/2 : rect.width*(i+1)/7;
      const dx=light ? (i-2.5)*16 : direction*(12+5*i);
      const dy=light ? -36-8*(i%3) : (i%2 ? 23:36);
      piece.style.left=rect.x-box.x+x+'px';
      piece.style.top=rect.y-box.y+rect.height*(light ? .46:.36)+'px';
      play(piece,[{opacity:0,transform:'scale(.3)'},
        {opacity:1,transform:'translate('+dx*.42+'px,-17px) rotate(80deg)',offset:.42},
        {opacity:0,transform:'translate('+dx+'px,'+dy+'px) rotate(245deg) scale(.65)'}],light?1340:1020,60*i,'ease-in-out');
    });
  }

  let lastSpin = -Infinity, power = 1;
  function gust(direction, strength=1, source) {
    if (still()) return;
    const bounds = stage.getBoundingClientRect();
    const origin = source ? source.getBoundingClientRect().left : bounds.left + (direction<0 ? bounds.width:0);
    const delay = el => Math.min(410, Math.abs(el.getBoundingClientRect().left-origin) * 430 / (bounds.width||1));
    const tilt = direction * strength;
    for (const blade of [...grass,flower.querySelector('svg')]) {
      const angle = tilt*(blade.classList.contains('gp-grass') ? 17:9);
      play(blade, [{transform:'none'},{transform:'rotate('+angle+'deg)',offset:.32},
        {transform:'rotate('+(-angle*.26)+'deg)',offset:.72},{transform:'none'}],910,delay(blade),'ease-in-out');
    }
    const lag=delay(papers);
    tiles.forEach((el,i)=>{
      const rest=el.style.transform;
      const x=tilt*(9+6*i), y=-strength*(18+i%2*11);
      play(el,[{transform:rest},{transform:'translate('+x+'px,'+y+'px) '+rest+' rotate('+(tilt*(40+i*20))+'deg)',offset:.42},
        {transform:rest}],1050,lag+i*43,'ease-in-out');
    });
    if (strength>=2 || source===main) {
      scatter(garden.dataset.gardenSeason==='winter'?main:flower,tilt);
    }
    if (strength>=2) {
      all('.garden-petal').forEach((petal,i)=>{
        const rest=getComputedStyle(petal).transform;
        play(petal,[{transform:rest},{transform:'translateY(-21px) scale(.96)'},{transform:rest}],910,45*i,'ease-in-out');
      });
    }
  }

  function bloom(open) {
    flower.setAttribute('aria-pressed',String(open));
    flower.setAttribute('aria-label',open?'收起纸花':'展开纸花');
  }
  // The three gestures form a chord. Nothing is stored or announced.
  let chord=0, moonTaps=0, lastTap=-Infinity;
  function note(n) {
    chord = n>0 && (n===1 || n===chord+1) ? n : 0;
    if (chord!==3) return;
    chord=0;
    if (still()) return;
    const box=stage.getBoundingClientRect();
    for (const obj of all('.garden-object svg')) {
      const r=obj.getBoundingClientRect();
      const tx=box.left+box.width/2-r.left-r.width/2, ty=box.top+box.height/2-r.top-r.height/2;
      const join={transform:'translate('+tx+'px,'+ty+'px) scale(.15)',opacity:0};
      play(obj,[{transform:'none',opacity:1},{...join,offset:.35},{...join,offset:.68},{transform:'none',opacity:1}],1700,0,'ease-in-out');
    }
    play(main,[{opacity:1},{opacity:.14},{opacity:1}],1700,0,'ease-in-out');
    play(find('.garden-star'),[{opacity:0,transform:'scale(.15) rotate(-45deg)'},{opacity:1,transform:'scale(1.08) rotate(5deg)',offset:.38},
      {opacity:1,transform:'scale(1)',offset:.66},{opacity:0,transform:'scale(.3) rotate(40deg)'}],1010,330,'ease-in-out');
  }
  sky.addEventListener('click',()=>{
    const now=performance.now();
    moonTaps=now-lastTap<850 ? moonTaps+1:1;
    lastTap=now;
    play(sky.querySelector('svg'),[{transform:'none'},{transform:'scale(.83) rotate(-15deg)'},{transform:'none'}],460);
    if (garden.dataset.gardenTime!=='night') { gust(1,.72,sky);return; }
    if (moonTaps<3) return;
    moonTaps=0;
    bloom(true);
    scatter(flower,0,true);
    play(find('.garden-backdrop'),[{opacity:1},{opacity:.36},{opacity:1}],1800,0,'ease-in-out');
    play(find('.garden-sparks'),[{opacity:.6},{opacity:1,transform:'translateY(-6px) scale(1.13)'},{opacity:1}],1600);
    play(find('.garden-flower-heart'),[{transform:'scale(1)'},{transform:'scale(1.45)',fill:'var(--md-on-tertiary-container)'},{transform:'scale(1)'}],1440);
    all('.garden-petal').forEach((p,i)=>play(p,[{transform:'scale(.54)'},{transform:'translateY(-16px) scale(1.08)'},{transform:'translateY(-12px) scale(1)'}],720,70*i));
  });
  flower.addEventListener('click',()=>{
    const opening=flower.getAttribute('aria-pressed')!=='true';
    bloom(opening);
    note(opening?1:-1);
  });
  find('[data-garden-wheel]').addEventListener('click',event=>{
    const now=performance.now();
    power=now-lastSpin<750 ? Math.min(2.2,power+.45):1;
    lastSpin=now;
    wheel.style.transform=reduced.matches&&!wheel.style.transform?'rotate(90deg)':'';
    play(wheel,[{transform:'rotate(0)'},{transform:'rotate('+(-360*Math.ceil(power))+'deg)'}],820);
    gust(-1,power,event.currentTarget);
    note(2);
  });
  let tile=Number(garden.dataset.gardenTile), layouts;
  try { layouts=JSON.parse(garden.dataset.gardenLayouts); } catch { layouts=[]; }
  papers.addEventListener('click',()=>{
    if (!Array.isArray(layouts)||layouts.length!==3) return;
    tile=(tile+1)%layouts.length;
    garden.dataset.gardenTile=tile;
    tiles.forEach((el,i)=>{
      const [x,y,angle]=layouts[tile][i];
      pose(el,'translate('+x+'px,'+y+'px) rotate('+angle+'deg)',420,i*32);
    });
    note(3);
  });

  // Sliding, tapping and keyboard activation share the same poses.
  let progress=0;
  const sliding=[1,4,5,7].includes(kind);
  const peaks=all('.gp-peak'), panels=all('.gp-panel'), folds=all('.gp-fold');
  const translate=(x,y=0)=>'translate('+x+'px,'+y+'px)';
  function setScene(value, duration) {
    progress=clamp(value);
    const p=progress;
    switch(kind) {
      case 0:
        all('.gp-gate').forEach((el,i)=>pose(el,'scale('+(1+p*(.58-i*.06))+',1)',duration,100*i));
        break;
      case 1:
        peaks.forEach((el,i)=>pose(el,translate(i ? 18*p:-18*p)+' scaleY('+(1-p*(i ? .13:.2))+')',duration));
        pose(find('.gp-rise'),translate(0,-47*p),duration);
        break;
      case 2: {
        const ball=find('.gp-ball'), frames=[];
        for(let i=0;i<=4;i++) {
          frames.push({transform:translate(52*i,21*i),easing:'ease-out'});
          if(i<4) frames.push({transform:translate(52*i+26,21*i-16),easing:'ease-in'});
        }
        if (!p) frames.reverse();
        ball.style.transform=frames[frames.length-1].transform;
        play(ball,frames,1360,0,'linear');
        break;
      }
      case 4:
        panels.forEach((el,i)=>pose(el,translate(64+48*i+p*([ -5,-46,74,33,-8 ][i]))+' scaleX('+(1-.77*p)+')',duration));
        break;
      case 5:
        pose(find('.gp-dial'),'rotate('+(180*p)+'deg)',duration);
        find('.gp-front').style.opacity=1-p;
        find('.gp-back').style.opacity=p;
        break;
      case 6: {
        const boat=find('.gp-boat');
        const start=getComputedStyle(boat).transform;
        const finish=translate(232*p);
        boat.style.transform=finish;
        play(boat,[{transform:start},{transform:translate(p?65:167,-3)+' rotate(-1deg)'},{transform:translate(p?167:65,2)},{transform:finish}],1900,0,'ease-in-out');
        play(find('.gp-rays'),[{opacity:1},{opacity:.3,transform:translate(12)},{opacity:1}],1700);
        break;
      }
      case 7:
        folds.forEach((el,i)=>pose(el,'rotate('+((i-6)*(10-8*p))+'deg)',duration));
        break;
    }
  }
  function ripple(event) {
    const svg=main.querySelector('svg'), r=svg.getBoundingClientRect();
    const x=event.detail ? 320*(event.clientX-r.left)/r.width:160;
    const y=event.detail ? 180*(event.clientY-r.top)/r.height:114;
    // Keep edge taps on the oval of water.
    const radius=Math.max(1,Math.hypot((x-160)/140,(y-110)/52));
    const cx=160+(x-160)/radius, cy=110+(y-110)/radius;
    const layer=find('.gp-ripples');
    for (const el of layer.children) effects.get(el)?.cancel();
    layer.replaceChildren();
    play(find('.gp-pad'),[{transform:'none'},{transform:'translateY(-5px) rotate(3deg)'},{transform:'none'}],940,0,'ease-in-out');
    if(still()) {find('.gp-pad').style.transform=progress?'none':'translateY(-4px)'; progress=1-progress; return;}
    find('.gp-pad').style.transform='';
    for(let i=0;i<3;i++){
      const wave=document.createElementNS(svg.namespaceURI,'ellipse');
      for (const [k,v] of Object.entries({cx,cy,rx:53,ry:18})) wave.setAttribute(k,v);
      layer.append(wave);
      wave.style.transformOrigin=cx+'px '+cy+'px';
      play(wave,[{opacity:.92,transform:'scale(.08)'},{opacity:0,transform:'scale(1.22)'}],1050,i*160);
    }
  }
  main.addEventListener('click',event=>{
    if(kind===3) { ripple(event);return; }
    setScene(progress<.5?1:0,780);
    if(kind===7) gust(progress?-1:1,1.2,main);
  });
  if(sliding) main.addEventListener('keydown',event=>{
    if(!['ArrowRight','ArrowLeft'].includes(event.key))return;
    event.preventDefault();
    setScene(progress+(event.key==='ArrowRight' ? .2 : -.2),260);
  });

  function tilt(x,y) {
    if (still()) return;
    nextPoint={x,y};
    if(frame) return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const r=stage.getBoundingClientRect();
      stage.style.setProperty('--drift',((clamp((nextPoint.x-r.left)/r.width)-.5)*4).toFixed(2)+'px');
      stage.style.setProperty('--lift',((clamp((nextPoint.y-r.top)/r.height)-.5)*3).toFixed(2)+'px');
    });
  }
  function resetTilt(){
    if(frame) cancelAnimationFrame(frame);
    frame=0;
    stage.style.removeProperty('--drift');
    stage.style.removeProperty('--lift');
  }
  stage.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0)return;
    suppressClick=false;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,t:event.timeStamp,initial:progress,
      feature:sliding&&main.contains(event.target),span:main.offsetWidth*.45};
    if(event.pointerType!=='mouse')tilt(event.clientX,event.clientY);
  });
  stage.addEventListener('pointermove',event=>{
    if(!event.isPrimary)return;
    if(event.pointerType==='mouse'||drag)tilt(event.clientX,event.clientY);
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.active) {
      if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
      if(Math.abs(dy)>Math.abs(dx)) { drag=null;resetTilt();return; }
      drag.active=suppressClick=true;
      stage.setPointerCapture(drag.id);
    }
    if(drag.feature)setScene(drag.initial+dx/drag.span,0);
  });
  function finish(event) {
    if(!drag||drag.id!==event.pointerId) return;
    const move=drag;
    drag=null;
    resetTilt();
    if(!move.active)return;
    if(event.type!=='pointerup') {
      if(move.feature)setScene(move.initial,0);
      return;
    }
    const dx=event.clientX-move.x, speed=Math.abs(dx)/Math.max(1,event.timeStamp-move.t);
    const big=Math.abs(dx)>65&&speed>.63;
    if(move.feature && kind===5)setScene(Math.round(progress),400);
    if(big||(!move.feature&&Math.abs(dx)>24)||(move.feature&&kind===7)) {
      gust(Math.sign(dx)||1,big ? 2.35:Math.min(1.55,.65+speed),move.feature&&kind===7?main:null);
      if(big) play(wheel,[{transform:'none'},{transform:'rotate('+Math.sign(dx)*720+'deg)'}],1260);
    }
  }
  stage.addEventListener('pointerup',finish);
  stage.addEventListener('pointercancel',finish);
  // Touch starts with implicit capture on the button. Its loss during
  // transfer to the stage does not mean the drag was cancelled.
  stage.addEventListener('lostpointercapture',event=>{ if(event.target===stage) finish(event); });
  stage.addEventListener('pointerleave',()=>{ if(!drag?.active){ drag=null;resetTilt(); } });
  stage.addEventListener('click',event=>{
    if(suppressClick&&event.detail){ event.preventDefault();event.stopPropagation();suppressClick=false; }
  },true);

  function stop(){
    for(const animation of effects.values())animation.cancel();
    effects.clear();
    drag=null;
    resetTilt();
  }
  reduced.addEventListener('change',stop);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():climate());
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(!visible)stop();else climate();
    });
    observer.observe(stage);
  }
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
    let target = fallback;
    try {
      let choices = (await loadArticles()).filter(url => canonical(url) !== canonical(location.href));
      if (choices.length > 1) choices = choices.filter(url => url !== random.href);
      if (choices.length) target = choices[Math.floor(Math.random()*choices.length)];
      else if (canonical(fallback) === canonical(location.href)) target = new URL(random.dataset.gardenArchive,location.href).href;
    } catch { /* Keep the prebuilt fallback URL. */ }
    finally { loading = false; random.removeAttribute('aria-busy'); }
    random.href = target;
    location.assign(target);
  });
})();


// A local preview only. The global style and the original SVG stay intact.
(() => {
  const ribbon=document.querySelector('.article-bookmark');
  const source=document.querySelector('.article-entry-cover .article-cover');
  const button=ribbon?.querySelector('.bookmark-touch');
  if(!button||!source)return;
  const root=document.documentElement, svg=source.querySelector('svg');
  const picture=ribbon.querySelector('.bookmark-picture');
  const still=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  let globalStyle=root.dataset.coverStyle, next, layer, drag, motion, sway, suppress=false;
  function copy(style) {
    const frame=source.cloneNode(false), image=svg.cloneNode(false);
    frame.dataset.coverPreview=style;
    image.append(svg.querySelector('.cover-'+style).cloneNode(true));
    frame.append(image);
    return frame;
  }
  function miniature(){
    next=({geometry:'landscape',landscape:'bloom',bloom:'geometry'})[source.dataset.coverPreview||globalStyle];
    const art=copy(next), image=art.firstElementChild;
    // Centre the small arch on the subject, even in a mirrored layout.
    const land=next==='landscape';
    const subject=next==='bloom'?[...image.querySelectorAll('.fl-bouquet > g')].sort((a,b)=>Number(b.transform.baseVal.getItem(2).matrix.a)-Number(a.transform.baseVal.getItem(2).matrix.a))[0]:land?image.querySelector('.scene-subject > g'):image.querySelector('g[transform*=" scale("]:not([transform*="scale(-1"])');
    const shift=subject?.transform?.baseVal.getItem(0).matrix;
    let x=shift?.e||400;
    if(subject?.parentElement.getAttribute('transform')?.includes('scale(-1'))x=800-x;
    image.setAttribute('viewBox',(x-150)+' 0 300 240');
    if(land){
      const sun=image.querySelector('.scene-sun');
      const dx=x+71-Number(sun.getAttribute('cx'));
      for(const sky of image.querySelectorAll('.scene-day,.scene-night'))sky.setAttribute('transform','translate('+dx+' 0)');
    }
    picture.replaceChildren(art);
    button.setAttribute('aria-label','预览或切换本篇封面至'+(land?'山海':next==='bloom'?'花信':'形色'));
  }
  function remove(){
    motion?.cancel();motion=null;
    layer?.remove();layer=null;
  }
  function stop(){
    const pointer=drag?.id;drag=null;
    if(pointer!=null&&button.hasPointerCapture(pointer))button.releasePointerCapture(pointer);
    remove();sway?.cancel();sway=null;
  }
  function prepare(){
    if(layer)return;
    layer=copy(next);layer.classList.add('bookmark-reveal');
    source.after(layer);
  }
  // CSS circle percentages use the normalized diagonal, not the box width.
  const iris=t=>'circle('+(t*141)+'% at 96% 100%)';
  function exchange(change,from=0){
    const end=change?1:0;
    function settle(){
      if(change){
        if(next===globalStyle)delete source.dataset.coverPreview;
        else source.dataset.coverPreview=next;
        miniature();
      }
      remove();
    }
    if(still.matches||!button.animate||document.hidden||from===end){settle();return;}
    prepare();
    const duration=160+470*Math.abs(end-from);
    motion=layer.animate([{clipPath:iris(from)},{clipPath:iris(end)}],{duration,easing:'cubic-bezier(.22,.65,.18,1)',fill:'both'});
    if(change)sway=ribbon.querySelector('.bookmark-decoration').animate([
      {transform:'rotate(0)'},{transform:'rotate(-9deg) translateY(-3px)'},{transform:'rotate(4deg)'},{transform:'rotate(0)'}
    ],{duration});
    const run=motion;
    run.onfinish=()=>{if(motion===run)settle();};
  }
  miniature();button.hidden=false;
  button.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    stop();suppress=false;
    if(still.matches)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,progress:0};
    button.setPointerCapture(e.pointerId);
  });
  button.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const distance=Math.max(drag.x-e.clientX,drag.y-e.clientY);
    if(distance<6&&!suppress)return;
    suppress=true;prepare();
    drag.progress=Math.max(0,Math.min(1,distance/Math.min(200,innerWidth*.42)));
    layer.style.clipPath=iris(drag.progress);
  });
  button.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    const t=drag.progress;drag=null;
    if(suppress)exchange(t>=.5,t);
  });
  button.addEventListener('lostpointercapture',()=>{if(drag)stop();});
  button.addEventListener('click',e=>{
    e.stopPropagation();
    if(suppress&&e.detail){suppress=false;return;}
    if(!motion)exchange(true);
  });
  button.addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
  document.addEventListener('soyo-appearance-before-change',stop);
  document.addEventListener('soyo-appearance-change',()=>{
    if(globalStyle!==root.dataset.coverStyle){
      globalStyle=root.dataset.coverStyle;delete source.dataset.coverPreview;miniature();
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageswap',stop);
  window.addEventListener('resize',stop);
  still.addEventListener('change',stop);
})();

// Independent controls for the mill, each cottage and the sky. Only the current picture moves, and only in view.
(() => {
  const scene=document.querySelector('.footer-scenery');
  if(!scene)return;
  const buttons=[...scene.querySelectorAll('.scenery-control')];
  const root=document.documentElement;
  const quiet=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const playing=new Map();
  const node=cls=>scene.querySelector('.decor-'+style+' .scenery-'+cls);
  let style, theme, visible=false, raised=false, angle=0, dial=0;
  function cancel(){
    playing.forEach(a=>a.cancel());
    playing.clear();
  }
  function play(part,frames,duration){
    const target=node(part);
    if(!target||quiet.matches||document.hidden||!target.animate)return;
    playing.get(target)?.cancel();
    const motion=target.animate(frames,{duration,easing:'cubic-bezier(.22,.66,.25,1)'});
    playing.set(target,motion);
    motion.onfinish=()=>{if(playing.get(target)===motion)playing.delete(target);};
  }
  function spin(part,from,to,duration){
    const target=node(part);
    // A parent group supplies the pivot; preserve the final pose when motion is off.
    const rotate=n=>'rotate('+n+'deg)';
    if(playing.has(target)&&window.DOMMatrixReadOnly){
      const matrix=new DOMMatrixReadOnly(getComputedStyle(target).transform);
      const current=Math.atan2(matrix.b,matrix.a)*180/Math.PI;
      from=current+Math.round((from-current)/360)*360;
      if(to-from<45)to+=360;
    }
    target.style.transform=rotate(to%360);
    play(part,[{transform:rotate(from)},{transform:rotate(to)}],duration);
  }
  function breeze(){
    if(!visible||quiet.matches||document.hidden)return;
    play('rotor',[{transform:'rotate('+angle+'deg)'},{transform:'rotate('+(angle+360)+'deg)'}],4200);
    if(style==='landscape'){
      play('smoke',[{transform:'translate(0,0)',opacity:1},{transform:'translate(14px,-12px)',opacity:0},{transform:'translate(-4px,4px)',opacity:0},{transform:'translate(0,0)',opacity:1}],3800);
      if((scene.dataset.sky||theme)==='day')play('cloud',[{transform:'translateX(0)'},{transform:'translateX(22px)'},{transform:'translateX(0)'}],4500);
      else play('stars',[{opacity:1},{opacity:.18},{opacity:1},{opacity:.36},{opacity:1}],4100);
      flight();
    }else{
      if(!raised)play('ball',[{transform:'translateY(0)'},{transform:'translateY(-22px)'},{transform:'translateY(0)'}],1800);
      spin('dial',dial,dial+360,3200);
    }
  }
  function flight(){
    const night=(scene.dataset.sky||theme)==='night';
    const offset=night?'translate(145px,-32px)':'translate(-65px,9px)';
    play('flight',[{opacity:0,transform:offset},{opacity:1,offset:.34},{opacity:1,offset:.68},
      {opacity:0,transform:night?'translate(-45px,18px)':'translate(92px,-13px)'}],night?1450:3700);
  }
  function cabin(on){
    scene.dataset.cabin=on?'on':'off';
    buttons[3].setAttribute('aria-pressed',String(on));
    if(on)play('cabin-glow',[{opacity:0},{opacity:.46},{opacity:.17}],800);
    play('cabin-window',[{opacity:.35},{opacity:1}],420);
  }
  function light(on){
    scene.dataset.light=on?'on':'off';
    buttons[1].setAttribute('aria-pressed',String(on));
    play('glow',[{opacity:0},{opacity:.38},{opacity:.15}],820);
    play('smoke',[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],1050);
  }
  function sync(){
    const next=root.dataset.coverStyle||'geometry';
    const time=root.dataset.theme==='dark'?'night':'day';
    if(style===next&&time===theme)return;
    cancel();style=next;theme=time;
    delete scene.dataset.sky;delete scene.dataset.light;delete scene.dataset.cabin;
    const land=style==='landscape';
    const labels=style==='bloom'?['转动左侧花朵','让蝴蝶飞起','转动右侧花朵']:land?['拨动风车','中央小屋窗灯','夜景','右侧小屋窗灯']:['转动花瓣','升起圆球','转动色盘'];
    buttons.forEach((b,i)=>{
      b.hidden=!labels[i];if(b.hidden)return;
      b.setAttribute('aria-label',labels[i]);
      if(i)b.setAttribute('aria-pressed',String(land?theme==='night':i===1?raised:dial===180));
    });
    if(!land){
      node('ball').style.transform=raised?'translateY(-35px)':'';
      node('dial').style.transform='rotate('+dial+'deg)';
    }
    angle=Number(node('rotor').getAttribute('transform')?.match(/\d+/)?.[0]||0);
    node('rotor').style.transform='rotate('+angle+'deg)';
    breeze();
  }
  buttons[0].addEventListener('click',()=>{
    const turn=style==='landscape'?485:420;
    spin('rotor',angle,angle+turn,1650);angle=(angle+turn)%360;
    if(style==='landscape')flight();
  });
  buttons[1].addEventListener('click',()=>{
    if(style==='landscape'){
      light((scene.dataset.light|| (theme==='night'?'on':'off'))!=='on');
    }else{
      raised=!raised;
      const ball=node('ball'),from=raised?'translateY(0)':'translateY(-35px)',to=raised?'translateY(-35px)':'translateY(0)';
      ball.style.transform=to;
      play('ball',[{transform:from},{transform:raised?'translateY(-40px)':'translateY(3px)'},{transform:to}],720);
      buttons[1].setAttribute('aria-pressed',String(raised));
    }
  });
  buttons[3].addEventListener('click',()=>{
    if(style==='landscape')cabin(buttons[3].getAttribute('aria-pressed')!=='true');
  });
  buttons[2].addEventListener('click',()=>{
    if(style==='landscape'){
      const night=(scene.dataset.sky||theme)!=='night';
      if(night===(theme==='night'))delete scene.dataset.sky;
      else scene.dataset.sky=night?'night':'day';
      buttons[2].setAttribute('aria-pressed',String(night));
      light(night);cabin(night);
      play(night?'night':'day',[{opacity:0,transform:'translateY(38px)'},{opacity:1,transform:'translateY(0)'}],900);
      flight();
    }else{
      spin('dial',dial,dial+180,800);dial=(dial+180)%360;
      buttons[2].setAttribute('aria-pressed',String(dial===180));
    }
  });
  sync();
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      const show=entry.isIntersecting&&entry.intersectionRatio>=.25;
      if(show===visible)return;
      visible=show;
      if(show)breeze();else cancel();
    },{threshold:[0,.25]}).observe(scene);
  }
  document.addEventListener('soyo-appearance-change',sync);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  window.addEventListener('pagehide',cancel);
  quiet.addEventListener('change',cancel);
})();

// Only decorate an intentional tap on a noninteractive surface.
(() => {
  const buttons = [...document.querySelectorAll('#appearance-panel [data-click-art]')];
  if (!buttons.length) return;
  const key = 'soyo-click-art', active = new Set();
  const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active), print');
  const shapes = {
    bloom:['M8 8Q-5 6 3 1Q8 0 8 8Q8-3 14 2Q18 8 8 8Q19 8 13 14Q8 17 8 8Q8 16 2 14Q-3 8 8 8','M2 14Q0 2 14 2 16 14 2 14'],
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
  const skip='a,button,canvas,input,select,textarea,label,summary,dialog,video,audio,iframe,pre,code,img,[role="button"],[contenteditable],.gallery,.home-editing,.book-edge,.footer-garden,.footer-scenery,.article-bookmark,.blog-star,.article-card,.music-player-slot,.site-nav,.live2d-widget-container,.layout-tools,.comments,#waline,.sidebar-toggle,.back-to-top,.medium-zoom-overlay';
  document.addEventListener('click',event=>{
    if(mode==='off'||quiet.matches||!Element.prototype.animate||document.hidden||event.defaultPrevented||
       event.detail!==1||event.button!==0||event.target.closest(skip)||!getSelection()?.isCollapsed)return;
    const root=document.documentElement.dataset;
    const type=mode==='heart'?'heart':root.coverStyle==='bloom'?'bloom':root.coverStyle!=='landscape'?'geometry':root.theme==='dark'?'star':'leaf';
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
