// Shared procedural "KL" 3D crest and soft contact shadow factory for
// both the boot workstation stage (laptop-stage.js) and the Notebook sculptures (kl-stamp.js).
(() => {
  const K_POINTS = [
    [9, 12], [15, 12], [15, 22], [23, 12], [31, 12],
    [20.3, 25], [28, 36], [20, 36], [15, 28], [15, 36], [9, 36],
  ];
  const L_POINTS = [
    [30, 12], [36, 12], [36, 30], [42, 30], [42, 36], [30, 36],
  ];

  function toShape(T, pts, offsetX, scale = 0.088) {
    const cx = 25.5;
    const cy = 24;
    const shape = new T.Shape();
    pts.forEach(([x, y], i) => {
      const px = (x + offsetX - cx) * scale;
      const py = (cy - y) * scale;
      if (i === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    });
    shape.closePath();
    return shape;
  }

  function createStampGroup(T, options = {}) {
    const depth = options.depth ?? 0.44;
    const bevelThickness = options.bevelThickness ?? 0.075;
    const bevelSize = options.bevelSize ?? 0.05;
    const scale = options.scale ?? 0.088;

    const faceMat = new T.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.28,
      metalness: 0.14,
    });
    const edgeMat = new T.MeshStandardMaterial({
      color: 0x244fe4,
      roughness: 0.22,
      metalness: 0.26,
    });

    const extrudeOpts = {
      depth,
      bevelEnabled: true,
      bevelThickness,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 6,
    };

    const kGeo = new T.ExtrudeGeometry(toShape(T, K_POINTS, -0.75, scale), extrudeOpts);
    const lGeo = new T.ExtrudeGeometry(toShape(T, L_POINTS, 0.95, scale), extrudeOpts);
    const halfZ = (depth + bevelThickness * 2) * 0.5 - bevelThickness;
    kGeo.translate(0, 0, -halfZ);
    lGeo.translate(0, 0, -halfZ);

    const kMesh = new T.Mesh(kGeo, [faceMat, edgeMat]);
    const lMesh = new T.Mesh(lGeo, [faceMat, edgeMat]);

    const group = new T.Group();
    group.add(kMesh, lMesh);
    return {
      group,
      faceMat,
      edgeMat,
      dispose() {
        kGeo.dispose();
        lGeo.dispose();
        faceMat.dispose();
        edgeMat.dispose();
      },
    };
  }

  function makeContactShadowTexture(T) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 64, 12, 128, 64, 118);
    grad.addColorStop(0, 'rgba(18, 26, 54, 0.28)');
    grad.addColorStop(0.55, 'rgba(18, 26, 54, 0.11)');
    grad.addColorStop(1, 'rgba(18, 26, 54, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 128);
    return new T.CanvasTexture(c);
  }

  window.KLStampFactory = { createStampGroup, makeContactShadowTexture };
})();
