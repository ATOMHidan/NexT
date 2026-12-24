/* Native, same-origin page transitions. No interception or scroll management. */
(() => {
  'use strict';
  if (!('onpageswap' in window) || !('onpagereveal' in window) || !window.navigation) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'soyo-article-transition';
  let named = [];
  const reset = () => {
    for (const element of named) {
      element.style.viewTransitionName = '';
      if (!element.style.cssText) element.removeAttribute('style');
    }
    named = [];
  };
  const url = value => {
    try {
      const result = new URL(value, location.href);
      if (result.origin !== location.origin || result.hash) return null;
      // Netlify canonicalizes path casing on redirect. Keep query values intact
      // while matching the same article before and after that redirect.
      result.pathname = result.pathname.toLowerCase();
      return result;
    } catch { return null; }
  };
  const visible = element => {
    if (!element || element.closest('[hidden]') || !element.getClientRects().length) return false;
    const rect = element.getBoundingClientRect();
    // Require a substantial visible portion, avoiding snapshots from offscreen.
    return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < innerWidth &&
      Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0) >= Math.min(40, rect.height / 2);
  };
  const scenes = {'/archives/':['record','.record-deck'], '/map/':['street','.atlas-district'], '/gallery/':['print','.gallery-art']};
  const quiet = matchMedia('(forced-colors: active)');
  // Capture only the actual anchor. Never pick an icon by URL on back, reload,
  // shortcut, or normal links in the post body.
  let origin;
  document.addEventListener('click', event => {
    origin = null;
    if (reduced.matches || quiet.matches || event.button || event.altKey || event.shiftKey || event.ctrlKey || event.metaKey) return;
    const link = event.target.closest?.('.site-nav a[href]');
    const target = link && url(link.href);
    if (target && scenes[target.pathname] && !link.target && !link.hasAttribute('download')) {
      origin = {icon:link.querySelector('.nav-scene'), href:target.href, time:performance.now()};
    }
  }, true);
  function nameScene(element, scene) {
    element.style.viewTransitionName = 'nav-' + scene;
    named.push(element);
  }
  function revealScene(transition, to, receipt) {
    const [scene, selector] = scenes[to.pathname] || [];
    const available = () => {
      const target=selector && document.querySelector(selector);
      if (!target) return null;
      const content = scene==='print' ? target.nextElementSibling?.querySelector('.gallery-portal') :
        target.querySelector(scene==='street'?'.atlas-window':'.record-track');
      return content ? target : null;
    };
    function detail(target) {
      if (quiet.matches || reduced.matches || !visible(target) || !target.animate) return;
      const options={duration:160,easing:'cubic-bezier(.2,0,0,1)'};
      if (scene === 'record') {
        const arm = target.querySelector('.record-arm');
        arm?.animate([{transform:'rotate(-7deg)'},{transform:getComputedStyle(arm).transform}],options);
      } else if (scene === 'street') {
        [...target.querySelectorAll('.atlas-pane')].filter(visible).forEach((pane,i) => {
          pane.animate([{backgroundColor:'var(--md-tertiary)'},{backgroundColor:getComputedStyle(pane).backgroundColor}],{...options,delay:Math.min(i,6)*16});
        });
      }
    }
    const target=available();
    if (quiet.matches || !selector || (target && !visible(target))) { transition.skipTransition(); return; }
    if (target) {
      nameScene(target, scene);
      transition.ready.then(reset, reset);
      transition.finished.then(()=>detail(target),()=>{});
      return;
    }
    // Streamed pages can reveal before deferred scripts draw the record,
    // street or gallery. Let the browser navigate, then animate the live
    // element once it exists. Never wait on the network or hide the page.
    transition.skipTransition();
    const {x,y,size}=receipt;
    if (![x,y,size].every(Number.isFinite) || x<0 || y<0 || x>innerWidth || y>innerHeight || size<=0 || size>96) return;
    const start=performance.now();
    function ready(){
      const el=available();
      if(!el)return;
      stop();
      if(!visible(el) || quiet.matches || reduced.matches || document.hidden || !el.animate || performance.now()-start>900)return;
      const r=el.getBoundingClientRect(), dx=x-r.left-r.width/2, dy=y-r.top-r.height/2;
      const motion={duration:350,easing:'cubic-bezier(.2,0,.12,1)'};
      const shift='translate('+dx+'px,'+dy+'px)';
      const icon=document.querySelector('.site-nav a[href="'+to.pathname+'"] .nav-scene');
      if (icon) {
        const ghost=icon.cloneNode(true);
        ghost.style.cssText='position:fixed;pointer-events:none;z-index:1100;margin:0;color:var(--md-primary);left:'+(x-size/2)+'px;top:'+(y-size/2)+'px;width:'+size+'px;height:'+size+'px';
        document.body.append(ghost);
        const move=ghost.animate([{opacity:1},{transform:'translate('+(-dx)+'px,'+(-dy)+'px) scale(3)',opacity:0}],motion);
        move.finished.then(()=>ghost.remove(),()=>ghost.remove());
      }
      const clip=scene==='street'?'inset(0 38% round 22px)':scene==='record'?'circle(48%)':'inset(0 round 22px)';
      const move=el.animate([{transform:shift+' scale('+size/Math.max(r.width,r.height)+')',clipPath:clip,opacity:0},
        {transform:'none',clipPath:scene==='record'?'circle(73%)':'inset(0 round 22px)',opacity:1}],motion);
      move.finished.then(()=>detail(el),()=>{});
    }
    const observer=new MutationObserver(ready);
    const timer=setTimeout(stop,900);
    function stop(){
      observer.disconnect();clearTimeout(timer);
      window.removeEventListener('pagehide',stop);
    }
    window.addEventListener('pagehide',stop);
    observer.observe(document.body||document.documentElement,{childList:true,subtree:true});
  }
  const homeCard = target => [...document.querySelectorAll('.index [data-article-url]')]
    .find(element => url(element.dataset.articleUrl)?.pathname === target.pathname);
  const parts = card => ({cover: card?.querySelector('.article-cover'), title: card?.querySelector('.post-title')});
  const mark = (elements, receipt) => {
    for (const [part, name] of [['cover', 'article-cover'], ['title', 'article-title']]) {
      if (receipt[part]) {
        elements[part].style.viewTransitionName = name;
        named.push(elements[part]);
      }
    }
  };
  const removeReceipt = () => { try { sessionStorage.removeItem(key); } catch {} };
  let renderGate;
  // A streamed response can reveal its head before the article has been parsed.
  // Delay only a matching incoming transition until its cover/title exist.
  // Ordinary first visits, hash links and reduced motion never get this gate.
  try {
    const receipt = JSON.parse(sessionStorage.getItem(key)), activation = navigation.activation;
    if (!reduced.matches && receipt && receipt.kind !== 'scene' && receipt.to === url(location.href)?.href &&
        receipt.from === url(activation?.from?.url)?.href &&
        (!receipt.fromKey || receipt.fromKey === activation.from.key)) {
      const link = document.createElement('link');
      if (link.relList.supports('expect')) {
        link.rel = 'expect';
        link.href = '#article-transition-ready';
        link.setAttribute('blocking', 'render');
        document.head.append(link);
        renderGate = link;
      }
    }
  } catch {}
  window.addEventListener('pageswap', event => {
    reset();
    removeReceipt();
    const transition = event.viewTransition, activation = event.activation;
    if (!transition) return;
    // Native cancellation rejects ready, including ordinary non-article links.
    transition.ready.catch(() => {});
    const from = url(location.href), to = url(activation?.entry?.url);
    if (reduced.matches || !from || !to || !activation || activation.navigationType === 'reload') {
      transition.skipTransition(); return;
    }
    const source = origin;
    origin = null;
    if (source?.href === to.href && from.pathname !== to.pathname && activation.navigationType === 'push' &&
        !quiet.matches && performance.now()-source.time < 12000 && visible(source.icon) &&
        getComputedStyle(source.icon).visibility === 'visible') {
      const r=source.icon.getBoundingClientRect();
      const receipt = {kind:'scene',x:r.left+r.width/2,y:r.top+r.height/2,size:r.width, from:from.href, to:to.href, fromKey:activation.from?.key};
      try { sessionStorage.setItem(key,JSON.stringify(receipt)); }
      catch { transition.skipTransition(); return; }
      nameScene(source.icon, scenes[to.pathname][0]);
      transition.finished.then(reset, reset);
      return;
    }
    let card, kind;
    if (document.querySelector('.main-inner.index')) {
      card = homeCard(to); kind = 'open';
    } else if (activation.navigationType === 'traverse') {
      card = document.querySelector('.main-inner.post [data-article-url]'); kind = 'close';
    }
    if (!card) { transition.skipTransition(); return; }
    const article = url(card.dataset.articleUrl), elements = parts(card);
    if (!article) { transition.skipTransition(); return; }
    const receipt = {from: from.href, to: to.href, fromKey: activation.from?.key,
      article: article.href, kind, cover: visible(elements.cover), title: visible(elements.title)};
    if (!receipt.cover && !receipt.title) { transition.skipTransition(); return; }
    // Share the precise source selection with the incoming document. If storage
    // is unavailable, use ordinary navigation rather than a mismatched snapshot.
    try { sessionStorage.setItem(key, JSON.stringify(receipt)); }
    catch { transition.skipTransition(); return; }
    mark(elements, receipt);
    transition.finished.then(reset, reset);
  });
  window.addEventListener('pagereveal', event => {
    reset();
    renderGate?.remove();
    renderGate = undefined;
    let receipt;
    try { receipt = JSON.parse(sessionStorage.getItem(key)); } catch {}
    removeReceipt();
    const transition = event.viewTransition, activation = navigation.activation;
    if (!transition) return;
    transition.ready.catch(() => {});
    const from = url(activation?.from?.url), to = url(location.href), article = url(receipt?.article);
    if (reduced.matches || !receipt || !from || !to || (receipt.kind !== 'scene' && !article) ||
        receipt.from !== from.href || receipt.to !== to.href ||
        (receipt.fromKey && receipt.fromKey !== activation.from.key) || activation.navigationType === 'reload') {
      transition.skipTransition(); return;
    }
    if (receipt.kind === 'scene') {
      if (activation.navigationType === 'push') revealScene(transition, to, receipt);
      else transition.skipTransition();
      return;
    }
    let card;
    if (receipt.kind === 'open' && document.querySelector('.main-inner.post') && article.pathname === to.pathname) {
      card = document.querySelector('.main-inner.post [data-article-url]');
    } else if (receipt.kind === 'close' && activation.navigationType === 'traverse') {
      card = homeCard(article);
    }
    const elements = parts(card);
    if (!card || (receipt.cover && !visible(elements.cover)) || (receipt.title && !visible(elements.title))) {
      transition.skipTransition(); return;
    }
    mark(elements, receipt);
    // Incoming snapshots are complete at ready; never leave names in bfcache.
    transition.ready.then(reset, reset);
  });
})();
