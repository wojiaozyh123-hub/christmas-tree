import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface ArtisanPaperPack {
  paperBump: THREE.CanvasTexture;
  paperPatterns: THREE.CanvasTexture[];
  ribbonBump: THREE.CanvasTexture;
  mercuryRoughness: THREE.CanvasTexture;
  baubleBump: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generate tactile artisan PBR maps for luxury gift packaging & hand-blown ornaments:
 * - Matte woven cotton/linen wrapping paper grain & subtle heritage print patterns (ZERO plastic!)
 * - Fine woven grosgrain/velvet ribbon micro-ribs
 * - Antique hand-blown mercury-glass subtle patina roughness map
 */
export function createArtisanMaterialPack(maxAnisotropy: number): ArtisanPaperPack {
  let seed = 88421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Tactile Cotton/Linen Paper Micro-Fiber Bump Map (512x512)
  const paperBumpCanvas = document.createElement('canvas');
  paperBumpCanvas.width = 512;
  paperBumpCanvas.height = 512;
  const pb = paperBumpCanvas.getContext('2d')!;
  pb.fillStyle = '#808080';
  pb.fillRect(0, 0, 512, 512);

  // Cross-woven fine linen paper grain
  for (let y = 0; y < 512; y += 3) {
    pb.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.08)';
    pb.fillRect(0, y, 512, 1.5);
  }
  for (let x = 0; x < 512; x += 3) {
    pb.fillStyle = x % 6 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
    pb.fillRect(x, 0, 1.5, 512);
  }
  // Organic cotton rag fibers
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 4 + rand() * 14;
    const ang = rand() * Math.PI * 2;
    pb.strokeStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
    pb.lineWidth = 0.9;
    pb.beginPath();
    pb.moveTo(x, y);
    pb.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    pb.stroke();
  }
  const paperBump = new THREE.CanvasTexture(paperBumpCanvas);
  paperBump.wrapS = THREE.RepeatWrapping;
  paperBump.wrapT = THREE.RepeatWrapping;
  paperBump.repeat.set(2, 2);
  paperBump.anisotropy = Math.min(4, maxAnisotropy);

  // 2. Three Refined Heritage Wrapping Paper Albedo Overlays (multiplied smoothly with palette color!)
  const makePatternTexture = (variant: number): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    // Base warm paper tone with subtle hand-folded edge darkening (paper ambient occlusion!)
    ctx.fillStyle = '#f2eee8';
    ctx.fillRect(0, 0, 512, 512);

    // Fine organic rag tooth variation
    for (let i = 0; i < 1600; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(30,22,18,0.06)';
      ctx.fillRect(x, y, 2 + rand() * 3, 2 + rand() * 3);
    }

    if (variant === 0) {
      // Classic Atelier Fine Pinstripe Paper
      for (let x = 0; x < 512; x += 24) {
        ctx.fillStyle = 'rgba(255, 250, 240, 0.22)';
        ctx.fillRect(x, 0, 3, 512);
        ctx.fillStyle = 'rgba(15, 12, 10, 0.1)';
        ctx.fillRect(x + 4, 0, 1.5, 512);
      }
    } else if (variant === 1) {
      // Subtle Herringbone / Diagonal Twill Linen Weave
      ctx.strokeStyle = 'rgba(255, 250, 242, 0.16)';
      ctx.lineWidth = 2;
      for (let i = -512; i < 1024; i += 18) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 512, 512);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(18, 14, 12, 0.08)';
      for (let i = -512; i < 1024; i += 18) {
        ctx.beginPath();
        ctx.moveTo(i + 512, 0);
        ctx.lineTo(i, 512);
        ctx.stroke();
      }
    } else {
      // Delicate Embossed Winter Starlight & Snowdrop Micro-Motif Paper
      ctx.fillStyle = 'rgba(255, 250, 238, 0.28)';
      for (let gy = 32; gy < 512; gy += 64) {
        for (let gx = 32; gx < 512; gx += 64) {
          const ox = (gy / 64) % 2 === 0 ? 0 : 32;
          const cx = (gx + ox) % 512;
          ctx.beginPath();
          ctx.moveTo(cx, gy - 8);
          ctx.lineTo(cx + 2, gy - 2);
          ctx.lineTo(cx + 8, gy);
          ctx.lineTo(cx + 2, gy + 2);
          ctx.lineTo(cx, gy + 8);
          ctx.lineTo(cx - 2, gy + 2);
          ctx.lineTo(cx - 8, gy);
          ctx.lineTo(cx - 2, gy - 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Soft paper-crease border shadow along edges so wrapped boxes have authentic depth
    const edgeGrad = ctx.createRadialGradient(256, 256, 160, 256, 256, 360);
    edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    edgeGrad.addColorStop(1, 'rgba(12,10,8,0.16)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = Math.min(8, maxAnisotropy);
    return tex;
  };

  const paperPatterns = [makePatternTexture(0), makePatternTexture(1), makePatternTexture(2)];

  // 3. Woven Grosgrain Silk-Velvet Ribbon Bump Map (256x256)
  const ribCanvas = document.createElement('canvas');
  ribCanvas.width = 256;
  ribCanvas.height = 256;
  const rc = ribCanvas.getContext('2d')!;
  rc.fillStyle = '#808080';
  rc.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    rc.fillStyle = y % 6 === 0 ? '#b2b2b2' : '#585858';
    rc.fillRect(0, y, 256, 1.5);
  }
  const ribbonBump = new THREE.CanvasTexture(ribCanvas);
  ribbonBump.wrapS = THREE.RepeatWrapping;
  ribbonBump.wrapT = THREE.RepeatWrapping;
  ribbonBump.repeat.set(2, 6);

  // 4. Antique Mercury-Glass Subtle Patina Roughness Map for Hand-Blown Baubles
  const mCanvas = document.createElement('canvas');
  mCanvas.width = 512;
  mCanvas.height = 256;
  const mc = mCanvas.getContext('2d')!;
  mc.fillStyle = '#1c1c1c'; // crystal clear base
  mc.fillRect(0, 0, 512, 256);
  // Subtle artisanal speckled antique silvering & hand-blown mercury mottling
  for (let i = 0; i < 1400; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const r = 1 + rand() * 7;
    const g = mc.createRadialGradient(x, y, 0, x, y, r);
    const val = Math.floor(80 + rand() * 95);
    g.addColorStop(0, `rgba(${val},${val},${val},0.48)`);
    g.addColorStop(1, 'rgba(28,28,28,0)');
    mc.fillStyle = g;
    mc.beginPath();
    mc.arc(x, y, r, 0, Math.PI * 2);
    mc.fill();
  }
  const mercuryRoughness = new THREE.CanvasTexture(mCanvas);
  mercuryRoughness.wrapS = THREE.RepeatWrapping;
  mercuryRoughness.wrapT = THREE.RepeatWrapping;

  // 5. Delicate Mouth-Blown Glass Fine Vertical Fluting + Hand-Etched Micro-Bubbles Bump Map
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 256;
  const bc = bCanvas.getContext('2d')!;
  bc.fillStyle = '#808080';
  bc.fillRect(0, 0, 512, 256);
  // 24 ultra-subtle blown-glass ribs fading smoothly near the poles
  const flutes = 24;
  for (let x = 0; x < 512; x++) {
    const phase = (x / 512) * flutes * Math.PI * 2;
    const v = Math.floor(128 + Math.sin(phase) * 34);
    bc.fillStyle = `rgb(${v},${v},${v})`;
    bc.fillRect(x, 26, 1, 204);
  }
  // Soft pole fade so poles never pinch
  const poleFade = bc.createLinearGradient(0, 0, 0, 256);
  poleFade.addColorStop(0, 'rgba(128,128,128,1)');
  poleFade.addColorStop(0.18, 'rgba(128,128,128,0)');
  poleFade.addColorStop(0.82, 'rgba(128,128,128,0)');
  poleFade.addColorStop(1, 'rgba(128,128,128,1)');
  bc.fillStyle = poleFade;
  bc.fillRect(0, 0, 512, 256);
  // Microscopic hand-blown glass seed imperfections
  for (let i = 0; i < 600; i++) {
    const x = rand() * 512;
    const y = 30 + rand() * 196;
    const r = 0.8 + rand() * 2.2;
    bc.fillStyle = rand() > 0.5 ? 'rgba(165,165,165,0.28)' : 'rgba(95,95,95,0.28)';
    bc.beginPath();
    bc.arc(x, y, r, 0, Math.PI * 2);
    bc.fill();
  }
  const baubleBump = new THREE.CanvasTexture(bCanvas);
  baubleBump.wrapS = THREE.RepeatWrapping;
  baubleBump.wrapT = THREE.ClampToEdgeWrapping;
  baubleBump.anisotropy = Math.min(4, maxAnisotropy);

  // 6. Chiseled Coastal Basalt Stone Micro-Fracture Bump Map (eliminates Play-Doh clay rocks!)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rockCtx = rCanvas.getContext('2d')!;
  rockCtx.fillStyle = '#787878';
  rockCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 3 + rand() * 18;
    const h = 2 + rand() * 12;
    rockCtx.fillStyle = rand() > 0.48 ? 'rgba(230,230,230,0.22)' : 'rgba(18,18,18,0.28)';
    rockCtx.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 160; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const ang = rand() * Math.PI * 2;
    const len = 10 + rand() * 34;
    rockCtx.strokeStyle = 'rgba(10,10,10,0.45)';
    rockCtx.lineWidth = 1.1;
    rockCtx.beginPath();
    rockCtx.moveTo(x, y);
    rockCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    rockCtx.stroke();
  }
  const rockBump = new THREE.CanvasTexture(rCanvas);
  rockBump.wrapS = THREE.RepeatWrapping;
  rockBump.wrapT = THREE.RepeatWrapping;
  rockBump.repeat.set(2, 2);

  return {
    paperBump,
    paperPatterns,
    ribbonBump,
    mercuryRoughness,
    baubleBump,
    rockBump,
    dispose: () => {
      paperBump.dispose();
      paperPatterns.forEach((t) => t.dispose());
      ribbonBump.dispose();
      mercuryRoughness.dispose();
      baubleBump.dispose();
      rockBump.dispose();
    },
  };
}

/**
 * Create a realistic sculpted silk/velvet ribbon bow with pinched fabric loops,
 * gracefully draped ribbon tails, and a miniature cream cardstock gift tag!
 */
export function buildSculptedSilkBow(
  ribbonMat: THREE.Material,
  scale: number,
  includeGiftTag = true
): THREE.Group {
  const bow = new THREE.Group();

  // Pinched ribbon loop geometry (flattened elliptical silk strap — NOT a fat donut!)
  const loopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.055 * scale, 0.055 * scale, 0.018 * scale),
    new THREE.Vector3(0.115 * scale, 0.042 * scale, 0.0),
    new THREE.Vector3(0.075 * scale, 0.008 * scale, -0.016 * scale),
    new THREE.Vector3(0, 0, 0),
  ]);
  const loopGeo = new THREE.TubeGeometry(loopCurve, 22, 0.013 * scale, 8, false);
  // Flatten tube slightly vertically to read as wide silk ribbon instead of round rope
  loopGeo.scale(1, 0.72, 1.45);

  const loopAngles = [0.35, Math.PI + 0.35, -0.55, Math.PI - 0.55];
  loopAngles.forEach((ang, i) => {
    const mesh = new THREE.Mesh(loopGeo, ribbonMat);
    mesh.rotation.y = ang;
    mesh.scale.setScalar(i < 2 ? 1.0 : 0.84);
    mesh.castShadow = true;
    bow.add(mesh);
  });

  // Two gracefully curving draped ribbon tails trailing outward across the lid
  for (const side of [-1, 1]) {
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.012 * scale, 0),
      new THREE.Vector3(side * 0.065 * scale, 0.022 * scale, 0.055 * scale),
      new THREE.Vector3(side * 0.115 * scale, 0.004 * scale, 0.125 * scale),
      new THREE.Vector3(side * 0.155 * scale, -0.018 * scale, 0.165 * scale),
    ]);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 14, 0.01 * scale, 6, false);
    tailGeo.scale(1.4, 0.36, 1.0);
    const tail = new THREE.Mesh(tailGeo, ribbonMat);
    bow.add(tail);
  }

  // Wrapped fabric center knot
  const knot = new THREE.Mesh(
    new RoundedBoxGeometry(0.044 * scale, 0.036 * scale, 0.048 * scale, 2, 0.01 * scale),
    ribbonMat
  );
  knot.position.y = 0.016 * scale;
  bow.add(knot);

  // Miniature luxury cream cotton gift tag resting beside the bow!
  if (includeGiftTag) {
    const tagMat = new THREE.MeshStandardMaterial({
      color: '#f3eadb',
      roughness: 0.9,
      metalness: 0.0,
    });
    const tag = new THREE.Mesh(
      new RoundedBoxGeometry(0.088 * scale, 0.006 * scale, 0.052 * scale, 1, 0.002 * scale),
      tagMat
    );
    tag.position.set(0.09 * scale, 0.004 * scale, 0.075 * scale);
    tag.rotation.y = -0.52;
    bow.add(tag);
  }

  return bow;
}

/** Build a soft-beveled tactile artisan gift box (zero sharp CG plastic edges!) */
export function createBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  radius = 0.016
): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, Math.min(w, h, d) * 0.18));
}
