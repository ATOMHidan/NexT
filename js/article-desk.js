(() => {
  'use strict';
  const article = document.querySelector('.post-body');
  if (!article || document.getElementById('hexo-blog-encrypt')) return;

  function make(tag, cls, text='') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    return node;
  }
  function button(cls, label, action) {
    const control = make('button',cls,label);
    control.type = 'button';
    control.addEventListener('click',action);
    return control;
  }
  // Compensate for text reflow at the current reading position, including
  // when the reader has moved on from the element that opened the panel.
  function keepPosition(change, preferred) {
    const rect = article.getBoundingClientRect();
    const point = document.elementFromPoint(rect.left + rect.width / 2, Math.min(120, innerHeight / 4));
    const anchor = preferred || (point && article.contains(point) && point !== article ? point : null);
    const before = anchor?.getBoundingClientRect().top;
    change();
    if (anchor?.isConnected && anchor.getClientRects().length)
      window.scrollBy({top:anchor.getBoundingClientRect().top-before,behavior:'instant'});
  }

  function setupOutline() {
    const parts = [];
    const heading = 'h1,h2,h3,h4,h5,h6';
    for (const child of article.children) {
      // The title is already visible above the outline. Keep any introductory
      // prose visible and do not insert a focusable control in its hidden anchor.
      if (child.hasAttribute('data-heading-merged')) continue;
      if (child.matches(heading)) {
        parts.push({heading:child, depth:Number(child.tagName[1]), nodes:[], open:false});
      } else if (parts.length && !child.matches('script,style,noscript,[hidden],#more')) {
        parts[parts.length-1].nodes.push(child);
      }
    }
    if (parts.length < 3 || parts.filter(p=>p.nodes.length).length < 2 ||
        article.textContent.trim().length < 500) return;

    let active = false;
    const bar = make('div','desk-bar');
    const toggle = button('desk-toggle','收成提纲',() => {
      const pinned = bar.getBoundingClientRect().top <= 12;
      keepPosition(() => {
        active = !active;
        for (const part of parts) part.open = false;
        render();
      },pinned ? null : bar);
    });
    bar.append(toggle);
    article.prepend(bar);
    const base = Math.min(...parts.map(p=>p.depth));
    for (const [index,part] of parts.entries()) {
      // A heading without its own content controls the subheads below it.
      const group = [part];
      if (!part.nodes.length) {
        for (const child of parts.slice(index+1)) {
          if (child.depth <= part.depth) break;
          if (child.nodes.length) group.push(child);
        }
        if (group.length === 1) continue;
      }
      part.group = group.filter(p=>p.nodes.length);
      const title = part.heading.textContent.trim();
      const control = button('desk-chapter','',() => {
        keepPosition(() => {
          const open = !part.group.every(p => p.open);
          part.group.forEach(p => { p.open = open; });
          render();
        },part.heading);
      });
      control.setAttribute('aria-label',title);
      part.heading.style.setProperty('--depth',Math.min(3,part.depth-base));
      part.heading.prepend(control);
      part.control = control;
    }
    function render() {
      article.classList.toggle('desk-outline',active);
      toggle.textContent = active ? '展开全文' : '收成提纲';
      toggle.setAttribute('aria-pressed',String(active));
      for (const part of parts) {
        if (part.control) {
          part.control.hidden = !active;
          part.control.setAttribute('aria-expanded',String(!active || part.group.every(p=>p.open)));
        }
        for (const node of part.nodes) {
          if (active && !part.open) node.setAttribute('hidden','until-found');
          else node.removeAttribute('hidden');
        }
      }
    }
    function reveal(target) {
      if (!active || !target || !article.contains(target)) return false;
      const part = parts.find(p=>p.heading.contains(target) || p.nodes.some(n=>n.contains(target)));
      if (!part) return false;
      (part.group || [part]).forEach(p=>{p.open=true;});
      render();
      return true;
    }
    const resolve = hash => {
      try { return document.getElementById(decodeURIComponent(hash.replace(/^#(search-hit=)?/,''))); }
      catch { return null; }
    };
    article.addEventListener('beforematch',event=>reveal(event.target),true);
    document.addEventListener('click',event=>{
      const a = event.target.closest('a[href]');
      if (active && a?.hash && a.origin===location.origin && a.pathname===location.pathname && !event.ctrlKey && !event.metaKey) reveal(resolve(a.hash));
    },true);
    window.addEventListener('hashchange',()=>{
      const target = resolve(location.hash);
      if (reveal(target)) target.scrollIntoView({block:location.hash.startsWith('#search-hit=')?'center':'start',behavior:'instant'});
    },true);
    window.addEventListener('beforeprint',()=>{
      if (active) parts.forEach(part=>part.nodes.forEach(n=>n.removeAttribute('hidden')));
    });
    window.addEventListener('afterprint',render);
    render();
  }

  function copyTable(source) {
    // Make a passive reading copy. No identifiers, event handlers, embeds or links.
    const table = make('table','');
    if (source.caption) table.createCaption().textContent = source.caption.textContent;
    for (const row of source.rows) {
      const tr = table.insertRow();
      for (const cell of row.cells) {
        const td = document.createElement(cell.localName);
        td.textContent = cell.innerText || cell.textContent;
        td.rowSpan = cell.rowSpan;
        td.colSpan = cell.colSpan;
        tr.append(td);
      }
    }
    return table;
  }
  function copySource(source) {
    if (source.matches('table')) return copyTable(source);
    if (source.matches('img')) {
      const img = new Image();
      img.alt = source.alt || '参考图';
      img.src = source.dataset.src || source.currentSrc || source.src;
      return img;
    }
    const code = (source.querySelector('.code pre') || source.querySelector('pre') || source).cloneNode(true);
    code.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
    return make('pre','',code.textContent);
  }
  function setupReference() {
    const sources = [...article.querySelectorAll('figure.highlight,pre,table,img')].filter(n =>
      !n.parentElement.closest('figure.highlight,table,pre,button,svg,details[hidden],.highlight') &&
      !n.matches('.emoji,.medium-zoom-image--opened,[hidden]'));
    if (!sources.length) return;
    const desk = make('aside','desk-panel');
    desk.hidden = true;
    desk.id = 'desk-panel';
    desk.setAttribute('aria-label','参考页');
    const head = make('div','desk-head');
    const title = make('strong','');
    const content = make('div','desk-content');
    content.tabIndex = 0;
    const mobile = matchMedia('(max-width:1199px)');
    let opener, drag;
    const collapse = button('desk-collapse','',() => fold(!desk.classList.contains('is-folded')));
    const close = button('desk-close','×',dismiss);
    close.setAttribute('aria-label','关闭参考页');
    function fold(folded) {
      desk.classList.toggle('is-folded',folded);
      collapse.setAttribute('aria-label',folded?'展开参考页':'收起参考页');
      collapse.setAttribute('aria-expanded',String(!folded));
      document.body.classList.toggle('desk-small',folded);
    }
    function dismiss() {
      if (!opener) return;
      const old = opener;
      opener = null;
      keepPosition(()=>{
        old.setAttribute('aria-pressed','false');
        document.body.classList.remove('desk-open','desk-small');
        desk.hidden = true;
        content.replaceChildren();
      });
      if (old.getClientRects().length) old.focus({preventScroll:true});
      else article.querySelector('.desk-toggle')?.focus({preventScroll:true});
    }
    const size = make('input','desk-grip');
    size.type = 'range';
    size.min = 24;
    size.max = 68;
    size.value = 40;
    size.setAttribute('aria-label','参考页高度');
    function resize(value) {
      size.value = value;
      size.setAttribute('aria-valuetext',size.value + '%');
      document.body.style.setProperty('--desk-height',size.value + 'dvh');
    }
    size.addEventListener('input',()=>resize(size.value));
    size.addEventListener('pointerdown',e=>{
      if (!e.isPrimary) return;
      e.preventDefault();
      drag = {y:e.clientY,height:Number(size.value)};
      size.setPointerCapture(e.pointerId);
    });
    size.addEventListener('pointermove',e=>{
      if (drag) resize(drag.height + 100*(drag.y-e.clientY)/innerHeight);
    });
    size.addEventListener('lostpointercapture',()=>{drag=null;});
    mobile.addEventListener('change',()=>{if (opener) fold(false);});
    head.append(title,size,collapse,close);
    desk.append(head,content);
    document.body.append(desk);
    document.addEventListener('keydown',e=>{
      if (e.key==='Escape' && opener && !document.querySelector('dialog[open],.medium-zoom--opened')) dismiss();
    });
    for (const source of sources) {
      const kind = source.matches('img') ? '图片' : source.matches('table') ? '表格' : '代码';
      const trigger = button('desk-pin','抽出参考页',()=>{
        if (opener===trigger && !desk.classList.contains('is-folded')) { dismiss(); return; }
        keepPosition(()=>{
          opener?.setAttribute('aria-pressed','false');
          opener = trigger;
          opener.setAttribute('aria-pressed','true');
          title.textContent = kind + '参考';
          content.replaceChildren(copySource(source));
          content.scrollTop = content.scrollLeft = 0;
          desk.hidden = false;
          fold(false);
          document.body.classList.add('desk-open');
        },trigger);
        content.focus({preventScroll:true});
        if (mobile.matches && trigger.getBoundingClientRect().bottom > desk.getBoundingClientRect().top) {
          scrollBy({top:trigger.getBoundingClientRect().bottom - desk.getBoundingClientRect().top + 16,behavior:'instant'});
        }
      });
      trigger.setAttribute('aria-controls',desk.id);
      trigger.setAttribute('aria-pressed','false');
      trigger.dataset.kind = source.localName;
      const block = source.closest('figure,.table-container,p') || source.closest('a') || source.closest('picture') || source;
      block.after(trigger);
    }
  }

  function init() {
    setupReference();
    setupOutline();
  }
  // Wait for NexT to finish wrapping code tables and setting up image zoom.
  if (document.readyState === 'complete') init();
  else document.addEventListener('DOMContentLoaded',()=>setTimeout(init,0),{once:true});
})();
