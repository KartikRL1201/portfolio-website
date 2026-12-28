// Once the KL lands, wind its particles into a fine interference pattern.
// This vertex pass uses the existing Assembly context and seed buffer.
(() => {
  const filaments = `
    float line = floor(float(gl_VertexID)/512.);
    float v = mod(float(gl_VertexID),512.)/512.;
    float strand = line/45.;
    float sheets = max(0.,1.-abs(topic-1.));
    float lobes = max(0.,topic-1.);
    float drift = time*.13 + yaw;
    float a = tau * v + time*.05 + strand*.46;
    float phase = a*3. + drift + strand*3.8;
    float r = 1.02 + .23*strand + .27*sin(phase);
    float z = .3*cos(phase)+.16;
    vec3 ribbon = vec3(cos(a)*r,sin(a)*r,z);
    ribbon.xy *= vec2(1.37,.87);
    ribbon.xy = rot(.48 + drift*.43)*ribbon.xy;
    // The same strands lay down traces on Build's board, then fold into
    // a four-lobed orbit around the moving nodes on Practice.
    vec2 p2 = vec2(cos(a),sin(a));
    vec2 trace = sign(p2)*pow(abs(p2),vec2(.5));
    trace.y = trace.y*.52 + (strand-.5)*1.06;
    trace.x *= 1.02 + .21*cos(a*2.+drift);
    trace = rot(-.29 + .14*sin(drift))*trace;
    vec2 knots = p2*(1.05 + .36*cos(4.*a+strand*3.+drift)+strand*.24);
    p = mix(ribbon,vec3(trace,.42*sin(a*2.+drift)),sheets);
    p = mix(p,vec3(rot(drift*.32)*knots,.34*sin(a*4.+drift)),lobes);
    p.xy = rot(pitch+scatter*.48)*p.xy;
    float crest = pow(.5+.5*cos(a*3.-time*1.35+strand*2.4),9.);
    float front = smoothstep(-.3,.44,p.z);
    float bright = pow(.5+.5*cos(strand*12.+drift),2.);
    float fleck = step(.985,seed.y);
    p.xy *= 1.+scatter*(.19+.28*strand);
    if(fleck>0.) p.xy *= 1.+seed.x*.31;
    vec2 delta = p.xy - (pointer-center)*vec2(1.,-1.)/radius;
    p.xy += delta*.54*exp(-dot(delta,delta)*5.);
    p.xy *= 1.+morph*.34;
    vec2 ext = abs(p.xy);
    float edge = (1.-smoothstep(1.16,1.62,ext.x))*(1.-smoothstep(.87,1.31,ext.y));
    ink.rgb = mix(vec3(.07,.37,.88),vec3(.58,.96,1.),.18+front*.31+crest*.36+fleck*.15);
    if(fleck>0. && seed.x>.62) ink.rgb = gold;
    size = 1.27+.5*front+crest*.85+fleck*1.54;
    alpha = edge*(.28+.27*front+bright*.22+crest*.28+fleck*.48)*(.94+scatter*.45);
  `;

  const stamp = document.querySelector('.stamp-stage');
  const spread = document.querySelector('.notebook-spread');
  // Collapse the inactive pages before ScrollTrigger measures the gallery.
  spread.dataset.deck = 'active';
  const button = document.querySelector('.stamp-pulse');
  const scale = document.querySelector('.instrument-scale');
  const vernier = document.querySelector('.instrument-vernier');
  const leader = document.querySelector('.part-leader');
  const [line, spark] = leader.querySelectorAll('path');
  const state = { progress: .5, topic: 0, impulse: 0 };
  const desktop = matchMedia('(min-width:1021px)');
  let row, endpoint, origin, topicTween;

  // Use untransformed offsets. Row reveals and pin travel never need a
  // layout read in the model's render loop.
  function relativePosition(el) {
    let x = 0, y = 0;
    for (; el && el !== spread; el = el.offsetParent) {
      x += el.offsetLeft;
      y += el.offsetTop;
    }
    return { x, y };
  }
  function measure() {
    endpoint = null;
    if (!row || !desktop.matches || !row.offsetWidth) return;
    origin = relativePosition(stamp);
    endpoint = relativePosition(row);
    endpoint.x -= 8;
    endpoint.y += parseFloat(getComputedStyle(row).paddingTop) + 12;
  }
  function setPart(selected) {
    if (row === selected) return;
    row = selected;
    line.removeAttribute('d');
    spark.removeAttribute('d');
    measure();
    if (endpoint && document.documentElement.dataset.motion === 'on') {
      spark.getAnimations().forEach(a => a.cancel());
      spark.animate([{ strokeDashoffset: .12 }, { strokeDashoffset: -.88 }], {
        duration: 1050, easing: 'cubic-bezier(.45,0,.25,1)', iterations: 2,
      });
    }
  }
  function telemetry({ pin, impulse }) {
    state.impulse = impulse;
    if (!pin || !endpoint) return;
    const x = Math.round(pin.x + origin.x);
    const y = Math.round(pin.y + origin.y + window.PortfolioReel.balance);
    const endX = endpoint.x;
    const endY = endpoint.y;
    const bend = Math.min(56, Math.max(0,(endX-x)/3));
    const d = 'M'+x+' '+y+' H'+(endX-bend*2)+' C'+(endX-bend)+' '+y+' '+
      (endX-bend)+' '+endY+' '+endX+' '+endY;
    line.setAttribute('d', d);
    spark.setAttribute('d', d);
  }
  function select(index) {
    button.setAttribute('aria-label', ['Spin rings','Lift layers','Send pulse'][index]);
    setPart(null);
    topicTween?.kill();
    if (document.documentElement.dataset.motion !== 'on') state.topic = index;
    else topicTween = gsap.to(state, { topic: index, duration: .91, ease: 'power3.inOut' });
  }
  button.addEventListener('click', () => {
    window.PortfolioStamp?.pulse();
    button.querySelector('svg').animate([{ rotate: '0deg' }, { rotate: '360deg' }], {
      duration: 1150, easing: 'cubic-bezier(.5,0,.2,1)',
    });
  });
  new ResizeObserver(measure).observe(spread);

  function mount() {
    function follow({ progress }) {
      state.progress = progress;
      scale.style.rotate = (progress*200-100)+'deg';
      vernier.style.rotate = (60-progress*120)+'deg';
      window.PortfolioStamp?.scrub(progress);
    }
    ScrollTrigger.create({
      start: () => window.PortfolioReel.stageY()-innerHeight,
      end: () => window.PortfolioReel.stageY(true)+stamp.offsetHeight,
      onRefresh(self) { measure(); follow(self); }, onUpdate: follow,
    });
    return () => {
      topicTween?.kill();
      state.impulse = 0;
      state.topic = Number(spread.dataset.activeSheet);
      scale.style.removeProperty('rotate');
      vernier.style.removeProperty('rotate');
      setPart(null);
    };
  }
  window.PortfolioInstrument = { state, filaments, mount, select, setPart, telemetry };
})();
