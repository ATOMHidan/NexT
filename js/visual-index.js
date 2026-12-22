(() => {
  const index = document.querySelector('.visual-index');
  if (!index) return;
  const tools = index.querySelector('.index-tools');
  if (!tools) return;
  const rows = [...index.querySelectorAll('.index-row')];
  const chips = [...tools.querySelectorAll('[data-kind]')];
  const stamps = [...tools.querySelectorAll('[data-stamp]')];
  const clear = index.querySelector('.index-clear');
  const picked = new Set();
  const buttons = [...tools.querySelectorAll('[data-face]')];
  let face, stamp;
  function render() {
    const conditions = [...picked];
    let count = 0;
    for (const row of rows) {
      row.hidden = (stamp != null && row.dataset[face] !== stamp) ||
        !conditions.every(k=>row.dataset.kinds.split(' ').includes(k));
      if (!row.hidden) count++;
    }
    for (const b of buttons) b.setAttribute('aria-pressed',String(b.dataset.face === face));
    for (const group of tools.querySelectorAll('[data-sheet]')) group.hidden = group.dataset.sheet !== face;
    for (const b of stamps) b.setAttribute('aria-pressed',String(!b.parentNode.hidden && b.dataset.stamp === stamp));
    for (const b of chips) b.setAttribute('aria-pressed',String(picked.has(b.dataset.kind)));
    clear.disabled = !picked.size && stamp == null;
    index.querySelector('.index-count').textContent = count+' 篇';
    index.querySelector('.index-empty').hidden = count > 0;
  }
  function switchTo(style) {
    if (face === style) return;
    face = style; stamp = null; render();
  }
  tools.addEventListener('click',event=>{
    const el = event.target.closest('button');
    if (!el) return;
    const {face:style,kind,stamp:id} = el.dataset;
    if (style) return switchTo(style);
    if (kind) {
      if (picked.has(kind)) picked.delete(kind);
      else {
        if (kind === 'long' || kind === 'brief') picked.delete(kind === 'long'?'brief':'long');
        picked.add(kind);
      }
    } else if (id != null) stamp = stamp === id ? null : id;
    else if (el === clear) { stamp = null; picked.clear(); }
    render();
  });
  const preferred = ()=>document.documentElement.dataset.coverStyle === 'landscape'?'landscape':'geometry';
  let last = preferred();
  switchTo(last);
  tools.hidden = false;
  document.addEventListener('soyo-appearance-change',()=>{
    if (preferred() !== last) { last = preferred(); switchTo(last); }
  });
})();
