// The very same Three canvas carries the KL bezel into the archive. Both
// endpoints are normal document elements. No spacer, pin or input override.
(() => {
  const $ = selector => document.querySelector(selector);
  const stage = $('.stamp-stage');
  const canvas = $('.stamp-canvas');
  const dial = $('.instrument-dial');
  const leader = $('.part-leader');
  const archive = $('#certificates');
  const base = $('.cert-base');
  const stack = $('.cert-stack');
  const cards = [...stack.querySelectorAll('.cert-card')];
  const scrollwork = $('.cert-engraving');
  const seam = $('.archive-seam');
  const rose = $('.cert-guilloche');
  const wreath = $('.cert-wreath');
  const pi = Math.PI;
  const tau = 2*pi;
  const clamp = n => Math.max(0,Math.min(n,1));
  const mix = (a,b,t) => a+(b-a)*t;
  const smooth = (a,b,n) => {
    const t = clamp((n-a)/(b-a));
    return t*t*(3-2*t);
  };

  // A folded engraved edge between enamel and paper. Draw the linework
  // once and scroll the entire print as one layer.
  const ns = 'http://www.w3.org/2000/svg';
  const border = document.createElementNS(ns,'g');
  for (let i=0; i<23; i++) {
    const thread = document.createElementNS(ns,'path');
    const h = 115-i*4.2;
    thread.setAttribute('d','M-1 '+h+' C 390 '+(260-i*12)+' 607 '+(-24+i*10)+
      ' 962 85 S 1640 '+(201-i*7)+' 2001 '+(80-i*1.6));
    thread.setAttribute('vector-effect','non-scaling-stroke');
    thread.setAttribute('stroke',i===1 ? '#ffd538' : '#8cc4ff');
    thread.setAttribute('opacity',i===1 ? '.95' : String(.65-i*.025));
    border.append(thread);
  }
  seam.append(border);

  // Two families of closed curves like the engraved borders on a diploma.
  // Rasterize only when the paper changes size. Subsequent turns and scrolls
  // use compositor transforms, even while every card is in flight.
  function engrave(sheet, size, outer) {
    if (sheet.width === size && sheet.height === size) return;
    sheet.width = sheet.height = size;
    const ctx = sheet.getContext('2d');
    if (!ctx) return;
    ctx.translate(size/2, size/2);
    ctx.scale(size/1000,size/1000);
    const paths = outer ? 18 : 36;
    const count = 720;
    ctx.lineWidth = outer ? 1.25 : 1;
    ctx.strokeStyle = outer ? '#b18937' : '#244ed3';
    for (let i = 0; i < paths; i++) {
      const u = i/(paths-1);
      const curve = new Path2D();
      for (let j = 0; j <= count; j++) {
        const a = j*tau/count;
        const h = u*pi*1.5;
        const lobes = outer ? 12 : 9;
        const r = outer
          ? 370+53*u+54*Math.sin(lobes*a+h)
          : 326+32*u+76*Math.sin(lobes*a+h)+18*Math.cos(18*a-h);
        const warp = a + Math.cos(lobes*a+h)*(outer ? .12 : .17);
        curve.lineTo(r*Math.cos(warp),r*Math.sin(warp));
      }
      curve.closePath();
      ctx.globalAlpha = outer ? .26 : .29;
      ctx.stroke(curve);
    }
    if (outer) {
      ctx.globalAlpha = .84;
      ctx.fillStyle = '#a87409';
      for (let i = 0; i < 24; i++) {
        ctx.rotate(tau/24);
        ctx.beginPath();
        ctx.moveTo(0,-425); ctx.lineTo(-3,-413);
        ctx.lineTo(0,-401); ctx.lineTo(3,-413);
        ctx.fill();
      }
    }
  }
  let engravingSize;
  const drawInner = () => engrave(rose,engravingSize,false);
  const drawOuter = () => engrave(wreath,engravingSize,true);
  const engraver = new ResizeObserver(([entry]) => {
    const size = Math.round(Math.min(1440,entry.contentRect.width*Math.max(1.5,devicePixelRatio)));
    if (!size) return;
    engravingSize = size;
    if (!running) layout(position);
    // Each die has an independent idle slot, away from the initial scroll.
    window.PortfolioScenes.whenStill(drawInner);
    window.PortfolioScenes.whenStill(drawOuter);
  });
  engraver.observe(scrollwork);

  let position = 0, progress = 0, arrival = 1, awake = false, running = false;
  let source, destination, centerScan, width=0, height=0, extra=0, titleAbove=false;
  const light = { x:0, y:0, r:0, strength:0, spin:0, p:0 };
  let settledAt = 1, current = 0, foldedAway = false;
  function syncStamp() {
    window.PortfolioStamp?.archive(progress, -tau*position/cards.length, awake);
  }
  // A virtual spindle. The front sheet stands clear of its neighbours,
  // the two immediately behind tip outwards. The far sheets show their
  // cobalt reverses, crossing the seam edge-on behind the active scan.
  function showCards() {
    const total = cards.length;
    const turn = position*tau/total;
    light.spin = turn;
    rose.style.transform = 'rotate('+(turn*.38+(1-arrival)*1.85)+'rad)';
    wreath.style.transform = 'rotate('+(-turn*.26-(1-arrival)*1.34)+'rad)';
    scrollwork.style.opacity = running ? smooth(.32,.8,progress) : 1;
    const slot = tau/total;
    const shift = .5-.5*Math.cos(position*tau);
    if (!arrival) {
      // Keep the stack itself in the tab order throughout the handoff.
      if (!foldedAway) cards.forEach(card => { card.style.visibility = 'hidden'; });
      foldedAway = true;
      return;
    }
    foldedAway = false;
    const spread = Math.min(width,light.r*2.6);
    cards.forEach((card,i) => {
      const angle = i*slot-turn;
      const side = Math.sin(angle);
      const depth = (1-Math.cos(angle))*.5;
      // Roll the two passing leaves edge-out as they exchange places.
      // Their projected silhouettes separate before their paint order flips.
      const offsetSlots = Math.abs(i-position) % total;
      const distance = Math.min(offsetSlots,total-offsetSlots);
      const pass = shift*smooth(.08,.46,distance)*(1-smooth(.55,.94,distance))*arrival;
      const far = smooth(.38,.86,depth);
      const lift = smooth(.025,.29,depth);
      // The brass-edged jackets rise through the ring a little before
      // the selected paper, which opens last, directly towards the viewer.
      const offset = .15*(1-depth);
      const deploy = smooth(offset,offset+.76,arrival);
      const folded = 1-deploy;
      const spin = 174*folded;
      const orbit = Math.sin(pi*deploy);
      const x = width*(side*(.31+.132*far)*deploy + Math.sign(side)*pass*.105) + folded*side*.14*spread
        + (centerScan ? (light.x-centerScan.x)*folded : 0);
      const tuck = .19*far*smooth(.72,1,deploy);
      const y = height*(-.016 - .155*depth + tuck + .05*folded - pass*.048 - (.16+depth*.29)*orbit);
      const rise = centerScan ? (light.y-centerScan.y)*folded : 0;
      const rx = -1+depth*8 + folded*38;
      const ry = -side*(53+76*far)-Math.sign(side)*pass*24+spin;
      const rz = side*(14+far*3)+folded*(side*26-7);
      card.classList.toggle('is-reversed',Math.cos(ry*pi/180)<0);
      const scale = (1-.225*lift-.29*depth-.135*pass)*(.09+.91*deploy);
      card.style.transform = 'translate3d('+x.toFixed(2)+'px,'+(y+rise).toFixed(2)+'px,0) '+
        'perspective(1000px) rotateZ('+rz.toFixed(2)+'deg) rotateY('+ry.toFixed(2)+'deg) '+
        'rotateX('+rx.toFixed(2)+'deg) scale('+scale.toFixed(4)+')';
      // Depth order only changes when two sheets pass each other.
      card.style.zIndex = total+1-Math.floor(distance*2);
      const opaque = smooth(0,.16,deploy);
      card.style.opacity = opaque;
      card.style.visibility = opaque > .01 ? '' : 'hidden';
    });
  }

  function layout(value) {
    position = value;
    if (!running) {
      width = stack.offsetWidth;
      height = stack.offsetHeight;
    }
    showCards();
    syncStamp();
  }
  function beginInteraction() {
    if (arrival === 1 || !running || current <= 0) return;
    // Keep the controls in the visitor’s hands. When they scroll back,
    // retrace the shortened entrance continuously from this exact point.
    settledAt = current;
    follow(current);
  }

  function center(r) {
    return { x:r.left+r.width*.5, y:r.top+scrollY+r.height*.5 };
  }
  function measure() {
    const start = stage.getBoundingClientRect();
    const end = base.getBoundingClientRect();
    const paper = stack.getBoundingClientRect();
    const title = $('.cert-head').getBoundingClientRect();
    titleAbove = title.left < paper.right && title.bottom < paper.top;
    const edge = archive.getBoundingClientRect().top + scrollY;
    source = { ...center(start), edge:start.left*.4, size:Math.min(start.width,start.height) };
    source.y = window.PortfolioReel.stageY(true)+start.height*.5;
    centerScan = center(paper);
    destination = { ...center(end), size:end.width/.838 };
    width = paper.width;
    height = paper.height;
    // Cross the side margin when extra rows (skills, grades or a phone
    // layout) make the journey longer than the two facing illustrations.
    extra = Math.max(0,edge-source.y-source.size*.68);
  }

  function follow(value) {
    if (!source) return;
    current = value;
    if (value === 0 || value === 1) settledAt = 1;
    value = clamp(value/settledAt);
    const stacked = innerWidth <= 1020;
    const longRoute = stacked || extra > 140;
    const takeoff = longRoute ? Math.min(.30,source.size*.50/(destination.y-source.y)) : .32;
    const landing = longRoute ? 1-Math.min(.60,(destination.y-source.y-extra)*.65/(destination.y-source.y)) : .36;
    const leave = clamp(value/takeoff);
    const arrive = clamp((value-landing)/(1-landing));
    const crossing = smooth(takeoff,landing,value);
    // Keep the ring nearly edge-on while it runs alongside the copy.
    progress = longRoute ? .42*leave+.04*crossing+.54*arrive : value;
    const edge = Math.max(9,source.edge);
    let x = mix(source.x,destination.x,smooth(0,1,value));
    let y = mix(source.y,destination.y,value);
    // On a phone the title sits above the scans. Slide past it while the
    // bezel is narrow, then turn into the open space below the lettering.
    const toScan = titleAbove
      ? smooth(landing - source.size*.55/(destination.y-source.y),landing+.11*(1-landing),value)
      : smooth(.50,.76,progress);
    // In two columns the ring has a clear path straight to the paper.
    // Keep its centre in view as the seam passes underneath it.
    if (!stacked) y = mix(source.y,centerScan.y,1.22*value);
    y = mix(y,centerScan.y,toScan);
    y += (destination.y-centerScan.y)*smooth(.76,1,progress);
    let size = mix(source.size,destination.size,smooth(.48,1,progress));
    if (longRoute) {
      x = mix(mix(source.x,edge,smooth(0,1,leave)),destination.x,smooth(.08,.47,arrive));
      const retract = smooth(.04,.98,leave)*(1-smooth(.03,.62,arrive));
      size = mix(size,Math.min(142,source.size*.32),retract);
      // Allow for the changing projected width of the turned bezel,
      // including the thin profile that rolls along a phone margin.
      const tilt = smooth(.24,.44,progress)-smooth(.44,.62,progress);
      const halfWidth = size*.47*Math.abs(Math.cos(tilt*1.528));
      x = Math.max(x,halfWidth+size*.036+2);
    } else {
      x -= Math.sin(pi*value)*source.size*.16*(1-toScan);
      size *= 1+.13*Math.sin(tau*progress);
    }
    // Thread the ring through the gap between the blueprints and the
    // sheets. As it slows, their axes line up in document space.
    light.x = x;
    light.y = y;
    light.r = size*.423;
    light.strength = smooth(.03,.31,progress)*(1-smooth(.8,1,progress));
    if (longRoute) light.strength *= 1-.8*smooth(.28,.4,progress)*(1-smooth(.51,.6,progress));
    light.p = progress;
    seam.style.transform = 'translate3d('+(-19+17*value)+'%,0,0)';
    canvas.style.transform = progress === 0 ? '' : 'translate3d('+(x-source.x).toFixed(2)+'px,'+
      (y-source.y).toFixed(2)+'px,0) scale('+(size/source.size).toFixed(4)+')';
    leader.style.opacity = 1-smooth(0,.03,progress);
    dial.style.opacity = 1-smooth(.08,.62,progress);
    dial.style.rotate = progress*105+'deg';
    stage.classList.toggle('is-departing',progress>.03);
    arrival = clamp((progress-.434)/.566)*(longRoute ? smooth(.46,.58,progress) : 1);
    awake = progress > 0 && (progress < 1 || destination.y-scrollY > -destination.size*.27);
    syncStamp();
    showCards();
  }
  function mount() {
    running = true;
    measure();
    const trigger = ScrollTrigger.create({
      // Start after the first resting view, even on a short phone.
      start: () => {
        measure();
        const small = innerWidth <= 1020;
        const top = $('#notebook').getBoundingClientRect().top+scrollY-$('.mast').offsetHeight;
        const centerY = small ? Math.min(innerHeight*.38,source.size*.7) : innerHeight*.4;
        return Math.max(top+window.PortfolioReel.travel+innerHeight*.13,source.y-centerY);
      },
      end: () => Math.min(archive.getBoundingClientRect().top+scrollY-$('.mast').offsetHeight-16,
        destination.y-innerHeight*(innerWidth <= 920 ? .62 : .76)),
      onRefresh(self) { measure(); follow(self.progress); },
      onUpdate(self) { follow(self.progress); },
    });
    // The stage and the turntable never need separate WebGL contexts.
    const observer = new IntersectionObserver(([entry]) => {
      if (!running) return;
      scrollwork.classList.toggle('is-live',entry.isIntersecting);
      if (progress < 1) return;
      awake = entry.isIntersecting;
      syncStamp();
    },{rootMargin:'75px'});
    observer.observe(base);
    follow(trigger.progress);
    return () => {
      running = awake = false;
      settledAt = 1;
      progress = 0;
      arrival = 1;
      observer.disconnect();
      trigger.kill();
      light.p = light.strength = 0;
      seam.style.removeProperty('transform');
      scrollwork.classList.remove('is-live');
      canvas.style.removeProperty('transform');
      for (const el of [leader,dial]) el.style.removeProperty('opacity');
      dial.style.removeProperty('rotate');
      stage.classList.remove('is-departing');
      showCards();
      syncStamp();
    };
  }
  window.PortfolioArchive = { mount, layout, syncStamp, beginInteraction, light };
})();
