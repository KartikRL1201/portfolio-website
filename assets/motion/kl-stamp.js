// Profile sculptures share a spun metal bezel and a single WebGL scene.
(() => {
  const { createStampGroup, makeContactShadowTexture } = window.KLStampFactory || {};
  const TAU = 2 * Math.PI;
  const clamp = n => Math.min(1, Math.max(0, n));
  const mix = (a, b, t) => a + (b - a) * t;
  function smooth(a, b, p) {
    const x = clamp((p - a)/(b - a));
    return x*x*(3 - 2*x);
  }

  // Approximate studio reflections directly on the physical material. The
  // softboxes move together in view space and have finite size, so the
  // highlight travels across flat parts too. No HDR map or extra render pass.
  function finish(T, color, metalness, roughness, lamp) {
    const m = new T.MeshStandardMaterial({ color, metalness, roughness });
    m.onBeforeCompile = shader => {
      shader.uniforms.lamp = lamp;
      shader.fragmentShader = 'uniform vec3 lamp;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>', `
        vec3 eye = normalize(vViewPosition);
        vec3 ray = reflect(-eye, normal);
        vec3 r = normalize(ray - 0.19 * (vViewPosition - vec3(0.,0.,7.2)) + lamp);
        float horizon = dot(r, vec3(0.22,0.95,0.20));
        float roll = dot(r, vec3(0.82,-0.34,0.45));
        float blur = 0.008 + roughnessFactor * 0.35;
        float key = 1. - smoothstep(.108,.108+blur,abs(horizon-.51));
        float panel = 1. - smoothstep(.078,.078+blur,abs(roll+.47));
        float edge = 1. - smoothstep(.014,.014+blur,abs(roll-.74));
        vec3 sky = mix(vec3(.07,.12,.36),vec3(.38,.56,.85),smoothstep(-.84,-.29,horizon));
        sky *= .025 + .98*smoothstep(.043,.19,abs(horizon+.13));
        sky *= 1.-.93*smoothstep(.60,.83,abs(roll));
        sky += vec3(.14,.19,.29)*smoothstep(-.1,.90,horizon);
        sky += key*vec3(1.45,1.4,1.24) + (panel+edge)*vec3(1.1,1.3,1.6);
        float grazing = pow(1.-clamp(dot(eye,normal),0.,1.),4.);
        outgoingLight += sky * mix(material.specularColor,vec3(.84),grazing*.82);
        // Roll off the studio whites without desaturating the enamel.
        vec3 c = outgoingLight;
        float peak = max(max(c.r,c.g),c.b);
        if (peak > .76) outgoingLight *= (1. - .24 / (1.+(peak-.76)*4.2))/peak;
        #include <opaque_fragment>`);
    };
    return m;
  }

  function buildSharedMaterials(T, lamp) {
    const yellow = finish(T, 0xffce00, .18, .27, lamp);
    yellow.emissive.setHex(0xffbc00);
    yellow.emissiveIntensity = .21;
    return {
      silver: finish(T, 0xdbe2f6, .94, .16, lamp),
      steel: finish(T, 0x5e6e94, .89, .20, lamp),
      ink: finish(T, 0x0b1131, .77, .28, lamp),
      lapis: finish(T, 0x1436de, .48, .21, lamp),
      gold: finish(T, 0xffb212, .81, .19, lamp),
      yellow,
      ceramic: finish(T, 0xfffaf1, .10, .30, lamp),
      light: new T.MeshBasicMaterial({ color: 0xffffb8 }),
    };
  }

  function mesh(T, parent, geo, material, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geo, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // Turn an axial section on a lathe. Explicit tangents keep the edge of a
  // polished bevel smooth even on a narrow rim. Reuse KLThree's indexed grid.
  function lathe(T, section, segments = 112, arc = TAU) {
    const g = new T.PlaneGeometry(1, 1, segments, section.length - 1);
    const { position, normal } = g.attributes;
    const end = section.length - 1;
    for (let i = 0; i <= end; i++) {
      const [r, z, cap] = section[i];
      const prev = section[i ? i - 1 : end - 1];
      const next = section[i === end ? 1 : i + 1];
      const a = Math.atan2(prev[1] - z, r - prev[0]);
      const b = Math.atan2(z - next[1], next[0] - r);
      const dr = Math.sin(a) + Math.sin(b), dz = Math.cos(a) + Math.cos(b);
      const length = Math.hypot(dr, dz) || 1;
      for (let j = 0; j <= segments; j++) {
        const x = Math.cos(j * arc / segments), y = Math.sin(j * arc / segments);
        const idx = i * (segments + 1) + j;
        position.setXYZ(idx, r*x, r*y, z);
        if (cap) normal.setXYZ(idx, 0, 0, cap);
        else normal.setXYZ(idx, x * dr/length, y * dr/length, dz/length);
      }
    }
    return g;
  }

  // Per-assembly geometry library. All repeated pins, pads and spherical
  // bearings in a model share their GPU buffers.
  function parts(T, disposables) {
    const cache = new Map();
    const remember = (key, build) => {
      if (!cache.has(key)) {
        const g = build();
        cache.set(key, g);
        disposables.push(g);
      }
      return cache.get(key);
    };
    function bezel(r, width, depth, bevel = .012) {
      return remember(['rim',r,width,depth,bevel].join(), () => {
        const inner = Math.max(0, r - width);
        const b = Math.min(bevel, depth*.45, width*.44), h = depth*.5;
        const c = b*.28;
        const section = [
          [r-b,h,1],[r-c,h-c],[r,h-b],
          [r,b-h],[r-c,c-h],[r-b,-h,-1],
        ];
        if (inner > 0) {
          section.push([inner+b,-h,-1],[inner+c,c-h],[inner,b-h],
            [inner,h-b],[inner+c,h-c],[inner+b,h,1],[r-b,h,1]);
        } else {
          section.unshift([0,h,1]);
          section.push([0,-h,-1]);
        }
        return lathe(T, section, r > .6 ? 128 : r > .2 ? 64 : 24);
      });
    }

    function bead(radius) {
      return remember('bead'+radius, () => {
        const rows = 18;
        const profile = Array.from({ length: rows+1 }, (_, i) =>
          [radius * Math.sin(Math.PI * i/rows), radius * Math.cos(Math.PI * i/rows),
            i === 0 ? 1 : i === rows ? -1 : 0]);
        return lathe(T, profile, 32);
      });
    }

    function plate(width, height, thickness, cut = .035, bevel = .012) {
      return remember(['plate',width,height,thickness,cut,bevel].join(), () => {
        const w = width/2, h = height/2, c = Math.min(cut, w*.5, h*.5);
        const s = new T.Shape();
        s.moveTo(-w+c, -h);
        for (const [x,y] of [[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]]) s.lineTo(x,y);
        s.closePath();
        const g = new T.ExtrudeGeometry(s, {
          depth: thickness, bevelEnabled: true, bevelThickness: bevel,
          bevelSize: bevel, bevelSegments: 2, curveSegments: 1,
        });
        return g.translate(0,0,-thickness/2);
      });
    }
    return { bezel, bead, plate };
  }

  // Cut a single indexed scale into either a flat dial or its outer wall.
  function graduations(T, parent, disposables, mat, radius, width, count, z, step = 4, wall = false) {
    const segments = count * step;
    const start = wall ? [radius,z+width] : [radius-width,z];
    const g = lathe(T, [start,[radius,z]], segments);
    const indices = [];
    for (let i = 0; i < count; i++) {
      const a = i * step, b = a + segments + 1;
      indices.push(a,b,a+1,b,b+1,a+1);
      for (const j of [a,b,a+1,b+1]) {
        const angle = (j % (segments+1)) * TAU / segments;
        if (wall) g.attributes.normal.setXYZ(j, Math.cos(angle), Math.sin(angle), 0);
        else g.attributes.normal.setXYZ(j,0,0,1);
      }
    }
    g.setIndex(indices);
    disposables.push(g);
    return mesh(T, parent, g, mat);
  }

  // Two elliptical falloffs give the turntable a soft contact shadow on
  // paper. The stamp texture is cropped for an oblique floor plane and
  // cannot be projected face-on without showing the edge of that crop.
  function paperShadow(T) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const pen = c.getContext('2d');
    function wash(cx,cy,w,h,color) {
      pen.save();
      pen.translate(cx,cy);
      pen.scale(w,h);
      const shade = pen.createRadialGradient(0,0,0,0,0,1);
      shade.addColorStop(0,color);
      shade.addColorStop(.51,color);
      shade.addColorStop(1,'rgba(11,23,51,0)');
      pen.fillStyle = shade;
      pen.fillRect(-1,-1,2,2);
      pen.restore();
    }
    wash(256,68,255,59,'rgba(30,38,67,.12)');
    wash(256,57,213,38,'rgba(11,23,51,.35)');
    return new T.CanvasTexture(c);
  }

  // The scale on the Profile bezel becomes the calibrated edge of the platter.
  // The rotor, inner record and undercarriage share one local axis. Build the
  // additional parts lazily, using the same materials and program as Study.
  function buildTurntable(T, parent, mats, disposables) {
    const { bezel, plate } = parts(T, disposables);
    const rotor = new T.Group(), foot = new T.Group();
    parent.add(rotor, foot);

    // Cobalt lacquer, a brushed runout groove and a single brass spindle.
    mesh(T, rotor, bezel(1.526,1.526,.117,.022), mats.lapis, 0,0,-.004);
    mesh(T, rotor, bezel(1.458,.038,.014,.005), mats.silver, 0,0,.054);
    mesh(T, rotor, bezel(1.402,.024,.01,.004), mats.ink, 0,0,.054);
    mesh(T, rotor, bezel(1.364,.027,.017,.006), mats.gold, 0,0,.055);
    graduations(T, rotor, disposables, mats.yellow, 1.295,.082,72,.056,4);
    mesh(T, rotor, bezel(1.16,.018,.014,.005), mats.steel, 0,0,.054);
    mesh(T, rotor, bezel(.73,.044,.018,.006), mats.silver, 0,0,.054);
    mesh(T, rotor, bezel(.659,.659,.03,.012), mats.ink, 0,0,.064);
    mesh(T, rotor, bezel(.37,.37,.04,.014), mats.gold, 0,0,.092);
    mesh(T, rotor, bezel(.155,.155,.066,.018), mats.silver, 0,0,.135);
    for (let i = 0; i < 8; i++) {
      const a = TAU * i / 8;
      const index = mesh(T, rotor, plate(.196,.068,.019,.02,.008),
        i % 2 ? mats.silver : mats.yellow, Math.cos(a)*1.007, Math.sin(a)*1.007, .064);
      index.rotation.z = a;
    }

    // The front of the travelling bezel becomes a rotating index. A slim
    // cobalt band with gold registration marks wraps its outer wall.
    mesh(T, rotor, bezel(1.656,.018,.068,.009), mats.lapis,0,0,.007);
    graduations(T, rotor, disposables, mats.gold, 1.66,.052,80,-.019,4,true);

    // Stationary lower rim with a recessed dark break between metal passes.
    mesh(T, foot, bezel(1.592,1.592,.137,.019), mats.ink,0,0,-.126);
    mesh(T, foot, bezel(1.665,.109,.08,.017), mats.silver,0,0,-.139);
    mesh(T, foot, bezel(1.644,.081,.018,.006), mats.gold,0,0,-.188);
    mesh(T, foot, bezel(1.478,1.478,.044,.011), mats.steel,0,0,-.207);

    return (progress, angle) => {
      const unfold = smooth(.795,.963,progress);
      const settle = smooth(.859,1,progress);
      rotor.visible = unfold > 0;
      foot.visible = settle > 0;
      rotor.scale.setScalar(unfold);
      rotor.rotation.z = (1-unfold) * 2.42;
      foot.scale.setScalar(settle);
      foot.position.z = -.31*(1-settle);
      foot.rotation.z = -angle;
    };
  }

  function buildBezel(T, mats, disposables) {
    const group = new T.Group();
    const { bezel, bead, plate } = parts(T, disposables);
    const inverse = group.quaternion.clone();
    let turntable;
    const pivots = [];
    mesh(T, group, bezel(1.648,.119,.135,.021), mats.silver);
    mesh(T, group, bezel(1.64,.099,.012,.004), mats.ink, 0,0,.069);
    graduations(T, group, disposables, mats.ceramic, 1.627,.041,120,.077);
    graduations(T, group, disposables, mats.yellow, 1.63,.078,24,.078,12);
    mesh(T, group, bezel(1.535,.018,.095), mats.gold);
    mesh(T, group, bezel(1.67,.014,.037), mats.silver, 0,0,-.046);
    for (let i = 0; i < 4; i++) {
      const joint = new T.Group();
      joint.rotation.z = i * Math.PI/2;
      group.add(joint);
      pivots.push(joint);
      mesh(T, joint, plate(.19,.123,.173,.026,.011), mats.steel, 1.58);
      mesh(T, joint, bezel(.071,.071,.055,.01), mats.silver, 1.58,0,.108);
      mesh(T, joint, bezel(.046,.046,.019,.006), mats.ink, 1.58,0,.142);
      mesh(T, joint, bead(.034), mats.yellow, 1.58,0,.145);
    }
    return {
      group,
      prepareTurntable() {
        if (turntable) return;
        turntable = buildTurntable(T, group, mats, disposables);
        turntable(0,0);
      },
      update(t, state, progress, turn, free) {
        const build = clamp(1 - Math.abs(state.pos - 1));
        const practice = clamp(state.pos - 1);
        const shift = state.scrollSpin + state.turretSpin;
        const flight = smooth(.24,.44,progress) - smooth(.44,.62,progress);
        const land = smooth(.8,.987,progress);
        const azimuth = t*.083 + shift*.45 + state.winding + state.pos*1.12;
        const angle = azimuth + free*1.32 + progress*progress*1.67 + land*turn;
        group.rotation.set(
          (.18 + Math.sin(t*.43)*.16 + build*.23 - practice*.84)*(1-free) - land*1.394,
          (-.24 + Math.cos(t*.33)*.12 + shift*.43 + practice*.72)*(1-free) + 1.528*flight,
          angle
        );
        // Keep the scale centered as the turret moves. At rest, the plinth
        // spans .84 of the smaller canvas axis including perspective.
        inverse.copy(group.parent.quaternion).invert();
        group.position.set(0,land*.15,(-.12-build*.87)*(1-free)).applyQuaternion(inverse);
        group.scale.setScalar(1 - .065*land);
        for (const joint of pivots) joint.scale.z = 1 - land*.44;
        if (!turntable && progress > .58) this.prepareTurntable();
        turntable?.(progress,angle);
      },
    };
  }

  // Study. A small enamel medallion sits inside three independently driven
  // gimbals. Each rotating plane carries its own physical counterweights.
  function buildStudyAstrolabe(T, mats, disposables) {
    const group = new T.Group();
    const { bezel, bead } = parts(T, disposables);
    const outer = new T.Group(), mid = new T.Group(), inner = new T.Group();
    group.add(outer, mid, inner);
    mesh(T, outer, bezel(1.432,.108,.125,.021), mats.silver);
    mesh(T, outer, bezel(1.412,.054,.015,.005), mats.lapis,0,0,.066);
    graduations(T, outer, disposables, mats.ceramic,1.404,.027,60,.075,7);
    mesh(T, outer, bezel(1.436,.009,.024,.003), mats.ink);
    mesh(T, outer, bezel(1.31,.019,.034), mats.gold);
    mesh(T, mid, bezel(1.242,.112,.113,.019), mats.ceramic);
    mesh(T, mid, bezel(1.239,.021,.12,.008), mats.silver);
    mesh(T, mid, bezel(1.153,.02,.12,.008), mats.gold);
    graduations(T, mid, disposables, mats.steel,1.205,.028,40,.059,9);
    mesh(T, inner, bezel(1.022,.085,.122,.023), mats.gold);
    mesh(T, inner, bezel(1.032,.028,.078), mats.yellow);
    mesh(T, inner, bezel(1.011,.029,.016,.005), mats.yellow,0,0,.063);
    for (const [plane, r, size, mat] of [
      [outer,1.385,.133,mats.yellow], [mid,1.19,.124,mats.lapis], [inner,.985,.101,mats.ceramic],
    ]) {
      for (const sign of [-1,1]) {
        const planet = mesh(T, plane, bead(size), sign === 1 ? mat : mats.silver, sign*r);
        mesh(T, planet, bezel(size*1.25,size*.32,.024,.006), mats.silver).rotation.x = 1.13;
      }
    }
    const core = new T.Group();
    group.add(core);
    mesh(T, core, bezel(.785,.785,.23,.045), mats.silver);
    mesh(T, core, bezel(.737,.737,.106,.03), mats.ink,0,0,.102);
    mesh(T, core, bezel(.703,.034,.041,.009), mats.lapis,0,0,.153);
    graduations(T, core, disposables, mats.silver,.699,.026,68,.175,2);
    for (let i = 0; i < 4; i++) {
      const a = (i+.5)*Math.PI/2;
      const seat = mesh(T, core, bezel(.044,.044,.025,.007), mats.steel,.652*Math.cos(a),.652*Math.sin(a),.162);
      mesh(T, seat, bezel(.026,.026,.014,.004), mats.silver,0,0,.011);
    }
    const stamp = createStampGroup(T, { depth: .175, bevelThickness: .028, bevelSize: .018, scale: .029 });
    stamp.group.children.forEach(m => { m.material = [mats.yellow,mats.gold]; });
    stamp.group.position.z = .266;
    core.add(stamp.group);
    disposables.push(stamp);

    return {
      group,
      mark: stamp.group,
      update(t, state, drag, deploy) {
        const { winding, scrollSpin, impulse } = state;
        const unfold = 1 - deploy;
        outer.rotation.set(.14 + Math.sin(t*.58)*.27 + unfold*.88,
          .83 + Math.sin(t*.36)*.18 + impulse*.46 + drag, t*.26 + winding);
        mid.rotation.set(.78 + Math.sin(t*.73)*.17 + .31*scrollSpin - unfold*.92 - state.hoverX*.42,
          -.18 + Math.sin(t*.39)*.28, -.45 - t*.34 - winding);
        inner.rotation.set(.16 + Math.cos(t*.72)*.33 + impulse*.48,
          .18 - scrollSpin + Math.sin(t*.46)*.43, -.85 + t*.43 - winding*2);
        core.rotation.set(-.08 + Math.cos(t*.53)*.075, .18 + Math.sin(t*.95)*.16 + winding, .055);
        outer.scale.setScalar(.48+.52*deploy);
        mid.scale.setScalar(.64+.36*deploy);
        inner.scale.setScalar(.75+.25*deploy);
        group.scale.setScalar(deploy);
      },
    };
  }

  // Build. Slabs carry their own electrical contacts, so a whole board can
  // pull forward on its rails without leaving its pick point behind.
  function buildComputeStack(T, mats, disposables) {
    const group = new T.Group();
    const { bezel, plate } = parts(T, disposables);
    const tower = new T.Group();
    group.add(tower);
    const anchors = [], plates = [];
    const faces = [mats.ink, mats.ceramic, mats.lapis, mats.ceramic];
    const corners = [[-.87,-.56],[.87,-.56],[-.87,.56],[.87,.56]];
    for (let i = 0; i < 4; i++) {
      const board = new T.Group();
      const surface = new T.Group();
      surface.rotation.x = -Math.PI/2;
      tower.add(board);
      board.add(surface);
      const slab = mesh(T, surface, plate(2,1.4,.105,.122,.023), faces[i]);
      mesh(T, surface, plate(1.99,1.39,.032,.12,.012), i===2 ? mats.gold : mats.silver,0,0,-.069);
      const connector = mesh(T, surface, plate(.85,.09,.057,.025,.008),mats.ink,0,-.672,.031);
      for (let j = -4; j <= 4; j++) {
        mesh(T, connector, plate(.044,.08,.025,.006,.004), mats.gold,j*.087,-.021,.024);
      }
      for (const [x,y] of corners) {
        mesh(T, surface, bezel(.087,.046,.066,.01),mats.gold,x,y,.092);
        if (i === 3) mesh(T, surface, bezel(.043,.043,.071),mats.silver,x,y,.126);
      }
      anchors.push(mesh(T, surface, bezel(.066,.066,.048), mats.ink,.62,-.676,.058));
      const joints = corners.map(([x,y]) => ({
        port: new T.Vector3(x,0,-y),
        center: new T.Vector3(),
        rail: i && mesh(T, tower, bezel(.036,.036,1,.008), mats.silver),
      }));
      plates.push({ board, slab, joints, focus: 0 });
      if (i === 0) {
        for (let j = -5; j <= 5; j++) {
          mesh(T, surface, plate(.066,1.05,.169,.018,.012),j===0 ? mats.yellow : mats.silver,j*.141,0,.14);
        }
      } else if (i === 1) {
        for (const sign of [-1,1]) {
          mesh(T, surface, plate(.717,.95,.068,.08),mats.ink,sign*.435,0,.115);
          for (let j = -1; j <= 1; j++) {
            mesh(T, surface, plate(.526,.19,.063),mats.steel,sign*.435,j*.262,.184);
          }
        }
      } else if (i === 2) {
        for (let j = -2; j <= 2; j++) {
          mesh(T, surface, plate(.234,.875,.072),mats.ink,j*.317,0,.121);
          mesh(T, surface, plate(.107,.656,.03),mats.gold,j*.317,0,.172);
        }
      } else {
        mesh(T, surface, plate(1.13,1.064,.062,.091), mats.ink,0,0,.107);
        mesh(T, surface, plate(.98,.915,.056,.09), mats.silver,0,0,.178);
        mesh(T, surface, plate(.84,.79,.075,.073,.022), mats.yellow,0,0,.251);
        for (const sign of [-1,1]) {
          for (let j = -3; j <= 3; j++) {
            mesh(T, surface, plate(.291,.048,.034,.01,.005), mats.gold, sign*.67,j*.106,.097);
          }
        }
        const mark = createStampGroup(T, { depth:.02,bevelThickness:.004,bevelSize:.004,scale:.017 });
        mark.group.children.forEach(m => { m.material = mats.ink; });
        mark.group.position.z = .313;
        surface.add(mark.group);
        disposables.push(mark);
      }
    }
    const axis = new T.Vector3(0,0,1), span = new T.Vector3();
    return {
      group, anchors,
      update(t, state, drag, deploy) {
        const { impulse, focusTier, lift, scrollSpin } = state;
        const fan = clamp(impulse + lift*.71 + Math.abs(scrollSpin)*.64);
        const gap = mix(.478 + .068*Math.sin(t*1.23), .68, fan);
        tower.rotation.set(.39 + .06*Math.cos(t*.48) + scrollSpin*.3,
          -.62 + .25*Math.sin(t*.68) + drag*.55 + impulse*.38, -.048);
        plates.forEach((item, i) => {
          const selected = focusTier === i;
          item.focus += ((selected ? 1 : 0) - item.focus)*.16;
          item.slab.material = selected ? mats.yellow : faces[i];
          const spread = clamp((deploy - i*.088)*1.36);
          item.board.position.set(0, (i-1.5)*gap*spread, .30*item.focus);
          item.board.scale.setScalar(.21+.79*spread);
          item.board.rotation.y = (i-1.5)*(.23*fan + 1.15*(1-spread));
          // Join each pair of sockets, even as the boards fan apart.
          item.joints.forEach(({port,center,rail}, j) => {
            center.copy(port).applyQuaternion(item.board.quaternion)
              .multiplyScalar(item.board.scale.x).add(item.board.position);
            if (!rail) return;
            const from = plates[i-1].joints[j].center;
            rail.position.lerpVectors(from,center,.5);
            rail.scale.z = span.subVectors(center,from).length();
            rail.quaternion.setFromUnitVectors(axis,span.normalize());
          });
        });
        group.scale.setScalar(deploy * (1 - .038*fan));
      },
    };
  }

  // Practice. Pulses traverse the graph in successive layers. A selection
  // lights only the paths through that node and brings its neighbours forward.
  function buildAlgorithmGraph(T, mats, disposables) {
    const group = new T.Group();
    const { bezel, bead } = parts(T, disposables);
    const points = [
      [0,1.21,0], [-1.08,.34,.12], [.94,.49,.45], [-.09,-.13,.48],
      [-.81,-.77,.12], [.97,-.56,.08], [.17,-1.22,-.12],
      [-.36,.51,-.91], [.42,-.26,-1.04], [-1.21,-.25,-.57],
    ];
    const links = [
      [0,1],[0,2],[0,7], [1,3],[2,3],[1,7],[2,7],
      [1,4],[2,5],[3,4],[3,5],[3,6],[7,8],[7,9],
      [4,6],[5,6],[8,6],[8,5],[9,4],
    ];
    const clusters = [[0,1,2,3,7],[1,3,4,7,9],[2,3,5,7,8],[3,4,5,6]];
    const kinds = [mats.yellow,mats.ceramic,mats.ceramic,mats.yellow,mats.lapis,mats.lapis,mats.yellow,mats.silver,mats.silver,mats.silver];
    const nodes = points.map(([x,y,z], i) => {
      const r = i === 3 ? .31 : i < 3 ? .211 : i < 7 ? .149 : .091;
      const body = mesh(T,group,bead(r),kinds[i],x,y,z);
      if (i < 7) {
        const rim = mesh(T,body,bezel(r*1.19,r*.23,r*.32),mats.silver);
        rim.rotation.x = 1.23;
        mesh(T,body,bezel(r*1.23,r*.046,r*.16),i===3 ? mats.lapis : mats.gold).rotation.x = 1.23;
      }
      return body;
    });
    const wires = links.map(([a,b], i) => {
      const start = nodes[a].position, end = nodes[b].position;
      const length = start.distanceTo(end);
      const cable = mesh(T, group, bezel(.026,.026,length,.005), mats.silver);
      cable.position.lerpVectors(start,end,.5);
      cable.lookAt(end);
      const dot = mesh(T,cable,bead(.058),mats.light);
      mesh(T,dot,bead(.047),mats.yellow).scale.set(1,1,2.65);
      return { a,b,length,cable,dot,delay: i < 3 ? 0 : i < 7 ? .23 : i < 14 ? .46 : .7 };
    });
    return {
      group,
      anchors: nodes.slice(0,4),
      update(t,state,drag,deploy) {
        const { focusTier, impulse, scrollSpin } = state;
        const cluster = clusters[focusTier];
        group.rotation.set(.12*Math.cos(t*.61) + scrollSpin*.7,
          -.28 + Math.sin(t*.51)*.45 + drag*.26 + impulse*.34 - (state.hoverY + scrollSpin)*.5,
          Math.sin(t*.79)*.052);
        nodes.forEach((node,i) => {
          const selected = i === focusTier;
          const active = !cluster || cluster.includes(i);
          const wave = .066 * Math.sin(t*3.6 - i*.81);
          const target = (selected ? 1.24 : active ? 1 : .68) + wave + impulse*.13;
          node.scale.setScalar(mix(node.scale.x,target,.17));
          node.rotation.set(.65*Math.sin(t*.78+i), .4*Math.cos(t*.91+i), t*.37 + 1.2*i);
          node.material = selected ? mats.yellow : active ? kinds[i] : mats.steel;
          if (i < 7) node.children[0].material = selected ? mats.yellow : mats.silver;
        });
        wires.forEach(({ a,b,cable,dot,length,delay }) => {
          const active = !cluster || (cluster.includes(a) && cluster.includes(b));
          const phase = (t*.51 + 1 - delay + state.winding/TAU) % 1;
          const p = clamp(phase * 2.85);
          cable.material = !active ? mats.steel : cluster ? mats.gold : mats.silver;
          dot.visible = active && p < 1;
          dot.position.z = (p - .5) * length;
          dot.scale.setScalar((1+impulse) * Math.sin(Math.PI*p));
          if (active && b < 7 && phase > .26 && phase < .39) nodes[b].children[0].material = mats.light;
        });
        group.scale.setScalar(deploy);
      },
    };
  }

  window.createKLStamp = function createKLStamp(stage, { onSelect, onPart, onTelemetry } = {}) {
    if (!stage) return null;
    const canvas = stage.querySelector('.stamp-canvas');
    const T = window.KLThree;
    const POSES = [
      { ry: -0.26, rx: 0.14, rz: -0.04 }, // 0: Study
      { ry: 0.12, rx: 0.16, rz: 0.02 },   // 1: Build
      { ry: 0.34, rx: 0.12, rz: 0.04 },   // 2: Practice
    ];

    const state = {
      pos: 0,
      ry: POSES[0].ry,
      rx: POSES[0].rx,
      rz: POSES[0].rz,
      scrollSpin: 0,
      scrollPitch: 0,
      hoverY: 0,
      hoverX: 0,
      targetHoverY: 0,
      targetHoverX: 0,
      lift: 0,
      turretSpin: 0,
      winding: 0,
      impulse: 0,
      focusTier: null,
    };
    let currentIdx = 0;
    let motionEnabled = true;
    let visible = false;
    let archiveProgress = 0, archiveTurn = 0, archiveAwake = false;
    let entrance = 1;
    let dirty = false;
    let raf = 0;
    let settleTween = null;
    let morphTween = null;
    let windTween = null;
    let elapsed = 0;
    let chassis;
    const lamp = { value: T && new T.Vector3() };
    const mouse = matchMedia('(hover: hover) and (pointer: fine)');
    const compact = matchMedia('(max-width:1020px)');

    let initialized = false;
    let contextLost = false;
    let software = false;
    let renderer = null;
    let scene = null;
    let camera = null;
    let keyLight = null;
    let turret = null;
    let instruments = null;
    const models = [null, null, null];
    let mats = null;
    let shadowMesh = null;
    let shadowTex = null;
    let groundTex = null;
    let disposed = false;
    const disposables = [];

    const modelBuilders = [buildStudyAstrolabe, buildComputeStack, buildAlgorithmGraph];
    function getModel(idx) {
      if (!models[idx]) {
        const built = modelBuilders[idx](T, mats, disposables);
        built.group.visible = idx === currentIdx;
        built.deploy = idx === currentIdx ? 1 : 0;
        instruments.add(built.group);
        models[idx] = built;
      }
      return models[idx];
    }

    // Give input and paint a turn between GPU setup, geometry and shader
    // compilation. The timeout also advances the queue during a long swipe.
    function nextSlice() {
      return new Promise(resolve => {
        if (window.requestIdleCallback) requestIdleCallback(resolve, { timeout: 80 });
        else requestAnimationFrame(resolve);
      });
    }

    async function prepare() {
      if (!T || !canvas) return;
      try {
        // On a direct Profile visit, reserve the context before the first
        // scene paint fills the GPU queue. Geometry can still wait its turn.
        if (location.hash !== '#notebook') await nextSlice();
        if (disposed) return;
        const gl = canvas.getContext('webgl2', {
          alpha: true, antialias: true, powerPreference: 'high-performance',
        });
        if (!gl) return;
        renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true });
        canvas.addEventListener('webglcontextlost', onContextLost);
        canvas.addEventListener('webglcontextrestored', onContextRestored);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = 0;

        const info = gl.getExtension('WEBGL_debug_renderer_info');
        software = /swiftshader|llvmpipe|softpipe|software/i.test(
          gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
        );

        scene = new T.Scene();
        camera = new T.PerspectiveCamera(29.75, 1, 0.1, 30);
        camera.position.set(0, 0.08, 7.2);
        camera.lookAt(0, .015, 0);

        const hemi = new T.HemisphereLight(0xf9fcff, 0x102765, 1.25);
        keyLight = new T.DirectionalLight(0xfffdf8, 2.15);
        keyLight.position.set(3.2, 4.6, 5.2);
        const rim = new T.DirectionalLight(0x88b0ff, 1.55);
        rim.position.set(-4.2, 2.0, -2.8);
        const fill = new T.DirectionalLight(0xc6dbff, 0.38);
        fill.position.set(0, -2.4, 3.2);
        scene.add(hemi, keyLight, rim, fill);

        turret = new T.Group();
        instruments = new T.Group();
        turret.add(instruments);
        scene.add(turret);

        mats = buildSharedMaterials(T, lamp);
        chassis = buildBezel(T, mats, disposables);
        turret.add(chassis.group);
        Object.values(mats).forEach((m) => disposables.push(m));

        await nextSlice();
        if (disposed) return;
        getModel(currentIdx);
        shadowTex = makeContactShadowTexture(T);
        const shadowGeo = new T.PlaneGeometry(4.4, 1.9);
        const shadowMat = new T.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
        });
        shadowMesh = new T.Mesh(shadowGeo, shadowMat);
        shadowMesh.rotation.x = -Math.PI / 2;
        shadowMesh.position.set(0, -1.66, 0);
        scene.add(shadowMesh);
        disposables.push(shadowGeo, shadowMat);

        await nextSlice();
        if (disposed) return;
        await renderer.compileAsync(scene, camera);
        if (disposed) return;
        // Tab selection can change while shaders compile. Show only the latest
        // selection and keep the fallback in place until the first real draw.
        switchModel(currentIdx, currentIdx, false);
        resize();
        renderOnce();
        initialized = true;
        if (!contextLost) stage.dataset.stampMode = 'webgl';
        requestRender(true);
        // Manufacture the extra pieces between interactions, before the
        // first scroll through the ring. Direct links use the synchronous path.
        window.PortfolioScenes.whenStill(() => {
          if (disposed) return;
          chassis.prepareTurntable();
          groundTex ??= paperShadow(T);
        });
        models.forEach((model, index) => {
          if (!model) window.PortfolioScenes.whenStill(() => {
            if (!disposed) getModel(index);
          });
        });
      } catch {
        renderer?.dispose();
        renderer = null;
        stage.dataset.stampMode = 'fallback';
      }
    }

    // Use the matching still until Three restores the renderer and we can
    // draw the selected instrument or the turntable again.
    function onContextLost() {
      contextLost = true;
      stage.dataset.stampMode = 'fallback';
      pins.forEach(({ el }) => { el.hidden = true; });
      applyFallbackPose();
    }
    function onContextRestored() {
      contextLost = false;
      if (!initialized) return;
      renderOnce();
      stage.dataset.stampMode = 'webgl';
      requestRender(true);
    }

    function applyFallbackPose() {
      const fb = stage.querySelector('.stamp-fallback-mark');
      if (!fb) return;
      const degY = ((state.ry + state.scrollSpin + state.hoverY + state.winding) * 180) / Math.PI;
      const degX = ((state.rx + state.scrollPitch + state.hoverX) * 180) / Math.PI;
      fb.style.transform = `perspective(520px) rotateX(${degX.toFixed(1)}deg) rotateY(${degY.toFixed(1)}deg)`;
    }

    // Project the real parts after Three updates its world matrices. These
    // targets travel with the model, including during pointer tilt and drag.
    const point = T && new T.Vector3();
    const markX = T && new T.Vector3();
    const markY = T && new T.Vector3();
    const markSeat = {x:.5, y:.5, unit:0};
    const pins = Array.from({ length: 4 }, () => {
      const el = document.createElement('span');
      el.className = 'stamp-point';
      el.setAttribute('aria-hidden', 'true');
      el.hidden = true;
      stage.append(el);
      return { el, x: 0, y: 0 };
    });
    function projectParts() {
      const model = models[currentIdx];
      const anchors = archiveProgress < .03 && model?.group.visible && model.deploy > .85 && model.anchors;
      pins.forEach((pin, i) => {
        const part = anchors?.[i];
        if (pin.el.hidden === Boolean(part)) pin.el.hidden = !part;
        if (!part) return;
        point.set(0, 0, 0);
        point.applyMatrix4(part.matrixWorld).project(camera);
        pin.x = (point.x + 1) * lastW / 2;
        pin.y = (1 - point.y) * lastH / 2;
        pin.el.style.transform = 'translate3d(' + pin.x.toFixed(1) + 'px,' + pin.y.toFixed(1) + 'px,0)';
        pin.el.classList.toggle('is-selected', state.focusTier === i);
      });
    }

    function nearestPart(x, y) {
      const rect = stage.getBoundingClientRect();
      let nearest = -1, distance = 36;
      pins.forEach((pin, i) => {
        if (pin.el.hidden) return;
        const d = Math.hypot(x - rect.left - pin.x, y - rect.top - pin.y);
        if (d < distance) { distance = d; nearest = i; }
      });
      return nearest;
    }

    function pulse() {
      if (!motionEnabled || !window.gsap || disposed) return;
      windTween?.kill();
      const next = Math.floor(state.winding / TAU + .72) + 1;
      windTween = gsap.timeline({ onUpdate: () => requestRender(true) })
        .to(state, { impulse: 1, duration: .39, ease: 'power2.out' }, 0)
        .to(state, { impulse: 0, duration: .94, ease: 'power3.inOut' }, .39)
        .to(state, { winding: TAU * next, duration: 1.36, ease: 'power3.inOut' }, 0);
    }

    function renderOnce() {
      if (contextLost || !renderer || !scene || !camera || !turret) return;
      const t = motionEnabled ? elapsed : 0;
      if (motionEnabled && !dragState.active) {
        state.hoverX += (state.targetHoverX - state.hoverX) * 0.14;
        state.hoverY += (state.targetHoverY - state.hoverY) * 0.14;
      }
      const ryTotal = state.ry + state.scrollSpin + state.hoverY + state.turretSpin;
      const rxTotal = state.rx + state.scrollPitch + state.hoverX;

      const free = smooth(0,.28,archiveProgress);
      const profile = 1 - free;
      // Keep the medallion face steady as the incoming crest seats.
      const settle = smooth(.86,1,entrance);
      turret.rotation.set(rxTotal*profile*settle, ryTotal*profile*settle, state.rz*profile*settle);
      turret.position.y = (.008 + state.lift * .032 + Math.sin(t * 1.4) * .025)*profile;
      lamp.value.set(.17*Math.cos(t*.52), .13*Math.sin(t*.74), 0);
      chassis.update(t, state, archiveProgress, archiveTurn, free);

      instruments.visible = profile > .001;
      if (instruments.visible) {
        const dragDelta = state.pos - currentIdx;
        instruments.rotation.set(.53*free, -1.42*free, free*.63);
        models.forEach((m) => {
          if (m && m.group.visible) m.update(t, state, dragDelta, m.deploy*profile);
        });
      }
      const mark = models[0]?.mark;
      if (mark) {
        mark.visible = entrance >= .859;
        if (settle < 1 && currentIdx === 0) {
          mark.parent.rotation.x *= settle;
          mark.parent.rotation.y *= settle;
          mark.parent.rotation.z *= settle;
        }
      }

      if (keyLight) {
        keyLight.position.x = 3.2 * Math.cos(ryTotal * 0.65);
        keyLight.position.z = 5.2 + Math.sin(ryTotal) * 0.8;
      }
      if (shadowMesh) {
        const land = smooth(.86,1,archiveProgress);
        shadowMesh.visible = profile + land > 0;
        if (land > 0) {
          if (!groundTex) groundTex = paperShadow(T);
          shadowMesh.material.map = groundTex;
          shadowMesh.material.opacity = land;
          shadowMesh.rotation.x = 0;
          shadowMesh.scale.set(1,.56,1);
          shadowMesh.position.set(0,-.64 + .375*land,-1.25);
        } else if (profile > 0) {
          shadowMesh.material.map = shadowTex;
          shadowMesh.material.opacity = (.88-state.lift*.24)*profile;
          shadowMesh.rotation.x = -Math.PI/2;
          shadowMesh.scale.set(1+Math.abs(Math.sin(ryTotal))*.16,1,1);
          shadowMesh.position.set(Math.sin(ryTotal)*.12,-1.66,0);
        }
      }
      renderer.render(scene, camera);
      if (mark && currentIdx === 0 && archiveProgress < .01) {
        point.set(0,0,0).applyMatrix4(mark.matrixWorld).project(camera);
        markX.set(1,0,0).applyMatrix4(mark.matrixWorld).project(camera);
        markY.set(0,1,0).applyMatrix4(mark.matrixWorld).project(camera);
        markSeat.x = (1+point.x)/2;
        markSeat.y = (1-point.y)/2;
        markSeat.unit = Math.hypot((markX.x-point.x)*lastW,(markY.y-point.y)*lastH)*.5/Math.SQRT2;
      }
      projectParts();
      const selected = pins[state.focusTier];
      onTelemetry?.({
        idx: currentIdx,
        angleDeg: Math.round(((ryTotal * 180) / Math.PI) % 360),
        impulse: state.impulse,
        pin: selected && !selected.el.hidden ? selected : null,
      });
    }

    let lastW = 0;
    let lastH = 0;
    let lastFrameTs = 0;
    function resize() {
      refreshHoverBox();
      if (!renderer || !camera) return;
      // Measure the canvas before the camera projection changes its bounds.
      const w = Math.max(120, stage.clientWidth);
      const h = Math.max(120, stage.clientHeight);
      if (w === lastW && h === lastH) return;
      lastW = w;
      lastH = h;
      // Supersample the fine dial marks on standard DPI screens, with a
      // hard pixel budget for large displays and software rasterizers.
      const ratio = Math.max(1.35, Math.min(window.devicePixelRatio || 1, 1.8));
      renderer.setPixelRatio(software ? 1 : Math.min(ratio, Math.sqrt(820000/(w*h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Reserve space for the outer ring and its shadow, including tall stages.
      camera.zoom = Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      requestRender(true);
    }

    function resumeSpin() {
      if (!disposed && motionEnabled) requestRender();
    }

    function renderFrame(ts = performance.now()) {
      raf = 0;
      if (!renderer || !scene || !camera || !turret) return;
      if (contextLost || window.PortfolioScenes.hidden || !(visible || archiveAwake) ||
          document.documentElement.classList.contains('cert-lb-open')) return;
      // The edge-on ring and the landed plinth can ride the compositor
      // between pose changes. Never skip a scrub, drag or carousel turn.
      if (!dirty && compact.matches && archiveProgress > .28 &&
          !dragState.active && window.PortfolioScenes.moving()) {
        window.PortfolioScenes.whenStill(resumeSpin);
        return;
      }
      if (!software || dirty || dragState.active || ts - lastFrameTs >= 32) {
        if (lastFrameTs && motionEnabled) elapsed += Math.min(64, ts - lastFrameTs) * .001;
        dirty = false;
        lastFrameTs = ts;
        renderOnce();
      }
      if (motionEnabled || dragState.active || dirty) {
        raf = requestAnimationFrame(renderFrame);
      }
    }

    function requestRender(force = false) {
      if (!initialized || !renderer || contextLost) {
        applyFallbackPose();
        return;
      }
      if (force) dirty = true;
      if ((visible || archiveAwake) && !window.PortfolioScenes.hidden && !raf) {
        raf = requestAnimationFrame(renderFrame);
      }
    }

    function poseForProgress(p) {
      const clamped = Math.max(-0.25, Math.min(2.25, p));
      if (clamped <= 0) {
        return { ry: POSES[0].ry + clamped * 0.42, rx: POSES[0].rx, rz: POSES[0].rz + clamped * 0.04 };
      }
      if (clamped >= 2) {
        const over = clamped - 2;
        return { ry: POSES[2].ry + over * 0.42, rx: POSES[2].rx, rz: POSES[2].rz + over * 0.04 };
      }
      const lo = Math.floor(clamped);
      const hi = Math.min(2, lo + 1);
      const f = clamped - lo;
      return {
        ry: POSES[lo].ry + (POSES[hi].ry - POSES[lo].ry) * f,
        rx: POSES[lo].rx + (POSES[hi].rx - POSES[lo].rx) * f,
        rz: POSES[lo].rz + (POSES[hi].rz - POSES[lo].rz) * f,
      };
    }

    function applyPoseFromProgress(p) {
      state.pos = p;
      const pose = poseForProgress(p);
      state.ry = pose.ry;
      state.rx = pose.rx;
      state.rz = pose.rz;
      requestRender(true);
    }

    // Keep the engraved bezel continuously visible. The outgoing parts fold
    // inward as the next model assembles, including on rapid tab changes.
    function switchModel(prevIdx, nextIdx, animate) {
      const arriving = !models[nextIdx]?.group.visible;
      const entering = getModel(nextIdx);
      morphTween?.kill();
      morphTween = null;
      function settle() {
        models.forEach((m, i) => {
          if (!m) return;
          m.group.visible = i === nextIdx;
          m.deploy = m.group.visible ? 1 : 0;
        });
        state.turretSpin = 0;
        requestRender(true);
      }
      if (!animate || !motionEnabled || !window.gsap || prevIdx === nextIdx) {
        settle();
        return;
      }
      if (arriving) entering.deploy = 0;
      entering.group.visible = true;
      const tl = gsap.timeline({
        onUpdate: () => requestRender(true),
        onComplete: () => { settle(); morphTween = null; },
      });
      models.forEach(m => {
        if (m && m !== entering && m.group.visible) {
          tl.to(m, { deploy: 0, duration:.42, ease:'power3.inOut',
            onComplete: () => { m.group.visible = false; } }, 0);
        }
      });
      tl.to(entering, { deploy:1, duration:.59, ease:'power3.out' }, .245);
      tl.to(state, { turretSpin: Math.sign(nextIdx-prevIdx)*.81, duration:.34, ease:'power2.inOut' }, 0)
        .to(state, { turretSpin:0, duration:.52, ease:'power3.out' }, .34);
      morphTween = tl;
    }

    function setPosition(idx, { animate = true, notify = false } = {}) {
      const targetIdx = Math.max(0, Math.min(2, Math.round(idx)));
      const prevIdx = currentIdx;
      const changed = targetIdx !== currentIdx;
      currentIdx = targetIdx;
      settleTween?.kill();
      settleTween = null;

      if (changed && initialized) switchModel(prevIdx, targetIdx, animate);

      if (!animate || !motionEnabled || !window.gsap) {
        state.lift = 0;
        applyPoseFromProgress(targetIdx);
        requestRender(true);
      } else {
        const target = POSES[targetIdx];
        settleTween = gsap.to(state, {
          pos: targetIdx,
          ry: target.ry,
          rx: target.rx,
          rz: target.rz,
          lift: 0,
          duration: 0.56,
          ease: 'power3.out',
          onUpdate: () => requestRender(true),
          onComplete: () => {
            settleTween = null;
            requestRender(true);
          },
        });
      }
      if (notify && changed) onSelect?.(targetIdx);
    }

    const dragState = {
      active: false,
      pointerId: -1,
      locked: false,
      startX: 0,
      startY: 0,
      startPos: 0,
      lastX: 0,
      lastT: 0,
      vx: 0,
    };

    function lockDrag(e) {
      settleTween?.kill();
      settleTween = null;
      dragState.startPos = state.pos;
      dragState.locked = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('is-dragging');
      state.lift = motionEnabled ? 0.65 : 0;
      requestRender(true);
    }

    stage.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      dragState.active = true;
      dragState.pointerId = e.pointerId;
      dragState.startX = dragState.lastX = e.clientX;
      dragState.startY = e.clientY;
      dragState.lastT = performance.now();
      dragState.vx = 0;
      if (e.pointerType === 'mouse') lockDrag(e);
    });

    const hoverScope = stage.closest('.notebook-pin') || stage;
    let hoverBox = null;
    function refreshHoverBox() {
      hoverBox = hoverScope.getBoundingClientRect();
    }
    function onWideHover(e) {
      if (dragState.active || !motionEnabled || !mouse.matches || e.pointerType !== 'mouse') return;
      if (!hoverBox || !hoverBox.width) refreshHoverBox();
      if (!hoverBox.width || !hoverBox.height) return;
      const nx = Math.max(-1, Math.min(1, ((e.clientX - hoverBox.left) / hoverBox.width - 0.5) * 2));
      const ny = Math.max(-1, Math.min(1, ((e.clientY - hoverBox.top) / hoverBox.height - 0.5) * 2));
      state.targetHoverY = nx * 0.34;
      state.targetHoverX = -ny * 0.20;
    }
    function onWideLeave() {
      state.targetHoverY = 0;
      state.targetHoverX = 0;
    }
    hoverScope.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') refreshHoverBox();
    }, { passive: true });
    hoverScope.addEventListener('pointermove', onWideHover, { passive: true });
    hoverScope.addEventListener('pointerleave', onWideLeave);

    stage.addEventListener('pointermove', (e) => {
      if (!dragState.active) return;
      if (e.pointerId !== dragState.pointerId) return;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      if (!dragState.locked) {
        if (Math.hypot(dx, dy) < 6) return;
        if (Math.abs(dy) > Math.abs(dx) * 1.15) {
          dragState.active = false;
          dragState.pointerId = -1;
          return;
        }
        lockDrag(e);
      }
      const now = performance.now();
      const dt = Math.max(now - dragState.lastT, 8);
      dragState.vx = ((e.clientX - dragState.lastX) / dt) * 1000;
      dragState.lastX = e.clientX;
      dragState.lastT = now;

      const span = Math.max(96, stage.clientWidth * 0.34);
      applyPoseFromProgress(dragState.startPos + dx / span);
    });

    function endDrag(e) {
      if (!dragState.active || e.pointerId !== dragState.pointerId) return;
      const wasLocked = dragState.locked;
      dragState.active = false;
      dragState.pointerId = -1;
      dragState.locked = false;
      stage.classList.remove('is-dragging');
      if (e.type === 'pointerup' && Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) < 7) {
        setPosition(currentIdx, { animate: motionEnabled });
        const part = nearestPart(e.clientX, e.clientY);
        if (part >= 0) onPart?.(currentIdx, part);
        else pulse();
        return;
      }
      if (!wasLocked) return;
      if (e.type !== 'pointerup') {
        setPosition(currentIdx, { animate: motionEnabled });
        return;
      }

      if (performance.now() - dragState.lastT > 110) dragState.vx = 0;
      let target = Math.round(state.pos);
      if (Math.abs(dragState.vx) > 340) {
        target = Math.round(dragState.startPos) + Math.sign(dragState.vx);
      }
      target = Math.max(0, Math.min(2, target));
      const changed = target !== currentIdx;
      setPosition(target, { animate: motionEnabled, notify: false });
      if (changed) onSelect?.(target);
    }

    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    stage.addEventListener('lostpointercapture', endDrag);

    prepare();

    const visObserver = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      if ((visible || archiveAwake) && initialized) {
        resize();
        requestRender(true);
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }, { rootMargin: '120px' });
    visObserver.observe(stage);

    let resizeRaf = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (!initialized || resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        resize();
      });
    });
    resizeObserver.observe(stage);
    function onVisChange() {
      if (window.PortfolioScenes.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!window.PortfolioScenes.hidden && (visible || archiveAwake) && initialized) {
        requestRender(true);
      }
    }
    const stopVisibility = window.PortfolioScenes.onVisibility(onVisChange);

    return {
      pulse,
      setEntrance(progress) {
        if (entrance === progress) return;
        entrance = progress;
        requestRender(true);
      },
      get markSeat() { return markSeat; },
      archive(progress, turn = 0, awake = false) {
        if (disposed || !motionEnabled) return;
        if (archiveProgress === progress && archiveTurn === turn && archiveAwake === awake) return;
        archiveProgress = clamp(progress);
        archiveTurn = turn;
        archiveAwake = awake;
        if (initialized) requestRender(true);
      },
      select(idx, animate = true) {
        setPosition(idx, { animate: animate && motionEnabled, notify: false });
      },
      setFocusTier(tier) {
        const next = tier === null || tier === undefined ? null : Math.max(0, Math.min(3, Number(tier)));
        if (state.focusTier === next) return;
        state.focusTier = Number.isFinite(next) ? next : null;
        if (initialized) requestRender(true);
      },
      scrub(progress) {
        if (!motionEnabled || dragState.active) return;
        const p = Math.max(0, Math.min(1, progress));
        state.scrollSpin = (p - 0.5) * 0.45;
        state.scrollPitch = Math.sin(p * Math.PI) * 0.12;
        requestRender(true);
      },
      enableMotion(enabled) {
        motionEnabled = enabled;
        if (!enabled) {
          settleTween?.kill();
          settleTween = null;
          morphTween?.kill();
          morphTween = null;
          state.lift = 0;
          state.hoverX = 0;
          state.hoverY = 0;
          state.targetHoverX = 0;
          state.targetHoverY = 0;
          state.scrollSpin = 0;
          state.scrollPitch = 0;
          state.turretSpin = 0;
          archiveProgress = archiveTurn = 0;
          archiveAwake = false;
          windTween?.kill();
          state.winding = 0;
          state.impulse = 0;
          if (initialized) switchModel(currentIdx, currentIdx, false);
          applyPoseFromProgress(currentIdx);
        }
        if (initialized) requestRender(true);
      },
      destroy() {
        disposed = true;
        pins.forEach(pin => pin.el.remove());
        if (raf) cancelAnimationFrame(raf);
        settleTween?.kill();
        morphTween?.kill();
        windTween?.kill();
        visObserver.disconnect();
        resizeObserver.disconnect();
        canvas?.removeEventListener('webglcontextlost', onContextLost);
        canvas?.removeEventListener('webglcontextrestored', onContextRestored);
        stopVisibility();
        hoverScope.removeEventListener('pointerenter', refreshHoverBox);
        hoverScope.removeEventListener('pointermove', onWideHover);
        hoverScope.removeEventListener('pointerleave', onWideLeave);
        disposables.forEach((d) => d?.dispose?.());
        shadowTex?.dispose();
        groundTex?.dispose();
        renderer?.dispose();
      },
    };
  };
})();
