// Loaded only on an explicit request to expand the player's artwork.
// All coordinates are in the local illustration, independent of screen density.
const place=(x,y,s,body)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const path=(paint,d,attrs='')=>`<path fill="${paint}" d="${d}" ${attrs}/>`;
const circle=(x,y,r,paint)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${paint}"/>`;
const beat=(name,body)=>`<g data-beat="${name}">${body}</g>`;
const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const p='var(--md-primary)',t='var(--md-tonal)',s='var(--md-secondary)',b='var(--md-secondary-container)',
  a='var(--md-tertiary)',c='var(--md-container)',w='var(--listen-warm)',ridge='var(--listen-ridge)',pine='var(--listen-pine)';

function sky(x,y,r,width) {
  const stars=repeat(27,i=>{
    const sx=width*((i*73+37)%137)/137, sy=26+(i*43)%206;
    return Math.hypot(sx-x,sy-y)>r+10?circle(sx,sy,1.4+i%3*.64,w):'';
  });
  return `<defs><linearGradient id="ls-sky" x2="0" y2="1">
    <stop stop-color="${b}"/><stop offset=".72" stop-color="${c}"/><stop offset="1" stop-color="var(--md-tertiary-container)"/>
    </linearGradient></defs><rect width="100%" height="550" fill="url(#ls-sky)"/>
    <g class="listen-night">${beat('stars',stars)}</g>`+
    place(x,y,r/65,beat('sun',`<g class="listen-day">${circle(0,0,65,w)}</g>
    <g class="listen-night">${path(w,'M19-62A65 65 0 1 0 62 19A57 57 0 0 1 19-62Z')}</g>`));
}

function lake(width,narrow){
  const x=width*(narrow ? .71 : .65), unit=Math.min(width/(narrow?620:1260),1);
  const peak=(cx,y,scale)=>place(cx,y,scale,
    path(ridge,'M-525 390 0 0 506 390Z')+path(b,'M-90 67 0 0 101 78 40 53 15 65-24 41Z'));
  const tree=path(pine,'M-4 0V-27H-40L-22-59H-33L-13-96H-23L0-142 23-96H13L33-59H22L40-27H4V0Z');
  const home=path('var(--listen-house)','M-88 0V-79H88V0Z M44-105v-38h17v38Z')+
    path(p,'M-110-78 0-151 110-78Z')+path(t,'M-14 0v-39a14 14 0 0 1 28 0V0Z')+
    path(c,'M-67-58h29v32h-29ZM38-58h29v32H38Z')+
    '<g class="listen-night">'+beat('stars',path(a,'M-67-58h29v32h-29ZM38-58h29v32H38Z'))+'</g>'+
    path(pine,'M-54-58h3v32h-3ZM51-58h3v32h-3ZM-67-44h29v3h-29ZM38-44h29v3H38Z');
  const cabin=width*(narrow ? .31 : .34);
  const lights=repeat(12,i=>circle(width*(.73+.021*i),492-28*i/12+Math.sin(i*1.3)*4,2+i%3,w));
  const shimmer=repeat(12,i=>`<rect x="${-(64-i*3)+Math.sin(i*4)*19}" y="${i*12}" width="${[120,82,134,77,96,52,78,42,65,39,53,22][i]}" height="${7-i*.32}" rx="4" fill="${w}"/>`);
  const waves=repeat(20,i=>`<rect x="${width*(i%3 ? .04+(i*23%43)/100 : .85+(i*3%14)/100)}" y="${562+i*19%324}" width="${15+(i%4)*11}" height="3" rx="2"/>`);
  return sky(x,narrow?235:202,narrow?42:65,width)+
    path(b,`M0 386L${width*.22} 249 ${width*.48} 418 ${width*.83} 248 ${width} 331V551H0Z`)+
    peak(width*.18,181,1)+peak(width*.47,330,.62)+peak(width*.94,249,.83)+
    path(t,`M0 309Q${width*.2} 337 ${width*.44} 466T${width} 322V550H0Z`)+
    path(pine,`M0 495Q${width*.35} 560 ${width*.68} 499T${width} 438V550H0Z`)+
    `<g class="listen-night">${beat('lamps',lights)}</g>
    <defs><linearGradient id="ls-water" x2=".18" y2="1"><stop stop-color="${b}"/><stop offset="1" stop-color="${t}"/></linearGradient></defs>
    <rect y="513" width="100%" height="400" fill="url(#ls-water)"/>`+
    place(x,528,narrow ? .74 : 1,beat('water',shimmer))+
    place(cabin,506,unit,home+place(-158,8,1.14,tree)+place(-217,11,.84,tree)+place(132,6,.75,tree))+
    path(pine,`M0 488Q${cabin*.5} 500 ${cabin} 505Q${cabin*1.51} 502 ${cabin*1.73} 540H0Z`)+
    `<g fill="${s}" opacity=".69">${beat('ripple',waves)}</g>`+
    path(t,`M${width} 605Q${width*.86} 660 ${width*.65} 787L${width} 815Z`)+
    path(pine,`M0 632Q${width*.28} 881 ${width*.54} 844Q${width*.77} 835 ${width} 719V900H0Z`)+
    place(width*.935,736,unit*1.32,tree)+place(width*.83,769,unit*.88,tree)+place(width*.062,712,unit*1.04,tree);
}

