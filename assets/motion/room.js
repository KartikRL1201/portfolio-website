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
  const samples = Array.from({length:81}, (_,i) => {
    const a = (i-40)*.024;
    return { a, tan:Math.tan(a), cos:Math.cos(a), x:0, y:0, depth:0 };
  });

  function drawSpace(ctx, width, height, yaw, bank, lift, light) {
    if (!ctx) return;
    ctx.clearRect(0,0,1,1);
    const focal = width<760 ? .55 : .69;
    const edge = .414-.14*lift;
    const blue = light ? '#254abe' : '#729aff';
    const highlight = light ? '#90620b' : '#ffd55c';
    const radius = a => 1+.072*Math.sin(3*(a+yaw))+.025*Math.sin(5*(a+yaw));
    // Every ring uses the same camera rays. Project each ray once per frame.
    for (const ray of samples) {
      const x = focal*ray.tan;
      ray.x = .5+x;
      ray.y = .5+x*bank;
      ray.depth = 1/(ray.cos*radius(ray.a));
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
        const level = side*(edge+j*.012);
        for (const ray of samples) ctx.lineTo(ray.x,ray.y+level*ray.depth);
        stroke(j===2 ? highlight : blue, j===0 ? .87 : j===2 ? .54 : .34-j*.02,j===0 ? 1.35 : .88);
      }
      const step = Math.PI/108;
      for (const strong of [false,true]) {
        ctx.beginPath();
        for (let i=Math.floor((yaw-1)/step); i<=(yaw+1)/step; i++) {
          if ((i%9===0)!==strong) continue;
          const a = i*step-yaw;
          const x = focal*Math.tan(a), y = .5+x*bank;
          const depth = side/(Math.cos(a)*radius(a));
          ctx.moveTo(.5+x,y+depth*(edge-(strong ? .027 : .012)));
          ctx.lineTo(.5+x,y+depth*(edge+(strong ? .083 : .03)));
        }
        stroke(strong ? highlight : blue,strong ? .82 : .58,strong ? 1.35 : 1);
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

  const lerp = (a,b,t) => a+(b-a)*t;
  const ease = (a,b,t) => smooth((t-a)/(b-a));
  const loop = Array.from({length:97},(_,i) => {
    const a = i*Math.PI/48;
    return [i%48===24 ? 0 : Math.cos(a), i%48===0 ? 0 : Math.sin(a)];
  });

  function superellipse(power) {
    return loop.map(pair => pair.map(v => Math.sign(v)*Math.abs(v)**power));
  }
  const catalogFrame = superellipse(.13), plateFrame = superellipse(.12);
  const buffer = () => loop.map(() => [0,0]);

  function contour(out,width,height,x,y,angle,shape=loop) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    for (let i=0; i<shape.length; i++) {
      const u = shape[i][0]*width, v = shape[i][1]*height;
      out[i][0] = x+u*cos-v*sin;
      out[i][1] = y+u*sin+v*cos;
    }
    return out;
  }

  // Project in place using the live face's transform and measured origin.
  function project(points,box,face,scroll) {
    const m = face.matrix ??= new DOMMatrix(face.transform);
    const top = face.y-scroll;
    for (const pt of points) {
      const u = box.x+pt[0], v = box.y+pt[1];
      const w = m.m14*u + m.m24*v + m.m44;
      pt[0] = w > 0 ? (m.m11*u + m.m21*v + m.m41)/w + box.faceX : 0;
      pt[1] = w > 0 ? (m.m12*u + m.m22*v + m.m42)/w + top : 0;
    }
    return points;
  }

  function drawJoin(ctx, paths, a, b, t, color, opacity, tickColor, pulse) {
    if (opacity < .005) return;
    ctx.globalAlpha = opacity;
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let i=0; i<a.length; i++) {
      const x = lerp(a[i][0],b[i][0],t), y = lerp(a[i][1],b[i][1],t);
      if (!i) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
      paths[i][0] = x;
      paths[i][1] = y;
    }
    ctx.stroke();
    ctx.globalAlpha = opacity*.86;
    ctx.strokeStyle = tickColor;
    ctx.beginPath();
    for (let i=0; i<a.length-1; i+=4) {
      const [x,y] = paths[i], [nx,ny] = paths[i+1];
      const dx = nx-x, dy = ny-y, mag = Math.hypot(dx,dy) || 1;
      const size = (i%12 ? 3 : 8) * pulse;
      ctx.moveTo(x,y);
      ctx.lineTo(x+dy/mag*size,y-dx/mag*size);
    }
    ctx.stroke();
  }

  window.mountRoom = function mountRoom(assembly) {
    const { scrollTimeline } = window.PortfolioScenes;
    const main = $('#main'), book = $('#notebook'), work = $('#projects');
    const cert = $('#certificates'), contact = $('#contact'), lab = $('#assembly');
    const box = atmosphere(), [light,sweep,far,near] = box.children;
    const space = document.createElement('canvas');
    space.className = 'room-space';
    space.setAttribute('aria-hidden','true');
    box.after(space);
    const mast = $('.mast'), pin = $('.notebook-pin');
    const page = $('.work-curtain-inner'), heading = $('.profile-heading');
    const text = $('.notebook-right'), dial = $('.notebook-left'), spread = $('.notebook-spread');
    const title = $('.cover-grid'), foot = $('.cover-foot'), portrait = $('.portrait');
    const gallery = $('.cert-gallery'), closing = $('.contact-closing');
    const seal = $('.contact-seal'), graphic = $('.stamp-stage');
    const joins = document.createElement('canvas');
    joins.className = 'room-joins';
    joins.setAttribute('aria-hidden','true');
    joins.hidden = true;
    space.after(joins);
    const joinInk = joins.getContext('2d');
    const signal = $('.orbit-signal'), head = $('.work-head');
    const plinth = $('.cert-base'), contactOrbit = $('.contact-orbit');
    const traces = [...main.querySelectorAll('.work-orbit,.work-trace')];
    const parts = [title,foot,page,heading,text,dial,gallery,closing,graphic];
    let scenes = [], active, width, height, header, compact, certArrival, certExit, lastScroll = -1;
    let faceOrbit, workFrame, lastArt, stampFrame, spindle, finalOrbit, spacePalette;
    const spaceInk = space.getContext('2d');
    const source = buffer(), target = buffer(), paths = buffer();
    const projectedSeat = [[0,0],[0,0],[0,0]];
    const landing = {x:0,y:0,r:0,live:false};
    const top = el => el.getBoundingClientRect().top+scrollY;

    function reset() {
      if (!active) return;
      joins.hidden = true;
      signal.style.removeProperty('opacity');
      head.style.removeProperty('--frame-alpha');
      plinth.style.removeProperty('opacity');
      contactOrbit.style.removeProperty('opacity');
      for (const {el} of active.faces) {
        el.classList.remove('room-face');
        for (const key of ['transform','opacity','clip-path']) el.style.removeProperty(key);
      }
      portrait.style.removeProperty('transform');
      seal.style.removeProperty('scale');
      graphic.style.removeProperty('transform');
      graphic.style.removeProperty('--stamp-fade');
      for (const trace of traces) trace.style.removeProperty('opacity');
      assembly.setTurn(0);
      if (active.name==='profile') window.PortfolioStamp?.setEntrance(1);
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
      compact = width <= 1020;
      spacePalette = undefined;
      engrave(far,width,innerHeight,'#82b7ff');
      engrave(near,width,innerHeight,'#557dff');
      const yWork = top(work), yBook = top(book), yCert = top(cert), yLast = top(contact);
      const lastRow = page.querySelector('.work-entry:last-child');
      const last = top(lab);
      // In a tall viewport, let the preceding illustration clear the mast.
      const exit = Math.max(last-height*.84, lastRow ? top(lastRow)-height*.09 : 0);
      const rects = new Map(parts.map(el => [el,el.getBoundingClientRect()]));
      const pinY = pin.getBoundingClientRect().top;
      function relative(el, parent) {
        const r = el.getBoundingClientRect(), p = rects.get(parent);
        return { x:r.left-p.left, y:r.top-p.top, w:r.width,h:r.height,faceX:p.left };
      }
      // The portrait's projection into the laptop changes its DOM bounds.
      // Its untranslated layout gives the coordinates of the open orbit.
      faceOrbit = {x:portrait.offsetLeft-title.offsetLeft,y:portrait.offsetTop-title.offsetTop,
        w:portrait.offsetWidth,h:portrait.offsetHeight,faceX:rects.get(title).left};
      workFrame = relative(head,page);
      lastArt = relative(lastRow?.querySelector('.plate-art') || page,page);
      stampFrame = relative(graphic,dial);
      spindle = relative(plinth,gallery);
      finalOrbit = relative(seal,closing);
      const scale = Math.min(1.5,devicePixelRatio,1600/width);
      const pixel = Math.min(devicePixelRatio,1.25,1440/width);
      function resize(canvas,w,h) {
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
      }
      resize(space,Math.round(width*scale),Math.round(height*scale));
      space.style.height = height+'px';
      joins.style.height = (height+header)+'px';
      spaceInk?.setTransform(space.width,0,0,space.height,0,0);
      resize(joins,Math.round(width*pixel),Math.round(innerHeight*pixel));
      joinInk?.setTransform(pixel,0,0,pixel,0,0);

      function scene(name, start, end, sign, from, to, colors, depth, rise, angle) {
        const faces = [];
        if (end-start < 2) return;
        for (const [side,list] of [from,to].entries()) {
          for (const el of list) {
            const r = rects.get(el);
            let y = r.top+scrollY;
            // Sticky content must be measured at the correct end of its
            // track, even while refreshing directly on the second chapter.
            if (pin.contains(el)) {
              const offset = el===heading ? heading.offsetTop : r.top-pinY;
              y = yBook + offset + (side ? 0 : window.PortfolioReel.travel);
            }
            if (el===title || el===foot) y = yWork-$('.cover').offsetHeight+el.offsetTop;
            const local = y-(side ? end : start)-header;
            faces.push({el,side,x:r.left,y,local,h:r.height,transform:null,matrix:null});
          }
        }
        const byElement = new Map(faces.map(face => [face.el,face]));
        scenes.push({name,start,end,sign,faces,byElement,colors,depth,rise,angle});
      }
      scenes = [];
      const first = yWork-header, bookStart = yBook-header, certStart = yCert-header;
      const travel = document.documentElement.scrollHeight-innerHeight;
      if (scrollTimeline) main.style.setProperty('--room-travel',travel+'px');
      const lastStart = Math.min(yLast-header,travel);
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
      // Keep the near and far edges of a phone's tall page at similar
      // scales. A short focal length foreshortens the entire text column.
      const focal = compact ? Math.max(width*1.55,height*1.22) : width*.94;
      const z = width*(scene.depth*lift+.28*d*d-(foreground ? .19*lift : 0));
      const yaw = -dir*d*scene.angle*(compact ? .74 : 1.46)*(foreground ? .58 : 1);
      const offset = dir*width*(d*.62+.62*d*d*d);
      const roll = scene.rise*lift*dir*(compact ? .22 : scene.name==='contact' ? .82 : .38);
      const rise = scene.rise*height*lift*(side ? 1 : -1);
      const ratio = 1+z/focal;
      return 'perspective('+focal+'px) '+move(offset*ratio,rise*ratio,-z)+
        'rotateZ('+roll+'rad) rotateY('+yaw+'rad) '+move(-width/2,-height/2);
    }

    function landCrest(face, t, y, dx, dy, scale) {
      const stamp = window.PortfolioStamp;
      const ready = assembly.ready;
      const study = spread.dataset.activeSheet==='0';
      stamp?.setEntrance(ready && study ? t : 1);
      // Project the medallion and two scale references through the same
      // matrix as the incoming Profile. Match the actual canvas camera.
      const {w,h} = stampFrame;
      const pose = stamp?.markSeat;
      const live = study && graphic.dataset.stampMode==='webgl' && pose?.unit>0;
      const x = w*.5+dx+((live ? pose.x : .5)-.5)*w*scale;
      const cy = h*.5+dy+((live ? pose.y : .5)-.5)*h*scale;
      const unit = (live ? pose.unit : Math.min(w,h)*.262)*scale;
      const [center,right,below] = projectedSeat;
      center[0] = x; center[1] = cy;
      right[0] = x+unit; right[1] = cy;
      below[0] = x; below[1] = cy+unit;
      project(projectedSeat,stampFrame,face,y);
      landing.x = center[0]; landing.y = center[1];
      landing.r = Math.max(1,Math.hypot(right[0]-landing.x,right[1]-landing.y,
        below[0]-landing.x,below[1]-landing.y)/Math.SQRT2);
      landing.live = live;
      graphic.style.setProperty('--stamp-fade',ready && !live ? ease(.829,.949,t) : 1);
      assembly.setTurn(t,landing);
    }

    function handoff(scene,t,lift,y) {
      if (!joinInk || scene.name==='archive') return;
      joins.hidden = false;
      joinInk.clearRect(0,0,width,height+header);
      const faces = scene.byElement;
      const cobalt = '#749fff', brass = '#ffd15b';
      let a,b,u,opacity;
      if (scene.name==='entry') {
        // The tilted orbit unwinds into the first catalog rule.
        u = ease(.11,.86,t);
        const [cx,cy] = [.5083*faceOrbit.w,.5519*faceOrbit.h];
        const scale = 1+.16*lift;
        const local = contour(source,faceOrbit.w*.52*scale,faceOrbit.h*.1944*scale,
          cx-width*.064*lift+(cx-faceOrbit.w/2)*(scale-1),
          cy+(cy-faceOrbit.h/2)*(scale-1),-.384);
        const frame = contour(target,workFrame.w*.5+12,workFrame.h*.5+11,
          workFrame.w*.5,workFrame.h*.5,0,catalogFrame);
        a = project(local,faceOrbit,faces.get(title),y);
        b = project(frame,workFrame,faces.get(page),y);
        opacity = ease(.01,.17,t)*(1-ease(.84,.999,t));
        signal.style.opacity = 1-ease(.025,.2,t);
        head.style.setProperty('--frame-alpha',ease(.76,.985,t));
        drawJoin(joinInk,paths,a,b,u,cobalt,opacity*.91,brass,.7+lift*.55);
      } else if (scene.name==='profile') {
        // Two edges unlatch from the last illustration. They revolve
        // around the live gyroscope, then seat around the Profile stamp.
        const r = Math.min(width,height)*.315;
        const centerY = header+height*.5;
        const rStamp = Math.min(stampFrame.w,stampFrame.h)*.39;
        const entering = t < .52;
        const opening = entering && project(contour(source,lastArt.w*.51,lastArt.h*.53,
          lastArt.w*.5,lastArt.h*.5,0,plateFrame),lastArt,faces.get(page),y);
        for (const i of [0,1]) {
          const d = i ? -1 : 1;
          const spin = d*(t-.28)*3.4;
          const hoop = contour(entering ? target : source,r*(.87+i*.18),r*(.17+.57*Math.abs(Math.cos(spin))),
            width*.5,centerY,spin+d*.53);
          const seat = !entering && contour(target,rStamp*(1.04+i*.09),rStamp*(.72+i*.17),
            stampFrame.w*.5-width*.026*lift,stampFrame.h*.5+height*(compact ? .01 : .045)*lift,d*.19);
          a = entering ? opening : hoop;
          b = entering ? hoop : project(seat,stampFrame,faces.get(dial),y);
          u = entering ? ease(.06+i*.06,.43+i*.04,t) : ease(.55+i*.06,.94,t);
          opacity = ease(.018+i*.03,.17+i*.04,t)*(1-ease(.84,.995,t))*(.92-i*.15);
          drawJoin(joinInk,paths,a,b,u,i ? cobalt : brass,opacity,i ? brass : cobalt,lift);
        }
      } else {
        // Lift the machined rings from the plinth and roll them over its
        // paper edge. The wider ring shares the closing orbit's exact pose.
        const [x,y0] = [spindle.w*.5,spindle.h*.5];
        const [cx,cy] = [finalOrbit.w*.5,finalOrbit.h*.5];
        const arrive = ease(.19,.89,t);
        const roll = Math.sin(arrive*Math.PI);
        const scale = 1+.55*lift;
        for (const i of [0,1,2]) {
          const from = contour(source,spindle.w*(.5-i*.026),spindle.h*(.38-i*.047),x,y0-i*4,0);
          const to = contour(target,finalOrbit.w*(.48-i*.025)*scale,finalOrbit.h*(.21-i*.02)*scale,cx,cy,-.384);
          a = project(from,spindle,faces.get(gallery),y);
          b = project(to,finalOrbit,faces.get(closing),y);
          // The rim briefly shows its edge as the last two rings fan out.
          const centerY = lerp(a[0][1]+a[48][1],b[0][1]+b[48][1],arrive)*.5;
          const dx = roll*width*.085, dy = roll*(height*.11+i*14);
          for (let k=0; k<a.length; k++) {
            const q = lerp(a[k][1],b[k][1],arrive);
            a[k][0] = lerp(a[k][0],b[k][0],arrive)+dx;
            a[k][1] = q+(centerY-q)*roll*.85-dy;
          }
          opacity = ease(.02+i*.035,.19+i*.05,t)*(1-ease(.81-i*.04,.999-i*.035,t));
          drawJoin(joinInk,paths,a,a,0,i===1 ? '#9e782f' : cobalt,opacity,i===1 ? brass : '#eee8d7',roll);
        }
        plinth.style.opacity = 1-ease(.05,.35,t);
        contactOrbit.style.opacity = ease(.74,.98,t);
      }
    }

    function paint() {
      const y = scrollY;
      if (!scenes.length || y === lastScroll) return;
      const scene = scenes.find(s => y>s.start+1 && y<s.end-1);
      if (active && active!==scene) reset();
      lastScroll = y;
      const t = scene ? (y-scene.start)/(scene.end-scene.start) : 0;
      const focus = scene?.name==='profile';
      const u = smooth(t), lift = Math.sin(Math.PI*u);
      const yaw = scenes.reduce((angle,s) =>
        angle+s.sign*1.57*smooth((y-s.start)/(s.end-s.start)), y*.00014);
      const reveal = smooth((y-scenes[0].start+height*.16)/(height*.16));
      space.hidden = !reveal;
      if (reveal) {
        const pitch = Math.sin(yaw*2)*.05+(scene?.sign || 0)*lift*.17;
        const paperSide = y > certArrival && y < certExit;
        // On a phone carry the engraved lines on a single composited
        // layer. Only a palette or viewport change needs a new engraving.
        if (compact) {
          if (spacePalette !== paperSide) {
            drawSpace(spaceInk,width,height,0,0,0,paperSide);
            spacePalette = paperSide;
          }
          space.style.transform = 'rotate('+pitch*.28+'rad) scale('+(1.025+.04*lift)+')';
        } else {
          space.style.removeProperty('transform');
          drawSpace(spaceInk,width,height,yaw,pitch,lift,paperSide);
        }
        space.style.opacity = reveal*((compact ? .28 : .42)+.51*lift);
      }
      if (!scene) return;
      if (!active) enter(scene);
      const sign = scene.sign;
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
      // Native scrolling can move the page before the next JS frame.
      // The CSS timeline cancels that motion on the same compositor frame.
      // Only apply the offset here when the browser needs the fallback.
      const scroll = scrollTimeline ? 0 : y;
      const stampX = -width*.026*lift, stampY = height*(compact ? .01 : .045)*lift;
      const stampScale = 1+(compact ? .095 : .18)*lift;
      if (scene.name==='entry') {
        portrait.style.transform = move(-width*.064*lift,0)+'scale('+(1+.16*lift)+')';
      } else if (scene.name==='profile') {
        graphic.style.transform = move(stampX,stampY)+'scale('+stampScale+')';
      } else if (scene.name==='contact') {
        seal.style.scale = 1+.55*lift;
      }
      for (const face of scene.faces) {
        const {el,side,x,y:origin,local} = face;
        const matrix = el===dial ? plane(scene,side,incoming,lift,true) : planes[side];
        face.transform = move(width/2-x,header+height/2-origin+scroll)+matrix+move(x,local);
        face.matrix = null;
        el.style.transform = face.transform;
        const d = side ? 1-incoming : out;
        const front = el===dial || el===closing;
        const alpha = el===heading && side
          ? 1-smooth((d-.13)/.35)
          : 1-smooth((d-(front ? .53 : .32))/(front ? .40 : .54));
        el.style.opacity = el===dial && focus ? alpha*ease(.59,.83,t) : alpha;
      }
      if (focus) landCrest(scene.byElement.get(dial),t,scroll,stampX,stampY,stampScale);
      handoff(scene,t,lift,scroll);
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
    // The caller refreshes after all the scene tracks have been mounted.
    return () => {
      ScrollTrigger.removeEventListener('refreshInit',reset);
      ScrollTrigger.removeEventListener('refresh',measure);
      main.removeEventListener('focusin',focus);
      path.kill();
      reset();
      main.style.removeProperty('--room-travel');
      space.remove();
      joins.remove();
      box.remove();
    };
  };
})();
