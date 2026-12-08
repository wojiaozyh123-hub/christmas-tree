import * as THREE from 'three';

export interface BuiltPineTree {
  group: THREE.Group;
  fairyUniforms: Record<string, THREE.IUniform>;
  garlandMat: THREE.MeshPhysicalMaterial;
  updateSnow: (dt: number, blizzardBoost: number) => void;
  shakeAt: (localPoint: THREE.Vector3) => {
    shedLocalPoints: THREE.Vector3[];
    shedAmount: number;
  };
  dispose: () => void;
}

/**
 * Paint a museum-grade 1024x1024 Nordmann Fir & Blue Spruce botanical bough spray
 * with central woody stem, 12 forked lateral shoots, 2,200+ razor-fine layered needles
 * (deep shadow spruce, emerald fir, silvery-teal blue spruce accents, fresh needle tips),
 * and a matching high-detail bump map.
 */
function createBotanicalPineTextures(maxAnisotropy: number): {
  lushMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const S = 1024;
  const lushCanvas = document.createElement('canvas');
  lushCanvas.width = S;
  lushCanvas.height = S;
  const ctx = lushCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = S;
  bumpCanvas.height = S;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#000000';
  bctx.fillRect(0, 0, S, S);

  let seed = 13379;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  interface Shoot {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    cx: number;
    cy: number;
    thickness: number;
    needleLen: number;
    needleCount: number;
  }

  const shoots: Shoot[] = [
    { x0: 512, y0: 995, x1: 512, y1: 52, cx: 506, cy: 520, thickness: 15, needleLen: 86, needleCount: 270 },
    { x0: 510, y0: 845, x1: 112, y1: 545, cx: 310, cy: 740, thickness: 10.5, needleLen: 82, needleCount: 205 },
    { x0: 514, y0: 830, x1: 912, y1: 525, cx: 715, cy: 725, thickness: 10.5, needleLen: 82, needleCount: 205 },
    { x0: 510, y0: 690, x1: 108, y1: 365, cx: 295, cy: 560, thickness: 9, needleLen: 78, needleCount: 190 },
    { x0: 514, y0: 670, x1: 916, y1: 345, cx: 725, cy: 540, thickness: 9, needleLen: 78, needleCount: 190 },
    { x0: 510, y0: 515, x1: 182, y1: 210, cx: 335, cy: 380, thickness: 7.5, needleLen: 70, needleCount: 165 },
    { x0: 514, y0: 495, x1: 842, y1: 195, cx: 690, cy: 365, thickness: 7.5, needleLen: 70, needleCount: 165 },
    { x0: 510, y0: 345, x1: 282, y1: 112, cx: 385, cy: 235, thickness: 6, needleLen: 62, needleCount: 135 },
    { x0: 514, y0: 330, x1: 740, y1: 102, cx: 638, cy: 225, thickness: 6, needleLen: 62, needleCount: 135 },
    { x0: 330, y0: 685, x1: 220, y1: 420, cx: 268, cy: 565, thickness: 5.5, needleLen: 60, needleCount: 105 },
    { x0: 695, y0: 670, x1: 804, y1: 405, cx: 755, cy: 550, thickness: 5.5, needleLen: 60, needleCount: 105 },
    { x0: 355, y0: 465, x1: 288, y1: 250, cx: 315, cy: 365, thickness: 4.8, needleLen: 54, needleCount: 90 },
    { x0: 668, y0: 450, x1: 738, y1: 242, cx: 708, cy: 355, thickness: 4.8, needleLen: 54, needleCount: 90 },
  ];

  const evalQuad = (s: Shoot, t: number) => {
    const mt = 1 - t;
    const x = mt * mt * s.x0 + 2 * mt * t * s.cx + t * t * s.x1;
    const y = mt * mt * s.y0 + 2 * mt * t * s.cy + t * t * s.y1;
    const tx = 2 * mt * (s.cx - s.x0) + 2 * t * (s.x1 - s.cx);
    const ty = 2 * mt * (s.cy - s.y0) + 2 * t * (s.y1 - s.cy);
    return { x, y, ang: Math.atan2(ty, tx) };
  };

  const drawNeedle = (
    target: CanvasRenderingContext2D,
    bx: number,
    by: number,
    angle: number,
    len: number,
    width: number,
    baseColor: string,
    tipColor: string,
    drawVein = false
  ) => {
    const ex = bx + Math.cos(angle) * len;
    const ey = by + Math.sin(angle) * len;
    const mx = (bx + ex) * 0.5 + Math.cos(angle + Math.PI / 2) * (len * 0.045);
    const my = (by + ey) * 0.5 + Math.sin(angle + Math.PI / 2) * (len * 0.045);

    const grad = target.createLinearGradient(bx, by, ex, ey);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(0.66, tipColor);
    grad.addColorStop(1, tipColor);

    target.strokeStyle = grad;
    target.lineWidth = width;
    target.lineCap = 'round';
    target.beginPath();
    target.moveTo(bx, by);
    target.quadraticCurveTo(mx, my, ex, ey);
    target.stroke();

    // Tapered fine sharp coniferous needle tip
    const tx = ex + Math.cos(angle) * (len * 0.12);
    const ty = ey + Math.sin(angle) * (len * 0.12);
    target.strokeStyle = tipColor;
    target.lineWidth = Math.max(0.7, width * 0.45);
    target.beginPath();
    target.moveTo(ex, ey);
    target.lineTo(tx, ty);
    target.stroke();

    if (drawVein) {
      target.strokeStyle = 'rgba(176, 224, 204, 0.22)';
      target.lineWidth = Math.max(0.6, width * 0.24);
      target.beginPath();
      target.moveTo(bx + Math.cos(angle) * len * 0.2, by + Math.sin(angle) * len * 0.2);
      target.lineTo(ex, ey);
      target.stroke();
    }
  };

  // Pass 1: Deep obsidian-spruce shaded interior needles
  for (const s of shoots) {
    for (let i = 0; i < Math.floor(s.needleCount * 1.18); i++) {
      const t = 0.04 + (i / Math.floor(s.needleCount * 1.18)) * 0.95;
      const { x, y, ang } = evalQuad(s, t);
      const side = i % 2 === 0 ? 1 : -1;
      const taper = 1 - t * 0.36;
      const spread = (0.56 + rand() * 0.56) * side;
      const nLen = s.needleLen * taper * (0.76 + rand() * 0.44);
      const nW = (2.4 + rand() * 1.5) * (0.72 + 0.28 * taper);
      const jitter = (rand() - 0.5) * 5;
      drawNeedle(ctx, x + jitter, y + jitter, ang + spread, nLen, nW, '#020b06', '#082315');
      drawNeedle(bctx, x + jitter, y + jitter, ang + spread, nLen, nW, '#222222', '#5a5a5a');
    }
  }

  // Pass 2: Woody dark-chestnut spruce bark twigs
  for (const s of shoots) {
    const steps = 22;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const p0 = evalQuad(s, t0);
      const p1 = evalQuad(s, t1);
      ctx.strokeStyle = i % 2 === 0 ? '#321c10' : '#452817';
      ctx.lineWidth = Math.max(1.5, s.thickness * (1 - t0 * 0.74));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      bctx.strokeStyle = '#909090';
      bctx.lineWidth = Math.max(1.5, s.thickness * (1 - t0 * 0.74));
      bctx.beginPath();
      bctx.moveTo(p0.x, p0.y);
      bctx.lineTo(p1.x, p1.y);
      bctx.stroke();
    }
  }

  // Pass 3: Razor-fine lush Nordmann Fir + silvery glaucous Blue-Spruce needles (ZERO blobby plastic!)
  const midBases = ['#062013', '#092a1a', '#0c3320', '#0a2d22'];
  const midTips = ['#13442a', '#195234', '#215f3d', '#164c3d', '#1d5a47'];
  for (const s of shoots) {
    for (let i = 0; i < Math.floor(s.needleCount * 1.48); i++) {
      const t = 0.03 + rand() * 0.97;
      const { x, y, ang } = evalQuad(s, t);
      const side = rand() > 0.5 ? 1 : -1;
      const taper = 1 - t * 0.34;
      const spread = (0.3 + rand() * 0.72) * side;
      const nLen = s.needleLen * taper * (0.68 + rand() * 0.48);
      const nW = (1.65 + rand() * 1.35) * (0.72 + 0.28 * taper);
      const baseC = midBases[Math.floor(rand() * midBases.length)];
      const tipC = midTips[Math.floor(rand() * midTips.length)];
      const isHighlight = rand() < 0.38;
      drawNeedle(ctx, x, y, ang + spread, nLen, nW, baseC, tipC, isHighlight);
      drawNeedle(bctx, x, y, ang + spread, nLen, nW, '#686868', isHighlight ? '#f5f5f5' : '#b2b2b2');
    }

    // Fine deep-spruce terminal rosette needles at shoot tip
    const tip = evalQuad(s, 1.0);
    for (let k = 0; k < 20; k++) {
      const fan = tip.ang + (k / 19 - 0.5) * 1.48;
      drawNeedle(
        ctx,
        tip.x,
        tip.y,
        fan,
        s.needleLen * (0.46 + rand() * 0.36),
        2.1,
        '#0f3b24',
        '#286e48',
        true
      );
    }
  }

  const lushMap = new THREE.CanvasTexture(lushCanvas);
  lushMap.colorSpace = THREE.SRGBColorSpace;
  lushMap.anisotropy = Math.min(8, maxAnisotropy);
  lushMap.minFilter = THREE.LinearMipmapLinearFilter;
  lushMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);
  bumpMap.needsUpdate = true;

  return { lushMap, bumpMap };
}

function createBarkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(0, 0, 256, 512);
  let s = 4242;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(84, 52, 30, 0.55)' : 'rgba(20, 11, 6, 0.65)';
    ctx.fillRect(rand() * 256, rand() * 512, 2 + rand() * 8, 24 + rand() * 90);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 5);
  return tex;
}

/** Procedural sculpted spruce pine-cone scale texture (chestnut brown scales + frosted snow tips!) */
function createPineConeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#3b2112';
  ctx.fillRect(0, 0, 128, 128);

  // Overlapping diamond pine-cone bract scales with subtle frost rim on tips!
  const rows = 9;
  const cols = 7;
  const rh = 128 / rows;
  const cw = 128 / cols;
  for (let r = 0; r <= rows; r++) {
    for (let col = -1; col <= cols; col++) {
      const cx = (col + (r % 2 === 0 ? 0.5 : 0)) * cw;
      const cy = r * rh;
      const grad = ctx.createLinearGradient(cx, cy - rh * 0.5, cx, cy + rh * 0.7);
      grad.addColorStop(0, '#2a160b');
      grad.addColorStop(0.55, '#6b3e22');
      grad.addColorStop(0.88, '#96613a');
      grad.addColorStop(1, '#dce7f2'); // subtle frost kiss on scale tip!
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy - rh * 0.55);
      ctx.lineTo(cx + cw * 0.48, cy + rh * 0.15);
      ctx.lineTo(cx, cy + rh * 0.65);
      ctx.lineTo(cx - cw * 0.48, cy + rh * 0.15);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Sculpted lathe silhouette of a real hanging Norway Spruce pine cone */
function createPineConeGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.085),
    new THREE.Vector2(0.022, 0.075),
    new THREE.Vector2(0.044, 0.042),
    new THREE.Vector2(0.052, 0.0),
    new THREE.Vector2(0.046, -0.045),
    new THREE.Vector2(0.028, -0.082),
    new THREE.Vector2(0.001, -0.105),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

