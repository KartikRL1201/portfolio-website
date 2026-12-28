// The route keeps its starting point while the contour and marker follow
// the focused chapter.
(() => {
  const panel = document.getElementById('site-index');
  if (!panel) return;
  const controls = panel.querySelectorAll('.index-nav,.index-bar,.index-foot');
  const canvas = panel.querySelector('.nav-fx-canvas');
  const map = panel.querySelector('.index-map');
  const caption = map.querySelector('.index-caption');
  const ctx = canvas.getContext('2d');
  const dests = [...panel.querySelectorAll('.index-dest')];
  const tau = Math.PI * 2;
  const view = { chapter: 0 };
  let enabled = false, open = false, origin = 0, target = 0;
  let turn, travel, size, radius;
  const indexOf = chapter => Math.max(0,dests.findIndex(link=>link.dataset.dest===chapter));
  const mix = (a,b,t) => a+(b-a)*t;

  function syncCaption() {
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

  // A surface and two thin rails share a cross-section. Each pose is a
  // different folded ribbon with the same mesh, so a focus change can
  // reshape the piece in place. Lighting follows the projected surface.
  const samples = 120;
  const cuts = [-.74,-.69,-.5,-.27,0,.27,.5,.69,.74];
  const rows = cuts.length;
  const ribbon = (a, x, y, z, rx, ry, rz, twist, width) => {
    const ca=Math.cos(a), sa=Math.sin(a);
    return cuts.map((cut) => {
      const d=cut*width, bevel=Math.cos(Math.PI*cut)*width*.23;
      const u=x+rx*(d*Math.cos(twist)+bevel*Math.sin(twist));
      const v=y+ry*(d*Math.cos(twist)+bevel*Math.sin(twist));
      const w=z+rz+d*Math.sin(twist)-bevel*Math.cos(twist);
      return [u*ca-v*sa,u*sa+v*ca,w];
    });
  };
  const forms = [
    // A split oval with a rolled edge.
    a => ribbon(-.55,.77*Math.cos(a),.50*Math.sin(a),.34*Math.sin(2*a+.4),
      Math.cos(a),Math.sin(a),0,.9+.68*Math.sin(a-.3),.61),
    // Layered rectangular folds.
    a => {
      const c=Math.cos(a),s=Math.sin(a), edge=v=>Math.sign(v)*Math.abs(v)**.34;
      return ribbon(.38,.65*edge(c),.56*edge(s),.33*Math.sin(2*a-.5)+.15*Math.cos(a),
        c,s,0,a+.37,.62);
    },
    // Three broad arms wrap around an open central pocket.
    a => {
      const r=.60+.19*Math.sin(3*a);
      return ribbon(.37,r*Math.cos(a),r*Math.sin(a),.40*Math.cos(3*a),
        Math.cos(a),Math.sin(a),0,.85+1.30*Math.sin(3*a-.28),.54);
    },
    // A compact spiral rises through two stacked turns.
    a => {
      const r=.64+.22*Math.cos(a);
      return ribbon(-.64,r*Math.cos(2*a),r*.60*Math.sin(2*a),.44*Math.sin(a),
        Math.cos(2*a),Math.sin(2*a),0,.40+.9*Math.sin(a+.5),.57);
    },
    // The last chapter folds into a figure eight with a wide crossing.
    a => ribbon(-.84,.9*Math.sin(a),.47*Math.sin(2*a),.42*Math.cos(a),
      Math.sin(a)*.48,Math.cos(a),0,.73+1.25*Math.cos(a-.58),.65),
  ].map(form => Float32Array.from(Array.from({length:samples},(_,i) => form(i/samples*tau)).flat(2)));

  const mesh = new Float32Array(forms[0].length);
  const from = new Float32Array(mesh.length);
  const screen = new Float32Array(mesh.length);
  const facets = [];
  for (let i=0;i<samples;i++) {
    for (let j=0;j<rows-1;j++) {
      if (j===1 || j===6) continue; // Leave a gap beside each rail.
      const a=(i*rows+j)*3, b=(((i+1)%samples)*rows+j)*3;
      facets.push({a,b,c:b+3,d:a+3,z:0,rail:j===0||j===rows-2,edge:j===2||j===5});
    }
  }
  const palette = Array.from({length:64},(_,i)=>{
    const f=i/63, sheen=f**3;
    const c=(r,g,b)=>'rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')';
    return {
      blue:c(13+79*f+104*sheen,25+109*f+101*sheen,66+159*f+29*sheen),
      gold:c(86+158*f,57+142*f,38+96*f),
      silver:c(38+156*f,60+159*f,115+123*f),
    };
  });

  function drawRibbon(center) {
    // Screen coordinates include perspective. Use the original normals
    // for the satin highlight and paint distant quads before near ones.
    const scale=radius*.66;
    for (let i=0;i<mesh.length;i+=3) {
      const perspective=3.5/(3.5-mesh[i+2]);
      screen[i]=center+mesh[i]*scale*perspective;
      screen[i+1]=center+mesh[i+1]*scale*perspective;
      screen[i+2]=mesh[i+2];
    }
    for (const f of facets) f.z=(screen[f.a+2]+screen[f.c+2])*.5;
    facets.sort((a,b)=>a.z-b.z);
    ctx.lineWidth=.7;
    ctx.lineJoin='round';
    for (const {a,b,c,d,z,rail,edge} of facets) {
      const ux=mesh[b]-mesh[a],uy=mesh[b+1]-mesh[a+1],uz=mesh[b+2]-mesh[a+2];
      const vx=mesh[d]-mesh[a],vy=mesh[d+1]-mesh[a+1],vz=mesh[d+2]-mesh[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const length=Math.hypot(nx,ny,nz)||1;
      const diffuse=Math.abs((nx*-.41+ny*-.53+nz*.74)/length);
      const light=Math.max(0,Math.min(1,.20+diffuse*.67+z*.18));
      const ink=palette[Math.round(light*63)];
      ctx.fillStyle=ctx.strokeStyle=rail ? ink.gold : edge ? ink.silver : ink.blue;
      ctx.beginPath();
      ctx.moveTo(screen[a],screen[a+1]);
      ctx.lineTo(screen[b],screen[b+1]);
      ctx.lineTo(screen[c],screen[c+1]);
      ctx.lineTo(screen[d],screen[d+1]);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function blend(chapter, duration) {
    travel?.kill();
    from.set(mesh);
    const to=forms[chapter];
    const shift={chapter:view.chapter, mix:0};
    return gsap.to(shift, {chapter,mix:1,duration,ease:'power3.inOut',onUpdate() {
      view.chapter=shift.chapter;
      for (let i=0;i<mesh.length;i++) mesh[i]=mix(from[i],to[i],shift.mix);
      draw();
    }});
  }

  function draw() {
    if (!ctx || !size) return;
    ctx.clearRect(0,0,size,size);
    const x = size/2, y = x;
    const compact = size < 330;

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

    drawRibbon(x);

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
    syncCaption();
    travel?.kill();
    if (!enabled || !window.gsap) {
      view.chapter = target;
      mesh.set(forms[target]);
      draw();
      return;
    }
    travel = blend(target,.48);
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
      mesh.set(forms[target]);
      if (open) draw();
    },
    open(chapter,onReady,source) {
      turn?.kill();
      travel?.kill();
      clear();
      open = true;
      origin = target = view.chapter = indexOf(chapter);
      mesh.set(forms[origin]);
      syncCaption();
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
      syncCaption();
      const {cx,cy,dx,dy} = flight(section,dest);
      const direction = Math.sign(dest-origin);
      const fromClip = getComputedStyle(panel).clipPath;
      // The chosen chapter is already laid out underneath the map.
      turn = gsap.timeline({onComplete:release});
      turn.add(blend(dest,.32),0)
        .to(controls,{x:direction*-28,y:direction*-12,opacity:0,duration:.19},0)
        .to(map,{x:dx*.66,y:dy*.66,scale:1.38,rotate:direction*-13,duration:.44,ease:'power2.inOut'},0)
        .fromTo(panel,{clipPath:fromClip==='none'
          ? `ellipse(155% 155% at ${cx}px ${cy}px)` : fromClip},
        {clipPath:`ellipse(0% 0% at ${cx}px ${cy}px)`,duration:.45,ease:'power3.inOut'},0);
    },
  };
})();
