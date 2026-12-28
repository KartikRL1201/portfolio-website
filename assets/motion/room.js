// Scroll describes a camera path through neighbouring groups of live content.
// Only project the two groups that can be seen. Anchors, controls, focus and
// the document's layout remain in their original coordinate system.
(() => {
  const $ = selector => document.querySelector(selector);
  const clamp = n => Math.max(0,Math.min(1,n));
  const smooth = n => { n=clamp(n); return n*n*(3-2*n); };
  const ink = '#0b0e16', cobalt = '#102f9a', paper = '#f5f4ef';
  const move = (x,y,z=0) => 'translate3d('+x+'px,'+y+'px,'+z+'px) ';

  // Two bundles of filaments at different distances. Draw their curves once
  // and let the compositor carry them through the frame with the camera.
  function atmosphere() {
    const box = document.createElement('div');
    box.className = 'room';
    box.hidden = true;
    box.setAttribute('aria-hidden','true');
    // Stretch two small gradient textures instead of allocating several
    // screens of raster tiles for a soft light that has no fine detail.
    box.innerHTML = '<canvas class="room-light" width="1536" height="1"></canvas>'+
      '<canvas class="room-sweep" width="384" height="256"></canvas>';
    for (let i=0; i<2; i++) {
      const canvas = document.createElement('canvas');
      canvas.className = 'room-strand';
      box.append(canvas);
    }
    $('#main').prepend(box);
    return box;
  }

  // Cache the full arc, including the portions seen only when the camera
  // banks. Non-scaling SVG strokes here would re-tessellate on every turn.
  function engrave(canvas, width, height, color) {
    const pixel = Math.min(devicePixelRatio,2,1600/width,1080/height);
    const w = Math.round(width*pixel*3270/1440), h = Math.round(height*pixel*.8);
    if (canvas.width===w && canvas.height===h) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(w/3270,h/720);
    ctx.translate(900,-90);
    ctx.lineWidth = 1.15*900/height;
    ctx.strokeStyle = color;
    for (let i=0; i<26; i++) {
      const f = i/25, a = 132*f, b = 90*Math.sin(f*Math.PI);
      ctx.globalAlpha = .08+.33*f*f;
      if (i===25) {
        ctx.globalAlpha = .94;
        ctx.strokeStyle = '#ffcf4a';
        ctx.setLineDash([128,910,10,38,10,2600]);
      }
      ctx.beginPath();
      ctx.moveTo(-900,180+a);
      ctx.bezierCurveTo(-100,1150-a,350,-215+b,835,355+a);
      ctx.bezierCurveTo(1320,925+2*a-b,1650,920-a*3,2370,80-b);
      ctx.stroke();
    }
  }

  // Project the open rings above and below the visitor. Fixed angular
  // divisions move with the camera so its direction stays legible at rest.
  function drawSpace(canvas, width, height, yaw, bank, lift, light) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = Math.min(1.5,devicePixelRatio,1600/width);
    const w = Math.round(width*scale), h = Math.round(height*scale);
    if (canvas.width!==w || canvas.height!==h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(w,0,0,h,0,0);
    ctx.clearRect(0,0,1,1);
    const focal = width<760 ? .55 : .69;
    const edge = .414-.14*lift;
    const blue = light ? '#254abe' : '#729aff';
    const highlight = light ? '#90620b' : '#ffd55c';
    const radius = a => 1+.072*Math.sin(3*(a+yaw))+.025*Math.sin(5*(a+yaw));
    function point(a,level) {
      const x = focal*Math.tan(a);
      return [.5+x,.5+level/(Math.cos(a)*radius(a))+x*bank];
    }
    function stroke(color, alpha, size=1) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = size/height;
      ctx.stroke();
    }
    for (const side of [-1,1]) {
      for (let j=0; j<11; j++) {
        ctx.beginPath();
        for (let i=-40; i<=40; i++) {
          const a = i*.024;
          const [x,y] = point(a,side*(edge+j*.012));
          ctx.lineTo(x,y);
        }
        stroke(j===2 ? highlight : blue, j===0 ? .87 : j===2 ? .54 : .34-j*.02,j===0 ? 1.35 : .88);
      }
      const step = Math.PI/108;
      for (let i=Math.floor((yaw-1)/step); i<=(yaw+1)/step; i++) {
        const a = i*step-yaw;
        const strong = i%9===0;
        ctx.beginPath();
        ctx.moveTo(...point(a,side*(edge-(strong ? .027 : .012))));
        ctx.lineTo(...point(a,side*(edge+(strong ? .083 : .03))));
        stroke(strong ? highlight : blue,strong ? .82 : .58, strong ? 1.35 : 1);
      }
    }
    // Receding meridians in the peripheral vision, open in the middle.
    for (const side of [-1,1]) {
      for (let i=0;i<9;i++) {
        const x = side*(.47+i*.008+.02*Math.sin(yaw*3)-lift*.075);
        ctx.beginPath();
        ctx.moveTo(.5+x*1.28,0);
        ctx.bezierCurveTo(.5+x*.89,.32+bank,.5+x*.89,.68+bank,.5+x*1.28,1);
        stroke(blue,i===0 ? .65 : .31-i*.025);
      }
    }
  }

  window.mountRoom = function mountRoom(assembly) {
    const main = $('#main'), book = $('#notebook'), work = $('#projects');
    const cert = $('#certificates'), contact = $('#contact'), lab = $('#assembly');
    const box = atmosphere(), [light,sweep,far,near] = box.children;
    const space = document.createElement('canvas');
    space.className = 'room-space';
    space.setAttribute('aria-hidden','true');
    box.after(space);
    const mast = $('.mast'), pin = $('.notebook-pin');
    const page = $('.work-curtain-inner'), heading = $('.profile-heading');
    const text = $('.notebook-right'), dial = $('.notebook-left');
    const title = $('.cover-grid'), foot = $('.cover-foot'), portrait = $('.portrait');
    const gallery = $('.cert-gallery'), closing = $('.contact-closing');
    const seal = $('.contact-seal'), graphic = $('.stamp-stage');
    const traces = [...main.querySelectorAll('.work-orbit,.work-trace')];
    const parts = [title,foot,page,heading,text,dial,gallery,closing,graphic];
    let scenes = [], active, width, height, header, compact, certArrival, certExit, lastScroll = -1;
    const top = el => el.getBoundingClientRect().top+scrollY;

    function reset() {
      if (!active) return;
      for (const {el} of active.faces) {
        el.classList.remove('room-face');
        for (const key of ['transform','opacity','clip-path']) el.style.removeProperty(key);
      }
      portrait.style.removeProperty('transform');
      seal.style.removeProperty('scale');
      graphic.style.removeProperty('transform');
      for (const trace of traces) trace.style.removeProperty('opacity');
      assembly.setTurn(0);
      delete main.dataset.room;
      delete mast.dataset.turn;
      box.hidden = true;
      active = null;
      lastScroll = -1;
    }

    function measure() {
      reset();
      lastScroll = -1;
      width = document.documentElement.clientWidth;
      header = mast.offsetHeight;
      height = innerHeight-header;
      compact = width < 760;
      engrave(far,width,innerHeight,'#82b7ff');
      engrave(near,width,innerHeight,'#557dff');
      const yWork = top(work), yBook = top(book), yCert = top(cert), yLast = top(contact);
      const lastRow = page.querySelector('.work-entry:last-child');
      const last = top(lab);
      // In a tall viewport, let the preceding illustration clear the mast.
      const exit = Math.max(last-height*.84, lastRow ? top(lastRow)-height*.09 : 0);
      const rects = new Map(parts.map(el => [el,el.getBoundingClientRect()]));
      const pinY = pin.getBoundingClientRect().top;
      function scene(name, start, end, sign, from, to, colors, depth, rise, angle) {
        const faces = [];
        if (end-start < 2) return;
        for (const [side,list] of [from,to].entries()) {
          for (const el of list) {
            const r = rects.get(el);
            let y = r.top+scrollY;
            // Sticky content must be measured at the correct end of its
            // track, even while refreshing directly on the second chapter.
            if (pin.contains(el)) y = yBook + r.top-pinY + (side ? 0 : window.PortfolioReel.travel);
            if (el===title || el===foot) y = yWork-$('.cover').offsetHeight+el.offsetTop;
            const local = y-(side ? end : start)-header;
            faces.push({el,side,x:r.left,y,local,h:r.height});
          }
        }
        scenes.push({name,start,end,sign,faces,colors,depth,rise,angle});
      }
      scenes = [];
      const first = yWork-header, bookStart = yBook-header, certStart = yCert-header;
      const lastStart = Math.min(yLast-header, document.documentElement.scrollHeight-innerHeight);
      certArrival = certStart-height*.5;
      certExit = lastStart-height*.5;
      scene('entry',yWork-innerHeight,first,-1,[title,foot],[page],[ink,ink,'#1a3181'],.17,-.065,.91);
      scene('profile',Math.max(first+height*.12,exit-header),bookStart,1,
        [page],[heading,text,dial],[ink,cobalt,'#204ee6'],.27,.076,1.14);
      scene('archive',Math.max(bookStart+window.PortfolioReel.travel+height*.08,yCert-innerHeight),
        certStart,1,[heading,text],[gallery],[cobalt,paper,'#294cc2'],.19,-.068,.94);
      scene('contact',Math.max(certStart,yLast-innerHeight),lastStart,-1,
        [gallery,graphic],[closing],[paper,ink,'#1e3391'],.28,.1,1.06);
      paint();
    }

    function enter(scene) {
      active = scene;
      main.dataset.room = scene.name;
      const [from,to,glow] = scene.colors;
      box.style.setProperty('--from',from);
      // A wide feather travels with the turn. Keep ink on paper and white
      // on cobalt even while both sets of type share the viewport.
      light.hidden = from===to;
      const fill = light.getContext('2d'), halo = sweep.getContext('2d');
      if (fill && from!==to) {
        const wash = fill.createLinearGradient(0,0,light.width,0);
        wash.addColorStop(.34,scene.sign>0 ? from : to);
        wash.addColorStop(.66,scene.sign>0 ? to : from);
        fill.fillStyle = wash;
        fill.fillRect(0,0,light.width,1);
      }
      if (halo) {
        halo.clearRect(0,0,sweep.width,sweep.height);
        const shine = halo.createRadialGradient(192,138,0,192,138,175);
        shine.addColorStop(0,glow);
        shine.addColorStop(1,glow+'00');
        halo.fillStyle = shine;
        halo.fillRect(0,0,sweep.width,sweep.height);
      }
      for (const {el,local,h} of scene.faces) {
        el.classList.add('room-face');
        // Keep distant rows outside the camera frustum.
        if (el===page || el===gallery || scene.name==='archive') {
          el.style.clipPath = 'inset('+Math.max(0,-local)+'px -8vw '+Math.max(0,local+h-height)+'px -8vw)';
        }
      }
      box.hidden = false;
    }

    // Orbit about the optical centre of each section, rather than a hinge
    // at the edge of the viewport. The foreground has a shorter turning arc.
    function plane(scene, side, u, lift, foreground) {
      const d = side ? 1-u : u;
      const dir = scene.sign*(side ? 1 : -1);
      const focal = width*(compact ? 1.18 : .94);
      const z = width*(scene.depth*lift+.28*d*d-(foreground ? .19*lift : 0));
      const yaw = -dir*d*scene.angle*(compact ? 1.13 : 1.46)*(foreground ? .58 : 1);
      const offset = dir*width*(d*.62+.62*d*d*d);
      const roll = scene.rise*lift*dir*(scene.name==='contact' ? .82 : .38);
      const rise = scene.rise*height*lift*(side ? 1 : -1);
      const ratio = 1+z/focal;
      return 'perspective('+focal+'px) '+move(offset*ratio,rise*ratio,-z)+
        'rotateZ('+roll+'rad) rotateY('+yaw+'rad) '+move(-width/2,-height/2);
    }

    function paint() {
      const y = scrollY;
      if (!scenes.length || y === lastScroll) return;
      const scene = scenes.find(s => y>s.start+1 && y<s.end-1);
      if (active && active!==scene) reset();
      lastScroll = y;
      const t = scene ? (y-scene.start)/(scene.end-scene.start) : 0;
      const focus = scene?.name==='profile';
      const intensity = Math.sin(Math.PI*smooth(t));
      const yaw = scenes.reduce((angle,s) =>
        angle+s.sign*1.57*smooth((y-s.start)/(s.end-s.start)), y*.00014);
      const reveal = smooth((y-scenes[0].start+height*.16)/(height*.16));
      space.hidden = !reveal;
      if (reveal) {
        const pitch = Math.sin(yaw*2)*.05+(scene?.sign || 0)*intensity*.17;
        const paperSide = y > certArrival && y < certExit;
        drawSpace(space,width,height,yaw,pitch,intensity,paperSide);
        space.style.opacity = reveal*(.42+.51*intensity);
      }
      if (!scene) return;
      if (!active) enter(scene);
      if (focus) assembly.setTurn(t);
      const u = smooth(t), lift = Math.sin(Math.PI*u), sign = scene.sign;
      const drift = (.5-u)*sign;
      const color = scene.colors[Number(u>.5)];
      const theme = color===ink ? 'dark' : color===paper ? 'light' : 'instrument';
      if (mast.dataset.turn !== theme) mast.dataset.turn = theme;
      light.style.transform = move(width*drift*2.1,0);
      sweep.style.transform = move(width*drift*1.3,0);
      sweep.style.opacity = lift;
      far.style.transform = move(width*drift*.46,height*.26)+'rotate('+(-12+drift*36)+'deg)';
      near.style.transform = move(width*drift*1.32,-height*.24)+'rotate('+(172-drift*54)+'deg) scale(1.35)';
      near.style.opacity = lift*.78;
      far.style.opacity = lift*.85;
      for (const trace of traces) trace.style.opacity = 1-smooth(lift*5);
      // Ease the work out of view, cross the crest, then turn toward Profile.
      const out = focus ? smooth(t/.48) : u;
      const incoming = focus ? smooth((t-.52)/.48) : u;
      const planes = [plane(scene,0,out,lift),plane(scene,1,incoming,lift)];
      if (scene.name==='entry') {
        portrait.style.transform = move(-width*.064*lift,0)+'scale('+(1+.16*lift)+')';
      } else if (scene.name==='profile') {
        graphic.style.transform = move(-width*.026*lift,height*(compact ? .01 : .045)*lift)+'scale('+(1+(compact ? .095 : .18)*lift)+')';
      } else if (scene.name==='contact') {
        seal.style.scale = 1+.55*lift;
      }
      for (const {el,side,x,y:origin,local} of scene.faces) {
        const matrix = el===dial ? plane(scene,side,incoming,lift,true) : planes[side];
        el.style.transform = move(width/2-x,header+height/2-origin+y)+matrix+move(x,local);
        const d = side ? 1-incoming : out;
        const front = el===dial || el===closing;
        el.style.opacity = el===heading && side
          ? 1-smooth((d-.13)/.35)
          : 1-smooth((d-(front ? .53 : .32))/(front ? .40 : .54));
      }
    }

    // Tabbing can reach an item on the far side of the camera. Bring
    // its section forward before the browser draws the focus ring.
    function focus(event) {
      if (!active || !event.target.matches(':focus-visible')) return;
      const face = active.faces.find(({el}) => el.contains(event.target));
      if (!face) return;
      window.PortfolioMotion.scrollToY(Math.round(face.side ? active.end : active.start));
      event.target.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    main.addEventListener('focusin',focus);
    // Clear projections before any other scene samples a bounding box.
    ScrollTrigger.addEventListener('refreshInit',reset);
    ScrollTrigger.addEventListener('refresh',measure);
    // Lenis updates ScrollTrigger within the animation frame. Waiting for
    // the next native scroll event would leave the camera a frame behind.
    const path = ScrollTrigger.create({
      start:0, end:'max',
      onUpdate() { if (!ScrollTrigger.isRefreshing) paint(); },
    });
    measure();
    return () => {
      ScrollTrigger.removeEventListener('refreshInit',reset);
      ScrollTrigger.removeEventListener('refresh',measure);
      main.removeEventListener('focusin',focus);
      path.kill();
      reset();
      space.remove();
      box.remove();
    };
  };
})();