function meadow(width,narrow,flower) {
  const stem=(x,y,k,lean,ink,i)=>{
    const stalk=path(p,'M-4 42H4V1040H-4Z')+
      path(p,'M0 275Q-15 159-126 163Q-112 264 0 275Z')+
      path('var(--listen-leaf)','M0 198Q15 93 101 95Q101 176 0 198Z');
    const scale=k*Math.min(1,width/(narrow?480:1360));
    const offset=330*scale*Math.sin(lean*Math.PI/180);
    return place(width*x-offset,y,scale,`<g transform="rotate(${lean} 0 330)">
      <g data-beat="reed" data-sway="${i%2?-3.6:3}" style="transform-origin:0 330px;color:${ink};--seed:${ink===w?p:w}">
        ${stalk}${place(0,0,3.26,beat('petals',flower))}
      </g></g>`);
  };
  const group=narrow ?
    [[.159,369,.51,-6,s],[.812,419,.61,5,w],[.49,299,.81,0,p],[.205,578,.59,6,w],[.68,578,.51,-6,s]] :
    [[.14,396,.88,-8,s],[.85,312,.95,9,p],[.34,287,1.18,0,p],[.67,380,.92,-8,s],[.48,444,.84,6,w],
     [.076,612,.69,6,p],[.924,583,.71,-4,w],[.23,576,.55,5,w],[.77,550,.61,0,p]];
  const hill=(height,fill,slope)=>path(fill,`M0 ${height}Q${width*.23} ${height-slope} ${width*.5} ${height}T${width} ${height}V900H0Z`);
  const leaves=repeat(narrow?9:20,i=>{
    const x=i*width/(narrow?8:19);
    return place(x,710+60*Math.cos(i*1.7),.65+.15*(i%4),`<g transform="rotate(${i%2?-24:24})">`+
      path(i%3?pine:t,'M0 0Q-66-89 0-190Q64-80 0 0Z')+'</g>');
  });
  return sky(width*(narrow ? .76 : .59),narrow?193:177,narrow?30:45,width)+
    hill(420,b,148)+hill(485,t,-105)+hill(603,ridge,147)+leaves+
    group.map((args,i)=>stem(...args,i)).join('')+hill(708,t,-122)+hill(757,pine,156);
}

function forms(width,narrow) {
  const tile=(i,j,body)=>place(182*i,182*j,1,body);
  const sector=(fill,turn)=>path(fill,'M-86 86V-86A172 172 0 0 1 86 86Z',`transform="rotate(${turn})"`);
  const fan=(fill,alt,turn)=>`<g transform="rotate(${turn})">`+
    sector(fill,0)+path(alt,'M-86 86V-21A107 107 0 0 1 21 86Z')+'</g>';
  const reed=repeat(7,i=>`<rect data-beat="pulse" data-band="${i}" x="${i*24-80}" y="${-30-i%3*9}" width="16" height="${60+i%3*18}" rx="8" fill="${[s,p,a][i%3]}"/>`);
  const disk=beat('sun',circle(0,0,80,p)+circle(0,0,42,t)+circle(0,0,15,a));
  const petals=repeat(4,i=>path([s,w,s,w][i],'M0-4Q-12-82-82-82Q-82-12-4 0Z',`transform="rotate(${i*90})"`));
  const pair=path(p,'M-86 0A86 86 0 0 1 86 0Z')+path(s,'M-86 8H86A86 76 0 0 1-86 8Z');
  const capsule=repeat(3,i=>`<rect x="-86" y="${-86+i*60}" width="172" height="52" rx="26" fill="${[s,p,w][i]}"/>`);
  const poster=narrow ?
    tile(-1,-1,fan(s,b,0))+tile(0,-1,disk)+tile(1,-1,sector(w,-90))+
    tile(-1,0,pair)+tile(0,0,reed)+tile(1,0,petals)+
    tile(-1,1,sector(w,90))+tile(0,1,beat('arc',petals))+tile(1,1,fan(p,t,180)) :
    tile(-2,-1,sector(s,-90))+tile(-1,-1,petals)+tile(0,-1,fan(w,a,0))+tile(1,-1,disk)+tile(2,-1,sector(s,0))+
    tile(-2,0,capsule)+tile(-1,0,fan(p,t,180))+tile(0,0,reed)+tile(1,0,beat('arc',petals))+tile(2,0,pair)+
    tile(-2,1,fan(w,a,90))+tile(-1,1,pair)+tile(0,1,beat('sun',circle(0,0,79,s)))+tile(1,1,capsule)+tile(2,1,sector(p,180));
  return circle(0,45,width*.24,t)+circle(width,867,width*.29,b)+
    place(width/2,narrow?382:383,narrow?Math.min(.97,width/608):Math.min(1.06,width/1060),poster);
}

