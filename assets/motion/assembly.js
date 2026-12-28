// Two scroll transitions share a point buffer. Each point knows where it
// came from in the portrait, and its place in the KL gyroscope.
(() => {
  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 seed;
    uniform vec2 viewport, center, pointer;
    uniform float time, radius, yaw, pitch, scatter, morph, pixel, fade, topic;
    uniform highp int pass;
    out vec4 ink;
    out vec3 normal, local;
    const float tau = 6.2831853;
    mat2 rot(float a) { float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }

    void main() {
      vec3 p;
      vec3 blue=vec3(.075,.27,1.), ice=vec3(.5,.86,1.), gold=vec3(1.,.73,.14);
      float size=1., alpha=1.;
      normal=vec3(0.);
      local=position;
      if(pass==0) {
        // Convert the photograph to a cloud, then fold it into a relief map.
        float t=smoothstep(.02, .95, morph*1.25-seed.z*.22);
        float lift=sin(t*3.14159);
        vec2 uv=seed.xy*2.-1.;
        float ridge=abs(uv.x+.43*uv.y-.12*sin(uv.y*4.)+.15);
        float mountain=exp(-4.4*pow(ridge,1.35))*(1.-.64*abs(uv.y+.1));
        mountain+=.48*exp(-7.*dot(uv-vec2(.42,.04),uv-vec2(.42,.04)));
        mountain*=1.+.09*sin(11.*uv.x+5.*uv.y)+.06*sin(16.*uv.y-4.*uv.x);
        vec3 hill=vec3(.84*uv.x+.56*uv.y,.21*uv.x-.24*uv.y+mountain*.84-.16,.58*uv.y-.4*uv.x);
        hill.xz=rot((1.-t)*1.7)*hill.xz;
        p=mix(vec3(position.xy,(seed.y-.5)*.06),hill,t);
        float spin=(seed.x-.5)*tau+time*.25;
        p+=lift*vec3(sin(spin+seed.y*3.)*1.3,cos(spin)*.65,(seed.z-.5)*1.7);
        p.xy=rot(lift*(seed.y-.5)*3.)*p.xy;
        vec3 portrait=mix(vec3(.07,.14,.35),vec3(.98,.99,1.),position.z);
        vec3 land=mix(vec3(.07,.37,.37),vec3(.61,1.,.71),min(1.,mountain+.18));
        if(fract(uv.y*23.)<.14) land*=1.65;
        ink.rgb=mix(mix(portrait,land,t),mix(blue,ice,seed.y),lift*.92);
        size=1.75+seed.z*1.35;
        alpha=(.85-.48*lift)*(.6+position.z*.6);
      } else if(pass==1) {
        // Three independently precessing gimbals. Each consists of many
        // fine twisted filaments, with bright machined edges and passing sparks.
        float ring=floor(seed.z*3.);
        float s=fract(seed.z*3.);
        float strand=floor(seed.y*36.)/35.;
        float a=seed.x*tau+time*(.12+ring*.05)+yaw*.55;
        float winding=3.*a+strand*2.75+time*.36;
        float r=.83+ring*.26+.085*cos(winding)+.065*strand;
        p=vec3(r*cos(a),r*sin(a),.14*sin(winding));
        p.yz=rot(.45+ring*.51+.19*sin(.55*time+ring)+pitch)*p.yz;
        p.xy=rot(ring*2.21+.32+yaw*.52)*p.xy;
        p.xz=rot(yaw*.8+.12*sin(.37*time))*p.xz;
        float spark=pow(max(0.,cos(a*2.-time*1.8+ring*1.5)),12.);
        float shine=.12+.88*pow(.5+.5*sin(winding+1.),3.);
        float rim=step(.975,strand)+1.-step(.025,strand);
        ink.rgb=mix(blue,ice,shine*.78+rim*.22);
        if(s>.96) ink.rgb=gold;
        size=.9+1.05*shine+.7*spark+rim*.38;
        alpha=.3+shine*.39+spark*.27+rim*.25;
        if(s<.18){
          p*=1.+pow(s/.18,4.)*1.15;
          p.z+=(seed.y-.5)*1.7;
          size=.9+seed.y*1.5;
          alpha=.22+spark*.45;
        }
        p*=1.+scatter*(.35+seed.y*1.65);
        p.xy=rot(scatter*(seed.y-.5)*4.)*p.xy;
        p.z+=scatter*(seed.z-.5)*2.;
      } else if(pass==4) {
        ${window.PortfolioInstrument.filaments}
      } else if(pass==5) {
        // Run the dial's filaments through the detached ring. A helix of
        // printed lines unfurls as the spindle opens on the paper.
        float t = morph;
        float u = mod(float(gl_VertexID),512.)/512.;
        float i = floor(float(gl_VertexID)/512.) / 35.;
        float a = u*tau + time*.33 + t*6.;
        float braid = a*3.-i*4.3+t*8.+time*.43;
        float deploy = smoothstep(.53,.8,t);
        float r = .91+.19*cos(braid)+.1*i;
        p = vec3(r*cos(a),r*sin(a),.16*sin(braid)*(.33+i));
        float edge = smoothstep(.24,.44,t)*(1.-smoothstep(.44,.62,t));
        p.xz = rot(-edge*1.54)*p.xz;
        p.xy = rot(.045*sin(time))*p.xy;
        float spark = pow(.5+.5*cos(2.*a-2.7*time+i*2.7),10.);
        float v = fract(2.*u+floor(i*10.)*.1+time*.21);
        float loop = a*2.+i*3.+v+time*.27+yaw;
        float d = .65+v*.65;
        vec3 wax = vec3(cos(loop)*d,(v-.5)*1.72+.23*sin(loop),sin(loop)*d*.55);
        p = mix(p,wax,deploy);
        p.z *= .6;
        float dust = step(.95,seed.y);
        p.xy *= 1.+dust*seed.z*.33;
        float frost = .21+.61*pow(.5+.5*cos(braid+2.*i),2.)+.26*spark;
        vec3 foil = mix(vec3(.035,.14,.68),vec3(.18,.55,.97),frost);
        ink.rgb = mix(mix(blue,ice,frost),foil,deploy);
        if(i>.92 || dust>.5 && seed.x<.56) ink.rgb = mix(gold,vec3(.8,.46,.02),deploy);
        alpha = (.46+.38*spark+.14*dust)*(1.-deploy*.31);
        size = 1.27+.61*spark+1.07*dust;
      } else {
        // The same extruded KL shapes used by the physical Profile instrument.
        p=position;
        p.x+=sign(float(pass)-2.5)*scatter*.67;
        float turn=yaw*.68+scatter*3.7+.14*sin(time*.54);
        mat2 ry=rot(turn), rx=rot(pitch+.14*cos(time*.63)), rz=rot(.11+.09*sin(time*.37));
        p.xz=ry*p.xz; p.yz=rx*p.yz; p.xy=rz*p.xy;
        normal=seed;
        normal.xz=ry*normal.xz; normal.yz=rx*normal.yz; normal.xy=rz*normal.xy;
        ink.rgb=vec3(0.,step(.97,abs(seed.z)),0.);
      }
      float perspective=4.5/max(1.,4.5-p.z);
      vec2 screen=center+p.xy*vec2(1.,-1.)*radius*perspective;
      if(pass<2){
        vec2 d=(screen-pointer)/radius;
        float force=exp(-dot(d,d)*20.);
        screen+=force*d*radius*1.35;
        ink.rgb+=vec3(.42,.33,.06)*force;
      }
      gl_PointSize=clamp(size*pixel*perspective*clamp(radius/246.,.64,1.5),1.,7.);
      gl_Position=vec4(screen/viewport*vec2(2.,-2.)+vec2(-1.,1.),-p.z*.19,1.);
      ink.a=alpha*fade;
    }`;
  const fragment = `#version 300 es
    precision highp float;
    uniform highp int pass;
    in vec4 ink;
    in vec3 normal, local;
    out vec4 color;
    void main(){
      if(pass<2 || pass>=4) {
        vec2 uv=gl_PointCoord-.5;
        float edge=1.-smoothstep(.095,.25,dot(uv,uv));
        color=vec4(ink.rgb,ink.a*edge);
      } else {
        vec3 n=normalize(normal);
        vec3 v=normalize(vec3(-local.xy*.3,1.));
        vec3 reflected=reflect(-v,n);
        float glint=pow(abs(sin(reflected.y*4.+reflected.x*2.+local.x*1.6)),10.);
        float side=.5+.5*dot(n,normalize(vec3(-.45,.8,.75)));
        vec3 metal=mix(vec3(.02,.07,.36),vec3(.24,.56,1.),side*side);
        metal+=glint*vec3(.45,.7,1.);
        vec3 brass=mix(vec3(1.,.49,.0),vec3(1.,.93,.42),clamp(.52+local.y*.98-local.x*.41,0.,1.));
        brass+=glint*vec3(.13,.17,.26);
        color=vec4(mix(metal,brass,ink.g),ink.a);
      }
    }`;

  function cloud(image, count, data) {
    const source = document.createElement('canvas');
    source.width = 220;
    source.height = 300;
    const ctx = source.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, 220, 300);
    const rgba = ctx.getImageData(0, 0, 220, 300).data;
    const samples = [];
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] > 96) samples.push(i / 4);
    }
    let state = 9701;
    function rand() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    for (let i = 0; i < count; i++) {
      const idx = samples[Math.floor(rand() * samples.length)] || 0;
      const j = i * 6;
      data[j] = (idx % 220 + rand() - 110) / 150;
      data[j+1] = (150 - Math.floor(idx / 220) + rand()) / 150;
      data[j+2] = (rgba[idx*4] + rgba[idx*4+1] * 2 + rgba[idx*4+2]) / 1020;
      data[j+3] = rand();
      data[j+4] = rand();
      data[j+5] = rand();
    }
  }

  async function createField(canvas, image, signal) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return null;
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    // Wait for the GPU in the background. Synchronous link checks can
    // otherwise stall the very first scroll through the cover.
    while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      if (signal.aborted || gl.isContextLost()) return null;
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('Assembly shader', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const u = {};
    for (const name of ['pass','viewport','center','pointer','time','radius','yaw','pitch','scatter','morph','pixel','fade','topic']) {
      u[name] = gl.getUniformLocation(program, name);
    }
    const crest = window.KLStampFactory.createStampGroup(window.KLThree,
      { scale: .029, depth: .17, bevelThickness: .022, bevelSize: .016 });
    const count = innerWidth < 760 ? 27000 : 52000;

    const meshes = crest.group.children.map(child => child.geometry);
    const data = new Float32Array(count * 6 + meshes.reduce((n, m) => n + m.attributes.position.count * 6, 0));
    cloud(image, count, data);
    let offset = count * 6;
    for (const mesh of meshes) {
      const { position, normal } = mesh.attributes;
      for (let i = 0; i < position.count; i++) {
        data.set(position.array.subarray(3*i, 3*i+3), offset);
        data.set(normal.array.subarray(3*i, 3*i+3), offset+3);
        offset += 6;
      }
    }
    crest.dispose();
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    gl.enable(gl.BLEND);
    // Submit one invisible vertex now, while there is no scroll deadline.
    // Drivers can defer native pipeline compilation until the first draw.
    gl.uniform2f(u.viewport, 1, 1);
    gl.uniform1f(u.radius, 1);
    gl.uniform1i(u.pass, 0);
    gl.drawArrays(gl.POINTS, 0, 1);
    let mastHeight;
    return {
      resize(w, height, header) {
        // The mast is opaque. Keep it outside the drawing buffer.
        mastHeight = header;
        const h = Math.max(1, height - header);
        const pixel = Math.min(1.6, devicePixelRatio, Math.sqrt(1900000 / (w*h)));
        canvas.width = Math.round(w * pixel);
        canvas.height = Math.round(h * pixel);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.viewport, w, h);
        gl.uniform1f(u.pixel, pixel);
      },
      draw(x, y, radius, time, yaw, pitch, scatter, pointer, fade, morph) {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(u.center, x, y - mastHeight);
        gl.uniform2f(u.pointer, pointer.x, pointer.y - mastHeight);
        gl.uniform1f(u.time, time);
        gl.uniform1f(u.yaw, yaw);
        gl.uniform1f(u.pitch, pitch);
        gl.uniform1f(u.scatter, scatter);
        gl.uniform1f(u.radius, radius);
        gl.uniform1f(u.fade, fade);
        gl.uniform1f(u.morph, morph);
        gl.enable(gl.DEPTH_TEST);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (morph < 0) {
          let first = count;
          meshes.forEach((mesh,i) => {
            gl.uniform1i(u.pass, 2+i);
            gl.drawArrays(gl.TRIANGLES, first, mesh.attributes.position.count);
            first += mesh.attributes.position.count;
          });
          gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        } else gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.uniform1i(u.pass, morph < 0 ? 1 : 0);
        gl.drawArrays(gl.POINTS, 0, count);
        gl.depthMask(true);
      },
      illuminate(x, y, radius, time, pointer, fade, { progress, topic, impulse }) {
        gl.disable(gl.DEPTH_TEST);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform2f(u.center, x, y - mastHeight);
        gl.uniform2f(u.pointer, pointer.x, pointer.y - mastHeight);
        gl.uniform1f(u.time, time);
        gl.uniform1f(u.yaw, progress*2.8);
        gl.uniform1f(u.pitch, (progress-.5)*1.6);
        gl.uniform1f(u.scatter, impulse);
        gl.uniform1f(u.radius, radius);
        gl.uniform1f(u.fade, fade);
        gl.uniform1f(u.morph, Math.abs(progress-.5));
        gl.uniform1f(u.topic, topic);
        gl.uniform1i(u.pass, 4);
        gl.drawArrays(gl.POINTS, 0, 46*512);
      },
      transport(light, scroll, time) {
        gl.disable(gl.DEPTH_TEST);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform2f(u.center,light.x,light.y-scroll-mastHeight);
        gl.uniform1f(u.time,time);
        gl.uniform1f(u.yaw,light.spin);
        gl.uniform1f(u.morph,light.p);
        gl.uniform1f(u.radius,light.r);
        gl.uniform1f(u.fade,light.strength);
        gl.uniform1i(u.pass,5);
        gl.drawArrays(gl.POINTS,0,36*512);
      },
      clear() { gl.clear(gl.COLOR_BUFFER_BIT); },
      dispose() {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }

  const clamp = n => Math.min(1, Math.max(0, n));
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, n) {
    const t = clamp((n - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  window.mountAssembly = function mountAssembly() {
    const lab = document.querySelector('#assembly');
    const stage = lab.querySelector('.assembly-stage');
    const button = lab.querySelector('.assembly-control');
    const dial = lab.querySelector('.assembly-dial');
    const fallback = lab.querySelector('.assembly-fallback');
    const prints = lab.querySelector('.assembly-prints');
    const photo = document.querySelector('.cutout');
    const depth = photo.closest('.photo-depth');
    const cover = photo.closest('.cover');
    const work = document.querySelector('.work-band');
    const terrain = work.querySelector('.terrain-plate .plate-art');
    const stamp = document.querySelector('.stamp-stage');
    const controller = new AbortController();
    const { signal } = controller;
    const canvas = document.createElement('canvas');
    canvas.className = 'assembly-field';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    work.after(canvas);
    const art = [...work.querySelectorAll('.work-entry .plate-art > img')].map(source => {
      const img = new Image();
      img.alt = '';
      img.decoding = 'async';
      img.loading = 'lazy';
      img.src = source.src;
      prints.append(img);
      return img;
    });

    let field, frame, previous = 0, mastHeight;
    let width, height, stageHeight, top, release, dockEnd, workTop, revealLength, face, hill, target;
    let phase = 0, pulseAt = -Infinity, burstAt = -Infinity;
    let drag, dragged, turn = 0, yaw = 0, pitch = 0;
    const pointer = { x: -1000, y: -1000 };

    function wake() {
      if (!frame && !signal.aborted && !document.hidden) frame = requestAnimationFrame(paint);
    }
    function anchor(el, scale) {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: scrollY + r.top + r.height / 2,
        r: Math.min(r.width, r.height) * scale };
    }
    function measure() {
      const bounds = lab.getBoundingClientRect();
      top = bounds.top + scrollY;
      stageHeight = stage.offsetHeight;
      release = top + bounds.height - stageHeight;
      workTop = work.getBoundingClientRect().top + scrollY;
      const header = document.querySelector('.mast').offsetHeight;
      revealLength = Math.max(1, innerHeight - header - 28);
      // Ignore the temporary projection into the laptop screen.
      const portrait = photo.closest('.portrait');
      let x = portrait.offsetWidth / 2, y = portrait.offsetHeight * .51;
      for (let el = portrait; el && el !== cover; el = el.offsetParent) {
        x += el.offsetLeft;
        y += el.offsetTop;
      }
      face = { x, y: workTop - cover.offsetHeight + y, r: photo.offsetHeight / 2 };
      hill = anchor(terrain || work.querySelector('.plate-art'), .585);
      target = anchor(stamp, .392);
      target.y = window.PortfolioReel.stageY()+stamp.offsetHeight*.5;
      dockEnd = Math.min(target.y - innerHeight * .52,
        stamp.closest('.notebook-band').getBoundingClientRect().top + scrollY - header - 24);
      art.forEach(img => img.style.width = Math.min(innerWidth * (innerWidth < stageHeight ? .32 : .205), stageHeight * .34) + 'px');
      if (width !== innerWidth || height !== innerHeight || mastHeight !== header) {
        mastHeight = header;
        width = innerWidth;
        height = innerHeight;
        field?.resize(width, height, mastHeight);
      }
      wake();
    }

    function portrait(scroll, progress, pulse) {
      const fade = Math.max(pulse, smooth(.015, .19, progress)) * (1 - smooth(.8, 1, progress));
      const drift = smooth(.15, .58, progress);
      const land = smooth(.52, .9, progress);
      const morph = Math.max(smooth(.17, .81, progress), pulse * .34);
      const x = mix(mix(face.x, width * .51, drift), hill.x, land);
      const y = mix(mix(face.y - scroll, height * .42, drift), hill.y - scroll, land);
      const radius = mix(face.r, hill.r, land);
      field.draw(x, y, radius, phase, 0, 0, 0, pointer, fade, morph);
    }

    function assemble(scroll, burst) {
      const arrive = smooth(top - height * .95, top, scroll);
      const dock = smooth(release, dockEnd, scroll);
      const travel = clamp((scroll - top) / (release - top));
      const center = stageHeight * .52;
      const scale = Math.min(width * .29, stageHeight * .295);
      const view = yaw + (travel - .3) * 1.25 - (1 - arrive) * 2.5;
      // Meet the Profile sculpture face-on, including after a full drag.
      const revolution = Math.PI * 2 / .68;
      const next = (Math.round(turn / revolution) + 1) * revolution;
      const rotation = mix(view, next, smooth(0, .78, dock));
      const x = mix(width * .5, target.x, dock);
      const y = mix(center + Math.max(0, top - scroll), target.y - scroll, smooth(.30, .85, dock));
      const radius = mix(scale * (.57 + .43 * arrive), target.r, dock);
      const blend = smooth(.72, .98, dock);
      const fade = smooth(0, .52, arrive) * (1 - blend);
      if (field) stamp.style.opacity = blend === 1 ? '' : blend;
      work.classList.toggle('is-assembling', arrive > .63 && dock < .9);
      if (field) field.draw(x, y, radius, phase, rotation, pitch, burst, pointer, fade, -1);
      else fallback.style.transform = 'perspective(600px) rotateY(' + rotation + 'rad) scale(' + (1 + burst) + ')';

      const gather = 1 - smooth(0, .55, dock);
      dial.style.opacity = gather * arrive * .72;
      dial.style.rotate = (rotation * .23 + phase * .04) + 'rad';
      prints.style.opacity = gather * smooth(.02, .5, arrive);
      const spread = (1 + burst * .46) * gather;
      art.forEach((img, i) => {
        const angle = i * Math.PI * 2 / art.length + rotation * .75 + phase * .125;
        const u = Math.cos(angle), v = Math.sin(angle);
        const px = width * .333 * u * spread;
        const py = stageHeight * (.02 + .29 * v * spread - (1 - arrive) * (.28 + i * .14));
        const size = (.93 + .13 * v) * gather * (1 + (1 - arrive) * .8);
        img.style.transform = 'translate(-50%,-50%) translate3d(' + px + 'px,' + py +
          'px,0) perspective(650px) rotateY(' + (-u * .63 + burst * 3.6) + 'rad) rotateX(' +
          (.25 * v + pitch) + 'rad) rotateZ(' + (.15 * u + (1 - arrive) * 1.25) + 'rad) scale(' + size + ')';
      });
    }

    function paint(now) {
      frame = 0;
      const scroll = scrollY;
      const progress = (scroll + height - workTop) / revealLength;
      const pulsing = now - pulseAt < 1650;
      const pulse = pulsing ? Math.sin(Math.PI * clamp((now - pulseAt) / 1650)) : 0;
      const showFace = field && progress < 1 && (progress > .015 || pulsing) && !cover.closest('.is-projecting');
      const showLab = scroll > top - height && scroll < dockEnd;
      if (showFace) depth.style.opacity = 1 - Math.max(pulse, smooth(.015, .19, progress));
      else if (depth.style.opacity) depth.style.removeProperty('opacity');
      const profileY = target.y + window.PortfolioReel.shift - scroll;
      const glow = field && !showFace && profileY > mastHeight-target.r*1.4 && profileY < height+target.r*1.4
        ? smooth(dockEnd-height*.26, dockEnd, scroll) : 0;
      const light = window.PortfolioArchive.light;
      const flying = field && light.strength && !showFace && !showLab;
      const visible = Boolean(field && (showFace || showLab || glow || flying));
      if (canvas.hidden === visible) canvas.hidden = !visible;
      if (!showLab && (stamp.style.opacity || work.classList.contains('is-assembling'))) {
        stamp.style.removeProperty('opacity');
        work.classList.remove('is-assembling');
      }
      if (!showFace && !showLab && !glow && !flying) return;
      // Run the glints, orbit and interaction springs at the display rate.
      // A stationary photo or finished relief only needs input-driven frames.
      if (showLab || glow || flying || pulsing || (progress > .17 && progress < .81)) wake();
      const delta = Math.min(64, now - previous);
      previous = now;
      phase += delta * .001;
      if (showFace) portrait(scroll, progress, pulse);
      else if (showLab) {
        const follow = 1 - Math.exp(-delta / 92);
        yaw += (turn + (pointer.x < 0 ? 0 : (pointer.x / width - .5) * .7) - yaw) * follow;
        pitch += ((pointer.y < 0 ? 0 : (pointer.y / height - .5) * .7) - pitch) * follow;
        const t = (now - burstAt) / 1580;
        assemble(scroll, smooth(0, .26, t) * (1 - smooth(.26, 1, t)));
      }
      if ((glow || flying) && !showLab) field.clear();
      if (glow) {
        const hold = 1-smooth(.08,.31,light.p);
        if (hold) field.illuminate(target.x, profileY, target.r, phase, pointer,
          glow*hold,window.PortfolioInstrument.state);
      }
      if (flying) field.transport(light, scroll, phase);
    }

    button.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      dragged = false;
      drag = { id: e.pointerId, x: e.clientX, turn };
      button.setPointerCapture(drag.id);
    }, { signal });
    window.addEventListener('pointermove', e => {
      if (!e.isPrimary) return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!canvas.hidden) wake();
      if (drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) dragged = true;
      turn = drag.turn + dx * 8 / width;
    }, { signal, passive: true });
    button.addEventListener('lostpointercapture', () => { drag = null; }, { signal });
    document.documentElement.addEventListener('pointerleave', () => {
      pointer.x = pointer.y = -1000;
      if (!canvas.hidden) wake();
    }, { signal });
    button.addEventListener('click', e => {
      if (dragged && e.detail) return;
      burstAt = performance.now();
      wake();
    }, { signal });
    button.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      turn += e.key === 'ArrowRight' ? .9 : -.9;
      wake();
    }, { signal });
    cover.querySelector('.orbit-control').addEventListener('click', () => {
      pulseAt = performance.now();
      wake();
    }, { signal });
    window.addEventListener('scroll', wake, { signal, passive: true });
    window.addEventListener('resize', measure, { signal });
    document.addEventListener('visibilitychange', wake, { signal });
    ScrollTrigger.addEventListener('refresh', measure);
    measure();

    canvas.addEventListener('webglcontextlost', () => {
      field = null;
      lab.classList.remove('has-field');
      stamp.style.removeProperty('opacity');
      wake();
    }, { signal });
    async function prepareField() {
      if (signal.aborted) return;
      try {
        field = await createField(canvas, photo, signal);
        if (signal.aborted) { field?.dispose(); return; }
        if (!field) return;
        field.resize(width, height, mastHeight);
        lab.classList.add('has-field');
        wake();
      } catch (err) {
        // Local file previews may disallow reading the portrait pixels.
        console.warn('Using the CSS sculpture', err);
      }
    }
    // A continuous swipe may not leave any fully idle scroll period.
    // Let decoding and the opening paint finish, then bound the wait.
    photo.decode().then(() => {
      if (signal.aborted) return;
      if (window.requestIdleCallback) requestIdleCallback(prepareField, { timeout: 420 });
      else setTimeout(prepareField, 32);
    }).catch(() => {});
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      ScrollTrigger.removeEventListener('refresh', measure);
      field?.dispose();
      canvas.remove();
      prints.replaceChildren();
      lab.classList.remove('has-field');
      depth.style.removeProperty('opacity');
      stamp.style.removeProperty('opacity');
      work.classList.remove('is-assembling');
      for (const el of [fallback, prints, dial]) el.removeAttribute('style');
    };
  };
})();
