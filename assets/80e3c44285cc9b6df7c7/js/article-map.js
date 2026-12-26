(() => {
  'use strict';
  const el = id => document.getElementById('atlas-' + id);
  const {articles,categories} = JSON.parse(el('data').textContent);
  const street = document.querySelector('.atlas-stations'), room = el('room');
  const year = el('year'), list = el('articles');
  const size = 12, buildings = [], types = ['school','cinema','shop','house'];
  let category = '', page = 0, current, openWindow;
  const node = (tag, cls, text = '') => {
    const n = document.createElement(tag);
    n.className = cls;
    n.textContent = text;
    return n;
  };
  const button = (cls, text, action) => {
    const n = node('button',cls,text);
    n.type = 'button';
    n.addEventListener('click',action);
    return n;
  };
  const pressed = (n,state) => n.setAttribute('aria-pressed',String(state));
  const byYear = a => !year.value || a.date.startsWith(year.value);
  const inCategory = a => !category || a.categories.includes(category);
  function typeFor(name) {
    const known = new Map([['study','school'],['anime','cinema'],['entertainment','shop'],['entermainment','shop'],['welcome','house']]);
    let seed = 0;
    for (const c of name) seed = (31 * seed + c.codePointAt(0)) >>> 0;
    return known.get(name.toLowerCase()) || types[seed % types.length];
  }
  function linkFor(a) {
    const link = node('a','',a.locked ? '前往解锁文章 →' : '阅读文章 →');
    const url = new URL(a.url,location.origin);
    if (url.origin === location.origin) link.href = url.href;
    return link;
  }
  function close() {
    if (openWindow) openWindow.setAttribute('aria-expanded','false');
    room.replaceChildren();
    room.hidden = true;
    current = openWindow = null;
  }
  function select(name) {
    category = name;
    page = buildings.find(b=>b.name===name)?.index || 0;
    for (const b of buildings) pressed(b.sign,b.name === name);
    el('reset').hidden = !name;
    el('result-title').textContent = name || '全部文章';
  }
  function open(b,a,win) {
    const same = win === openWindow;
    close();
    if (same) { render(); return; }
    select(b.name);
    openWindow = win;
    win.setAttribute('aria-expanded','true');
    current = a;
    page = Math.floor(b.visible.indexOf(a) / size);
    const copy = node('div','atlas-copy');
    const link = linkFor(a);
    link.textContent = a.title + ' ↗';
    copy.append(node('time','',a.date),link);
    if (a.locked) copy.append(node('span','atlas-lock','需要密码'));
    if (a.excerpt) copy.append(node('p','atlas-preview',a.excerpt));
    if (a.art) {
      // Only the generator's own SVG is inserted. All post text uses textContent.
      const art = document.createElement('template');
      art.innerHTML = a.art;
      room.append(art.content);
    }
    const dismiss = button('atlas-close','×',() => { close(); render(); win.focus({preventScroll:true}); });
    dismiss.setAttribute('aria-label','收起文章预览');
    room.append(copy,dismiss);
    room.hidden = false;
    render();
    if (room.getBoundingClientRect().bottom > innerHeight) room.scrollIntoView({block:'nearest'});
  }
  function paint(b) {
    const pages = Math.ceil(b.visible.length / size);
    b.pager.hidden = pages <= 1;
    b.number.textContent = (b.index+1) + ' / ' + pages;
    b.back.disabled = !b.index;
    b.forward.disabled = b.index+1 >= pages;
    b.floor.replaceChildren();
    b.visible.slice(b.index*size,b.index*size+size).forEach((a,i) => {
      const win = button('atlas-window','',() => open(b,a,win));
      win.setAttribute('aria-label',a.title + (a.locked ? '，需要密码' : '') + '，' + a.date);
      win.setAttribute('aria-controls','atlas-room');
      win.setAttribute('aria-expanded','false');
      win.style.setProperty('--delay', (i * 30) + 'ms');
      if (a.locked) win.classList.add('is-locked');
      win.append(node('span','atlas-pane'));
      b.floor.append(win);
    });
    b.sign.replaceChildren(node('strong','',b.name),node('small','',b.visible.length + ' 篇'));
  }
  function render() {
    const rows = articles.filter(a => byYear(a) && inCategory(a));
    const pages = Math.max(1,Math.ceil(rows.length / size));
    list.replaceChildren();
    for (const article of rows.slice(page*size,page*size+size)) {
      const detail = node('details','atlas-article');
      const summary = node('summary','');
      const date = node('time','',article.date);
      date.dateTime = article.date;
      summary.append(node('strong','',article.title),date);
      if (article.locked) summary.append(node('span','atlas-lock','需要密码'));
      detail.append(summary,node('p','atlas-preview',article.excerpt || (article.locked ? '这篇文章需要密码。' : '打开文章，继续阅读。')),linkFor(article));
      if (article === current) detail.classList.add('is-current');
      list.append(detail);
    }
    el('status').textContent = rows.length + ' 篇记录';
    el('page').textContent = (page+1) + ' / ' + pages;
    el('prev').disabled = page === 0;
    el('next').disabled = page+1 >= pages;
    document.querySelector('.atlas-pagination').hidden = pages <= 1;
  }
  for (const {name} of categories) {
    const block = node('div','atlas-block ' + typeFor(name));
    const floor = node('div','atlas-floor');
    const roof = node('div','atlas-roof');
    roof.setAttribute('aria-hidden','true');
    const sign = button('atlas-station','',() => { close(); select(category === name ? '' : name); render(); });
    sign.setAttribute('aria-controls','atlas-results');
    const pager = node('div','atlas-pages'), number = node('small','');
    const move = step => {
      close();
      b.index += step;
      select(name);
      page = b.index;
      paint(b);
      render();
    };
    const back = button('','‹',()=>move(-1)), forward = button('','›',()=>move(1));
    back.setAttribute('aria-label',name + ' 上一街段');
    forward.setAttribute('aria-label',name + ' 下一街段');
    pager.append(back,number,forward);
    block.append(roof,floor,sign,pager);
    street.append(block);
    const b = {block,name,sign,floor,pager,number,back,forward,items:articles.filter(a=>a.categories.includes(name))};
    buildings.push(b);
  }
  function filter() {
    close();
    for (const b of buildings) {
      b.visible = b.items.filter(byYear);
      b.index = 0;
      b.block.hidden = !b.visible.length;
      paint(b);
    }
    street.scrollLeft = 0;
    select(buildings.some(b => b.name === category && b.visible.length) ? category : '');
    render();
    buildings.find(b=>b.name===category)?.block.scrollIntoView({inline:'nearest',block:'nearest'});
  }
  year.add(new Option('全部年份',''));
  [...new Set(articles.map(a => a.date.slice(0,4)))].sort().reverse().forEach(y=>year.add(new Option(y,y)));
  window.SoyoSelect?.mount(year);
  year.addEventListener('change',filter);
  el('reset').addEventListener('click',()=>{close(); select(''); render(); el('result-title').focus({preventScroll:true});});
  function movePage(step) {
    close();
    page += step;
    const b = buildings.find(b=>b.name===category);
    if (b) { b.index=page; paint(b); }
    render();
    el('result-title').focus({preventScroll:true});
    el('results').scrollIntoView({block:'start'});
  }
  el('prev').addEventListener('click',()=>movePage(-1));
  el('next').addEventListener('click',()=>movePage(1));
  filter();
})();