export function open(slot, visual){
  if(document.querySelector('.listening-scene'))return;
  const flower=slot.querySelector('.decor-bloom [data-beat=petals]').innerHTML;
  const dialog=document.createElement('dialog');
  const styles=[
    ['geometry','形色',path('currentColor','M-24-2A22 22 0 0 1-2-24V-2ZM2 2H24A22 22 0 0 1 2 24ZM-24 2H-2V24H-24Z')+circle(13,-13,11,'currentColor')],
    ['landscape','山海',path('currentColor','M-29 18-10-15 4 7 13-5 29 18Z')+circle(14,-17,6,'currentColor')],
    ['bloom','花信',flower]
  ];
  dialog.className='listening-scene';
  dialog.setAttribute('aria-label','听景');
  dialog.innerHTML=`<svg class="listening-art" aria-hidden="true" focusable="false"></svg>
    <div class="listening-modes" role="group" aria-label="听景画面">
    ${styles.map(([name,label,icon])=>`<button type="button" data-view="${name}" aria-label="${label}"><svg viewBox="-32 -32 64 64" aria-hidden="true">${icon}</svg></button>`).join('')}
    </div>
    <button class="listening-close" aria-label="关闭听景" type="button" autofocus><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    <div class="listening-dock"></div>`;
  const art=dialog.querySelector('.listening-art'),dock=dialog.querySelector('.listening-dock');
  const choices=[...dialog.querySelectorAll('[data-view]')];
  const start=document.documentElement.dataset.coverStyle;
  let view=styles.some(([name])=>name===start)?start:'geometry',previous='';
  function render(){
    if(!dialog.open || !art.clientHeight)return;
    const width=Math.round(900*art.clientWidth/art.clientHeight);
    if(previous===view+width)return;
    previous=view+width;
    const narrow=width<825;
    art.setAttribute('viewBox','0 0 '+width+' 900');
    dialog.dataset.view=view;
    for(const btn of choices)btn.setAttribute('aria-pressed',String(btn.dataset.view===view));
    art.innerHTML=view==='landscape'?lake(width,narrow):view==='bloom'?meadow(width,narrow,flower):forms(width,narrow);
    visual.setStage(art);
  }
  for(const btn of choices)btn.addEventListener('click',()=>{view=btn.dataset.view;render();});
  const close=()=>dialog.close();
  // Let the modal own Escape and keyboard input even with the mobile sidebar open.
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.querySelector('.listening-close').addEventListener('click',close);
  // Move the original controls only. Detaching the audio element would pause it.
  const controls=[...slot.querySelectorAll('.music-track-title,.music-controls,.music-status')];
  const saved=controls.map(node=>[node,document.createComment('music')]);
  const observer=new ResizeObserver(render);
  function restore(){
    observer.disconnect();
    window.removeEventListener('pagehide',close);
    visual.setStage(null);
    for(const [node,mark] of saved)mark.replaceWith(node);
    slot.style.removeProperty('min-height');
    dialog.remove();
    slot.querySelector('.music-visual').focus({preventScroll:true});
  }
  dialog.addEventListener('close',restore,{once:true});
  document.body.appendChild(dialog);
  try { dialog.showModal(); } catch(error) {dialog.remove();throw error;}
  slot.style.minHeight=slot.offsetHeight+'px';
  for(const [node,mark] of saved){node.replaceWith(mark);dock.append(node);}
  window.addEventListener('pagehide',close);
  observer.observe(art);
  render();
}
