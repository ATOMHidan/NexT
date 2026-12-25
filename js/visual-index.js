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
    drawing?.refresh();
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
  const preferred = ()=>document.documentElement.dataset.coverStyle || 'geometry';
  function setupSketch(){
    const drawer=index.querySelector('.index-draw');
    const canvas=drawer?.querySelector('canvas');
    if(!canvas?.getContext || !window.PointerEvent)return;
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    drawer.hidden=false;
    const matches=drawer.querySelector('.draw-matches');
    const undo=drawer.querySelector('[data-undo]'),erase=drawer.querySelector('[data-erase]');
    const paths=[];
    let drag=null, library, pending, templates;
    const points=e=>{
      const b=canvas.getBoundingClientRect();
      return [(e.clientX-b.x)*640/b.width,(e.clientY-b.y)*400/b.height];
    };
    function line(a,b){
      ctx.lineWidth=7;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
    }
    // Normalize each stroke set as one silhouette. Sample by distance so
    // pen speed, stroke order, scale and direction don't determine the result.
    function shape(strokes){
      let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
      for(const path of strokes)for(const [x,y] of path){
        left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
      }
      const size=Math.max(right-left,bottom-top,1);
      const cells=new Set();
      for(const path of strokes){
        for(let i=0;i<path.length;i++){
          const [x,y]=path[i],[u,v]=path[i+1]||path[i];
          const n=Math.max(1,Math.ceil(32*Math.hypot(x-u,y-v)/size));
          for(let j=0;j<n;j++){
            const a=Math.round(15+30*(x+(u-x)*j/n-(left+right)/2)/size);
            const b=Math.round(15+30*(y+(v-y)*j/n-(top+bottom)/2)/size);
            cells.add(b*32+a);
          }
        }
      }
      return field(cells);
    }
    function field(cells){
      // One distance field per family or sketch, independent of post count.
      const dist=new Float32Array(1024).fill(32);
      for(const p of cells)dist[p]=0;
      for(const dir of [1,-1])for(let k=0;k<1024;k++){
        const p=dir===1?k:1023-k;
        const edge=dir===1?0:31, near=p-dir*32;
        if(p%32!==edge)dist[p]=Math.min(dist[p],1+dist[p-dir]);
        if(near>=0 && near<1024){
          dist[p]=Math.min(dist[p],1+dist[near]);
          if(p%32!==edge)dist[p]=Math.min(dist[p],1.414+dist[near-dir]);
          if(p%32!==31-edge)dist[p]=Math.min(dist[p],1.414+dist[near+dir]);
        }
      }
      return {cells,dist};
    }
    function distance(a,b){
      let sum=0;
      for(const p of a.cells)sum+=b.dist[p];
      return sum/(a.cells.size ?? a.cells.length);
    }
    // Sparse outlines of the cover subjects, in the same order as the
    // build-time motif tables. Alternate views handle common abbreviated marks.
    function outlines(){
      const ring=(n=0,inner=1)=>Array.from({length:97},(_,i)=>{
        const t=i*Math.PI/48,r=50*(1-(1-inner)*(1-Math.cos(n*t))*.5);
        return [50+r*Math.cos(t),50+r*Math.sin(t)];
      });
      const circle=ring(),petal=(n)=>ring(n,.46),mount=[[0,80],[50,10],[100,80]];
      const house=[[0,42],[50,0],[100,42],[93,42],[93,92],[8,92],[8,42],[100,42]];
      const leaf=[[52,100],[18,75],[12,20],[43,42],[52,100],[66,36],[95,10],[87,78],[52,100]];
      const tulip=[[20,0],[35,30],[50,0],[65,30],[80,0],[78,51],[50,71],[22,51],[20,0]];
      const arch=[[0,100],[0,50],[12,14],[50,0],[88,14],[100,50],[100,100]];
      const stem=[[50,70],[50,105]];
      const wind=[[[10,10],[90,90]],[[10,90],[90,10]]];
      const box=[[0,0],[100,0],[100,100],[0,100],[0,0]];
      const templates={
        geometry:[[[arch]],[[circle,[[0,78],[100,22]]],[circle]],[[[[0,80],[70,0]],[[30,100],[100,20]]]],[[petal(5)],[petal(6)]],
          [[[[0,100],[0,0],[38,9],[72,30],[96,73],[100,100],[0,100]]]],[[[[0,100],[0,60],[35,60],[35,30],[70,30],[70,0],[100,0]]]],
          [[[[0,50],[50,0],[100,50],[50,100],[0,50]]]],[[circle],[circle,circle.map(([x,y])=>[x*.5+25,y*.5+25])]],[[box,[[0,34],[100,34]]],[box]],
          [[arch,[[0,100],[100,100]]]],[[[[0,90],[0,20],[20,0],[47,18],[50,82],[76,100],[100,83],[100,10]]]],
          [[circle]],[[box],[arch]],[[box,[[0,50],[100,50]],[[50,0],[50,100]]]],[[mount,[[0,80],[100,80]]] ],[[leaf]]],
        landscape:[[[mount],[[[0,100],[50,5],[100,100]]],[house],[[[0,80],[30,20],[47,55],[70,0],[100,80]]]],
          [[[[26,100],[40,13],[60,13],[74,100]],[[25,14],[50,0],[75,14],[25,14]]]],
          [[[[0,96],[0,30],[31,30],[31,75],[43,75],[43,0],[68,0],[68,50],[97,50],[97,96]]]],
          [[mount,[[0,80],[100,80]]],[[[15,100],[50,0],[85,100],[15,100]],[[50,0],[50,100]]]],
          [[[[0,74],[21,53],[50,42],[78,51],[100,74],[0,74]]],[circle]],
          [[arch,[[0,80],[100,80]]],[[[0,65],[18,41],[50,30],[82,41],[100,65]],[[0,65],[100,65]]]],
          [wind,[...wind,[[50,50],[50,120]]],[[[0,50],[100,50]],[[50,0],[50,100]]]],
          [[house,[[38,92],[38,59],[62,59],[62,92]]],[arch]]],
        bloom:[[[petal(7)],[circle]],[[[[50,100],[0,36],[13,13],[39,0],[50,33],[61,0],[87,13],[100,36],[50,100]]]],
          [[[[0,30],[30,40],[50,0],[70,40],[100,30],[76,65],[50,70],[24,65],[0,30]]]],
          [[tulip],[tulip,stem]],[[arch,stem],[leaf,stem]],[[petal(12)],[petal(8)]],[[petal(3)],[leaf]],[[petal(5)],[petal(5),stem]]]
      };
      for(const set of Object.values(templates))for(let i=0;i<set.length;i++)set[i]=set[i].map(shape);
      return templates;
    }
    function refresh(){
      if(!drawer.open)return;
      ctx.clearRect(0,0,640,400);ctx.strokeStyle=getComputedStyle(index).getPropertyValue('--md-primary').trim();
      for(const path of paths)path.forEach((p,i)=>line(path[i-1]||p,p));
      undo.disabled=erase.disabled=!paths.length;
      matches.textContent=paths.length?'':'画出封面的轮廓，试试'+({geometry:'圆环或阶梯',landscape:'山峰或风车',bloom:'花朵或双叶'})[face]+'。草图仅在本页匹配。';
      if(!paths.length)return;
      templates??=outlines();
      const sketch=shape(paths);
      const scores=templates[face].map(list=>Math.min(...list.map(p=>distance(p,sketch)+distance(sketch,p))));
      // Give shorthand marks (e.g. a windmill cross) precedence, then use
      // actual outlines to rank different compositions within the same family.
      function rank(row){
        const cells=library?.contours[row.getAttribute('href')]?.[face];
        let score=scores[row.dataset[face]];
        if(cells?.length){
          const d=distance({cells},sketch);
          score=Math.min(score,d*2.4+2.8)+.12*d;
        }
        return {row,score};
      }
      const results=rows.filter(row=>!row.hidden).map(rank).sort((a,b)=>a.score-b.score).slice(0,3);
      if(!results.length){matches.textContent='试试清除筛选';return;}
      if(!library&&!pending){
        pending=fetch(drawer.dataset.plates).then(r=>r.json()).then(data=>{if(data.plates&&data.contours){library=data;refresh();}}).catch(()=>{pending=null;});
      }
      for(const {row} of results){
        const link=document.createElement('a');
        link.href=row.href;
        const art=library?.plates[row.getAttribute('href')];
        if(art){
          link.innerHTML=art;
          const cover=link.firstElementChild;
          cover.dataset.coverPreview=face;
          const svg=cover.querySelector('svg');
          svg.replaceChildren(svg.querySelector('.cover-'+face));
        }else{
          const stamp=stamps.find(b=>b.parentNode.dataset.sheet===face&&b.dataset.stamp===row.dataset[face]);
          link.append(stamp.querySelector('.article-cover').cloneNode(true));
        }
        link.append(row.querySelector('.index-copy').firstChild.textContent);
        matches.append(link);
      }
    }
    // Prevent a long press from interrupting a stroke.
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag||paths.length>=40)return;
      canvas.setPointerCapture(e.pointerId);
      const p=points(e);
      drag={id:e.pointerId,path:[p]};line(p,p);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id||drag.path.length>=700)return;
      const p=points(e);line(drag.path.at(-1),p);drag.path.push(p);
    });
    canvas.addEventListener('pointerup',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      drag.path.push(points(e));
      paths.push(drag.path);drag=null;refresh();
    });
    canvas.addEventListener('lostpointercapture',()=>{if(drag){drag=null;refresh();}});
    undo.onclick=()=>{paths.pop();refresh();};
    erase.onclick=()=>{paths.length=0;refresh();};
    document.addEventListener('soyo-appearance-change',()=>{if(drawer.open)refresh();});
    drawer.addEventListener('toggle',()=>{if(drawer.open)refresh();});
    return {refresh};
  }
  const drawing=setupSketch();
  let last = preferred();
  switchTo(last);
  tools.hidden = false;
  document.addEventListener('soyo-appearance-change',()=>{
    if (preferred() !== last) { last = preferred(); switchTo(last); }
  });
})();
