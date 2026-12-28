// An engraved route through the actual chapter order. The departure stays
// fixed while the lens and marker move to the focused destination.
(() => {
  const panel = document.getElementById('site-index');
  if (!panel) return;
  const controls = panel.querySelectorAll('.index-nav,.index-bar,.index-foot');
  const canvas = panel.querySelector('.nav-fx-canvas');
  const map = panel.querySelector('.index-map');
  const art = map.querySelector('.index-art');
  const caption = map.querySelector('.index-caption');
  const ctx = canvas.getContext('2d');
  const dests = [...panel.querySelectorAll('.index-dest')];
  const tau = Math.PI * 2;
  const view = { chapter: 0 };
  let enabled = false, open = false, origin = 0, target = 0;
  let turn, travel, size, radius;
  const indexOf = chapter => Math.max(0,dests.findIndex(link=>link.dataset.dest===chapter));
  const mix = (a,b,t) => a+(b-a)*t;

  // Read actual artwork on open so catalog changes and current selections
  // appear here too. Keep only the source, without page IDs or motion styles.
  const previews = new Map();
  function syncArt() {
    const sheet = document.querySelector('.stamp-tab[aria-selected=true]')?.dataset.pos || 0;
    const sources = {
      portrait: document.querySelector('.cutout'),
      work: document.querySelector('.work-entry[data-active=true] .plate-art img') || document.querySelector('.plate-art img'),
      notebook: document.querySelectorAll('.stamp-fallback-mark img')[sheet],
      certificates: document.querySelector('.cert-card[data-active=true] .cert-img'),
      contact: document.querySelector('.contact-trace'),
    };
    for (const {dataset:{dest}} of dests) {
      const source = sources[dest];
      const previous = previews.get(dest);
      if (previous?.source === source) continue;
      previous?.el.remove();
      if (!source) {
        previews.delete(dest);
        continue;
      }
      const el = source instanceof HTMLImageElement ? new Image() : source.cloneNode(true);
      if (el instanceof HTMLImageElement) {
        el.alt = '';
        el.decoding = 'async';
      }
      el.removeAttribute('class');
      el.removeAttribute('style');
      el.removeAttribute('height');
      el.dataset.art = dest;
      art.append(el);
      previews.set(dest, { source, el });
    }
    showArt();
  }

  function showArt() {
    const chapter = dests[target].dataset.dest;
    for (const [name, {el,source}] of previews) {
      const selected = name === chapter;
      if (selected && el instanceof HTMLImageElement && el.src !== source.src) el.src = source.src;
      el.toggleAttribute('data-show', selected);
    }
    caption.textContent = dests[target].getAttribute('aria-label');
  }

  const angle = i => Math.PI*(-.91+i*.205);
  function point(i) {
    const a = angle(i);
    return [size/2+Math.cos(a)*radius*.82,size/2+Math.sin(a)*radius*.82];
  }

  function resizeCanvas() {
    if (!open) return;
    const width = map.clientWidth;
    const pixels = Math.round(width*Math.min(2,devicePixelRatio));
    if (!width) return;
    if (width!==size || canvas.width!==pixels || canvas.height!==pixels) {
      size = width;
      radius = size*.48;
      if (canvas.width!==pixels) canvas.width = pixels;
      if (canvas.height!==pixels) canvas.height = pixels;
      ctx?.setTransform(pixels/size,0,0,pixels/size,0,0);
    }
    draw();
  }
  const resize = new ResizeObserver(resizeCanvas);

  // Portrait ellipse, catalog frame, KL hoops, plinth and closing orbit.
  // Keep the correspondence between vertices as the shape changes.
  const poses = [
    [1,.34,-.384,1], [.87,.56,0,.17], [.83,.78,.48,1],
    [.98,.29,0,1], [.93,.43,-.384,1],
  ];
  // Interpolate cached vertices. All five contours have the same winding.
  const forms = poses.map(([rx,ry,tilt,power],k) => Array.from({length:5},(_,layer) => {
    const rotation = tilt+(k===2 ? (layer-2)*.53 : (layer-2)*.042);
    const scale = .79+layer*.067;
    const c = Math.cos(rotation)*scale, s = Math.sin(rotation)*scale;
    return Array.from({length:112},(_,i) => {
      const a = i/112*tau;
      const u = i%56===28 ? 0 : Math.cos(a), v = i%56 ? Math.sin(a) : 0;
      const x = Math.sign(u)*Math.abs(u)**power*rx;
      const y = Math.sign(v)*Math.abs(v)**power*ry;
      return [x*c-y*s,x*s+y*c];
    });
  }));

  function draw() {
    if (!ctx || !size) return;
    ctx.clearRect(0,0,size,size);
    const x = size/2, y = x;
    const compact = size < 330;
    const n = Math.floor(view.chapter);
    const m = Math.min(n+1,poses.length-1);
    const q = view.chapter-n;

    ctx.lineWidth = 1;
    ctx.strokeStyle = '#293b6e';
    ctx.beginPath();
    ctx.arc(x,y,radius*1.03,0,tau);
    ctx.stroke();

    for (let j=0;j<2;j++) {
      ctx.strokeStyle = j ? '#6d8ce1' : '#324273';
      ctx.beginPath();
      for (let i=0;i<108;i++) {
        if ((i%9===0)!==Boolean(j)) continue;
        const a = i/108*tau;
        const u = Math.cos(a), v = Math.sin(a);
        ctx.moveTo(x+u*radius*.989,y+v*radius*.989);
        ctx.lineTo(x+u*radius*(j ? .918 : .963),y+v*radius*(j ? .918 : .963));
      }
      ctx.stroke();
    }

    for (let layer=0;layer<5;layer++) {
      ctx.strokeStyle = layer===4 ? '#7398ff' : '#394f91';
      ctx.lineWidth = layer===4 ? 1.35 : 1;
      ctx.beginPath();
      for (let i=0;i<112;i++) {
        const b = forms[n][layer][i], c = forms[m][layer][i];
        const px = x+mix(b[0],c[0],q)*radius*.74;
        const py = y+mix(b[1],c[1],q)*radius*.74;
        if (i) ctx.lineTo(px,py);
        else ctx.moveTo(px,py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    const start = angle(origin), end = angle(view.chapter);
    ctx.strokeStyle = '#4965a7';
    ctx.beginPath();
    ctx.arc(x,y,radius*.82,angle(0),angle(dests.length-1));
    ctx.stroke();
    ctx.strokeStyle = '#ffd564';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.arc(x,y,radius*.82,start,end,end<start);
    ctx.stroke();

    for (const [i] of dests.entries()) {
      const [px,py] = point(i);
      ctx.fillStyle = '#0a0e19';
      ctx.strokeStyle = i===origin ? '#ffd564' : '#7486b3';
      ctx.lineWidth = i===origin ? 1.8 : 1;
      ctx.beginPath();
      ctx.arc(px,py,i===origin ? (compact ? 5 : 7) : (compact ? 2.4 : 3.4),0,tau);
      ctx.fill();
      ctx.stroke();
      if (!compact) {
        ctx.fillStyle = i===origin ? '#ffd564' : '#a7b9df';
        ctx.font = '500 12px "JetBrains Mono", monospace';
        ctx.textAlign = i<3 ? 'right' : 'left';
        ctx.fillText(String(i+1).padStart(2,'0'),px+(i<3 ? -14 : 14),py-10);
      }
    }
    const [px,py] = point(view.chapter);
    ctx.fillStyle = '#ffd564';
    ctx.beginPath();
    ctx.arc(px,py,compact ? 2.8 : 4,0,tau);
    ctx.fill();

  }

  function setChapter(chapter) {
    const next = indexOf(chapter);
    if (!open || next===target) return;
    target = next;
    showArt();
    travel?.kill();
    if (!enabled || !window.gsap) {
      view.chapter = target;
      draw();
      return;
    }
    travel = gsap.to(view,{chapter:target,duration:.44,ease:'power2.out',onUpdate:draw});
  }

  function clear() {
    for (const el of [panel,map,...controls]) {
      el.style.removeProperty('transform');
      el.style.removeProperty('transform-origin');
      el.style.removeProperty('opacity');
      el.style.removeProperty('clip-path');
    }
  }

  function flight(el,chapter) {
    const rect = map.getBoundingClientRect();
    const [x,y] = point(chapter);
    const r = el?.getBoundingClientRect();
    const visible = r && r.width && r.bottom > 0 && r.top < innerHeight;
    const cx = visible ? Math.max(28,Math.min(innerWidth-28,r.left+r.width*.5)) : x+rect.left;
    const cy = visible ? Math.max(38,Math.min(innerHeight-38,r.top+r.height*.42)) : y+rect.top;
    return {cx,cy,dx:cx-x-rect.left,dy:cy-y-rect.top};
  }

  window.PortfolioNavFX = {
    setChapter,
    syncMotion(next) {
      enabled = Boolean(next);
      if (enabled) return;
      turn?.progress(1);
      travel?.kill();
      clear();
      view.chapter = target;
      if (open) draw();
    },
    open(chapter,onReady,source) {
      turn?.kill();
      travel?.kill();
      clear();
      open = true;
      origin = target = view.chapter = indexOf(chapter);
      syncArt();
      resize.observe(map);
      resizeCanvas();
      if (!enabled || !window.gsap) { onReady?.(); return; }

      const {cx,cy,dx,dy} = flight(source,origin);
      turn = gsap.timeline({onComplete:() => { clear(); onReady?.(); }});
      turn.fromTo(panel,{clipPath:`ellipse(1% 1% at ${cx}px ${cy}px)`},
        {clipPath:`ellipse(155% 155% at ${cx}px ${cy}px)`,duration:.52,ease:'power3.inOut'},0);
      turn.fromTo(map,{x:dx*.66,y:dy*.66,scale:1.48,rotate:(origin-2)*7,opacity:.52},
        {x:0,y:0,scale:1,rotate:0,opacity:1,duration:.54,ease:'power3.out'},.045);
      turn.fromTo(controls,{x:dx*.09,y:dy*.12,opacity:0},
        {x:0,y:0,opacity:1,duration:.35,ease:'power2.out'},.13);
    },
    close(done,destination,section) {
      turn?.kill();
      travel?.kill();
      resize.disconnect();
      open = false;
      const release = () => {
        clear();
        done?.();
      };
      if (!enabled || !window.gsap || document.hidden) { release(); return; }

      const dest = destination ? indexOf(destination) : origin;
      target = dest;
      showArt();
      const {cx,cy,dx,dy} = flight(section,dest);
      const direction = Math.sign(dest-origin);
      const fromClip = getComputedStyle(panel).clipPath;
      // The chosen chapter is already laid out underneath the map.
      turn = gsap.timeline({onComplete:release});
      turn.to(view,{chapter:dest,duration:.25,ease:'power2.out',onUpdate:draw},0)
        .to(controls,{x:direction*-28,y:direction*-12,opacity:0,duration:.19},0)
        .to(map,{x:dx*.66,y:dy*.66,scale:1.38,rotate:direction*-13,duration:.44,ease:'power2.inOut'},0)
        .fromTo(panel,{clipPath:fromClip==='none'
          ? `ellipse(155% 155% at ${cx}px ${cy}px)` : fromClip},
        {clipPath:`ellipse(0% 0% at ${cx}px ${cy}px)`,duration:.45,ease:'power3.inOut'},0);
    },
  };
})();