/** Faceted hanging crystal icicle pendant geometry */
function createIcicleGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.001, 0.02),
    new THREE.Vector2(0.022, 0.0),
    new THREE.Vector2(0.015, -0.05),
    new THREE.Vector2(0.019, -0.095),
    new THREE.Vector2(0.01, -0.15),
    new THREE.Vector2(0.004, -0.2),
    new THREE.Vector2(0.001, -0.23),
  ];
  return new THREE.LatheGeometry(pts, 6);
}

/** Sculpted 3-card arched volumetric botanical pine bough spray mesh */
function createSculptedFrondGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const addArchedCard = (
    width: number,
    length: number,
    rollAngle: number,
    droopAmount: number,
    cupAmount: number
  ) => {
    const segX = 4;
    const segZ = 5;
    const baseVertex = positions.length / 3;
    const cosR = Math.cos(rollAngle);
    const sinR = Math.sin(rollAngle);

    for (let iz = 0; iz <= segZ; iz++) {
      const vz = iz / segZ;
      const z = vz * length;
      const archY = Math.sin(vz * Math.PI * 0.78) * 0.085 - vz * vz * droopAmount;

      for (let ix = 0; ix <= segX; ix++) {
        const ux = ix / segX;
        const localX = (ux - 0.5) * width;
        const localY = archY + Math.abs(ux - 0.5) * cupAmount;
        const rx = localX * cosR - localY * sinR;
        const ry = localX * sinR + localY * cosR;

        positions.push(rx, ry, z);
        const n = new THREE.Vector3(rx * 0.7, 0.88, 0.35 + vz * 0.35).normalize();
        normals.push(n.x, n.y, n.z);
        uvs.push(ux, vz);
      }
    }

    for (let iz = 0; iz < segZ; iz++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseVertex + iz * (segX + 1) + ix;
        const b = a + 1;
        const c = a + (segX + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  addArchedCard(0.86, 1.0, 0.0, 0.17, 0.09);
  addArchedCard(0.68, 0.94, 0.68, 0.14, 0.06);
  addArchedCard(0.64, 0.9, -0.68, 0.14, 0.06);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * 1,000x MICRO-DETAIL PHOTOREALISTIC NORDMANN FIR CHRISTMAS TREE:
 * - Textured bark trunk + 155 wooden primary limbs
 * - ~2,650 sculpted 3D pine-needle fronds with WebGL2 Alpha-To-Coverage MSAA,
 *   real-time dynamic snow accumulation, snow-weight branch droop, warm subsurface interior
 *   candlelight glow, and per-branch tap-to-shake-off physics!
 * - 58 sculpted frosted 3D pine cones hanging beneath the boughs
 * - 75 clusters of glossy crimson winter holly berries nestled inside the needles
 * - 42 translucent faceted glass icicle crystal drops hanging from outer branch tips
 * - 24 miniature velvet branch bows + draped champagne-pearl beaded garland + 420 micro-LED bulbs!
 */
export function buildPhotorealisticPineTree(
  renderer: THREE.WebGLRenderer,
  getTreeRadiusAt: (h: number) => number,
  treeBaseY: number,
  treeHeight: number,
  timeUniform: THREE.IUniform,
  initialTheme: {
    lightPrimary: string;
    lightSecondary: string;
    lightAccent: string;
    ribbonColor: string;
  }
): BuiltPineTree {
  const group = new THREE.Group();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const { lushMap, bumpMap } = createBotanicalPineTextures(maxAniso);
  const barkMap = createBarkTexture();
  const pineConeMap = createPineConeTexture();
  const frondGeo = createSculptedFrondGeometry();
  const pineConeGeo = createPineConeGeometry();
  const icicleGeo = createIcicleGeometry();

  let seed = 20261225;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. REAL TEXTURED WOODEN TRUNK
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkMap,
    color: '#6e492e',
    roughness: 0.92,
    metalness: 0.02,
  });
  const trunkGeo = new THREE.CylinderGeometry(0.035, 0.24, treeHeight + treeBaseY - 0.15, 16);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = (treeHeight + treeBaseY) * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // 2. REAL 3D WOODEN PRIMARY LIMBS + LAYERED BOTANICAL PINE FRONDS + NATURAL TREE DETAILS
  const limbGeo = new THREE.CylinderGeometry(0.008, 0.032, 1.0, 6);
  limbGeo.rotateX(Math.PI / 2);
  limbGeo.translate(0, 0, 0.5);

  const limbMatrices: THREE.Matrix4[] = [];
  const pineConeMatrices: THREE.Matrix4[] = [];
  const berryMatrices: THREE.Matrix4[] = [];
  const icicleMatrices: THREE.Matrix4[] = [];
  const bowPositions: Array<{ pos: THREE.Vector3; yaw: number; color: string }> = [];

  const fronds: Array<{
    mat: THREE.Matrix4;
    col: THREE.Color;
    center: THREE.Vector3;
    exposure: number;
    initialSnow: number;
  }> = [];

  const dummy = new THREE.Object3D();
  const goldenAngle = 2.3999632297;

  const limbCount = 155;
  for (let i = 0; i < limbCount; i++) {
    const u = i / (limbCount - 1);
    const h = Math.pow(u, 0.88) * 0.96;
    const yBase = treeBaseY + h * treeHeight;
    const limbAngle = i * goldenAngle + (rand() - 0.5) * 0.16;
    const targetR = getTreeRadiusAt(h) * (0.9 + rand() * 0.16);
    const limbLen = Math.max(0.18, targetR * 0.92);

    const limbPitch = 0.23 * (1 - h) - 0.34 * Math.pow(h, 1.5) + (rand() - 0.5) * 0.08;
    const yaw = Math.atan2(Math.cos(limbAngle), Math.sin(limbAngle));

    dummy.position.set(0, yBase, 0);
    dummy.rotation.set(limbPitch, yaw, 0, 'YXZ');
    dummy.scale.set(1 - h * 0.55, 1 - h * 0.55, limbLen);
    dummy.updateMatrix();
    limbMatrices.push(dummy.matrix.clone());

    const cosA = Math.cos(limbAngle);
    const sinA = Math.sin(limbAngle);
    const cosP = Math.cos(limbPitch);
    const sinP = Math.sin(limbPitch);

    const spraysOnLimb = Math.max(3, Math.round(5 + (1 - h) * 10));

    for (let s = 0; s < spraysOnLimb; s++) {
      const frac = 0.08 + (s / Math.max(1, spraysOnLimb - 1)) * 0.84;
      const dist = frac * limbLen;

      const px = cosA * dist * cosP;
      const py = yBase - dist * sinP + (rand() - 0.5) * 0.06;
      const pz = sinA * dist * cosP;

      const isTerminal = s >= spraysOnLimb - 2;
      const sideSign = s % 2 === 0 ? 1 : -1;
      const splayYaw = isTerminal
        ? (rand() - 0.5) * 0.35
        : sideSign * (0.38 + rand() * 0.52);
      const frondYaw = yaw + splayYaw;
      const frondPitch = limbPitch + (isTerminal ? 0.08 : (rand() - 0.35) * 0.24);
      const frondRoll = (rand() - 0.5) * 0.45;

      const baseScale = (0.48 + (1 - h) * 0.58) * (0.82 + rand() * 0.34);
      const scaleZ = baseScale * (isTerminal ? 0.92 : 0.78);
      const scaleX = baseScale * (0.85 + rand() * 0.25);

      dummy.position.set(px, py, pz);
      dummy.rotation.set(frondPitch, frondYaw, frondRoll, 'YXZ');
      dummy.scale.set(scaleX, baseScale * 0.9, scaleZ);
      dummy.updateMatrix();

      const shade = 0.38 + frac * 0.62 + (rand() - 0.5) * 0.14;
      const tint = new THREE.Color().setRGB(
        shade * (0.86 + rand() * 0.1),
        shade * (1.02 + rand() * 0.09),
        shade * (0.94 + rand() * 0.08)
      );

      const tipCenter = new THREE.Vector3(0, 0, 0.58).applyMatrix4(dummy.matrix);
      const exposure = THREE.MathUtils.clamp(
        (0.18 + frac * 0.82) * (0.58 + h * 0.42) * (0.72 + rand() * 0.44),
        0.08,
        1.0
      );
      const initialSnow = exposure * (0.3 + rand() * 0.24);

      fronds.push({
        mat: dummy.matrix.clone(),
        col: tint,
        center: tipCenter,
        exposure,
        initialSnow,
      });
    }

    // Hang real 3D frosted Pine Cones beneath outer boughs (~58 cones across the tree!)
    if (i % 3 === 1 && h > 0.08 && h < 0.86) {
      const cDist = limbLen * (0.68 + rand() * 0.22);
      const cx = cosA * cDist * cosP;
      const cy = yBase - cDist * sinP - 0.08;
      const cz = sinA * cDist * cosP;
      dummy.position.set(cx, cy, cz);
      dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.28);
      const cs = (0.85 + rand() * 0.42) * (1.05 - h * 0.28);
      dummy.scale.setScalar(cs);
      dummy.updateMatrix();
      pineConeMatrices.push(dummy.matrix.clone());
    }

    // Nestle glossy Crimson Winter Holly Berry clusters (3-berry triads) right inside the pine tips!
    if (i % 2 === 0 && h > 0.06 && h < 0.88) {
      const bDist = limbLen * (0.76 + rand() * 0.18);
      const bx = cosA * bDist * cosP;
      const by = yBase - bDist * sinP + 0.02;
      const bz = sinA * bDist * cosP;
      for (let bIdx = 0; bIdx < 3; bIdx++) {
        const ba = (bIdx / 3) * Math.PI * 2 + rand();
        dummy.position.set(bx + Math.cos(ba) * 0.026, by + (bIdx === 0 ? 0.015 : 0), bz + Math.sin(ba) * 0.026);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.85 + rand() * 0.35);
        dummy.updateMatrix();
        berryMatrices.push(dummy.matrix.clone());
      }
    }

    // Dangle faceted Glass Icicle Crystal Drops from exposed outer branch tips!
    if (i % 4 === 2 && h > 0.12 && h < 0.82) {
      const iDist = limbLen * (0.94 + rand() * 0.12);
      const ix = cosA * iDist * cosP;
      const iy = yBase - iDist * sinP - 0.05;
      const iz = sinA * iDist * cosP;
      dummy.position.set(ix, iy, iz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.setScalar(0.75 + rand() * 0.45);
      dummy.updateMatrix();
      icicleMatrices.push(dummy.matrix.clone());
    }

    // Tie 22 couture velvet bows delicately onto select outer pine tips
    if (i % 7 === 3 && h > 0.1 && h < 0.82) {
      const vDist = limbLen * 0.9;
      bowPositions.push({
        pos: new THREE.Vector3(cosA * vDist * cosP, yBase - vDist * sinP + 0.03, sinA * vDist * cosP),
        yaw,
        color: bowPositions.length % 2 === 0 ? '#7d1b30' : '#d6c7ae',
      });
    }
  }

  // Dense shaded interior spruce core fronds
  const innerFillCount = 260;
  for (let i = 0; i < innerFillCount; i++) {
    const h = 0.02 + (i / innerFillCount) * 0.94;
    const y = treeBaseY + h * treeHeight;
    const a = i * goldenAngle + 0.7;
    const r = getTreeRadiusAt(h) * (0.14 + rand() * 0.28);
    const yaw = Math.atan2(Math.cos(a), Math.sin(a));
    const scale = (0.46 + (1 - h) * 0.56) * (0.85 + rand() * 0.3);

    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(0.28 * (1 - h) - 0.2 * h, yaw, (rand() - 0.5) * 0.5, 'YXZ');
    dummy.scale.set(scale, scale, scale * 0.9);
    dummy.updateMatrix();

    fronds.push({
      mat: dummy.matrix.clone(),
      col: new THREE.Color().setRGB(0.22, 0.32, 0.27),
      center: new THREE.Vector3(0, 0, 0.45).applyMatrix4(dummy.matrix),
      exposure: 0.08,
      initialSnow: 0.01,
    });
  }

  // Crown apex rosette directly beneath diamond star
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const yaw = Math.atan2(Math.cos(a), Math.sin(a));
    dummy.position.set(
      Math.cos(a) * 0.05,
      treeBaseY + treeHeight - 0.36 + (k % 3) * 0.1,
      Math.sin(a) * 0.05
    );
    dummy.rotation.set(-0.85, yaw, 0, 'YXZ');
    dummy.scale.set(0.32, 0.34, 0.42);
    dummy.updateMatrix();
    fronds.push({
      mat: dummy.matrix.clone(),
      col: new THREE.Color('#7ca892'),
      center: new THREE.Vector3(0, 0, 0.3).applyMatrix4(dummy.matrix),
      exposure: 0.62,
      initialSnow: 0.22,
    });
  }

  // Instantiate wooden limbs
  const limbsMesh = new THREE.InstancedMesh(limbGeo, trunkMat, limbMatrices.length);
  limbMatrices.forEach((m, idx) => limbsMesh.setMatrixAt(idx, m));
  limbsMesh.instanceMatrix.needsUpdate = true;
  group.add(limbsMesh);

  // Instantiate 3D Frosted Pine Cones
  const pineConeMat = new THREE.MeshStandardMaterial({
    map: pineConeMap,
    roughness: 0.82,
    metalness: 0.04,
  });
  const pineConesMesh = new THREE.InstancedMesh(pineConeGeo, pineConeMat, pineConeMatrices.length);
  pineConeMatrices.forEach((m, idx) => pineConesMesh.setMatrixAt(idx, m));
  pineConesMesh.instanceMatrix.needsUpdate = true;
  group.add(pineConesMesh);

  // Instantiate Glossy Crimson Winter Berries
  const berryGeo = new THREE.SphereGeometry(0.02, 10, 10);
  const berryMat = new THREE.MeshPhysicalMaterial({
    color: '#9e142d',
    emissive: '#3b0510',
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });
  const berriesMesh = new THREE.InstancedMesh(berryGeo, berryMat, berryMatrices.length);
  berryMatrices.forEach((m, idx) => berriesMesh.setMatrixAt(idx, m));
  berriesMesh.instanceMatrix.needsUpdate = true;
  group.add(berriesMesh);

  // Instantiate Faceted Translucent Crystal Icicles
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: '#e8f5ff',
    emissive: '#648cb8',
    emissiveIntensity: 0.18,
    roughness: 0.06,
    metalness: 0.15,
    transmission: 0.45,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1.0,
  });
  const iciclesMesh = new THREE.InstancedMesh(icicleGeo, icicleMat, icicleMatrices.length);
  icicleMatrices.forEach((m, idx) => iciclesMesh.setMatrixAt(idx, m));
  iciclesMesh.instanceMatrix.needsUpdate = true;
  group.add(iciclesMesh);

  // Instantiate Miniature Couture Velvet Branch Bows
  const boughBowGroup = new THREE.Group();
  const velvetRedMat = new THREE.MeshPhysicalMaterial({
    color: '#7d1b30',
    roughness: 0.68,
    metalness: 0.04,
    sheen: 0.92,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#ffdce5'),
  });
  const velvetChampagneMat = new THREE.MeshPhysicalMaterial({
    color: '#d8c9b0',
    roughness: 0.62,
    metalness: 0.08,
    sheen: 0.88,
    sheenRoughness: 0.42,
    sheenColor: new THREE.Color('#fff9ee'),
  });
  const bowWingGeo = new THREE.ConeGeometry(0.032, 0.09, 6);
  bowWingGeo.scale(1.0, 1.0, 0.35);
  const bowTailGeo = new THREE.PlaneGeometry(0.022, 0.12);
  bowPositions.forEach((bp) => {
    const b = new THREE.Group();
    const mat = bp.color === '#7d1b30' ? velvetRedMat : velvetChampagneMat;
    const leftW = new THREE.Mesh(bowWingGeo, mat);
    leftW.rotation.z = -Math.PI / 2 + 0.18;
    leftW.position.x = -0.042;
    const rightW = new THREE.Mesh(bowWingGeo, mat);
    rightW.rotation.z = Math.PI / 2 - 0.18;
    rightW.position.x = 0.042;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), mat);
    const tailL = new THREE.Mesh(bowTailGeo, mat);
    tailL.position.set(-0.022, -0.068, 0.004);
    tailL.rotation.z = -0.22;
    const tailR = new THREE.Mesh(bowTailGeo, mat);
    tailR.position.set(0.022, -0.068, 0.004);
    tailR.rotation.z = 0.22;
    b.add(leftW, rightW, knot, tailL, tailR);
    b.position.copy(bp.pos);
    b.rotation.y = bp.yaw;
    boughBowGroup.add(b);
  });
  group.add(boughBowGroup);

  // Per-instance dynamic snow cover buffer (`aSnowCover` ∈ [0..1])
  const count = fronds.length;
  const snowCoverArray = new Float32Array(count);
  const exposureArray = new Float32Array(count);
  const centerArray: THREE.Vector3[] = new Array(count);

  for (let i = 0; i < count; i++) {
    snowCoverArray[i] = fronds[i].initialSnow;
    exposureArray[i] = fronds[i].exposure;
    centerArray[i] = fronds[i].center;
  }

  const snowAttr = new THREE.InstancedBufferAttribute(snowCoverArray, 1);
  snowAttr.setUsage(THREE.DynamicDrawUsage);
  frondGeo.setAttribute('aSnowCover', snowAttr);

  const snowShaderUniforms = {
    uShakeOrigin: { value: new THREE.Vector3(0, -100, 0) },
    uShakeTime: { value: 99.0 },
    uShakeAmp: { value: 0.0 },
    uTime: timeUniform,
    uWarmHearth: { value: new THREE.Color(initialTheme.lightPrimary) },
  };

  // PBR Pine Material with WebGL2 Alpha-To-Coverage MSAA + Waxy Cuticle Sheen + Matte Crystalline Powder Snow + Deep Volumetric AO!
  const pineMat = new THREE.MeshStandardMaterial({
    map: lushMap,
    bumpMap,
    bumpScale: 0.046,
    alphaTest: 0.22,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.04,
  });

  pineMat.onBeforeCompile = (shader) => {
    shader.uniforms.uShakeOrigin = snowShaderUniforms.uShakeOrigin;
    shader.uniforms.uShakeTime = snowShaderUniforms.uShakeTime;
    shader.uniforms.uShakeAmp = snowShaderUniforms.uShakeAmp;
    shader.uniforms.uTime = snowShaderUniforms.uTime;
    shader.uniforms.uWarmHearth = snowShaderUniforms.uWarmHearth;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        attribute float aSnowCover;
        varying float vSnowCover;
        varying vec2 vFrondUv;
        varying float vUpFacing;
        varying float vInnerGlow;
        varying float vCanopyAO;
        varying vec3 vTreeLocalPos;
        uniform vec3 uShakeOrigin;
        uniform float uShakeTime;
        uniform float uShakeAmp;
        uniform float uTime;
        `
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vSnowCover = aSnowCover;
        vFrondUv = uv;

        // Physical snow-weight droop (shaken branches visibly lift back up!)
        transformed.y -= aSnowCover * 0.072 * uv.y * uv.y;

        #ifdef USE_INSTANCING
          vec3 instPos = (instanceMatrix * vec4(transformed, 1.0)).xyz;
          vec3 instUp = normalize(mat3(instanceMatrix) * normal);
          vUpFacing = clamp(instUp.y, 0.0, 1.0);
        #else
          vec3 instPos = transformed;
          vUpFacing = clamp(normal.y, 0.0, 1.0);
        #endif

        vTreeLocalPos = instPos;

        // Deep natural canopy ambient occlusion: interior near trunk is dark obsidian-spruce, outer boughs catch moonlight!
        float hNorm = clamp((instPos.y - 1.24) / 5.32, 0.0, 1.0);
        float expectedR = max(0.18, 2.16 * pow(1.0 - hNorm, 0.9));
        float radialFrac = clamp(length(instPos.xz) / expectedR, 0.0, 1.15);
        vCanopyAO = mix(0.34, 1.0, smoothstep(0.12, 0.92, radialFrac)) * (0.52 + 0.48 * smoothstep(0.0, 0.62, uv.y));

        // Cozy warm incandescent fairy-light bounce ONLY deep inside the dark boughs (NEVER muddies outer tips beige!)
        float innerPocket = (1.0 - smoothstep(0.35, 0.92, radialFrac)) * smoothstep(0.04, 0.85, hNorm);
        vInnerGlow = innerPocket * (0.55 + 0.45 * sin(instPos.y * 5.2 + instPos.x * 4.1 + instPos.z * 3.7 + uTime * 0.8));

        float breeze = sin(uTime * 1.45 + instPos.y * 2.1 + instPos.x * 1.7) * 0.011 * uv.y;
        transformed.y += breeze;

        if (uShakeAmp > 0.001) {
          float distToTap = length(instPos - uShakeOrigin);
          float locality = exp(-distToTap * 0.85);
          float whip = sin(uShakeTime * 24.0 - distToTap * 4.5) * exp(-uShakeTime * 3.4);
          transformed.y += whip * locality * uShakeAmp * 0.14 * uv.y;
          transformed.x += whip * locality * uShakeAmp * 0.06 * uv.y;
        }
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `
        #include <common>
        varying float vSnowCover;
        varying vec2 vFrondUv;
        varying float vUpFacing;
        varying float vInnerGlow;
        varying float vCanopyAO;
        varying vec3 vTreeLocalPos;
        uniform vec3 uWarmHearth;
        float snowMaskFrag;

        float pineHash3(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }
        `
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        #include <map_fragment>
        snowMaskFrag = 0.0;

        // Apply rich interior canopy AO so deep needles look genuinely 3D instead of flat paper cards!
        diffuseColor.rgb *= vCanopyAO;

        if (vSnowCover > 0.008) {
          // Organic wind-dusted snow resting selectively on upper needle ridges & tips (NEVER smothers the emerald tree!)
          float tipBias = smoothstep(0.24, 0.94, vFrondUv.y);
          float edgeSoft = 1.0 - smoothstep(0.28, 0.5, abs(vFrondUv.x - 0.5)) * 0.28;
          float n1 = 0.5 + 0.5 * sin(vTreeLocalPos.x * 9.5 + vTreeLocalPos.y * 13.0 + sin(vTreeLocalPos.z * 8.5));
          float n2 = 0.5 + 0.5 * cos(vFrondUv.y * 21.0 - vFrondUv.x * 13.0 + vTreeLocalPos.x * 5.0);
          float pillow = tipBias * edgeSoft * (0.46 + 0.34 * n1 + 0.20 * n2) * (0.38 + 0.62 * vUpFacing);

          float thresh = 0.90 - vSnowCover * 0.70;
          snowMaskFrag = smoothstep(thresh - 0.10, thresh + 0.14, pillow) * smoothstep(0.0, 0.15, vSnowCover);

          // Cool alpine shadow snow transitioning to crisp powder white + microscopic ice-crystal glints
          vec3 shadowSnow = vec3(0.46, 0.58, 0.74);
          vec3 litSnow = vec3(0.86, 0.92, 0.98);
          vec3 snowAlbedo = mix(shadowSnow, litSnow, clamp(vUpFacing * 0.55 + tipBias * 0.45, 0.0, 1.0));
          snowAlbedo *= mix(0.65, 1.04, vCanopyAO);

          // Subtle pinpoint crystalline frost sparkle on powder snow
          vec3 glintCell = floor(vTreeLocalPos * 26.0);
          float sparkle = step(0.955, pineHash3(glintCell)) * snowMaskFrag;
          snowAlbedo += vec3(0.42, 0.48, 0.56) * sparkle;

          diffuseColor.rgb = mix(diffuseColor.rgb, snowAlbedo, snowMaskFrag * 0.88);
        }
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
        #include <roughnessmap_fragment>
        // Waxy evergreen pine needles gleam softly (0.42), powder snow stays authentically matte & velvety (0.91)!
        roughnessFactor = mix(0.42, 0.91, snowMaskFrag);
        `
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        // Subtle warm incandescent tungsten translucency deep inside shaded evergreen boughs (ZERO beige tips!)
        totalEmissiveRadiance += vec3(1.0, 0.56, 0.20) * vInnerGlow * (1.0 - snowMaskFrag * 0.78) * 0.085;
        `
      );
  };

  const pineMesh = new THREE.InstancedMesh(frondGeo, pineMat, count);
  pineMesh.castShadow = true;
  pineMesh.receiveShadow = true;
  fronds.forEach((item, idx) => {
    pineMesh.setMatrixAt(idx, item.mat);
    pineMesh.setColorAt(idx, item.col);
  });
  pineMesh.instanceMatrix.needsUpdate = true;
  if (pineMesh.instanceColor) pineMesh.instanceColor.needsUpdate = true;
  group.add(pineMesh);

  // 3. COUTURE DRAPED ANTIQUE CHAMPAGNE-BRONZE BEADED GARLAND
  const beadGeo = new THREE.SphereGeometry(0.021, 14, 14);
  const garlandMat = new THREE.MeshPhysicalMaterial({
    color: initialTheme.ribbonColor,
    metalness: 0.84,
    roughness: 0.26,
    clearcoat: 0.38,
    clearcoatRoughness: 0.16,
    emissive: '#261d12',
    emissiveIntensity: 0.05,
  });

  const beadMatrices: THREE.Matrix4[] = [];
  const totalBeads = 460;
  const garlandTurns = 5.0;
  const swagsPerTurn = 6;
  for (let i = 0; i < totalBeads; i++) {
    const frac = i / (totalBeads - 1);
    const h = 0.05 + frac * 0.89;
    const angle = frac * Math.PI * 2 * garlandTurns;
    const swagPhase = (frac * garlandTurns * swagsPerTurn) % 1;
    const sag = -Math.sin(swagPhase * Math.PI) * (0.14 * (1 - h * 0.55));
    const r = getTreeRadiusAt(h) + 0.04 + Math.sin(swagPhase * Math.PI) * 0.035;
    const y = treeBaseY + h * treeHeight + sag;

    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(i % 3 === 0 ? 1.25 : 0.78);
    dummy.updateMatrix();
    beadMatrices.push(dummy.matrix.clone());
  }

  const garlandMesh = new THREE.InstancedMesh(beadGeo, garlandMat, beadMatrices.length);
  beadMatrices.forEach((m, idx) => garlandMesh.setMatrixAt(idx, m));
  garlandMesh.instanceMatrix.needsUpdate = true;
  group.add(garlandMesh);

  // 4. REAL TINY WARM 2300K INCANDESCENT MICRO-LED FAIRY BULBS + VELVETY OPTICAL BOKEH HALOS
  const bulbCount = 480;
  const bulbGeo = new THREE.SphereGeometry(0.015, 8, 8);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe5b8' });
  const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);

  const glowPos = new Float32Array(bulbCount * 3);
  const glowPhase = new Float32Array(bulbCount);
  const glowHeight = new Float32Array(bulbCount);
  const glowTone = new Float32Array(bulbCount);
  const glowSize = new Float32Array(bulbCount);

  for (let i = 0; i < bulbCount; i++) {
    const frac = i / (bulbCount - 1);
    const strand = i % 3;
    const h = 0.04 + frac * 0.92;
    const a =
      frac * Math.PI * 2 * (5.5 + strand * 0.45) +
      (strand * Math.PI * 2) / 3 +
      (rand() - 0.5) * 0.24;
    const r = getTreeRadiusAt(h) * (0.82 + rand() * 0.17);
    const y = treeBaseY + h * treeHeight + (rand() - 0.5) * 0.11;

    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(0.8 + rand() * 0.42);
    dummy.updateMatrix();
    bulbMesh.setMatrixAt(i, dummy.matrix);

    glowPos[i * 3] = x;
    glowPos[i * 3 + 1] = y;
    glowPos[i * 3 + 2] = z;
    glowPhase[i] = rand() * Math.PI * 2;
    glowHeight[i] = h;
    glowTone[i] = rand();
    glowSize[i] = 5.0 + rand() * 3.4;
  }
  bulbMesh.instanceMatrix.needsUpdate = true;
  group.add(bulbMesh);

  const fairyGeo = new THREE.BufferGeometry();
  fairyGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  fairyGeo.setAttribute('aPhase', new THREE.BufferAttribute(glowPhase, 1));
  fairyGeo.setAttribute('aHeight', new THREE.BufferAttribute(glowHeight, 1));
  fairyGeo.setAttribute('aTone', new THREE.BufferAttribute(glowTone, 1));
  fairyGeo.setAttribute('aSize', new THREE.BufferAttribute(glowSize, 1));

  const fairyUniforms: Record<string, THREE.IUniform> = {
    uTime: timeUniform,
    uWishWave: { value: -1.0 },
    uTouchPoint: { value: new THREE.Vector3(0, -100, 0) },
    uTouchAge: { value: 99.0 },
    uPrimary: { value: new THREE.Color(initialTheme.lightPrimary) },
    uSecondary: { value: new THREE.Color(initialTheme.lightSecondary) },
    uAccent: { value: new THREE.Color(initialTheme.lightAccent) },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const fairyGlowMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: fairyUniforms,
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aHeight;
      attribute float aTone;
      attribute float aSize;
      varying vec3 vColor;
      varying float vGlow;
      uniform float uTime;
      uniform float uWishWave;
      uniform vec3 uTouchPoint;
      uniform float uTouchAge;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform vec3 uAccent;
      uniform float uPixelRatio;

      void main() {
        float pulse = 0.62 + 0.38 * sin(uTime * (1.2 + aTone * 1.4) + aPhase);
        float wavePos = 1.0 - uWishWave;
        float wave = uWishWave >= 0.0 ? exp(-pow((aHeight - wavePos) * 6.5, 2.0)) * 0.95 : 0.0;

        float touchDist = length(position - uTouchPoint);
        float rippleRadius = uTouchAge * 4.8;
        float touchRing = uTouchAge < 2.0
          ? exp(-pow((touchDist - rippleRadius) * 2.2, 2.0)) * (1.0 - smoothstep(0.6, 2.0, uTouchAge)) * 1.45
          : 0.0;

        vec3 baseCol = aTone < 0.6 ? uPrimary : (aTone < 0.86 ? uSecondary : uAccent);
        vColor = mix(baseCol, vec3(1.0, 0.99, 0.95), clamp((wave + touchRing) * 0.42, 0.0, 0.78));
        vGlow = 0.58 * pulse + wave * 0.72 + touchRing * 0.9;

        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (aSize * (0.85 + 0.22 * pulse) + (wave + touchRing) * 3.0) * uPixelRatio * (11.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vGlow;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float core = smoothstep(0.15, 0.0, d);
        float halo = pow(smoothstep(0.5, 0.0, d), 2.7);
        vec3 col = vColor * halo * 1.15 + vec3(1.0, 0.94, 0.78) * core * 1.28;
        float alpha = clamp((halo * 0.76 + core * 0.92) * min(vGlow, 1.2), 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  group.add(new THREE.Points(fairyGeo, fairyGlowMat));

  let snowAccumTimer = 0;

  const updateSnow = (dt: number, blizzardBoost: number) => {
    if (snowShaderUniforms.uShakeAmp.value > 0.001) {
      snowShaderUniforms.uShakeTime.value += dt;
      snowShaderUniforms.uShakeAmp.value = Math.max(
        0,
        snowShaderUniforms.uShakeAmp.value * Math.exp(-dt * 2.2)
      );
    }

    snowAccumTimer += dt;
    if (snowAccumTimer < 0.05) return;
    const stepDt = snowAccumTimer;
    snowAccumTimer = 0;

    const rate = stepDt * (0.009 + blizzardBoost * 0.068);
    let dirty = false;
    for (let i = 0; i < count; i++) {
      // Realistically cap snow so rich dark-emerald pine boughs ALWAYS breathe through!
      const cap = Math.min(0.72, exposureArray[i] * 0.76);
      if (snowCoverArray[i] < cap) {
        snowCoverArray[i] = Math.min(cap, snowCoverArray[i] + rate * exposureArray[i]);
        dirty = true;
      }
    }
    if (dirty) {
      snowAttr.needsUpdate = true;
    }
  };

  const shakeAt = (localPoint: THREE.Vector3) => {
    snowShaderUniforms.uShakeOrigin.value.copy(localPoint);
    snowShaderUniforms.uShakeTime.value = 0;
    snowShaderUniforms.uShakeAmp.value = 1.0;

    const shedLocalPoints: THREE.Vector3[] = [];
    let shedAmount = 0;

    for (let i = 0; i < count; i++) {
      const c = centerArray[i];
      const dist = c.distanceTo(localPoint);
      if (dist > 3.2) continue;

      const dropFactor =
        dist < 1.35
          ? 0.92 - dist * 0.14
          : Math.exp(-Math.pow((dist - 1.2) * 0.95, 2)) * 0.55;
      const before = snowCoverArray[i];
      const shed = before * Math.max(0, Math.min(0.98, dropFactor));
      if (shed > 0.03) {
        snowCoverArray[i] = Math.max(0, before - shed);
        shedAmount += shed;
        if (shedLocalPoints.length < 95 && (shed > 0.14 || Math.random() < 0.35)) {
          shedLocalPoints.push(c.clone());
        }
      }
    }

    snowAttr.needsUpdate = true;
    return { shedLocalPoints, shedAmount };
  };

  return {
    group,
    fairyUniforms,
    garlandMat,
    updateSnow,
    shakeAt,
    dispose: () => {
      lushMap.dispose();
      bumpMap.dispose();
      barkMap.dispose();
      pineConeMap.dispose();
      frondGeo.dispose();
      pineConeGeo.dispose();
      icicleGeo.dispose();
      trunkGeo.dispose();
      limbGeo.dispose();
      berryGeo.dispose();
      bowWingGeo.dispose();
      bowTailGeo.dispose();
      beadGeo.dispose();
      bulbGeo.dispose();
      fairyGeo.dispose();
      trunkMat.dispose();
      pineConeMat.dispose();
      berryMat.dispose();
      icicleMat.dispose();
      velvetRedMat.dispose();
      velvetChampagneMat.dispose();
      pineMat.dispose();
      garlandMat.dispose();
      bulbMat.dispose();
      fairyGlowMat.dispose();
    },
  };
}
