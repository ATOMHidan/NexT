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
    for(const head of art.querySelectorAll('.fl-head')){
      motion.push(head);
      control('bloom','petals',[head],[head],'轻拨花叶');
    }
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
        if(item.kind==='petals'){
          frames=[{transform:'none'},{transform:'rotate(-9deg) scale(1.07)',offset:.38},{transform:'rotate(3deg)',offset:.76},{transform:'none'}];duration=930;
        }
        else if(item.kind==='wind'){part.style.transformOrigin='0px 0px';frames=[{transform:'rotate(0deg)'},{transform:'rotate(90deg)'}];duration=1100;}
        else if(item.kind==='water'){frames=[{transform:'translateX(0)'},{transform:'translateX(9px)',offset:.45},{transform:'translateX(0)'}];duration=1000;}
        else {const box=part.getBBox();part.style.transformOrigin=`${box.x+box.width/2}px ${box.y+box.height/2}px`;const sign=i%2?-1:1;frames=[{transform:'translate(0,0) rotate(0deg)'},{transform:`translate(${sign*7}px,${(i%3-1)*5}px) rotate(${sign*(item.parts.length>1?7:13)}deg)`,offset:.44},{transform:'translate(0,0) rotate(0deg)'}];duration=800;}
        return part.animate(frames,{duration,easing:'cubic-bezier(.22,.7,.2,1)'});
      });
      Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(ticket!==revision)return;animations.forEach(a=>a.cancel());animations=[];item.button.removeAttribute('aria-disabled');});
    }
    function refresh(){
      stop();const style=document.documentElement.dataset.coverStyle||'geometry';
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
      frame.dataset.flat=t===0?frame.dataset.left:t===1?frame.dataset.right:'';
      const description=names[frame.dataset.left]+' '+(100-depth.valueAsNumber)+'%，'+names[frame.dataset.right]+' '+depth.value+'%';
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
    box.classList.remove('is-inside');
    box.querySelector('.layers-close').setAttribute('aria-label','关闭拆解');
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
    const style=document.documentElement.dataset.coverStyle||'geometry';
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
    }else if(style==='bloom'){
      const field=art.querySelector('.fl-field');
      slices=[[...field.querySelectorAll(':scope > path')],[field.lastElementChild],[art.querySelector('.fl-stalk')],[art.querySelector('.fl-bouquet')]];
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
  const names={geometry:'形色',landscape:'山海',bloom:'花信'};
  function lenticular(button,article,controller){
    closeSplit?.();controller?.stop();
    const frame=element('div','pleated-cover');
    const faces=Object.keys(names);
    let start=document.documentElement.dataset.coverStyle==='bloom'?2:0;
    function pair(){
      const left=faces[start],right=faces[(start+1)%3];
      frame.dataset.left=left;frame.dataset.right=right;
      frame.replaceChildren();
      for(const style of [left,right]){
        const layer=element('div','pleat-'+style);
        layer.innerHTML=article.cover;
        const cover=layer.firstElementChild;
        cover.dataset.coverPreview=style;
        const svg=cover.querySelector('svg');
        svg.replaceChildren(svg.querySelector('.cover-'+style));
        frame.append(layer);
      }
      handle.setAttribute('aria-label','左右滑动切换'+names[left]+'和'+names[right]);
      frame.append(handle);
      box.querySelector('.layers-fold').setAttribute('aria-label','显示'+names[left]);
      box.querySelector('.layers-expand').setAttribute('aria-label','显示'+names[right]);
      swap.setAttribute('aria-label','换一组，'+names[right]+'和'+names[faces[(start+2)%3]]);
    }
    const handle=element('input','pleat-drag');
    handle.type='range';handle.min=0;handle.max=100;handle.value=50;
    const swap=element('button','lens-swap');
    swap.type='button';
    swap.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"><path d="M3 9h17l-5-5M21 15H4l5 5"/></svg>';
    swap.onclick=()=>{cancelSpread();start=(start+1)%3;pair();unfold(50);};
    pair();paper.replaceChildren(frame,swap);
    box.classList.add('is-pleated');
    box.setAttribute('aria-label','双面光栅画 · '+article.title);

    depth.setAttribute('aria-label','光栅视角');
    handle.oninput=()=>{cancelSpread();unfold(handle.value);};
    opener=button;
    unfold(50);box.showModal();depth.focus({preventScroll:true});
  }
  // Keep the original skyline and variant. Frame it from the subject's point
  // of view, using only public cover SVG, never article text or external art.
  function vista(source) {
    const scene=Number(source.dataset.landscape), variant=Number(source.dataset.landscapeVariant);
    const setting=variant%4, type=Math.floor(variant/4);
    const ridge=source.querySelector('.scene-far').outerHTML;
    const path=(fill,d,extra='')=>'<path fill="var(--md-'+fill+')" d="'+d+'" '+extra+'/>';
    const rect=(fill,x,y,w,h,r=0)=>'<rect fill="var(--md-'+fill+')" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>';
    const disc=(fill,x,y,r)=>'<circle fill="var(--md-'+fill+')" cx="'+x+'" cy="'+y+'" r="'+r+'"/>';
    const line=(ink,d,w=3)=>'<path d="'+d+'" fill="none" stroke="var(--md-'+ink+')" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+w+'"/>';
    const place=(x,y,s,body)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+body+'</g>';
    const repeat=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
    const sunX=(setting<2?1:-1)*([2,3,6].includes(scene)?60:108+type*9)+400;
    const sunlight=place(sunX,scene===3?144:scene===0?119:105,1,
      '<g class="scene-day">'+disc('tertiary-container',0,0,46)+disc('tertiary',0,0,32)+'</g>'+
      '<g class="scene-night">'+path('tertiary','M5-30A31 31 0 1 0 30 13A32 32 0 0 1 5-30Z')+'</g>');
    const sky=rect('low',0,0,800,440)+
      '<g class="scene-night">'+repeat(19,i=>disc('tertiary',40+(i*137+variant*21)%720,29+(i*41+variant*13)%126,i%3?1.6:2.6))+'</g>'+
      '<g class="scene-day" opacity=".82">'+[0,1,2].map(i=>place([120,350,614][i]+setting*10,[115,71,132][i],.7+i*.18,
        path('container','M-59 0a21 21 0 0 1 27-21 31 31 0 0 1 60 1A26 26 0 0 1 62 0Z'))).join('')+'</g>'+sunlight;
    const distance=place(0,scene===3?121:94,1,ridge);
    const land=path('tonal','M0 278Q142 194 300 251T574 242Q695 182 800 221V440H0Z');
    const near=path('primary','M0 305Q148 214 334 299T622 310Q726 275 800 273V440H0Z');
    const tree=(x,y,s)=>place(x,y,s,path('primary','M-24-46 0-112 24-46H14L34-15H-34L-14-46Z')+line('on-tonal','M0-62V0',4));
    const grove=tree(262,271,.54)+tree(218,285,.85)+tree(573,274,.78)+tree(598,280,.45);
    const water=rect('secondary-container',0,258,800,182)+line('secondary','M90 304h81m-45 32h122m231-47h108m33 22h42m-326 36h57m153 33h80',2)+
      '<g opacity=".7">'+repeat(5,i=>rect('tertiary',sunX-43+i*4+(i%2)*14,270+i*13,82-i*10,3,1.5))+'</g>';
    const boat=place(sunX>400?288+type*11:510-type*10,293,.9,
      path('primary','M-42-1H42L26 16H-28Z')+path('container','M-32-8-1-69V-8Z')+path('tertiary','M6-51 36-8H6Z')+line('on-tonal','M2-71V-5',3));
    const ink='on-tonal', shade='tonal';
    const sill=rect(shade,0,363,800,77)+rect(ink,0,356,800,9);
    const cup=place(542,309,1,line('tertiary','M45 10h10a13 13 0 1 1 0 26H44',7)+path('tertiary','M0 0H51V27Q51 48 31 48H20Q0 48 0 27Z')+rect('container',-12,46,80,6,3));
    const plant=place(196,356,1, path('primary','M0-52Q-58-52-54-108Q-6-105 0-52M-1-44Q2-105 55-89Q49-38-1-44')+line(ink,'M0-22V-89',4)+path('tertiary','M-32-52H32L24 0H-24Z')+rect('tertiary-container',-36,-53,72,10,4));
    const lantern=(x,y,s)=>place(x,y,s,'<g class="scene-night"><circle r="53" fill="var(--md-tertiary)" opacity=".14"/></g>'+line(ink,'M-15-31V-42a15 15 0 0 1 30 0V-31',4)+rect('tertiary',-22,-33,44,64,12)+rect(ink,-26,-36,52,10,4)+rect(ink,-26,26,52,10,4)+rect('tertiary-container',-8,-17,16,34,8));
    const frame=rect(shade,0,0,87,440)+rect(shade,713,0,87,440)+rect(ink,81,0,12,375)+rect(ink,707,0,12,375)+rect(ink,0,0,800,24);
    let view;
    switch(scene){
      case 0: { // Cottage. The two side panes frame a winding path.
        const jamb=155+type*14;
        view=land+grove+near+path(shade,'M352 275Q495 267 389 308T480 383H344Q270 339 378 303T352 275')+
          frame+line(ink,'M'+jamb+' 0V356M'+(800-jamb)+' 0V356M88 66H712',9)+sill+plant+cup;
        break;
      }
      case 1: // Lighthouse lantern room, with the curved balcony below.
        view=water+boat+path(shade,'M0 249 176 193 290 258H0ZM800 282 661 232 606 245 551 282Z')+
          repeat(8,i=>rect(ink,46+100*i,306+Math.round(33*Math.sin(i*Math.PI/7)),8,110))+
          line(ink,'M0 296Q400 384 800 296M0 337Q400 425 800 337',9)+
          path(shade,'M0 360Q400 471 800 360V440H0ZM0 0H800V67Q400-10 0 67Z')+
          line(ink,'M0 360Q400 471 800 360M0 67Q400-10 800 67M131 49 86 382M669 49 714 382',14);
        break;
      case 2: // Apartment above the skyline.
        view=rect(shade,0,267,800,100)+repeat(8,i=>{
          const top=172+(i*71+variant*19)%107;
          return place(24+i*96,top,1,rect(i%2?'tonal':'secondary-container',0,0,83,214)+
            rect(ink,0,-5,83,7)+repeat(12,j=>rect((j*7+i+type)%5<2?'tertiary':'container',12+j%3*22,17+Math.floor(j/3)*28,13,17,2)));
        })+frame+line(ink,'M279 0V356M521 0V356',11)+sill+plant+cup;
        break;
      case 3: { // Tent flaps pulled apart at the ties.
        const gap=157-type*17;
        const left=[338,360,349,367][type], right=800-left;
        view=water+path(shade,'M0 258 245 239 320 258ZM800 258 571 241 532 258Z')+tree(275,253,.48)+tree(244,253,.72)+tree(565,249,.57)+path(shade,'M0 340Q205 309 411 350T800 313V440H0Z')+
          path('tertiary-container','M0 0H400Q'+(315-gap)+' 290 0 365ZM800 0H400Q'+(485+gap)+' 290 800 365Z')+
          path('primary','M0 0H'+left+'Q255 191 81 288L117 440H0ZM800 0H'+right+'Q545 191 719 288L683 440H800Z')+
          line(ink,'M383 0Q255 207 81 288M417 0Q545 207 719 288M0 263 81 288M800 263 719 288',8)+
          path('secondary-container','M0 440V367Q400 445 800 367V440Z')+lantern(type<2?186:615,346,1.13);
        break;
      }
      case 4: // Looking out past a small landing on the island.
        view=water+boat+path(shade,'M0 268 101 199 226 268ZM800 273 669 211 569 273Z')+
          path('primary','M0 287Q202 307 251 440H0ZM800 304Q601 319 562 440H800Z')+
          tree(120,334,1.85)+tree(196,371,1.2)+tree(682,352,2)+
          path('tertiary-container','M349 327H451L552 440H248Z')+
          line('tertiary','M339 340H461M322 358H478M300 383H500M272 414H528',5)+
          line(ink,'M331 322V363M469 322V363M258 361V440M542 361V440',18);
        break;
      case 5: // On the bridge. Both rails follow the same vanishing point.
        view=water+path(shade,'M0 300Q300 184 508 245T800 198V270H0Z')+tree(245,266,.6)+tree(270,265,.39)+tree(563,262,.66)+
          path('tertiary-container','M355 263H445L621 440H179Z')+
          line('tertiary','M339 281H461M320 303H480M291 334H509M250 378H550',5)+
          repeat(4,i=>{const d=[58,88,139,229][i];return line(ink,'M'+(400-d)+' '+(237-d*.21)+'v'+d*1.32+'M'+(400+d)+' '+(237-d*.21)+'v'+d*1.32,5+i*4);})+
          line(ink,'M0 152 344 225M456 225 800 152M0 377 344 256M456 256 800 377',10)+
          lantern(171,159,.9)+lantern(629,159,.9);
        break;
      case 6: // Windmill loft, viewed through an arched opening.
        view=land+grove+near+path(shade,'M392 281 543 440H356ZM394 281 94 440H237ZM406 281 681 440H800Z')+
          path('secondary-container','M0 0H800V440H0ZM147 440V225C147-34 653-34 653 225V440Z','fill-rule="evenodd"')+
          line(ink,'M147 441V225C147-34 653-34 653 225V441',13)+
          place(150,99,1,'<g transform="rotate('+(12+type*12)+')">'+repeat(4,i=>'<g transform="rotate('+i*90+')">'+path('primary','M0-22V-171H33V-51Z')+line(ink,'M0 0V-178',6)+'</g>')+'</g>'+disc('tertiary',0,0,19))+
          rect(shade,0,399,800,41)+rect(ink,0,392,800,10);
        break;
      default: // Courtyard veranda, with hanging lamps and stone steps.
        view=land+grove+path('primary','M0 286Q400 221 800 286V440H0Z')+
          repeat(4,i=>rect('container',377-i*15+(i%2?19:-19),267+Math.pow(i,1.5)*16,48+i*30,10+i*4,12))+
          rect(shade,0,361,800,79)+rect(ink,0,360,800,8)+
          path(ink,'M0 0H800V84L670 46H130L0 84Z')+rect(ink,94,35,26,327)+rect(ink,680,35,26,327)+
          line(ink,'M190 36V110M610 36V110',4)+lantern(190,137,1)+lantern(610,137,1)+plant;
    }
    return sky+distance+view;
  }

  function aperture(geometry, family){
    // Keep parent reflections, nested rotations, and the original negative
    // spaces. Bounds come from the attached SVG, including future variants.
    const reflected=geometry.children.length===1 && geometry.firstElementChild.matches('g');
    const base=reflected?geometry.firstElementChild:geometry;
    const motif=base.querySelector(':scope > g');
    const b=motif.getBBox(), cx=b.x+b.width/2, cy=b.y+b.height/2;
    const scale=Math.min(580/(b.width+20),380/(b.height+20));
    const shape=motif.cloneNode(true);
    shape.removeAttribute('transform');
    for(const part of shape.querySelectorAll('[class]')){
      const role=part.getAttribute('class');
      if(role==='cover-line' || (role==='cover-warm' && part.matches('circle') && Number(part.getAttribute('r'))<36 && family!==3)){part.remove();continue;}
      part.removeAttribute('class');
      if(role.startsWith('cover-band')){
        part.setAttribute('fill','none');part.setAttribute('stroke','white');
        part.setAttribute('stroke-linecap','round');
        part.setAttribute('stroke-width',role==='cover-band'?24:32);
      }else part.setAttribute('fill',role==='cover-base'?'black':'white');
    }
    const mirror=reflected?-1:1;
    const transform='translate(400 220) scale('+scale*mirror+' '+scale+') translate('+(-cx)+' '+(-cy)+')';
    const defs='<defs><mask id="view-aperture" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="440"><g transform="'+transform+'">'+shape.outerHTML+'</g></mask></defs>';
    // Receding cut paper, with a different vanishing point for each motif.
    const plane=(color,s,dx,dy)=>'<g transform="translate('+(400*(1-s)+dx)+' '+(220*(1-s)+dy)+') scale('+s+')"><rect width="800" height="440" fill="var(--md-'+color+')" mask="url(#view-aperture)"/></g>';
    const dx=(family%2?1:-1)*mirror, dy=family%3-1;
    const disc=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="var(--md-'+color+')"/>';
    return defs+disc(400,220,630,'low')+disc(52,492,246,'secondary-container')+disc(762,-66,205,'tertiary-container')+
      plane('tonal',1.48,-dx*34,14)+plane('primary',1.12,0,0)+plane('secondary-container',1,dx*4,dy*5)+
      '<g mask="url(#view-aperture)">'+disc(400-dx*140,228,153,'secondary')+
      '<path fill="var(--md-tertiary-container)" d="M0 361 800 93V440H0Z"/>'+
      '<path fill="var(--md-tertiary)" d="M0 403 800 173V440H0Z"/>'+
      plane('tonal',.76,dx*24,dy*24)+plane('primary',.60,dx*42,dy*28)+
      plane('container',.44,dx*51,dy*30)+disc(400+dx*51,220+dy*30,22,'tertiary')+'</g>';
  }

  // A visitor at stem height looks up through the same botanical species.
  function canopy(source){
    const head=source.querySelector('.fl-head').outerHTML;
    const petal=(x,y,a,k)=>'<g transform="translate('+x+' '+y+') rotate('+a+') scale('+k+')">'+head+'</g>';
    return '<path class="fl-fade" d="M0 440V93Q155 94 351 440Q551 235 800 206V440Z"/>'+
      '<circle class="fl-sun scene-day" cx="449" cy="138" r="59"/><path class="fl-sun scene-night" d="M474 73a63 63 0 1 0 36 108 68 68 0 0 1-36-108Z"/>'+
      '<path class="fl-stem" style="stroke-width:13" d="M160 111Q301 362 249 448M687 162Q572 293 610 468M472 447Q321 426 340 285"/>'+
      '<path class="fl-leaf" d="M296 477Q-14 427 4 233Q263 236 296 477M603 421Q688 253 822 280L812 441Z"/>'+
      petal(139,81,-30,2.4)+petal(706,168,22,1.84)+petal(346,352,-12,1.22)+
      '<path class="fl-petal" d="M511 264Q430 244 466 217Q486 206 511 264Q515 196 546 204Q573 225 511 264Q554 256 545 276Q531 301 511 264Q502 303 480 286Q463 269 511 264Z"/>';
  }
  function enter(button,article,controller){
    closeSplit?.();controller?.stop();
    const style=document.documentElement.dataset.coverStyle||'geometry',landscape=style==='landscape';
    box.classList.add('is-inside');
    box.querySelector('.layers-close').setAttribute('aria-label','退出画中视角');
    box.setAttribute('aria-label','走进画里 · '+article.title);
    const scene=element('button','inside-view');
    scene.type='button';
    scene.innerHTML=article.cover;
    const cover=scene.firstElementChild, svg=cover.querySelector('svg');
    const picture=svg.cloneNode(false);
    picture.setAttribute('viewBox','0 0 800 440');
    picture.setAttribute('preserveAspectRatio','xMidYMid meet');
    cover.append(picture);
    scene.insertAdjacentHTML('beforeend','<span aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h15l-4-4m5 10H5l4 4"/></svg></span>');
    paper.replaceChildren(scene);
    opener=button;
    box.showModal();
    const group=svg.querySelector('.cover-'+style);
    picture.innerHTML=style==='bloom'?canopy(group):landscape?vista(group):aperture(group,article.motif);
    const center=group.querySelector(style==='bloom'?'.fl-bouquet':landscape?'.scene-subject':':scope > g').getBoundingClientRect();
    const rect=svg.getBoundingClientRect();
    svg.style.transformOrigin=(center.left+center.width/2-rect.left)+'px '+(center.top+center.height/2-rect.top)+'px';
    let inPicture=false;
    function change(){
      inPicture=!inPicture;
      scene.setAttribute('aria-label',inPicture?'回看封面':'走进画里');
      scene.classList.toggle('in-picture',inPicture);
    }
    scene.addEventListener('click',change);
    change();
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
      const portal=element('button','gallery-portal');
      portal.type='button';
      portal.setAttribute('aria-haspopup','dialog');
      portal.setAttribute('aria-label','走进画里 · '+article.title);
      portal.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M5 8V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2v-3M2 12h11m-4-4 4 4-4 4M18 21h3"/></svg>';
      portal.addEventListener('click',e=>{e.stopPropagation();enter(portal,article,controller);});
      strip.append(portal);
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
  document.addEventListener('soyo-appearance-change',event=>{if(event.detail?.reason!=='preview')controllers.forEach(c=>c.refresh());});
  reduced.addEventListener?.('change',()=>controllers.forEach(c=>c.refresh()));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)controllers.forEach(c=>c.stop());});
  window.addEventListener('pagehide',()=>{dismiss();controllers.forEach(c=>c.stop());});
  gallery.querySelector('.gallery-tools').hidden = false;
  stage.setAttribute('aria-label', '展品区：左右方向键切换展厅');
  render(false);
})();
