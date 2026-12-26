(() => {
  'use strict';
  const year=document.getElementById('book-year'), category=document.getElementById('book-category');
  const chapters=[...document.querySelectorAll('.book-chapter')];
  const entries=[...document.querySelectorAll('[data-book-entry]')];
  const edge=document.querySelector('.book-edge'), slider=edge.querySelector('input');
  const byId=id=>edge.querySelector('#edge-'+id);
  const ns='http://www.w3.org/2000/svg';
  function create(parent,name,attrs){
    const el=document.createElementNS(ns,name);
    for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
    parent.append(el);
    return el;
  }
  // Each sheet exposes its own slice of a single print, in reading order.
  const leaves=Array.from({length:30},(_,i)=>{
    const strip=create(byId('pages'),'svg',{viewBox:'0 '+i*6+' 360 6',preserveAspectRatio:'none',overflow:'hidden'});
    create(strip,'use',{href:'#edge-print'});
    const seam=create(byId('pages'),'path',{stroke:'var(--md-text)','stroke-width':.6,opacity:.13});
    return {strip,seam};
  });
  function spread() {
    const amount=+slider.value/100, top=279-180*amount;
    const height=(298-top)/leaves.length;
    leaves.forEach(({strip,seam},i)=>{
      const t=i/leaves.length,x=21+(1-t)*amount*13,y=top+height*i;
      strip.setAttribute('x',x);strip.setAttribute('width',355-(1-t)*amount*23);
      strip.setAttribute('height',height+.18);strip.setAttribute('y',y);
      seam.setAttribute('d','M'+x+' '+y+'H'+(376-(1-t)*amount*10));
    });
    byId('pages').setAttribute('opacity',.32+.68*amount);
    byId('board').setAttribute('transform','translate('+(16+18*amount)+' 14) scale('+(1-.09*amount)+' '+((top-14)/246)+')');
    byId('grip').setAttribute('transform','translate(0 '+top+')');
    slider.setAttribute('aria-valuetext',slider.value+'%');
  }
  // SVG use shadow trees do not reliably match selectors rooted in :root.
  function palette(){
    const {coverStyle,theme}=document.documentElement.dataset;
    for(const [id,on] of Object.entries({view:coverStyle==='landscape',bloom:coverStyle==='bloom',tiles:coverStyle==='geometry',day:theme!=='dark',night:theme==='dark'})){
      byId(id).setAttribute('display',on?'inline':'none');
    }
  }
  function paint(seed) {
    const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
    byId('sun').setAttribute('transform','translate('+(50+rand(260))+' 36)');
    byId('boat').setAttribute('transform','translate('+(95+rand(170))+' 146)');
    let peaks='M0 104',hills='M0 97';
    for(let i=0;i<4;i++){
      peaks+='L'+(90*i+24+rand(38))+' '+(37+rand(49))+' '+(90*i+90)+' 109';
      hills+='Q'+(90*i+45)+' '+(55+rand(73))+' '+(90*i+90)+' 106';
    }
    byId('peaks').setAttribute('d',peaks+'V130H0Z');
    byId('hills').setAttribute('d',hills+'V130H0Z');
    byId('bloom').setAttribute('transform',seed%2?'translate(360 0) scale(-1 1)':'translate(0 0)');
    const tiles=byId('tiles'); tiles.replaceChildren();
    const colors=['primary','secondary','tertiary','tonal','secondary-container','tertiary-container'];
    for(let i=0;i<8;i++){
      const g=create(tiles,'g',{transform:'translate('+(i%4*90)+' '+(i<4?0:90)+') rotate('+90*rand(4)+' 45 45)'});
      const tone=rand(3);
      create(g,'rect',{width:90,height:90,fill:'var(--md-'+colors[tone+3]+')'});
      create(g,'path',{fill:'var(--md-'+colors[tone]+')',d:['M0 0h90A90 90 0 0 1 0 90Z','M0 0 90 90H0Z','M0 45a45 45 0 1 1 90 0v45H0Z','M0 45a45 45 0 1 1 90 0 45 45 0 1 1-90 0'][rand(4)]});
      if(rand(2)) create(g,'circle',{cx:45,cy:45,r:17,fill:'var(--md-low)'});
    }
  }
  function filter() {
    let count=0,seed=7;
    chapters.forEach((chapter,i)=>{
      const visible=(!year.value || chapter.dataset.year===year.value) && (!category.value || JSON.parse(chapter.dataset.categories).includes(category.value));
      chapter.hidden=!visible;
      entries[i].hidden=!visible;
      if(visible){
        count++;
        for(const ch of chapter.querySelector('.book-meta a').getAttribute('href'))seed=Math.imul(seed,31)+ch.charCodeAt(0)|0;
      }
    });
    document.getElementById('book-count').textContent=count+' 篇';
    document.getElementById('book-empty').hidden=count!==0;
    edge.hidden=!count;
    if(count)paint(seed);
  }
  slider.addEventListener('input',spread);
  window.SoyoSelect?.mount(year);
  window.SoyoSelect?.mount(category);
  year.addEventListener('change',filter);category.addEventListener('change',filter);
  document.querySelector('.book-filters').hidden=false;
  palette();spread();filter();
  document.addEventListener('soyo-appearance-change',palette);
})();