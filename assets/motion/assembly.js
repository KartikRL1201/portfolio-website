// Two scroll transitions share a point buffer. Each point knows where it
// came from in the portrait, and its place in the KL gyroscope.
(() => {
  const vertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 seed;
    uniform vec2 viewport, center, pointer, bearing;
    uniform float time, radius, yaw, pitch, scatter, morph, pixel, fade, topic, seat;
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
        float turn=(yaw*.68+scatter*3.7+.14*sin(time*.54))*(1.-seat);
        mat2 ry=rot(turn), rx=rot((pitch+.14*cos(time*.63))*(1.-seat)), rz=rot((.11+.09*sin(time*.37))*(1.-seat));
        p.xz=ry*p.xz; p.yz=rx*p.yz; p.xy=rz*p.xy;
        normal=seed;
        normal.xz=ry*normal.xz; normal.yz=rx*normal.yz; normal.xy=rz*normal.xy;
        ink.rgb=vec3(0.,step(.97,abs(seed.z)),0.);
      }
      float focal=pass==2 || pass==3 ? mix(4.5,6.95,seat) : 4.5;
      float perspective=focal/max(1.,focal-p.z);
      vec2 screen=center+p.xy*vec2(1.,-1.)*radius*perspective;
      if(pass<2){
        vec2 d=(screen-pointer)/radius;
        vec2 normal=vec2(-bearing.y,bearing.x);
        float along=dot(d,bearing);
        float band=dot(d,normal)+.23*along+.045*sin(17.*along+time*3.);
        float force=max(0.,1.-abs(band)*7.)*max(0.,1.-abs(along+.12)*1.65);
        screen+=force*radius*(bearing*.19-normal*.085);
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
    for (const name of ['pass','viewport','center','pointer','bearing','time','radius','yaw','pitch','scatter','morph','pixel','fade','topic','seat']) {
      u[name] = gl.getUniformLocation(program, name);
    }
    const crest = window.KLStampFactory.createStampGroup(window.KLThree,
      { scale: .029, depth: .175, bevelThickness: .028, bevelSize: .018 });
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
        // Match the projection even as the mobile browser chrome moves.
        canvas.style.height = h + 'px';
        const pixel = Math.min(1.6, devicePixelRatio, Math.sqrt(1900000 / (w*h)));
        canvas.width = Math.round(w * pixel);
        canvas.height = Math.round(h * pixel);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.viewport, w, h);
        gl.uniform1f(u.pixel, pixel);
      },
      draw(x, y, radius, time, yaw, pitch, scatter, pointer, fade, morph, seating = 0, crestFade = fade) {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(u.center, x, y - mastHeight);
        gl.uniform2f(u.pointer, pointer.x, pointer.y - mastHeight);
        gl.uniform2f(u.bearing, pointer.ux, pointer.uy);
        gl.uniform1f(u.time, time);
        gl.uniform1f(u.yaw, yaw);
        gl.uniform1f(u.pitch, pitch);
        gl.uniform1f(u.scatter, scatter);
        gl.uniform1f(u.radius, radius);
        gl.uniform1f(u.fade, fade);
        gl.uniform1f(u.morph, morph);
        gl.uniform1f(u.seat, seating);
        gl.enable(gl.DEPTH_TEST);
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (morph < 0 && crestFade > 0) {
          gl.uniform1f(u.fade, crestFade);
          let first = count;
          meshes.forEach((mesh,i) => {
            gl.uniform1i(u.pass, 2+i);
            gl.drawArrays(gl.TRIANGLES, first, mesh.attributes.position.count);
            first += mesh.attributes.position.count;
          });
          gl.uniform1f(u.fade, fade);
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
    const photo = document.querySelector('.cutout');
    const depth = photo.closest('.photo-depth');
    const cover = photo.closest('.cover');
    const work = document.querySelector('.work-band');
    const stamp = document.querySelector('.stamp-stage');
    const controller = new AbortController();
    const { signal } = controller;
    const canvas = document.createElement('canvas');
    canvas.className = 'assembly-field';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    work.after(canvas);
    let field, frame, previous = 0, mastHeight;
    let width, height, dockEnd, workTop, revealLength, face, target;
    let phase = 0, pulseAt = -Infinity;
    const pointer = { x: -1000, y: -1000, ux: 1, uy: 0 };
    const button = document.querySelector('.assembly-control');
    const fallback = button.querySelector('.assembly-fallback');
    let drag, dragged, turn = 0, yaw = 0, pitch = 0, travel = 0, burstAt = -Infinity;
    let seat, starting = false, unavailable = false;
    function syncControl() {
      button.hidden = (!field && !unavailable) || travel < .32 || travel > .65;
    }
    function setTurn(t, landing) {
      if (travel === t && !t) return;
      if (Boolean(travel) !== Boolean(t)) canvas.classList.toggle('is-docking', Boolean(t));
      travel = t;
      seat = landing;
      if (t > 0 && !unavailable) prepareField();
      syncControl();
      wake();
    }

    function wake() {
      if (!frame && !signal.aborted && !window.PortfolioScenes.hidden) frame = requestAnimationFrame(paint);
    }
    function anchor(el, scale) {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: scrollY + r.top + r.height / 2,
        r: Math.min(r.width, r.height) * scale };
    }
    function measure() {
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
      target = anchor(stamp, .392);
      target.y = window.PortfolioReel.stageY()+stamp.offsetHeight*.5;
      dockEnd = stamp.closest('.notebook-band').getBoundingClientRect().top + scrollY - header;
      if (width !== innerWidth || height !== innerHeight || mastHeight !== header) {
        mastHeight = header;
        width = innerWidth;
        height = innerHeight;
        field?.resize(width, height, mastHeight);
      }
      wake();
    }

    function portrait(scroll, progress, pulse) {
      // Fade the tap response out as the portrait turns away.
      const fade = pulse * (1 - smooth(0, .3, progress));
      field.draw(face.x, face.y-scroll, face.r, phase, 0, 0, 0, pointer, fade, pulse*.34);
    }

    function paint(now) {
      frame = 0;
      if (window.PortfolioScenes.hidden) return;
      const scroll = scrollY;
      const progress = (scroll + height - workTop) / revealLength;
      const pulsing = now - pulseAt < 1650;
      const pulse = pulsing ? Math.sin(Math.PI * clamp((now - pulseAt) / 1650)) : 0;
      const showFace = field && pulsing && progress < .3 && !cover.closest('.is-projecting');
      if (showFace) depth.style.opacity = 1 - pulse * (1 - smooth(0,.3,progress));
      else if (depth.style.opacity) depth.style.removeProperty('opacity');
      const profileY = target.y + window.PortfolioReel.shift - scroll;
      const light = window.PortfolioArchive.light;
      const glow = field && !showFace && profileY > mastHeight-target.r*1.4 && profileY < height+target.r*1.4
        ? smooth(dockEnd-height*.09,dockEnd,scroll)*(1-smooth(.08,.31,light.p)) : 0;
      const flying = field && light.strength && !showFace;
      const crest = smooth(.17,.36,travel)*(1-(seat?.live
        ? smooth(.841,.859,travel) : smooth(.819,.938,travel)));
      const sculpture = smooth(.17,.36,travel)*(1-smooth(.62,.90,travel));
      const visible = Boolean(field && (showFace || glow || flying || sculpture || crest));
      if (canvas.hidden === visible) canvas.hidden = !visible;
      if (!visible && !(unavailable && !button.hidden)) return;
      wake();
      const delta = Math.min(64, now - previous);
      previous = now;
      phase += delta * .001;
      if (showFace) portrait(scroll, progress, pulse);
      else if (sculpture || crest) {
        const follow = 1-Math.exp(-delta/92);
        yaw += (turn + (pointer.x < 0 ? 0 : (pointer.x/width-.5)*.7) - yaw)*follow;
        pitch += ((pointer.y < 0 ? 0 : (pointer.y/height-.5)*.7) - pitch)*follow;
        const elapsed = (now-burstAt)/1580;
        const dock = seat ? smooth(.51,.859,travel) : 0;
        const burst = smooth(0,.26,elapsed)*(1-smooth(.26,1,elapsed))*(1-dock);
        const angle = yaw+(travel-.5)*5.4;
        const radius = Math.min(width,height-mastHeight)*.315*(.63+.37*sculpture);
        const x = width*(.5+.32*(.5-travel)*(1-sculpture)), y = (height+mastHeight)*.5;
        if (field) field.draw(mix(x,seat?.x ?? x,dock),mix(y,seat?.y ?? y,dock),
          mix(radius,seat?.r ?? radius,dock),phase,angle,pitch,burst,pointer,sculpture,-1,dock,crest);
        else fallback.style.transform = 'perspective(600px) rotateY('+angle+'rad) scale('+(1+burst)+')';
      } else field.clear();
      if (glow) {
        field.illuminate(target.x, profileY, target.r, phase, pointer,
          glow,window.PortfolioInstrument.state);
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
      const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
      const speed = Math.hypot(dx, dy);
      if (speed > 1 && pointer.x >= 0) {
        pointer.ux = dx / speed;
        pointer.uy = dy / speed;
      }
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      if (!canvas.hidden) wake();
      if (drag?.id !== e.pointerId) return;
      const shift = e.clientX - drag.x;
      if (Math.abs(shift) > 5) dragged = true;
      turn = drag.turn + shift * 8 / width;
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
      prepareField();
      wake();
    }, { signal });
    window.addEventListener('scroll', wake, { signal, passive: true });
    signal.addEventListener('abort', window.PortfolioScenes.onVisibility(wake), { once:true });
    ScrollTrigger.addEventListener('refresh', measure);
    measure();

    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      field = null;
      showFallback();
      wake();
    }, { signal });
    canvas.addEventListener('webglcontextrestored', prepareField, { signal });
    function showFallback() {
      unavailable = true;
      fallback.hidden = false;
      syncControl();
    }
    const decoded = photo.decode();
    // The same decode is used by idle startup and by a quick scroll.
    decoded.catch(() => {});
    async function prepareField() {
      if (signal.aborted || starting || field) return;
      starting = true;
      try {
        await decoded;
        if (signal.aborted) return;
        field = await createField(canvas, photo, signal);
        if (signal.aborted) { field?.dispose(); return; }
        if (!field) { showFallback(); return; }
        field.resize(width, height, mastHeight);
        fallback.hidden = true;
        unavailable = false;
        syncControl();
        wake();
      } catch (err) {
        // Local file previews may disallow reading the portrait pixels.
        console.warn('Particle field unavailable', err);
        if (!signal.aborted) showFallback();
      } finally {
        starting = false;
      }
    }
    // Near the end of Work, start even while the arriving artwork or a
    // swipe is moving. Other return positions can leave the GPU idle.
    const onReturn = window.PortfolioScenes.warmOnReturn(
      [cover, document.querySelector('#assembly'), stamp], prepareField,
      { signal, margin: Math.round(innerHeight*.8), afterLanding: false });
    if (!onReturn) decoded.then(() => {
      if (signal.aborted) return;
      if (window.requestIdleCallback) requestIdleCallback(prepareField, { timeout: 420 });
      else setTimeout(prepareField, 32);
    }).catch(() => {});
    function dispose() {
      button.hidden = true;
      fallback.hidden = true;
      controller.abort();
      cancelAnimationFrame(frame);
      ScrollTrigger.removeEventListener('refresh', measure);
      field?.dispose();
      canvas.remove();
      depth.style.removeProperty('opacity');
    }
    return {dispose, setTurn, get ready() { return Boolean(field); }};
  };
})();
