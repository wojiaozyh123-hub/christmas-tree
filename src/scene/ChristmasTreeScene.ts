import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { PALETTES, SCENE_THEMES } from '../data/catalog';
import {
  buildSculptedSilkBow,
  createArtisanMaterialPack,
  createBeveledBoxGeometry,
  type ArtisanPaperPack,
} from './giftMaterials';
import { buildPhotorealisticPineTree, type BuiltPineTree } from './pineTreeBuilder';
import type {
  BoxPosition,
  HoveredGiftInfo,
  LivePlacementPreview,
  OrnamentPosition,
  ProjectedGiftTag,
  SceneTheme,
  TreeGift,
} from '../types';

export interface TreeSceneCallbacks {
  onSelectGift: (gift: TreeGift) => void;
  onHoverGift: (info: HoveredGiftInfo | null) => void;
  onStarHover: (hovered: boolean, screenX?: number, screenY?: number) => void;
  onStarClick: () => void;
  onTreeTouch?: (heightRatio: number) => void;
  onSeaTouch?: () => void;
  onLiveSpotChange: (spot: { ornamentPos?: OrnamentPosition; boxPos?: BoxPosition }) => void;
  onProjectFrame?: (tags: ProjectedGiftTag[]) => void;
}

interface GiftNodeEntry {
  gift: TreeGift;
  group: THREE.Group;
  lidGroup?: THREE.Group;
  innerGlow?: THREE.Mesh;
  hoverRing: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRotY: number;
  phase: number;
  hoverValue: number;
  openValue: number;
  launchProgress: number;
  launchStart?: THREE.Vector3;
}

interface BurstParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
  size: number;
}

interface ShedSnowClump {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  tile: number;
  angle: number;
  spin: number;
}

const TREE_BASE_Y = 1.24;
const TREE_HEIGHT = 5.32;
const TREE_MAX_RADIUS = 2.16;
const ISLET_MAX_RADIUS = 3.55;

/** Smooth, continuous couture spruce silhouette */
export function getTreeRadiusAt(h: number): number {
  const t = Math.max(0, Math.min(1, h));
  const baseProfile = Math.pow(1 - t, 0.9);
  const organicTier = 1 + 0.048 * Math.sin(t * Math.PI * 10.0);
  return Math.max(0.05, TREE_MAX_RADIUS * baseProfile * organicTier);
}

/** Smooth snowy islet dome elevation at radial distance r from center */
export function getIsletSurfaceY(r: number): number {
  const norm = Math.min(1, r / ISLET_MAX_RADIUS);
  return Math.max(0.02, 0.24 * Math.pow(1 - norm * norm, 1.35) + 0.02);
}

/** Exact collision-free hanging position nestled naturally on outer pine boughs */
export function ornamentPosToWorld(pos: OrnamentPosition): THREE.Vector3 {
  const y = TREE_BASE_Y + pos.heightRatio * TREE_HEIGHT;
  const r = getTreeRadiusAt(pos.heightRatio) + 0.23;
  return new THREE.Vector3(Math.cos(pos.angle) * r, y, Math.sin(pos.angle) * r);
}

export function boxPosToWorld(pos: BoxPosition): THREE.Vector3 {
  const safeR = THREE.MathUtils.clamp(pos.radius, 1.38, 2.82);
  const y = getIsletSurfaceY(safeR) - 0.01;
  return new THREE.Vector3(Math.cos(pos.angle) * safeR, y, Math.sin(pos.angle) * safeR);
}

/**
 * Photorealistic Polar Night Forest & Sparkling Fairy-Light HDR Reflection Map:
 * Replaces artificial white studio softbox panels with authentic nocturnal twilight sky,
 * subtle emerald aurora, a crisp crescent moon, and 72 warm 2300K fairy-light bokeh glints —
 * so blown-glass baubles reflect real Christmas lights instead of fake plastic studio boxes!
 */
function createLuxuryEnvTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#02060f');

  // Smooth twilight sky + dark polar sea gradient dome (zero harsh box edges!)
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 zenith = vec3(0.015, 0.035, 0.08);
        vec3 horizon = vec3(0.075, 0.145, 0.24);
        vec3 sea = vec3(0.012, 0.025, 0.055);
        vec3 col = y >= 0.0
          ? mix(horizon, zenith, smoothstep(0.0, 0.72, y))
          : mix(horizon * 0.45, sea, smoothstep(0.0, -0.45, y));

        // Subtle overhead Aurora sheen
        float aur = exp(-pow((y - 0.36) * 4.5, 2.0)) * (0.5 + 0.5 * sin(vDir.x * 4.0 + vDir.z * 3.0));
        col += vec3(0.08, 0.36, 0.32) * aur * 0.42;

        // Crisp upper-left moon highlight
        vec3 moonDir = normalize(vec3(-0.36, 0.34, -0.87));
        float mDot = max(0.0, dot(vDir, moonDir));
        col += vec3(0.92, 0.96, 1.0) * (pow(mDot, 180.0) * 3.8 + pow(mDot, 22.0) * 0.32);

        // Warm hearth bounce from the lit tree around the equator
        float warmBelt = exp(-pow((y + 0.04) * 5.2, 2.0));
        col += vec3(0.28, 0.16, 0.07) * warmBelt * 0.48;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(24, 32, 20), domeMat));

  // 72 tiny sparkling warm incandescent fairy-light bokeh dots (authentic glass ornament reflections!)
  let seed = 918273;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const glintGeo = new THREE.SphereGeometry(1, 8, 8);
  const warmCols = ['#ffcf82', '#ffe6b8', '#ffad52', '#fff3da', '#b9d8ff'];
  for (let i = 0; i < 72; i++) {
    const a = rand() * Math.PI * 2;
    const elev = -0.35 + rand() * 0.95;
    const r = 11.5;
    const size = 0.09 + Math.pow(rand(), 2.2) * 0.24;
    const c = new THREE.Color(warmCols[i % warmCols.length]).multiplyScalar(1.8 + rand() * 1.4);
    const mat = new THREE.MeshBasicMaterial({ color: c });
    const orb = new THREE.Mesh(glintGeo, mat);
    orb.position.set(Math.cos(a) * Math.cos(elev) * r, Math.sin(elev) * r, Math.sin(a) * Math.cos(elev) * r);
    orb.scale.setScalar(size);
    envScene.add(orb);
  }

  const envRT = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  glintGeo.dispose();
  domeMat.dispose();
  return envRT.texture;
}

function createSoftGlowTexture(
  innerColor = 'rgba(255,253,245,0.92)',
  midColor = 'rgba(218,236,255,0.32)',
  outerColor = 'rgba(180,210,255,0)'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural 2x2 Crystalline Snowflake Sprite Atlas (4 distinct real winter snow archetypes:
 * dendritic 6-point crystal, slender ice star, soft feathery snow-tuft, and frosty crystal plate)
 */
function createSnowflakeAtlasTexture(): THREE.CanvasTexture {
  const S = 256;
  const H = S / 2;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  const drawCrystal = (cx: number, cy: number, variant: number) => {
    ctx.save();
    ctx.translate(cx, cy);

    // Subtle soft frosty aura around each snowflake crystal
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    halo.addColorStop(0.42, 'rgba(232, 244, 255, 0.25)');
    halo.addColorStop(1, 'rgba(220, 238, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    if (variant === 0 || variant === 1) {
      // Feathery, ultra-delicate photographic snow crystal (soft translucent arms, never chunky clipart!)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 3);
        ctx.lineWidth = variant === 0 ? 1.8 : 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -34);
        ctx.stroke();

        const barbStops = variant === 0 ? [14, 24] : [17, 27];
        for (const r of barbStops) {
          const bl = (36 - r) * 0.45;
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(-bl * 0.72, -r - bl * 0.68);
          ctx.moveTo(0, -r);
          ctx.lineTo(bl * 0.72, -r - bl * 0.68);
          ctx.stroke();
        }
        ctx.restore();
      }
      const coreG = ctx.createRadialGradient(0, 0, 0, 0, 0, 14);
      coreG.addColorStop(0, 'rgba(255,255,255,0.92)');
      coreG.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = coreG;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (variant === 2) {
      // Organic fluffy powder snow tuft (irregular soft multi-lobe winter snowflake)
      const lobes = [
        [0, 0, 26],
        [-13, -7, 17],
        [14, -5, 16],
        [-7, 13, 15],
        [10, 12, 14],
        [2, -15, 14],
      ];
      for (const [lx, ly, lr] of lobes) {
        const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, lr);
        g.addColorStop(0, 'rgba(255,255,255,0.88)');
        g.addColorStop(0.55, 'rgba(235,245,255,0.42)');
        g.addColorStop(1, 'rgba(235,245,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Soft slightly out-of-focus wind-blown powder snow grain (photographic realism!)
      const lobes = [
        [-4, -3, 22],
        [9, 5, 19],
        [-6, 10, 16],
      ];
      for (const [lx, ly, lr] of lobes) {
        const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, lr);
        g.addColorStop(0, 'rgba(255,255,255,0.82)');
        g.addColorStop(0.6, 'rgba(235,246,255,0.34)');
        g.addColorStop(1, 'rgba(235,246,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  };

  drawCrystal(H * 0.5, H * 0.5, 0);
  drawCrystal(H * 1.5, H * 0.5, 1);
  drawCrystal(H * 0.5, H * 1.5, 2);
  drawCrystal(H * 1.5, H * 1.5, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDiamondGlintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Subtle restrained core halo (zero harsh edge clipping)
  const core = ctx.createRadialGradient(256, 256, 2, 256, 256, 175);
  core.addColorStop(0, 'rgba(255,254,248,0.96)');
  core.addColorStop(0.14, 'rgba(255,238,195,0.52)');
  core.addColorStop(0.45, 'rgba(220,235,255,0.12)');
  core.addColorStop(1, 'rgba(200,220,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, 512, 512);

  // Ultra-fine diamond needle star rays
  ctx.save();
  ctx.translate(256, 256);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const isPrimary = i % 2 === 0;
    const len = isPrimary ? 210 : 112;
    const w = isPrimary ? 3.2 : 1.8;
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, 'rgba(255,253,245,0.92)');
    g.addColorStop(0.38, 'rgba(255,236,188,0.24)');
    g.addColorStop(1, 'rgba(255,236,188,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -w);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, w);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export class ChristmasTreeScene {
  private container: HTMLElement;
  private callbacks: TreeSceneCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private filmicPass: ShaderPass;
  private smaaPass: SMAAPass;
  private envTexture: THREE.Texture;
  private artisanPack: ArtisanPaperPack;
  private snowAtlasTex: THREE.CanvasTexture;

  private clock = new THREE.Clock();
  private animFrameId = 0;
  private disposed = false;

  // Groups
  private treeGroup = new THREE.Group();
  private giftContainer = new THREE.Group();
  private starGroup = new THREE.Group();
  private starHitMesh!: THREE.Mesh;
  private starFlareSprite!: THREE.Sprite;
  private starGlowSprite!: THREE.Sprite;
  private oceanMesh!: THREE.Mesh;

  // Elastic spring-shake physics & warm touch-flash light when user taps/clicks directly on the Christmas tree!
  private treeShakeRot = new THREE.Vector2(0, 0);
  private treeShakeVel = new THREE.Vector2(0, 0);
  private treeTouchAge = 99;
  private seaTouchAge = 99;
  private ornamentTremor = 0;
  private touchFlashLight!: THREE.PointLight;

  // Shaken-off falling snow clump & powder plume particle system
  private shedClumps: ShedSnowClump[] = [];
  private shedGeo!: THREE.BufferGeometry;
  private shedPositions!: Float32Array;
  private shedSizes!: Float32Array;
  private shedAlphas!: Float32Array;
  private shedTiles!: Float32Array;
  private shedAngles!: Float32Array;
  private readonly maxShedClumps = 520;

  // Live placement preview
  private livePreviewGroup = new THREE.Group();
  private livePreviewReticle!: THREE.Mesh;
  private livePreviewConfig: LivePlacementPreview | null = null;
  private livePreviewSig = '';
  private pickConeMesh!: THREE.Mesh;
  private pickIsletMesh!: THREE.Mesh;

  // Shader uniforms & materials
  private skyUniforms!: Record<string, THREE.IUniform>;
  private oceanUniforms!: Record<string, THREE.IUniform>;
  private isletUniforms!: Record<string, THREE.IUniform>;
  private builtTree!: BuiltPineTree;
  private fairyUniforms!: Record<string, THREE.IUniform>;
  private snowUniforms!: Record<string, THREE.IUniform>;
  private emberUniforms!: Record<string, THREE.IUniform>;
  private ambientLight!: THREE.HemisphereLight;
  private treeInnerLights: THREE.PointLight[] = [];

  private activeTheme: SceneTheme = 'candlelit';

  // Wish wave & blizzard
  private wishWaveTime = -1;
  private blizzardBoost = 0;

  // Shooting comet with tapered meteor trail
  private cometGroup = new THREE.Group();
  private cometActive = false;
  private cometProgress = 0;
  private cometStart = new THREE.Vector3();
  private cometEnd = new THREE.Vector3();

  // Celebration bursts
  private burstParticles: BurstParticle[] = [];
  private burstGeo!: THREE.BufferGeometry;
  private burstPositions!: Float32Array;
  private burstColors!: Float32Array;
  private burstSizes!: Float32Array;
  private burstMesh!: THREE.Points;
  private readonly maxBurstParticles = 460;

  // Gifts
  private giftNodes = new Map<string, GiftNodeEntry>();
  private hoveredGiftId: string | null = null;
  private selectedGiftId: string | null = null;
  private starHovered = false;

  // Camera transition
  private camTransition = {
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    progress: 1,
    duration: 1.0,
  };

  // Pointer & Raycaster
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private pointerDownPos = { x: 0, y: 0 };
  private isPointerDown = false;
  private userIdleSeconds = 0;
  private projVec = new THREE.Vector3();

  // Shared textures & jewelry geometries
  private softGlowTex: THREE.CanvasTexture;
  private diamondGlintTex: THREE.CanvasTexture;
  private baubleGeo = new THREE.SphereGeometry(0.18, 36, 36);
  private capGeo = new THREE.CylinderGeometry(0.04, 0.055, 0.058, 18);
  private eyeletGeo = new THREE.TorusGeometry(0.028, 0.0065, 10, 22);
  private starOrnGeo: THREE.ExtrudeGeometry;
  private bellGeo: THREE.LatheGeometry;
  private hoverRingGeo = new THREE.RingGeometry(0.252, 0.26, 48);
  private silverGoldMat: THREE.MeshStandardMaterial;

  constructor(container: HTMLElement, callbacks: TreeSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.softGlowTex = createSoftGlowTexture();
    this.diamondGlintTex = createDiamondGlintTexture();
    this.snowAtlasTex = createSnowflakeAtlasTexture();

    // Antique brushed champagne-bronze heirloom metal (ZERO plastic chrome!)
    this.silverGoldMat = new THREE.MeshStandardMaterial({
      color: '#d4c3a4',
      metalness: 0.88,
      roughness: 0.28,
      emissive: '#1e160c',
      emissiveIntensity: 0.06,
    });

    this.starOrnGeo = new THREE.ExtrudeGeometry(createStarShape(0.205, 0.082, 5), {
      depth: 0.046,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.016,
      bevelSegments: 3,
    });
    this.starOrnGeo.center();

    const bellPts = [
      new THREE.Vector2(0.0, 0.175),
      new THREE.Vector2(0.058, 0.165),
      new THREE.Vector2(0.095, 0.11),
      new THREE.Vector2(0.11, 0.02),
      new THREE.Vector2(0.148, -0.075),
      new THREE.Vector2(0.17, -0.115),
      new THREE.Vector2(0.15, -0.125),
    ];
    this.bellGeo = new THREE.LatheGeometry(bellPts, 32);

    this.scene = new THREE.Scene();
    const initialTheme = SCENE_THEMES[this.activeTheme];
    this.scene.fog = new THREE.FogExp2(initialTheme.fogColor, 0.0145);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 180);
    const isMobile = width < 768;
    // Cinema balanced framing — star framed below sky crown, snowy island & coastal rocks gleaming cleanly above dock
    this.camera.position.set(0, isMobile ? 4.9 : 4.35, isMobile ? 16.6 : 14.3);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94; // Rich, moody chiaroscuro cinema exposure
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.envTexture = createLuxuryEnvTexture(this.renderer);
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.88;

    this.artisanPack = createArtisanMaterialPack(this.renderer.capabilities.getMaxAnisotropy());

    // TRUE 4x MSAA HalfFloat RenderTarget for EffectComposer + Silky Bloom + Filmic Grain/Vignette + SMAA!
    const pixelRatio = this.renderer.getPixelRatio();
    const msaaTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * pixelRatio)),
      Math.max(1, Math.floor(height * pixelRatio)),
      {
        type: THREE.HalfFloatType,
        samples: 4,
      }
    );
    this.composer = new EffectComposer(this.renderer, msaaTarget);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.34,
      0.62,
      0.78
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Subtle photographic film finishing pass: organic 35mm micro-grain + soft lens vignette + deep velvet shadows!
    this.filmicPass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float uTime;
        varying vec2 vUv;

        float filmHash(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        void main() {
          vec4 tex = texture2D(tDiffuse, vUv);
          vec3 col = tex.rgb;

          // Subtle cinematic S-curve shadow depth (eliminates washed-out grey CG look!)
          col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

          // Gentle optical 50mm lens vignette
          vec2 d = (vUv - 0.5) * vec2(1.12, 1.0);
          float vig = 1.0 - smoothstep(0.42, 1.08, dot(d, d) * 1.45) * 0.28;
          col *= vig;

          // Microscopic organic photographic film grain (strongest in mid-shadows, invisible in pure highlights)
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          float grain = (filmHash(gl_FragCoord.xy + fract(uTime * 17.3) * 100.0) - 0.5) * 0.022;
          col += grain * (1.0 - smoothstep(0.45, 0.95, luma));

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
        }
      `,
    });
    this.composer.addPass(this.filmicPass);

    this.smaaPass = new SMAAPass(
      Math.max(1, Math.floor(width * pixelRatio)),
      Math.max(1, Math.floor(height * pixelRatio))
    );
    this.composer.addPass(this.smaaPass);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.target.set(0, 3.3, 0);
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 21.5;
    this.controls.maxPolarAngle = Math.PI * 0.486;
    this.controls.minPolarAngle = Math.PI * 0.14;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.panSpeed = 0.55;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.3;

    this.controls.addEventListener('start', () => {
      this.camTransition.active = false;
      this.userIdleSeconds = 0;
      this.controls.autoRotate = false;
    });

    this.buildLights();
    this.buildSeamlessAuroraSkyAndMoon();
    this.buildMoonlitOceanAndSnowIslet();
    this.buildCoutureChristmasTree();
    this.buildCrowningCrystalStar();
    this.buildAmbientInnerGifts();
    this.buildSnowfallAndEmbers();
    this.buildCometAndBursts();
    this.buildPlacementHelpers();

    this.scene.add(this.treeGroup);
    this.treeGroup.add(this.giftContainer);
    this.treeGroup.add(this.livePreviewGroup);
    this.livePreviewGroup.visible = false;

    this.bindEvents();
    this.animate();
  }

  private buildLights(): void {
    const t = SCENE_THEMES[this.activeTheme];
    // Restrained moody nocturnal sky-to-ocean hemisphere (carves rich 3D shadow depth while keeping lush forest emerald alive!)
    this.ambientLight = new THREE.HemisphereLight(t.ambientLight, '#060c18', 0.5);
    this.scene.add(this.ambientLight);

    // Crisp silver-blue directional moonlight casting high-res soft shadows through the Nordmann Fir boughs
    const moonLight = new THREE.DirectionalLight('#cce2ff', 1.62);
    moonLight.position.set(-7.5, 14.5, -10.5);
    moonLight.castShadow = true;
    moonLight.shadow.mapSize.set(2048, 2048);
    moonLight.shadow.camera.near = 2;
    moonLight.shadow.camera.far = 34;
    const d = 6.2;
    moonLight.shadow.camera.left = -d;
    moonLight.shadow.camera.right = d;
    moonLight.shadow.camera.top = d;
    moonLight.shadow.camera.bottom = -d;
    moonLight.shadow.bias = -0.0005;
    this.scene.add(moonLight);

    // Delicate cool-silver front bounce fill so blown-glass ornaments & linen gifts read clearly without flattening shadows
    const galleryFill = new THREE.DirectionalLight('#dce8ff', 0.44);
    galleryFill.position.set(5, 5.5, 11);
    this.scene.add(galleryFill);

    // Deep 2300K incandescent hearth lights tucked inside the pine core (warm inner canopy glow, NEVER beige outer tips!)
    const innerHeights = [1.55, 2.75, 4.05, 5.2];
    const intensities = [2.3, 1.9, 1.45, 0.85];
    innerHeights.forEach((y, i) => {
      const pt = new THREE.PointLight('#ffae52', intensities[i], 5.6, 2.0);
      pt.position.set(0, y, 0);
      this.treeGroup.add(pt);
      this.treeInnerLights.push(pt);
    });

    // Warm candlelight touch-flash illuminating freshly shaken emerald pine needles!
    this.touchFlashLight = new THREE.PointLight('#ffd898', 0, 5.5, 1.6);
    this.treeGroup.add(this.touchFlashLight);
  }

  /**
   * 100% SEAMLESS 360° Aurora Twilight Dome + Distant Misty Fjords + Crisp Crescent Moon
   * Uses ONLY continuous 3D direction vectors (dir.xz / dir.xy) — ZERO atan() seam artifacts!
   */
  private buildSeamlessAuroraSkyAndMoon(): void {
    const t = SCENE_THEMES[this.activeTheme];

    this.skyUniforms = {
      uTime: { value: 0 },
      uTop: { value: new THREE.Color(t.skyTop) },
      uMid: { value: new THREE.Color(t.skyMid) },
      uHorizon: { value: new THREE.Color(t.skyHorizon) },
      uAuroraA: { value: new THREE.Color(t.auroraA) },
      uAuroraB: { value: new THREE.Color(t.auroraB) },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uHorizon;
        uniform vec3 uAuroraA;
        uniform vec3 uAuroraB;

        float hash31(vec3 p) {
          p = fract(p * 0.1031);
          p += dot(p, p.yzx + 33.33);
          return fract((p.x + p.y) * p.z);
        }

        float noise3(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(
              mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
              f.y
            ),
            mix(
              mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
              f.y
            ),
            f.z
          );
        }

        float fbm3(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise3(p);
            p = p * 2.02 + vec3(1.7, 9.2, 4.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float y = clamp(dir.y, -0.1, 1.0);

          // Deep velvet polar twilight sky gradient
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, max(y, 0.0)));
          col = mix(col, uTop, smoothstep(0.24, 0.84, max(y, 0.0)));

          // 100% SEAMLESS 3D-noise Aurora Borealis curtains (zero UV wrap discontinuity!)
          vec3 aCoord = vec3(dir.x * 2.6, dir.y * 1.4, dir.z * 2.6);
          float flow1 = fbm3(aCoord + vec3(uTime * 0.035, 0.0, -uTime * 0.025));
          float flow2 = fbm3(aCoord * 1.8 - vec3(uTime * 0.02, uTime * 0.015, uTime * 0.03));

          float curtainBand1 = exp(-pow((y - 0.30 - (flow1 - 0.5) * 0.22) * 8.2, 2.0));
          float curtainBand2 = exp(-pow((y - 0.44 - (flow2 - 0.5) * 0.20) * 9.5, 2.0));
          float verticalSilk = 0.55 + 0.45 * noise3(vec3(dir.x * 11.0 + flow1 * 2.4, dir.y * 1.8, dir.z * 11.0 + uTime * 0.12));
          float auroraMask = smoothstep(0.07, 0.20, y) * (1.0 - smoothstep(0.56, 0.84, y));

          col += uAuroraA * curtainBand1 * verticalSilk * auroraMask * 0.34;
          col += uAuroraB * curtainBand2 * verticalSilk * auroraMask * 0.24;

          // Subtle Milky Way nebula sheen
          float mw = exp(-pow(dir.y * 0.8 - dir.x * 0.45 - 0.16, 2.0) * 14.0) * flow2 * 0.08;
          col += vec3(0.75, 0.86, 1.0) * mw * smoothstep(0.1, 0.45, y);

          // Crisp luminous Crescent Moon positioned gracefully in open upper-left twilight sky (zero overlap with tree star!)
          vec3 moonDir = normalize(vec3(-0.36, 0.34, -0.87));
          vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
          vec3 moonUp = cross(moonDir, moonRight);
          vec2 moonLocal = vec2(dot(dir, moonRight), dot(dir, moonUp));
          float mDist = length(moonLocal);
          float moonDisc = smoothstep(0.032, 0.0298, mDist);
          float shadowDisc = smoothstep(0.030, 0.0265, length(moonLocal - vec2(0.012, 0.007)));
          float crescent = clamp(moonDisc - shadowDisc * 0.94, 0.0, 1.0);
          float moonCorona = pow(max(0.0, dot(dir, moonDir)), 36.0) * 0.2 + pow(max(0.0, dot(dir, moonDir)), 240.0) * 0.32;
          col += vec3(0.82, 0.90, 1.0) * moonCorona + vec3(1.0, 0.98, 0.93) * crescent * 1.25;

          // Seamless distant snowy Nordic fjords dissolving softly into pearlescent sea mist (zero harsh horizon band!)
          vec3 horizDir = normalize(vec3(dir.x, 0.0, dir.z));
          float ridgeFar = 0.026 + 0.044 * fbm3(horizDir * 3.8 + vec3(2.1, 0.0, 5.4));
          float ridgeNear = 0.010 + 0.020 * fbm3(horizDir * 7.2 + vec3(8.3, 0.0, 1.9));
          float farMask = smoothstep(ridgeFar + 0.012, ridgeFar - 0.006, y);
          float nearMask = smoothstep(ridgeNear + 0.009, ridgeNear - 0.005, y);

          float moonChannel = 1.0 - smoothstep(0.16, 0.48, length(horizDir.xz - normalize(moonDir.xz)));
          farMask *= (1.0 - moonChannel * 0.85);
          nearMask *= (1.0 - moonChannel * 0.95);

          vec3 farCol = mix(uHorizon * 0.72, uMid * 0.56, 0.5);
          vec3 nearCol = mix(uHorizon * 0.58, uTop * 0.52, 0.45);
          col = mix(col, farCol, farMask * 0.56);
          col = mix(col, nearCol, nearMask * 0.72);

          // Exact seamless horizon mist matching ocean fog 100% identically at y = 0 — ZERO horizon seam!
          float mistGlow = exp(-pow((y - 0.045) * 14.0, 2.0)) * 0.14;
          col += mix(uHorizon, uAuroraA * 0.35 + uHorizon * 0.65, 0.3) * mistGlow;
          vec3 exactHorizon = mix(uHorizon, uMid, 0.35) * 0.78;
          float horizonBand = smoothstep(0.06, 0.0, max(y, 0.0));
          col = mix(col, exactHorizon, horizonBand);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(86, 56, 36), skyMat));

    // Crisp Starfield (1,700 stars with natural spectral variation)
    const starCount = 1700;
    const pos = new Float32Array(starCount * 3);
    const col = new Float32Array(starCount * 3);
    const size = new Float32Array(starCount);
    const phase = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.11 + Math.random() * 0.89);
      const r = 68 + Math.random() * 10;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tRand = Math.random();
      const c = new THREE.Color(
        tRand < 0.2 ? '#ffe9c4' : tRand < 0.55 ? '#cfe6ff' : '#ffffff'
      );
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      size[i] = 1.0 + Math.pow(Math.random(), 3.2) * 3.8;
      phase[i] = Math.random() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

    const starMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vTwinkle = 0.5 + 0.5 * sin(uTime * 1.5 + aPhase);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (40.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = pow(smoothstep(0.5, 0.02, d), 1.9) * (0.45 + 0.55 * vTwinkle);
          gl_FragColor = vec4(vColor, a);
        }
      `,
    });

    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  /**
   * BREATHTAKING MOONLIT NORDIC OCEAN + SCULPTED SNOWY SANCTUARY ISLET
   * - Real animated 5-octave ocean wave surface with analytical normals
   * - Authentic Schlick Fresnel sky/aurora reflections
   * - Shimmering silver moonlight glitter path across wave facets
   * - Undulating warm golden Christmas tree reflection column on the water
   * - Organic snow-mound islet with delicate lapping sea-foam shoreline & ZERO square pixels!
   */
  private buildMoonlitOceanAndSnowIslet(): void {
    const t = SCENE_THEMES[this.activeTheme];

    // 1. THE MOONLIT POLAR SEA (Real animated normal-mapped GLSL ocean + interactive sea ripple!)
    this.oceanUniforms = {
      uTime: this.skyUniforms.uTime,
      uWishWave: { value: -1.0 },
      uSeaTouchPos: { value: new THREE.Vector2(999, 999) },
      uSeaTouchAge: { value: 99.0 },
      uSkyHorizon: { value: new THREE.Color(t.skyHorizon) },
      uSkyMid: { value: new THREE.Color(t.skyMid) },
      uAuroraA: { value: new THREE.Color(t.auroraA) },
      uAuroraB: { value: new THREE.Color(t.auroraB) },
      uTreeGlow: { value: new THREE.Color(t.groundGlow) },
      uFogColor: { value: new THREE.Color(t.fogColor) },
    };

    const oceanMat = new THREE.ShaderMaterial({
      uniforms: this.oceanUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        uniform float uTime;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float dist = length(wp.xz);
          // Subtle physical ocean swell outside the calm island shore
          float swellMask = smoothstep(3.2, 8.0, dist) * (1.0 - smoothstep(42.0, 70.0, dist));
          float swell = (sin(wp.x * 0.32 + uTime * 0.85) * cos(wp.z * 0.28 - uTime * 0.65) * 0.08
                       + sin((wp.x + wp.z) * 0.55 - uTime * 1.1) * 0.04) * swellMask;
          wp.y += swell;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        uniform float uTime;
        uniform float uWishWave;
        uniform vec2 uSeaTouchPos;
        uniform float uSeaTouchAge;
        uniform vec3 uSkyHorizon;
        uniform vec3 uSkyMid;
        uniform vec3 uAuroraA;
        uniform vec3 uAuroraB;
        uniform vec3 uTreeGlow;
        uniform vec3 uFogColor;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        // Multi-octave directional ocean wave heightfield with crisp capillary wind facets
        float waveHeight(vec2 p, float t) {
          float h = 0.0;
          // Broad nocturnal swells
          h += sin(dot(p, vec2(0.45, 0.28)) + t * 0.92) * 0.19;
          h += sin(dot(p, vec2(-0.34, 0.52)) - t * 0.75) * 0.15;
          // Sharp wind-driven cross-chop
          h += (vnoise(p * 0.85 + vec2(t * 0.28, -t * 0.20)) - 0.5) * 0.28;
          h += (vnoise(p * 2.15 + vec2(-t * 0.36, t * 0.32)) - 0.5) * 0.18;
          // Crisp capillary micro-facets (pinpoint dancing silver moonlight — ZERO blurry airbrush smear!)
          h += (vnoise(p * 5.4 + vec2(t * 0.58, t * 0.42)) - 0.5) * 0.095;
          h += (vnoise(p * 11.2 + vec2(-t * 0.74, t * 0.55)) - 0.5) * 0.048;
          return h;
        }

        // Organic irregular shoreline radius matching the snowy islet & coastal rocks
        float shoreRadiusAt(vec2 xz) {
          float a = atan(xz.y, xz.x);
          return 3.48 + 0.18 * sin(a * 3.0 + 0.4) + 0.10 * cos(a * 5.0 - 0.9) + 0.06 * sin(a * 7.0 + 2.1);
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float dist = length(p);
          float shoreR = shoreRadiusAt(p);
          float distFromShore = dist - shoreR;

          // Analytical surface normal from finer capillary finite differences
          float eps = 0.055;
          float hC = waveHeight(p, uTime);
          float hX = waveHeight(p + vec2(eps, 0.0), uTime);
          float hZ = waveHeight(p + vec2(0.0, eps), uTime);
          float detailAtten = 1.0 - smoothstep(14.0, 50.0, dist);
          vec3 N = normalize(vec3((hC - hX) * 0.72 * detailAtten, 0.31, (hC - hZ) * 0.72 * detailAtten));

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 R = reflect(-V, N);

          // Physical Schlick Fresnel
          float ndotv = max(dot(N, V), 0.0);
          float fresnel = 0.03 + 0.97 * pow(1.0 - ndotv, 4.8);

          // Deep obsidian-indigo nocturnal ocean water
          vec3 deepWater = uSkyMid * 0.18 + vec3(0.006, 0.018, 0.042);
          vec3 shallowGlow = uAuroraA * 0.09 + vec3(0.025, 0.075, 0.12);
          vec3 waterBody = mix(deepWater, shallowGlow, exp(-max(0.0, distFromShore) * 0.45));

          // Reflected twilight sky + undulating Aurora curtains on moving dark water
          float ry = clamp(R.y, 0.0, 1.0);
          vec3 skyRefl = mix(uSkyHorizon * 0.84, uSkyMid * 0.62, smoothstep(0.0, 0.44, ry));
          float auroraWave = 0.5 + 0.5 * sin(R.x * 5.2 + R.z * 3.8 + uTime * 0.24 + hC * 2.5);
          float auroraBand = smoothstep(0.04, 0.22, ry) * (1.0 - smoothstep(0.38, 0.65, ry));
          skyRefl += mix(uAuroraA, uAuroraB, 0.5 + 0.5 * sin(R.x * 3.0 - uTime * 0.15)) * auroraWave * auroraBand * 0.38;

          vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.88, 0.06, 0.92));

          // 1. Razor-Crisp Broken Silver Moonlight Glints across dark ripples (replaces blurry smoke smear!)
          vec3 moonDir = normalize(vec3(-0.36, 0.34, -0.87));
          vec3 Hmoon = normalize(moonDir + V);
          float ndothMoon = max(dot(N, Hmoon), 0.0);
          float moonGlintPinpoint = pow(ndothMoon, 520.0);
          float moonGlintCrisp = pow(ndothMoon, 110.0) * smoothstep(0.18, 0.78, vnoise(p * 4.8 - vec2(uTime * 0.4, uTime * 0.25)));
          col += vec3(0.88, 0.94, 1.0) * (moonGlintPinpoint * 2.2 + moonGlintCrisp * 0.28);

          // 2. Warm 2300K Broken Christmas Tree Fairy-Light Reflection shimmering on dark wavelets!
          vec2 toTree = normalize(-p);
          float alignTree = max(0.0, dot(normalize(R.xz), toTree));
          float treeColMask = pow(alignTree, 8.5) * smoothstep(3.1, 4.9, dist) * exp(-(dist - 3.5) * 0.105);
          float waveBreakup = smoothstep(0.28, 0.86, 0.5 + 0.5 * sin(hC * 18.0 + dist * 3.2 - uTime * 1.9));
          float warmSparkle = pow(max(0.0, dot(N, normalize(normalize(vec3(-p.x, 3.3, -p.y)) + V))), 150.0);
          col += vec3(1.0, 0.72, 0.36) * (treeColMask * waveBreakup * 0.44 + warmSparkle * exp(-dist * 0.13) * 0.78);

          // Subtle cozy candle warmth lapping near coastal stones
          col += vec3(1.0, 0.68, 0.34) * exp(-max(0.0, distFromShore) * 0.78) * 0.09;

          // 3. RAZOR-FINE ORGANIC BROKEN SEA-FOAM LACE
          float foamNoise = vnoise(p * 4.2 + vec2(uTime * 0.18, -uTime * 0.14)) * 0.65
                          + vnoise(p * 10.5 - vec2(uTime * 0.22, uTime * 0.25)) * 0.35;
          float shoreWave = 0.5 + 0.5 * sin(distFromShore * 18.0 - uTime * 1.5 + foamNoise * 5.0);
          float laceEdge = smoothstep(0.50, 0.82, foamNoise + shoreWave * 0.20);
          float tightShoreMask = exp(-pow(max(0.0, distFromShore) * 3.6, 1.8));
          float fineFoam = tightShoreMask * laceEdge * 0.46;
          col = mix(col, vec3(0.76, 0.86, 0.96), clamp(fineFoam, 0.0, 0.52));

          // 4. Wish-Wave expanding luminous pearl-gold ring over the ocean!
          if (uWishWave >= 0.0) {
            float ringR = 3.5 + uWishWave * 14.0;
            float ring = exp(-pow((dist - ringR) * 1.4, 2.0)) * (1.0 - smoothstep(0.75, 1.45, uWishWave));
            col += mix(uTreeGlow, vec3(0.9, 0.96, 1.0), 0.45) * ring * 0.72;
          }

          // 5. Interactive concentric ripple where visitor tapped the moonlit sea!
          if (uSeaTouchAge < 3.2) {
            float dTouch = length(p - uSeaTouchPos);
            float r1 = uSeaTouchAge * 3.8;
            float r2 = max(0.0, uSeaTouchAge - 0.25) * 3.2;
            float fade = 1.0 - smoothstep(1.2, 3.2, uSeaTouchAge);
            float w1 = exp(-pow((dTouch - r1) * 2.8, 2.0));
            float w2 = exp(-pow((dTouch - r2) * 3.2, 2.0)) * 0.6;
            col += mix(vec3(0.82, 0.94, 1.0), uAuroraA, 0.35) * (w1 + w2) * fade * 0.75;
          }

          // EXACT MATCH to sky horizon mist — completely dissolves the hard horizon line!
          float fogFactor = smoothstep(14.0, 52.0, dist);
          vec3 exactHorizon = mix(uSkyHorizon, uSkyMid, 0.35) * 0.78;
          col = mix(col, exactHorizon, fogFactor);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.oceanMesh = new THREE.Mesh(new THREE.CircleGeometry(74, 128), oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.y = 0;
    this.scene.add(this.oceanMesh);

    // 2. SCULPTED ORGANIC SNOWY SANCTUARY ISLET (Rises gently out of the moonlit ocean)
    const isletGeo = new THREE.CircleGeometry(ISLET_MAX_RADIUS + 0.35, 96);
    isletGeo.rotateX(-Math.PI / 2);
    const ip = isletGeo.attributes.position;
    for (let i = 0; i < ip.count; i++) {
      const x = ip.getX(i);
      const z = ip.getZ(i);
      const r = Math.hypot(x, z);
      const a = Math.atan2(z, x);
      const maxR =
        3.48 + 0.18 * Math.sin(a * 3.0 + 0.4) + 0.1 * Math.cos(a * 5.0 - 0.9) + 0.06 * Math.sin(a * 7.0 + 2.1);
      const scale = r > 0.001 ? Math.min(r, maxR) / r : 1;
      const nx = x * scale;
      const nz = z * scale;
      const nr = Math.hypot(nx, nz);
      const edgeDrop = THREE.MathUtils.smoothstep(nr, maxR - 0.48, maxR) * 0.14;
      const softDrift = Math.sin(nx * 1.4) * Math.cos(nz * 1.4) * 0.025 * (1 - nr / maxR);
      const y = getIsletSurfaceY(nr) - edgeDrop + softDrift;
      ip.setXYZ(i, nx, y, nz);
    }
    isletGeo.computeVertexNormals();

    this.isletUniforms = {
      uTime: this.skyUniforms.uTime,
      uTreeGlow: { value: new THREE.Color(t.groundGlow) },
      uAurora: { value: new THREE.Color(t.auroraA) },
    };

    const isletMat = new THREE.ShaderMaterial({
      uniforms: this.isletUniforms,
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        uniform float uTime;
        uniform vec3 uTreeGlow;
        uniform vec3 uAurora;

        float hash21(vec2 p) {
          p = fract(p * vec2(234.34, 435.345));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float r = length(p);
          float drift = vnoise(p * 1.6) * 0.65 + vnoise(p * 4.5) * 0.35;

          // Cool moonlit blue-white velvet powder snow with sculpted wind-drift shadow depth
          vec3 moonDir = normalize(vec3(-0.36, 0.58, -0.72));
          float driftSlope = (vnoise(p * 2.1 + vec2(0.18, 0.0)) - vnoise(p * 2.1 - vec2(0.18, 0.0))) * 0.85;
          float diff = clamp(0.42 + 0.58 * max(dot(vNormal, moonDir), 0.0) + driftSlope * 0.28, 0.18, 1.0);
          vec3 snowBase = mix(vec3(0.15, 0.22, 0.36), vec3(0.54, 0.65, 0.80), diff * (0.68 + 0.32 * drift));

          // Deepen wet sea-slush transition right at the shoreline so islet melts organically into dark water
          float wetEdge = smoothstep(0.09, -0.01, vWorldPos.y);
          snowBase = mix(snowBase, vec3(0.06, 0.12, 0.21), wetEdge * 0.84);

          // Soft warm amber candlelight pool cast by the tree & twin hurricane lanterns onto the snow clearing
          float warmPool = exp(-r * 0.62) * 0.34;
          vec3 col = snowBase + vec3(1.0, 0.68, 0.32) * warmPool + uAurora * 0.025;

          // Smooth CIRCULAR sub-pixel diamond snow crystal glints (ZERO blocky squares!)
          vec2 grid = p * 8.5;
          vec2 cell = floor(grid);
          vec2 f = fract(grid);
          vec2 randPt = vec2(hash21(cell), hash21(cell + 17.3)) * 0.7 + 0.15;
          float dPt = length(f - randPt);
          float sparkleGate = step(0.84, hash21(cell + 91.7));
          float twinkle = pow(0.5 + 0.5 * sin(uTime * 2.8 + hash21(cell + 5.1) * 40.0), 5.0);
          float crispDot = smoothstep(0.16, 0.0, dPt) * sparkleGate * twinkle;
          col += vec3(0.95, 0.98, 1.0) * crispDot * 0.95;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const islet = new THREE.Mesh(isletGeo, isletMat);
    this.scene.add(islet);

    // Shadow catcher subtly conforming to snow mound
    const shadowCatcher = new THREE.Mesh(
      isletGeo.clone(),
      new THREE.ShadowMaterial({ opacity: 0.34 })
    );
    shadowCatcher.position.y = 0.008;
    shadowCatcher.receiveShadow = true;
    this.scene.add(shadowCatcher);

    // 3. CHISELED WET NORDIC VOLCANIC BASALT SHORELINE BOULDERS WITH ORGANIC FROSTED SNOW CREVICES (ZERO Play-Doh caps!)
    const rockGeo = new THREE.IcosahedronGeometry(0.29, 2);
    const rp = rockGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const x = rp.getX(i);
      const y = rp.getY(i);
      const z = rp.getZ(i);
      const n1 = Math.sin(x * 8.4 + z * 6.2) * Math.cos(y * 7.5 - x * 4.3);
      const n2 = Math.sin(x * 17.0 - z * 14.5 + y * 9.0) * 0.35;
      const disp = 0.86 + 0.24 * n1 + 0.1 * n2;
      const flatTop = y > 0.08 ? 0.56 : 0.66;
      rp.setXYZ(i, x * disp * 1.38, y * disp * flatTop, z * disp * 1.18);
    }
    rockGeo.computeVertexNormals();

    const basaltMat = new THREE.MeshStandardMaterial({
      color: '#18212f',
      bumpMap: this.artisanPack.rockBump,
      bumpScale: 0.042,
      roughness: 0.82,
      metalness: 0.06,
    });

    basaltMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec3 vRockWorldPos;
          varying vec3 vRockWorldNorm;
          `
        )
        .replace(
          '#include <begin_vertex>',
          /* glsl */ `
          #include <begin_vertex>
          #ifdef USE_INSTANCING
            vec4 rwp = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
            vRockWorldNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          #else
            vec4 rwp = modelMatrix * vec4(transformed, 1.0);
            vRockWorldNorm = normalize(mat3(modelMatrix) * normal);
          #endif
          vRockWorldPos = rwp.xyz;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          /* glsl */ `
          #include <common>
          varying vec3 vRockWorldPos;
          varying vec3 vRockWorldNorm;
          float rockSnowMask;
          float rockWetMask;
          `
        )
        .replace(
          '#include <map_fragment>',
          /* glsl */ `
          #include <map_fragment>
          float rNoise = 0.5 + 0.5 * sin(vRockWorldPos.x * 11.0 + vRockWorldPos.z * 9.5)
                       * cos(vRockWorldPos.z * 14.0 - vRockWorldPos.x * 8.0);
          float rMicro = 0.5 + 0.5 * sin(vRockWorldPos.x * 29.0 - vRockWorldPos.z * 23.0);

          // Wet dark sea-splashed tide-line near water surface
          rockWetMask = smoothstep(0.11, 0.015, vRockWorldPos.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.055, 0.088), rockWetMask * 0.78);

          // Organic windblown powder snow frosted softly onto upward rock ledges & crevices
          float up = clamp(vRockWorldNorm.y, 0.0, 1.0);
          float snowField = up * (0.62 + 0.28 * rNoise + 0.14 * rMicro) * smoothstep(0.06, 0.15, vRockWorldPos.y);
          rockSnowMask = smoothstep(0.56, 0.78, snowField);
          vec3 rockSnowCol = mix(vec3(0.56, 0.68, 0.84), vec3(0.86, 0.91, 0.97), rMicro);
          diffuseColor.rgb = mix(diffuseColor.rgb, rockSnowCol, rockSnowMask * 0.86);
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `
          #include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.22, rockWetMask);
          roughnessFactor = mix(roughnessFactor, 0.92, rockSnowMask);
          `
        );
    };

    const shoreRockCount = 34;
    const rocksMesh = new THREE.InstancedMesh(rockGeo, basaltMat, shoreRockCount);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < shoreRockCount; i++) {
      const a = (i / shoreRockCount) * Math.PI * 2 + Math.sin(i * 4.3) * 0.14;
      const shoreR =
        3.48 + 0.18 * Math.sin(a * 3.0 + 0.4) + 0.1 * Math.cos(a * 5.0 - 0.9) + 0.06 * Math.sin(a * 7.0 + 2.1);
      const r = shoreR - 0.08 + (i % 3) * 0.13;
      const sx = 0.68 + ((i * 37) % 10) * 0.11;
      const sy = 0.62 + ((i * 19) % 10) * 0.09;
      const sz = 0.74 + ((i * 29) % 10) * 0.1;

      dummy.position.set(Math.cos(a) * r, 0.015 + (i % 2) * 0.028, Math.sin(a) * r);
      dummy.rotation.set(0.08, a + i * 0.8, 0.06);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      rocksMesh.setMatrixAt(i, dummy.matrix);
    }
    rocksMesh.instanceMatrix.needsUpdate = true;
    rocksMesh.receiveShadow = true;
    this.scene.add(rocksMesh);

    // 4. TWO COZY FROSTED-GLASS HURRICANE CANDLE LANTERNS ON THE SNOWY CLEARING BESIDE THE GIFTS!
    const lanternSpots = [
      { r: 2.68, a: 0.92 },
      { r: 2.74, a: 2.32 },
    ];
    lanternSpots.forEach((ls) => {
      const lx = Math.cos(ls.a) * ls.r;
      const lz = Math.sin(ls.a) * ls.r;
      const ly = getIsletSurfaceY(ls.r) - 0.01;
      const lg = new THREE.Group();

      const bronzeMat = new THREE.MeshStandardMaterial({
        color: '#2b2522',
        metalness: 0.75,
        roughness: 0.36,
      });
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.035, 16), bronzeMat);
      base.position.y = 0.018;
      lg.add(base);

      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.09, 0.25, 16, 1, true),
        new THREE.MeshPhysicalMaterial({
          color: '#fff6e3',
          transparent: true,
          opacity: 0.32,
          roughness: 0.12,
          clearcoat: 1.0,
          side: THREE.DoubleSide,
        })
      );
      glass.position.y = 0.155;
      lg.add(glass);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.04, 16), bronzeMat);
      cap.position.y = 0.295;
      lg.add(cap);

      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.006, 8, 16, Math.PI), bronzeMat);
      handle.position.y = 0.31;
      lg.add(handle);

      // Pillar wax candle + glowing warm flame inside hurricane glass
      const candle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.038, 0.04, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: '#f5ead6', roughness: 0.75 })
      );
      candle.position.y = 0.09;
      lg.add(candle);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.018, 0.052, 8),
        new THREE.MeshBasicMaterial({ color: '#ffe3a3' })
      );
      flame.position.y = 0.175;
      lg.add(flame);

      // Real warm golden candle pool illuminating nearby gift boxes & snow!
      const pt = new THREE.PointLight('#ffbe6b', 1.25, 3.6, 1.8);
      pt.position.y = 0.2;
      lg.add(pt);

      lg.position.set(lx, ly, lz);
      this.scene.add(lg);
    });

    // 6. EIGHT MICROSCOPIC DISTANT NORDIC HARBOR CABIN LIGHTS TWINKLING MILES ACROSS THE DARK FJORD!
    const harborAngles = [-2.55, -2.32, -2.28, -2.02, -1.18, -1.04, -0.78, -0.62];
    const hPos = new Float32Array(harborAngles.length * 3);
    harborAngles.forEach((ang, idx) => {
      const dist = 56;
      hPos[idx * 3] = Math.cos(ang) * dist;
      hPos[idx * 3 + 1] = 0.42 + (idx % 3) * 0.18;
      hPos[idx * 3 + 2] = Math.sin(ang) * dist;
    });
    const harborGeo = new THREE.BufferGeometry();
    harborGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    const harborMat = new THREE.PointsMaterial({
      color: '#ffd28e',
      size: 2.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.78,
    });
    this.scene.add(new THREE.Points(harborGeo, harborMat));
  }

  /**
   * GENUINE PHOTOREALISTIC 3D MODELED BOTANICAL NORDMANN FIR CHRISTMAS TREE:
   * - Real textured bark trunk + 155 real 3D wooden primary limbs
   * - ~2,600 sculpted 3D arched & crossed alpha-cutout botanical pine-needle fronds
   *   (1024x1024 crisp individual needles + woody twigs + micro-bump relief + snow-dusted tips!)
   * - ZERO black cone! ZERO floating green polka-dots! Crisp & lush even zoomed 5cm away!
   * - Draped champagne-pearl beaded garland + 420 real tiny warm fairy bulbs!
   */
  private buildCoutureChristmasTree(): void {
    const t = SCENE_THEMES[this.activeTheme];
    this.builtTree = buildPhotorealisticPineTree(
      this.renderer,
      getTreeRadiusAt,
      TREE_BASE_Y,
      TREE_HEIGHT,
      this.skyUniforms.uTime,
      {
        lightPrimary: '#ffc46b',
        lightSecondary: '#ff963c',
        lightAccent: '#ffe8be',
        ribbonColor: t.ribbonColor,
      }
    );
    this.fairyUniforms = this.builtTree.fairyUniforms;
    this.treeGroup.add(this.builtTree.group);
  }

  /** Refined Diamond-Cut Crystal Bethlehem Star (Crisp, non-glaring, never clipped!) */
  private buildCrowningCrystalStar(): void {
    this.starGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.34, 0);

    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: '#ead8b4',
      emissive: '#b88c42',
      emissiveIntensity: 0.42,
      metalness: 0.95,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });

    const primarySpikeGeo = new THREE.ConeGeometry(0.082, 0.48, 4);
    primarySpikeGeo.translate(0, 0.24, 0);
    const diagSpikeGeo = new THREE.ConeGeometry(0.052, 0.29, 4);
    diagSpikeGeo.translate(0, 0.145, 0);

    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(primarySpikeGeo, crystalMat);
      spike.rotation.z = (i * Math.PI) / 2;
      this.starGroup.add(spike);

      const diag = new THREE.Mesh(diagSpikeGeo, crystalMat);
      diag.rotation.z = (i * Math.PI) / 2 + Math.PI / 4;
      this.starGroup.add(diag);
    }

    const zSpikeGeo = new THREE.ConeGeometry(0.065, 0.22, 4);
    zSpikeGeo.translate(0, 0.11, 0);
    const fSpike = new THREE.Mesh(zSpikeGeo, crystalMat);
    fSpike.rotation.x = Math.PI / 2;
    this.starGroup.add(fSpike);
    const bSpike = new THREE.Mesh(zSpikeGeo, crystalMat);
    bSpike.rotation.x = -Math.PI / 2;
    this.starGroup.add(bSpike);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.095, 0),
      new THREE.MeshBasicMaterial({ color: '#fffdf7' })
    );
    this.starGroup.add(gem);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.028, 0.38, 12),
      this.silverGoldMat
    );
    stem.position.y = -0.32;
    this.starGroup.add(stem);

    // Restrained, precious diamond lens-glint
    this.starFlareSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.diamondGlintTex,
        color: '#fff2d2',
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.starFlareSprite.scale.set(1.42, 1.42, 1);
    this.starGroup.add(this.starFlareSprite);

    this.starGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: '#e8efff',
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.starGlowSprite.scale.set(1.85, 1.85, 1);
    this.starGroup.add(this.starGlowSprite);

    this.starHitMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.starHitMesh.userData = { isCrowningStar: true };
    this.starGroup.add(this.starHitMesh);

    // Restrained star kiss — illuminates crown crystal WITHOUT turning upper tree beige!
    const crownPt = new THREE.PointLight('#ffe0a8', 0.55, 3.2, 2.0);
    this.starGroup.add(crownPt);

    this.treeGroup.add(this.starGroup);
  }

  /** Quiet artisan-wrapped inner keepsake boxes near trunk (matte linen paper + velvet bows, ZERO plastic!) */
  private buildAmbientInnerGifts(): void {
    const configs = [
      { r: 0.86, a: 0.42, w: 0.34, h: 0.23, d: 0.34, col: '#243652', rib: '#d9d0c1', pat: 0 },
      { r: 0.92, a: 2.05, w: 0.36, h: 0.2, d: 0.32, col: '#1b3d2f', rib: '#dfd4be', pat: 1 },
      { r: 0.87, a: 3.85, w: 0.31, h: 0.26, d: 0.31, col: '#692131', rib: '#e8dfd0', pat: 2 },
      { r: 0.9, a: 5.28, w: 0.34, h: 0.21, d: 0.34, col: '#c7baa6', rib: '#6b2232', pat: 0 },
    ];

    configs.forEach((c) => {
      const g = new THREE.Group();
      const boxMat = new THREE.MeshStandardMaterial({
        color: c.col,
        map: this.artisanPack.paperPatterns[c.pat],
        bumpMap: this.artisanPack.paperBump,
        bumpScale: 0.012,
        roughness: 0.88,
        metalness: 0.0,
      });
      const ribMat = new THREE.MeshPhysicalMaterial({
        color: c.rib,
        bumpMap: this.artisanPack.ribbonBump,
        bumpScale: 0.008,
        roughness: 0.58,
        metalness: 0.06,
        sheen: 0.88,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#ffffff'),
      });
      const body = new THREE.Mesh(createBeveledBoxGeometry(c.w, c.h, c.d, 0.014), boxMat);
      body.position.y = c.h / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const rx = new THREE.Mesh(
        createBeveledBoxGeometry(c.w + 0.008, c.h + 0.005, 0.044, 0.005),
        ribMat
      );
      rx.position.y = c.h / 2;
      g.add(rx);

      const rz = new THREE.Mesh(
        createBeveledBoxGeometry(0.044, c.h + 0.005, c.d + 0.008, 0.005),
        ribMat
      );
      rz.position.y = c.h / 2;
      g.add(rz);

      const bow = buildSculptedSilkBow(ribMat, 0.72, false);
      bow.position.y = c.h + 0.004;
      g.add(bow);

      g.position.set(Math.cos(c.a) * c.r, getIsletSurfaceY(c.r) - 0.015, Math.sin(c.a) * c.r);
      g.rotation.y = c.a + 0.4;
      this.scene.add(g);
    });
  }

  /**
   * 3-LAYER CINEMATOGRAPHIC REAL SNOWFALL:
   * - Procedural 2x2 crystalline snowflake atlas (real 6-arm snow crystals + fluffy powder tufts)
   * - Rotating tumbling flakes driven by multi-frequency winter wind gusts
   * - Physical light catching: warm candlelight glow near the tree, cool silver-blue in moonlight!
   * - Separate shallow-DOF foreground bokeh snow layer for genuine cinema camera depth
   */
  private buildSnowfallAndEmbers(): void {
    const t = SCENE_THEMES[this.activeTheme];

    // Layer A: 2,200 Midground & Tree-Surrounding Crisp Tumbling Crystalline Snowflakes
    const snowCount = 2200;
    const sPos = new Float32Array(snowCount * 3);
    const sSpeed = new Float32Array(snowCount);
    const sSeed = new Float32Array(snowCount);
    const sSize = new Float32Array(snowCount);
    const sTile = new Float32Array(snowCount);
    const sSpin = new Float32Array(snowCount);

    for (let i = 0; i < snowCount; i++) {
      // Cluster slightly higher density near the clearing & tree for lush atmospheric parallax
      const radialBias = Math.pow(Math.random(), 0.72) * 19.5;
      const ang = Math.random() * Math.PI * 2;
      sPos[i * 3] = Math.cos(ang) * radialBias;
      sPos[i * 3 + 1] = Math.random() * 18.5;
      sPos[i * 3 + 2] = Math.sin(ang) * radialBias;
      sSpeed[i] = 0.38 + Math.random() * 0.72;
      sSeed[i] = Math.random() * 100;
      sSize[i] = 6.5 + Math.pow(Math.random(), 1.9) * 14.5;
      sTile[i] = Math.floor(Math.random() * 4);
      sSpin[i] = (Math.random() - 0.5) * 2.2;
    }

    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(sSpeed, 1));
    snowGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 1));
    snowGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
    snowGeo.setAttribute('aTile', new THREE.BufferAttribute(sTile, 1));
    snowGeo.setAttribute('aSpin', new THREE.BufferAttribute(sSpin, 1));

    this.snowUniforms = {
      uTime: this.skyUniforms.uTime,
      uBoost: { value: 0 },
      uTint: { value: new THREE.Color(t.snowTint) },
      uWarmGlow: { value: new THREE.Color(t.lightPrimary) },
      uAtlas: { value: this.snowAtlasTex },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    };

    const snowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.snowUniforms,
      vertexShader: /* glsl */ `
        attribute float aSpeed;
        attribute float aSeed;
        attribute float aSize;
        attribute float aTile;
        attribute float aSpin;
        varying float vAlpha;
        varying float vTile;
        varying float vAngle;
        varying float vWarmMix;
        uniform float uTime;
        uniform float uBoost;
        uniform float uPixelRatio;

        void main() {
          vec3 p = position;
          // Multi-frequency gusting winter breeze (organic fluttering instead of robotic straight lines)
          float gust = sin(uTime * 0.24) * 0.65 + sin(uTime * 0.61 + 1.3) * 0.35;
          float fallSpeed = aSpeed * (1.0 + uBoost * 1.9);
          p.y = mod(p.y - uTime * fallSpeed, 18.5);

          float swirlAmp = 0.65 + uBoost * 1.85;
          p.x += sin(uTime * 0.52 + aSeed + p.y * 0.26) * swirlAmp + gust * (0.9 + uBoost * 1.6);
          p.z += cos(uTime * 0.44 + aSeed * 1.37 + p.y * 0.22) * swirlAmp;

          // Distance to glowing tree core so flakes passing near the tree catch warm candlelight!
          float distToTree = length(vec3(p.x, (p.y - 3.4) * 0.72, p.z));
          vWarmMix = exp(-distToTree * 0.36) * 0.72;

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float camDist = max(1.2, -mv.z);
          float nearFade = smoothstep(1.2, 3.2, camDist);
          float fadeTop = smoothstep(18.5, 15.8, p.y);
          float fadeBot = smoothstep(0.0, 0.9, p.y);
          vAlpha = fadeTop * fadeBot * nearFade * (0.58 + uBoost * 0.26);

          vTile = aTile;
          vAngle = uTime * aSpin + aSeed;

          gl_PointSize = clamp(aSize * (1.0 + uBoost * 0.22) * uPixelRatio * (10.5 / camDist), 1.6, 26.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vTile;
        varying float vAngle;
        varying float vWarmMix;
        uniform vec3 uTint;
        uniform vec3 uWarmGlow;
        uniform sampler2D uAtlas;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vAngle);
          float s = sin(vAngle);
          vec2 rotUv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          if (rotUv.x < 0.0 || rotUv.x > 1.0 || rotUv.y < 0.0 || rotUv.y > 1.0) discard;

          float colIdx = mod(vTile, 2.0);
          float rowIdx = floor(vTile * 0.5);
          vec2 atlasUv = (rotUv + vec2(colIdx, rowIdx)) * 0.5;

          vec4 tex = texture2D(uAtlas, atlasUv);
          if (tex.a < 0.03) discard;

          vec3 col = mix(uTint, uWarmGlow, vWarmMix);
          gl_FragColor = vec4(col * tex.rgb, tex.a * vAlpha);
        }
      `,
    });
    this.scene.add(new THREE.Points(snowGeo, snowMat));

    // Layer B: 140 Soft Foreground Out-Of-Focus Cinema Bokeh Snowflakes (true shallow-DOF realism!)
    const bokehCount = 140;
    const bPos = new Float32Array(bokehCount * 3);
    const bSeed = new Float32Array(bokehCount);
    const bSize = new Float32Array(bokehCount);
    for (let i = 0; i < bokehCount; i++) {
      bPos[i * 3] = (Math.random() - 0.5) * 20;
      bPos[i * 3 + 1] = Math.random() * 14;
      bPos[i * 3 + 2] = (Math.random() - 0.5) * 20;
      bSeed[i] = Math.random() * 80;
      bSize[i] = 16.0 + Math.random() * 20.0;
    }
    const bokehGeo = new THREE.BufferGeometry();
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bokehGeo.setAttribute('aSeed', new THREE.BufferAttribute(bSeed, 1));
    bokehGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));

    const bokehMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: this.skyUniforms.uTime,
        uBoost: this.snowUniforms.uBoost,
        uTint: this.snowUniforms.uTint,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        attribute float aSize;
        varying float vAlpha;
        uniform float uTime;
        uniform float uBoost;
        uniform float uPixelRatio;

        void main() {
          vec3 p = position;
          p.y = mod(p.y - uTime * (0.7 + uBoost * 1.4), 14.0);
          p.x += sin(uTime * 0.42 + aSeed) * 1.3;
          p.z += cos(uTime * 0.36 + aSeed) * 1.3;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float camDist = max(1.0, -mv.z);
          // Only gently visible when close to the camera lens as soft dreamy bokeh!
          float lensMask = smoothstep(10.5, 4.2, camDist) * smoothstep(1.2, 2.8, camDist);
          vAlpha = lensMask * 0.16;
          gl_PointSize = clamp(aSize * uPixelRatio * (8.0 / camDist), 4.0, 56.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        uniform vec3 uTint;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          // Soft camera aperture bokeh disc (brighter soft edge ring + silky interior)
          float disc = smoothstep(0.5, 0.34, d) * (0.72 + 0.28 * smoothstep(0.18, 0.38, d));
          gl_FragColor = vec4(uTint, disc * vAlpha);
        }
      `,
    });
    this.scene.add(new THREE.Points(bokehGeo, bokehMat));

    // Soft rising silver-champagne starlight motes
    const emberCount = 170;
    const ePos = new Float32Array(emberCount * 3);
    const eSeed = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      const r = 1.1 + Math.random() * 4.5;
      const a = Math.random() * Math.PI * 2;
      ePos[i * 3] = Math.cos(a) * r;
      ePos[i * 3 + 1] = Math.random() * 7.8;
      ePos[i * 3 + 2] = Math.sin(a) * r;
      eSeed[i] = Math.random() * 60;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(eSeed, 1));
    this.emberUniforms = {
      uTime: this.skyUniforms.uTime,
      uColor: { value: new THREE.Color('#e8effa') },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    };
    const emberMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.emberUniforms,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPixelRatio;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * 0.26, 7.8);
          p.x += sin(uTime * 0.68 + aSeed) * 0.24;
          p.z += cos(uTime * 0.62 + aSeed) * 0.24;
          vAlpha = smoothstep(0.0, 1.2, p.y) * smoothstep(7.8, 5.2, p.y) * (0.35 + 0.65 * sin(uTime * 2.4 + aSeed));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 2.6 * uPixelRatio * (10.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        uniform vec3 uColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(uColor, pow(smoothstep(0.5, 0.0, d), 1.8) * vAlpha * 0.52);
        }
      `,
    });
    this.scene.add(new THREE.Points(emberGeo, emberMat));
  }

  private buildCometAndBursts(): void {
    const cometCore = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.diamondGlintTex,
        color: '#ffffff',
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    cometCore.scale.set(1.6, 1.6, 1);
    this.cometGroup.add(cometCore);

    // Tapered glowing meteor streak tail
    const tailGeo = new THREE.ConeGeometry(0.11, 2.6, 8);
    tailGeo.rotateZ(Math.PI / 2);
    tailGeo.translate(-1.3, 0, 0);
    const tail = new THREE.Mesh(
      tailGeo,
      new THREE.MeshBasicMaterial({
        color: '#d8ecff',
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.cometGroup.add(tail);
    this.cometGroup.visible = false;
    this.scene.add(this.cometGroup);

    this.burstPositions = new Float32Array(this.maxBurstParticles * 3);
    this.burstColors = new Float32Array(this.maxBurstParticles * 3);
    this.burstSizes = new Float32Array(this.maxBurstParticles);
    this.burstGeo = new THREE.BufferGeometry();
    this.burstGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    this.burstGeo.setAttribute('color', new THREE.BufferAttribute(this.burstColors, 3));
    this.burstGeo.setAttribute('aSize', new THREE.BufferAttribute(this.burstSizes, 1));

    const burstMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (13.0 / max(1.0, -mv.z));
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vColor, pow(smoothstep(0.5, 0.0, d), 1.8) * 0.85);
        }
      `,
    });

    this.burstMesh = new THREE.Points(this.burstGeo, burstMat);
    this.burstMesh.frustumCulled = false;
    this.scene.add(this.burstMesh);

    // Dedicated Shaken-Snow Clump & Drifting Powder Plume System (falls naturally off shaken pine boughs!)
    this.shedPositions = new Float32Array(this.maxShedClumps * 3);
    this.shedSizes = new Float32Array(this.maxShedClumps);
    this.shedAlphas = new Float32Array(this.maxShedClumps);
    this.shedTiles = new Float32Array(this.maxShedClumps);
    this.shedAngles = new Float32Array(this.maxShedClumps);

    this.shedGeo = new THREE.BufferGeometry();
    this.shedGeo.setAttribute('position', new THREE.BufferAttribute(this.shedPositions, 3));
    this.shedGeo.setAttribute('aSize', new THREE.BufferAttribute(this.shedSizes, 1));
    this.shedGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.shedAlphas, 1));
    this.shedGeo.setAttribute('aTile', new THREE.BufferAttribute(this.shedTiles, 1));
    this.shedGeo.setAttribute('aAngle', new THREE.BufferAttribute(this.shedAngles, 1));

    const shedMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uAtlas: { value: this.snowAtlasTex },
        uTint: this.snowUniforms.uTint,
        uWarmGlow: this.snowUniforms.uWarmGlow,
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlpha;
        attribute float aTile;
        attribute float aAngle;
        varying float vAlpha;
        varying float vTile;
        varying float vAngle;
        varying float vWarm;
        uniform float uPixelRatio;

        void main() {
          vAlpha = aAlpha;
          vTile = aTile;
          vAngle = aAngle;
          float dTree = length(vec3(position.x, (position.y - 3.3) * 0.7, position.z));
          vWarm = exp(-dTree * 0.42) * 0.48;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (12.0 / max(1.2, -mv.z)), 2.5, 48.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vTile;
        varying float vAngle;
        varying float vWarm;
        uniform sampler2D uAtlas;
        uniform vec3 uTint;
        uniform vec3 uWarmGlow;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vAngle);
          float s = sin(vAngle);
          vec2 rotUv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
          if (rotUv.x < 0.0 || rotUv.x > 1.0 || rotUv.y < 0.0 || rotUv.y > 1.0) discard;

          float colIdx = mod(vTile, 2.0);
          float rowIdx = floor(vTile * 0.5);
          vec2 atlasUv = (rotUv + vec2(colIdx, rowIdx)) * 0.5;

          vec4 tex = texture2D(uAtlas, atlasUv);
          if (tex.a < 0.03) discard;
          vec3 col = mix(uTint, uWarmGlow, vWarm);
          gl_FragColor = vec4(col * tex.rgb, tex.a * vAlpha);
        }
      `,
    });

    const shedMesh = new THREE.Points(this.shedGeo, shedMat);
    shedMesh.frustumCulled = false;
    this.scene.add(shedMesh);
  }

  /** Spawn gravity-driven tumbling snow clumps & drifting powder clouds directly off shaken pine branches */
  private spawnSnowShedCascade(worldPoints: THREE.Vector3[], intensity: number): void {
    const clumpsPerPoint = intensity > 6 ? 3 : 2;
    for (const pt of worldPoints) {
      for (let k = 0; k < clumpsPerPoint; k++) {
        if (this.shedClumps.length >= this.maxShedClumps) {
          this.shedClumps.shift();
        }
        const isClump = k === 0 && Math.random() < 0.65;
        const spreadAngle = Math.random() * Math.PI * 2;
        const outward = 0.25 + Math.random() * 0.72;
        this.shedClumps.push({
          pos: pt
            .clone()
            .add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.24,
                (Math.random() - 0.5) * 0.16,
                (Math.random() - 0.5) * 0.24
              )
            ),
          vel: new THREE.Vector3(
            Math.cos(spreadAngle) * outward,
            isClump ? -(0.2 + Math.random() * 0.45) : 0.12 - Math.random() * 0.35,
            Math.sin(spreadAngle) * outward
          ),
          life: 0,
          maxLife: isClump ? 1.7 + Math.random() * 0.9 : 2.1 + Math.random() * 1.1,
          // Tile 2 is our organic fluffy snow tuft; tiles 0/1/3 are crystalline flakes
          size: isClump ? 17 + Math.random() * 15 : 8 + Math.random() * 11,
          tile: isClump ? 2 : Math.floor(Math.random() * 4),
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 3.2,
        });
      }
    }
  }

  private buildPlacementHelpers(): void {
    // Invisible smooth picking cone for hanging ornaments anywhere on the tree
    const coneGeo = new THREE.ConeGeometry(TREE_MAX_RADIUS + 0.25, TREE_HEIGHT * 0.92, 36, 1, true);
    this.pickConeMesh = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    this.pickConeMesh.position.y = TREE_BASE_Y + TREE_HEIGHT * 0.48;
    this.treeGroup.add(this.pickConeMesh);

    // Invisible picking ring on the snowy island for placing gift boxes under the tree
    const ringGeo = new THREE.RingGeometry(1.36, 2.86, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.pickIsletMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );
    this.pickIsletMesh.position.y = 0.14;
    this.treeGroup.add(this.pickIsletMesh);

    // Soft feathered optical moonlight-gold placement aura (replaces harsh solid white CAD circle!)
    this.livePreviewReticle = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.86),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: this.skyUniforms.uTime,
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            vec2 p = vUv - 0.5;
            float r = length(p);
            float a = atan(p.y, p.x);
            float ring = exp(-pow((r - 0.36) * 26.0, 2.0));
            float shimmer = 0.62 + 0.38 * sin(a * 8.0 + uTime * 2.2);
            float softGlow = exp(-pow(r * 3.8, 2.0)) * 0.22;
            float alpha = (ring * shimmer * 0.55 + softGlow) * smoothstep(0.5, 0.38, r);
            vec3 col = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.88, 0.66), 0.45);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      })
    );
  }

  private spawnBurst(origin: THREE.Vector3, count: number, hexColor = '#e6f2ff'): void {
    const baseColor = new THREE.Color(hexColor);
    for (let i = 0; i < count; i++) {
      if (this.burstParticles.length >= this.maxBurstParticles) {
        this.burstParticles.shift();
      }
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.7 + Math.random() * 2.4;
      const c = baseColor.clone().offsetHSL((Math.random() - 0.5) * 0.04, 0, Math.random() * 0.14);
      this.burstParticles.push({
        pos: origin.clone(),
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.abs(Math.cos(phi)) * speed * 0.8 + 0.45,
          Math.sin(phi) * Math.sin(theta) * speed
        ),
        life: 0,
        maxLife: 0.9 + Math.random() * 0.85,
        color: c,
        size: 3.6 + Math.random() * 4.2,
      });
    }
  }

  /** Heirloom Hand-Blown Venetian Glass, Aged Cast-Bronze & Cotton-Rag Ornaments (ZERO plastic sheen!) */
  private buildOrnamentMesh(
    gift: Pick<TreeGift, 'id' | 'ornamentStyle' | 'colorKey'>,
    isPreview = false
  ): { group: THREE.Group; hoverRing: THREE.Mesh } {
    const pal = PALETTES[gift.colorKey] ?? PALETTES.pearl;
    const group = new THREE.Group();

    // Rich deep-toned hand-blown fluted Venetian mercury glass (reflects 72 warm fairy lights, ZERO plastic neon self-glow!)
    const deepGlassCol = new THREE.Color(pal.hex).multiplyScalar(0.84);
    const mainMat = new THREE.MeshPhysicalMaterial({
      color: deepGlassCol,
      emissive: pal.emissive,
      emissiveIntensity: isPreview ? 0.14 : 0.06,
      metalness: Math.max(0.68, pal.metalness + 0.18),
      roughness: 0.22,
      roughnessMap: this.artisanPack.mercuryRoughness,
      bumpMap: this.artisanPack.baubleBump,
      bumpScale: 0.011,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
    });

    const accentMat = new THREE.MeshStandardMaterial({
      color: '#d8c298',
      metalness: 0.88,
      roughness: 0.28,
      roughnessMap: this.artisanPack.mercuryRoughness,
      emissive: '#22180c',
      emissiveIntensity: 0.06,
    });

    const agedBronzeMat = new THREE.MeshStandardMaterial({
      color: '#2d241c',
      metalness: 0.82,
      roughness: 0.42,
      roughnessMap: this.artisanPack.mercuryRoughness,
    });

    const style = gift.ornamentStyle ?? 'bauble';

    // Ultra-slender dark-gold suspension filament tucked up into the branch above
    const thread = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0028, 0.0028, 0.22, 6),
      agedBronzeMat
    );
    thread.position.y = 0.29;
    group.add(thread);

    if (style === 'bauble') {
      const ball = new THREE.Mesh(this.baubleGeo, mainMat);
      ball.scale.set(0.98, 1.04, 0.98); // Subtle hand-blown mouth-elongated pear profile
      group.add(ball);

      // Razor-fine hand-gilded hairline filigree equator ring (replaces chunky plastic donut!)
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.177, 0.0042, 10, 48), accentMat);
      band.rotation.x = Math.PI / 2;
      group.add(band);

      const cap = new THREE.Mesh(this.capGeo, accentMat);
      cap.position.y = 0.186;
      group.add(cap);

      const crownFlange = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.044, 0.022, 12),
        accentMat
      );
      crownFlange.position.y = 0.168;
      group.add(crownFlange);

      const eye = new THREE.Mesh(this.eyeletGeo, accentMat);
      eye.position.y = 0.228;
      group.add(eye);
    } else if (style === 'star') {
      const starMat = new THREE.MeshPhysicalMaterial({
        color: deepGlassCol,
        emissive: pal.emissive,
        emissiveIntensity: 0.08,
        metalness: 0.9,
        roughness: 0.22,
        roughnessMap: this.artisanPack.mercuryRoughness,
        clearcoat: 0.65,
      });
      const star = new THREE.Mesh(this.starOrnGeo, starMat);
      group.add(star);

      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.056, 0), accentMat);
      group.add(gem);

      const eye = new THREE.Mesh(this.eyeletGeo, accentMat);
      eye.position.y = 0.225;
      group.add(eye);
    } else if (style === 'bell') {
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(pal.hex).lerp(new THREE.Color('#c9a468'), 0.42),
        metalness: 0.88,
        roughness: 0.28,
        roughnessMap: this.artisanPack.mercuryRoughness,
        clearcoat: 0.35,
      });
      const bell = new THREE.Mesh(this.bellGeo, brassMat);
      group.add(bell);

      // Darkened interior bell cavity so underside has authentic cast-metal depth
      const cavity = new THREE.Mesh(
        new THREE.CircleGeometry(0.148, 24),
        new THREE.MeshBasicMaterial({ color: '#140e08' })
      );
      cavity.rotation.x = Math.PI / 2;
      cavity.position.y = -0.112;
      group.add(cavity);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.008, 10, 36), accentMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.115;
      group.add(rim);

      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.036, 14, 14), agedBronzeMat);
      clapper.position.y = -0.125;
      group.add(clapper);

      // Delicate crimson velvet ribbon tie on the bell crown
      const velvetMat = new THREE.MeshPhysicalMaterial({
        color: '#6e1628',
        roughness: 0.76,
        sheen: 0.9,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#ffdce4'),
      });
      const miniBow = buildSculptedSilkBow(velvetMat, 0.56, false);
      miniBow.position.set(0, 0.175, 0.02);
      group.add(miniBow);

      const eye = new THREE.Mesh(this.eyeletGeo, accentMat);
      eye.position.y = 0.205;
      group.add(eye);
    } else if (style === 'snowflake') {
      const crystalMat = new THREE.MeshPhysicalMaterial({
        color: '#e8f3ff',
        emissive: pal.accent,
        emissiveIntensity: 0.16,
        metalness: 0.22,
        roughness: 0.08,
        transmission: 0.42,
        transparent: true,
        opacity: 0.88,
        clearcoat: 1.0,
      });
      const armGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.38, 6);
      const barbGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.12, 6);
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI) / 3;
        const arm = new THREE.Mesh(armGeo, crystalMat);
        arm.rotation.z = ang;
        group.add(arm);

        for (const dir of [-1, 1]) {
          const barb = new THREE.Mesh(barbGeo, crystalMat);
          barb.position.set(Math.sin(ang) * 0.115 * dir, Math.cos(ang) * 0.115 * dir, 0);
          barb.rotation.z = ang + 0.65;
          group.add(barb);
        }
      }
      const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), accentMat);
      group.add(center);
    } else if (style === 'lantern') {
      // REAL aged cast-bronze hurricane miniature lantern with translucent smoked glass + warm candle flame!
      const topRoof = new THREE.Mesh(new THREE.ConeGeometry(0.138, 0.095, 6), agedBronzeMat);
      topRoof.position.y = 0.175;
      group.add(topRoof);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), accentMat);
      finial.position.y = 0.228;
      group.add(finial);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.122, 0.136, 0.04, 6),
        agedBronzeMat
      );
      base.position.y = -0.145;
      group.add(base);

      // Translucent smoked glass lantern panes (ZERO solid opaque white plastic block!)
      const glassPanes = new THREE.Mesh(
        new THREE.CylinderGeometry(0.102, 0.096, 0.24, 6, 1, true),
        new THREE.MeshPhysicalMaterial({
          color: '#fff4df',
          transparent: true,
          opacity: 0.24,
          roughness: 0.12,
          clearcoat: 1.0,
          side: THREE.DoubleSide,
        })
      );
      group.add(glassPanes);

      // Real miniature beeswax pillar candle + warm 2200K flickering flame inside
      const miniCandle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.038, 0.11, 12),
        new THREE.MeshStandardMaterial({ color: '#e8d8be', roughness: 0.84 })
      );
      miniCandle.position.y = -0.072;
      group.add(miniCandle);

      const miniFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.017, 0.056, 8),
        new THREE.MeshBasicMaterial({ color: '#ffd98a' })
      );
      miniFlame.position.y = 0.012;
      group.add(miniFlame);

      const candleGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.softGlowTex,
          color: '#ffb44c',
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      candleGlow.position.y = 0.015;
      candleGlow.scale.set(0.32, 0.32, 1);
      group.add(candleGlow);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rib = new THREE.Mesh(
          new THREE.CylinderGeometry(0.007, 0.007, 0.255, 6),
          agedBronzeMat
        );
        rib.position.set(Math.cos(a) * 0.108, 0, Math.sin(a) * 0.108);
        group.add(rib);
      }
    } else {
      // Tactile deckle-edge cotton-rag archival stationery letter with delicate silk twine & sculpted crimson wax seal
      const paperMat = new THREE.MeshStandardMaterial({
        color: '#ebe0cc',
        map: this.artisanPack.paperPatterns[1],
        bumpMap: this.artisanPack.paperBump,
        bumpScale: 0.016,
        roughness: 0.9,
        metalness: 0.0,
      });
      const env = new THREE.Mesh(createBeveledBoxGeometry(0.3, 0.2, 0.018, 0.005), paperMat);
      group.add(env);

      // Subtle V-flap seam lines on envelope front
      const seamMat = new THREE.MeshStandardMaterial({ color: '#c4b49a', roughness: 0.92 });
      const seamL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.003), seamMat);
      seamL.position.set(-0.068, 0.042, 0.01);
      seamL.rotation.z = -0.56;
      const seamR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.003), seamMat);
      seamR.position.set(0.068, 0.042, 0.01);
      seamR.rotation.z = 0.56;
      group.add(seamL, seamR);

      // Delicate woven gold-silk twine tie
      const ribbonH = new THREE.Mesh(new THREE.BoxGeometry(0.306, 0.012, 0.022), accentMat);
      group.add(ribbonH);

      // Authentic glossy sculpted crimson sealing wax medallion
      const waxMat = new THREE.MeshPhysicalMaterial({
        color: '#7d1528',
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.45,
        clearcoatRoughness: 0.28,
        bumpMap: this.artisanPack.paperBump,
        bumpScale: 0.005,
      });
      const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.014, 22), waxMat);
      seal.rotation.x = Math.PI / 2;
      seal.position.set(0, 0, 0.014);
      group.add(seal);

      const eye = new THREE.Mesh(this.eyeletGeo, accentMat);
      eye.position.y = 0.125;
      group.add(eye);
      group.rotation.z = 0.06;
    }

    // Whisper-soft candlelight catchlight aura (never bright neon plastic!)
    const aura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: '#ffdfae',
        transparent: true,
        opacity: isPreview ? 0.34 : 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    aura.scale.set(0.56, 0.56, 1);
    group.add(aura);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.userData = { giftId: gift.id };
    group.add(hit);

    const hoverRing = new THREE.Mesh(
      this.hoverRingGeo,
      new THREE.MeshBasicMaterial({
        color: '#f2f7ff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    group.add(hoverRing);

    if (!isPreview) {
      group.traverse((obj) => {
        obj.userData.giftId = gift.id;
      });
    }

    return { group, hoverRing };
  }

  /** Tactile Artisan Boutique Gift Boxes: Matte Cotton/Linen Paper + Woven Velvet-Sheen Ribbons + Sculpted Silk Bow + Tag (ZERO plastic!) */
  private buildGiftBoxMesh(
    gift: Pick<TreeGift, 'id' | 'colorKey' | 'ribbonColorKey' | 'boxPos'>,
    isPreview = false
  ): {
    group: THREE.Group;
    lidGroup: THREE.Group;
    innerGlow: THREE.Mesh;
    hoverRing: THREE.Mesh;
  } {
    const pal = PALETTES[gift.colorKey] ?? PALETTES.ruby;
    const ribPal = PALETTES[gift.ribbonColorKey ?? 'pearl'] ?? PALETTES.pearl;
    const scale = (gift.boxPos?.scale ?? 1.0) * 1.1;

    const hash = gift.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const width = (0.48 + (hash % 3) * 0.07) * scale;
    const height = (0.36 + ((hash >> 2) % 3) * 0.06) * scale;
    const depth = (0.46 + ((hash >> 4) % 2) * 0.08) * scale;
    const patternTex = this.artisanPack.paperPatterns[hash % this.artisanPack.paperPatterns.length];

    const group = new THREE.Group();

    // Matte artisanal textured cotton/linen wrapping paper (ZERO plastic shine!)
    const boxMat = new THREE.MeshStandardMaterial({
      color: pal.hex,
      map: patternTex,
      bumpMap: this.artisanPack.paperBump,
      bumpScale: 0.015,
      emissive: pal.emissive,
      emissiveIntensity: isPreview ? 0.34 : 0.14,
      roughness: 0.87,
      metalness: 0.0,
    });

    // Woven grosgrain silk-velvet ribbon with real physical cloth sheen!
    const ribbonMat = new THREE.MeshPhysicalMaterial({
      color: ribPal.hex,
      bumpMap: this.artisanPack.ribbonBump,
      bumpScale: 0.009,
      emissive: ribPal.emissive,
      emissiveIntensity: 0.12,
      roughness: 0.56,
      metalness: 0.08,
      sheen: 0.92,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color('#fff9ee'),
    });

    const body = new THREE.Mesh(createBeveledBoxGeometry(width, height, depth, 0.018), boxMat);
    body.position.y = height / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const ribX = new THREE.Mesh(
      createBeveledBoxGeometry(width + 0.012, height + 0.004, 0.06, 0.006),
      ribbonMat
    );
    ribX.position.y = height / 2;
    group.add(ribX);

    const ribZ = new THREE.Mesh(
      createBeveledBoxGeometry(0.06, height + 0.004, depth + 0.012, 0.006),
      ribbonMat
    );
    ribZ.position.y = height / 2;
    group.add(ribZ);

    const innerGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.86, depth * 0.86),
      new THREE.MeshBasicMaterial({
        color: '#fff1cc',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      })
    );
    innerGlow.rotation.x = -Math.PI / 2;
    innerGlow.position.y = height - 0.004;
    group.add(innerGlow);

    const lidGroup = new THREE.Group();
    lidGroup.position.y = height;
    lidGroup.userData.baseY = height;

    const lidH = 0.085 * scale;
    const lid = new THREE.Mesh(
      createBeveledBoxGeometry(width + 0.036, lidH, depth + 0.036, 0.016),
      boxMat
    );
    lid.position.y = lidH / 2 - 0.008;
    lid.castShadow = true;
    lidGroup.add(lid);

    const lidRibX = new THREE.Mesh(
      createBeveledBoxGeometry(width + 0.048, lidH + 0.008, 0.064, 0.006),
      ribbonMat
    );
    lidRibX.position.y = lidH / 2 - 0.008;
    lidGroup.add(lidRibX);

    const lidRibZ = new THREE.Mesh(
      createBeveledBoxGeometry(0.064, lidH + 0.008, depth + 0.048, 0.006),
      ribbonMat
    );
    lidRibZ.position.y = lidH / 2 - 0.008;
    lidGroup.add(lidRibZ);

    // Sculpted pinched silk ribbon bow + draped tails + cotton gift tag!
    const bow = buildSculptedSilkBow(ribbonMat, scale * 1.15, true);
    bow.position.y = lidH - 0.004;
    lidGroup.add(bow);

    group.add(lidGroup);

    const baseHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(width, depth) * 2.0, Math.max(width, depth) * 2.0),
      new THREE.MeshBasicMaterial({
        map: this.softGlowTex,
        color: pal.accent,
        transparent: true,
        opacity: isPreview ? 0.34 : 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    baseHalo.rotation.x = -Math.PI / 2;
    baseHalo.position.y = 0.016;
    group.add(baseHalo);

    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(Math.max(width, depth) * 0.72, Math.max(width, depth) * 0.81, 40),
      new THREE.MeshBasicMaterial({
        color: '#f2f7ff',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.position.y = 0.024;
    group.add(hoverRing);

    if (!isPreview) {
      group.traverse((obj) => {
        obj.userData.giftId = gift.id;
      });
    }

    return { group, hoverRing, lidGroup, innerGlow };
  }

  /** Live 3D Placement Preview — Updates Instantly as Visitor Adjusts Position, Style, or Color! */
  public setLivePreview(preview: LivePlacementPreview | null): void {
    this.livePreviewConfig = preview;
    if (!preview) {
      this.livePreviewGroup.visible = false;
      this.livePreviewSig = '';
      this.renderer.domElement.style.cursor = 'grab';
      return;
    }

    this.livePreviewGroup.visible = true;
    this.controls.autoRotate = false;
    this.renderer.domElement.style.cursor = 'crosshair';

    const sig = `${preview.placement}|${preview.ornamentStyle}|${preview.giftItem}|${preview.colorKey}|${preview.ribbonColorKey}`;
    if (sig !== this.livePreviewSig) {
      this.livePreviewSig = sig;
      while (this.livePreviewGroup.children.length > 0) {
        this.livePreviewGroup.remove(this.livePreviewGroup.children[0]);
      }

      if (preview.placement === 'ornament') {
        const { group } = this.buildOrnamentMesh(
          {
            id: 'live-preview',
            ornamentStyle: preview.ornamentStyle,
            colorKey: preview.colorKey,
          },
          true
        );
        this.livePreviewGroup.add(group);
        this.livePreviewReticle.position.set(0, 0, 0);
        this.livePreviewReticle.rotation.set(0, 0, 0);
        this.livePreviewReticle.scale.setScalar(1.0);
        this.livePreviewGroup.add(this.livePreviewReticle);
      } else {
        const { group } = this.buildGiftBoxMesh(
          {
            id: 'live-preview',
            colorKey: preview.colorKey,
            ribbonColorKey: preview.ribbonColorKey,
            boxPos: preview.boxPos,
          },
          true
        );
        this.livePreviewGroup.add(group);
        this.livePreviewReticle.position.set(0, 0.03, 0);
        this.livePreviewReticle.rotation.set(-Math.PI / 2, 0, 0);
        this.livePreviewReticle.scale.setScalar(1.55);
        this.livePreviewGroup.add(this.livePreviewReticle);
      }
    }

    if (preview.placement === 'ornament') {
      const worldPos = ornamentPosToWorld(preview.ornamentPos);
      this.livePreviewGroup.position.copy(worldPos);
      this.livePreviewGroup.rotation.y = Math.atan2(worldPos.x, worldPos.z);
    } else {
      const worldPos = boxPosToWorld(preview.boxPos);
      this.livePreviewGroup.position.copy(worldPos);
      this.livePreviewGroup.rotation.y = preview.boxPos.rotationY;
    }
  }

  public focusCameraForPlacement(placement: 'ornament' | 'box', angle: number, heightRatio = 0.52): void {
    const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const isMobile = this.container.clientWidth < 768;
    // Screen-right unit vector (U x radial): shifting camera target along +rightVec frames the tree cleanly on the left-center!
    const rightVec = new THREE.Vector3(Math.sin(angle), 0, -Math.cos(angle));
    const rightBias = isMobile ? 0 : placement === 'ornament' ? 1.78 : 1.48;

    if (placement === 'ornament') {
      const targetY = TREE_BASE_Y + heightRatio * TREE_HEIGHT - 0.82;
      const endTarget = new THREE.Vector3(0, THREE.MathUtils.clamp(targetY, 2.25, 3.25), 0).addScaledVector(
        rightVec,
        rightBias
      );
      const endPos = endTarget
        .clone()
        .addScaledVector(radial, isMobile ? 14.4 : 13.6)
        .add(new THREE.Vector3(0, 0.72, 0));
      this.camTransition = {
        active: true,
        startPos: this.camera.position.clone(),
        endPos,
        startTarget: this.controls.target.clone(),
        endTarget,
        progress: 0,
        duration: 0.75,
      };
    } else {
      const endTarget = new THREE.Vector3(0, 0.85, 0).addScaledVector(rightVec, rightBias);
      const endPos = endTarget
        .clone()
        .addScaledVector(radial, isMobile ? 11.4 : 10.2)
        .add(new THREE.Vector3(0, 3.15, 0));
      this.camTransition = {
        active: true,
        startPos: this.camera.position.clone(),
        endPos,
        startTarget: this.controls.target.clone(),
        endTarget,
        progress: 0,
        duration: 0.75,
      };
    }
    this.controls.autoRotate = false;
  }

  public focusCameraForArchive(): void {
    const isMobile = this.container.clientWidth < 768;
    if (isMobile) return;
    const radial = new THREE.Vector3(this.camera.position.x, 0, this.camera.position.z);
    if (radial.lengthSq() < 0.01) radial.set(0, 0, 1);
    radial.normalize();
    const rightVec = new THREE.Vector3(radial.z, 0, -radial.x);
    const endTarget = new THREE.Vector3(0, 3.25, 0).addScaledVector(rightVec, 1.95);
    const endPos = endTarget
      .clone()
      .addScaledVector(radial, 14.6)
      .add(new THREE.Vector3(0, 1.05, 0));
    this.camTransition = {
      active: true,
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      progress: 0,
      duration: 0.78,
    };
    this.controls.autoRotate = false;
  }

  public syncGifts(gifts: TreeGift[], newlyAddedId?: string): void {
    const incomingIds = new Set(gifts.map((g) => g.id));

    for (const [id, entry] of this.giftNodes.entries()) {
      if (!incomingIds.has(id)) {
        this.giftContainer.remove(entry.group);
        this.giftNodes.delete(id);
      }
    }

    gifts.forEach((gift, index) => {
      const existing = this.giftNodes.get(gift.id);
      if (existing) {
        existing.gift = gift;
        return;
      }

      if (gift.placement === 'ornament') {
        const pos = gift.ornamentPos ?? {
          heightRatio: 0.16 + ((index * 0.23) % 0.7),
          angle: index * 2.39996,
        };
        const worldPos = ornamentPosToWorld(pos);
        const { group, hoverRing } = this.buildOrnamentMesh(gift);
        group.position.copy(worldPos);
        const outYaw = Math.atan2(worldPos.x, worldPos.z);
        group.rotation.y = outYaw;

        const isNew = gift.id === newlyAddedId;
        const launchStart = isNew
          ? worldPos.clone().add(new THREE.Vector3(0, 0.7, 0))
          : undefined;
        if (isNew && launchStart) {
          group.position.copy(launchStart);
          group.scale.setScalar(0.35);
        }

        this.giftContainer.add(group);
        this.giftNodes.set(gift.id, {
          gift,
          group,
          hoverRing,
          basePos: worldPos,
          baseRotY: outYaw,
          phase: index * 1.17 + Math.random() * 2,
          hoverValue: 0,
          openValue: 0,
          launchProgress: isNew ? 0 : 1,
          launchStart,
        });
      } else {
        const bp = gift.boxPos ?? {
          radius: 1.85 + (index % 3) * 0.34,
          angle: index * 1.45,
          scale: 0.98,
          rotationY: index * 0.5,
        };
        const worldPos = boxPosToWorld(bp);
        const { group, lidGroup, innerGlow, hoverRing } = this.buildGiftBoxMesh(gift);
        group.position.copy(worldPos);
        group.rotation.y = bp.rotationY;

        const isNew = gift.id === newlyAddedId;
        const launchStart = isNew
          ? worldPos.clone().add(new THREE.Vector3(0, 2.2, 0))
          : undefined;
        if (isNew && launchStart) {
          group.position.copy(launchStart);
          group.scale.setScalar(0.35);
        }

        this.giftContainer.add(group);
        this.giftNodes.set(gift.id, {
          gift,
          group,
          lidGroup,
          innerGlow,
          hoverRing,
          basePos: worldPos,
          baseRotY: bp.rotationY,
          phase: index * 0.9,
          hoverValue: 0,
          openValue: 0,
          launchProgress: isNew ? 0 : 1,
          launchStart,
        });
      }
    });
  }

  public setTheme(theme: SceneTheme): void {
    this.activeTheme = theme;
    const t = SCENE_THEMES[theme];
    this.skyUniforms.uTop.value.set(t.skyTop);
    this.skyUniforms.uMid.value.set(t.skyMid);
    this.skyUniforms.uHorizon.value.set(t.skyHorizon);
    this.skyUniforms.uAuroraA.value.set(t.auroraA);
    this.skyUniforms.uAuroraB.value.set(t.auroraB);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(t.fogColor);
    }

    this.oceanUniforms.uSkyHorizon.value.set(t.skyHorizon);
    this.oceanUniforms.uSkyMid.value.set(t.skyMid);
    this.oceanUniforms.uAuroraA.value.set(t.auroraA);
    this.oceanUniforms.uAuroraB.value.set(t.auroraB);
    this.oceanUniforms.uTreeGlow.value.set(t.groundGlow);
    this.oceanUniforms.uFogColor.value.set(t.fogColor);

    this.isletUniforms.uTreeGlow.value.set(t.groundGlow);
    this.isletUniforms.uAurora.value.set(t.auroraA);

    this.builtTree.garlandMat.color.set(t.ribbonColor);
    this.fairyUniforms.uPrimary.value.set(t.lightPrimary);
    this.fairyUniforms.uSecondary.value.set(t.lightSecondary);
    this.fairyUniforms.uAccent.value.set(t.lightAccent);
    this.emberUniforms.uColor.value.set(t.lightAccent);
    this.snowUniforms.uTint.value.set(t.snowTint);
    this.snowUniforms.uWarmGlow.value.set(t.lightPrimary);

    this.ambientLight.color.set(t.ambientLight);
    // Keep optical bloom silky and non-glaring across all 4 themes
    this.bloomPass.strength = 0.34 + (theme === 'aurora' ? 0.04 : 0.0);
    this.treeInnerLights.forEach((pt) => pt.color.set(t.lightPrimary));
  }

  public setSelectedGift(giftId: string | null): void {
    this.selectedGiftId = giftId;
    if (!giftId) return;
    const entry = this.giftNodes.get(giftId);
    if (entry) this.flyToGift(entry);
  }

  public flyToGiftId(giftId: string): void {
    const entry = this.giftNodes.get(giftId);
    if (entry) this.flyToGift(entry);
  }

  private flyToGift(entry: GiftNodeEntry): void {
    const worldPos = entry.basePos.clone().applyMatrix4(this.treeGroup.matrixWorld);
    const radialDir = new THREE.Vector3(worldPos.x, 0, worldPos.z);
    if (radialDir.lengthSq() < 0.001) radialDir.set(0, 0, 1);
    radialDir.normalize();

    const isMobile = this.container.clientWidth < 768;
    const rightVec = new THREE.Vector3(radialDir.z, 0, -radialDir.x);
    const rightBias = isMobile ? 0 : entry.gift.placement === 'box' ? 0.96 : 0.88;

    const dist = entry.gift.placement === 'box' ? 4.5 : 4.25;
    const heightOffset = entry.gift.placement === 'box' ? 1.55 : 0.42;
    const endTarget = worldPos
      .clone()
      .add(new THREE.Vector3(0, entry.gift.placement === 'box' ? 0.24 : 0, 0))
      .addScaledVector(rightVec, rightBias);
    const endPos = endTarget
      .clone()
      .addScaledVector(radialDir, dist)
      .add(new THREE.Vector3(0, heightOffset, 0));

    this.camTransition = {
      active: true,
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      progress: 0,
      duration: 0.95,
    };
    this.controls.autoRotate = false;
    this.userIdleSeconds = 0;

    this.spawnBurst(worldPos, 18, PALETTES[entry.gift.colorKey]?.accent ?? '#e8f3ff');
  }

  public resetCamera(): void {
    const isMobile = this.container.clientWidth < 768;
    this.camTransition = {
      active: true,
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(0, isMobile ? 4.9 : 4.35, isMobile ? 16.6 : 14.3),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(0, 3.3, 0),
      progress: 0,
      duration: 0.95,
    };
    this.selectedGiftId = null;
  }

  public triggerWishSpectacle(): void {
    this.wishWaveTime = 0;
    this.blizzardBoost = Math.max(this.blizzardBoost, 0.72);

    const starWorld = new THREE.Vector3();
    this.starGroup.getWorldPosition(starWorld);
    this.spawnBurst(starWorld, 75, '#eef6ff');

    this.cometActive = true;
    this.cometProgress = 0;
    this.cometStart.set(-15, 9.8, -12);
    this.cometEnd.set(16, 6.2, -10);
    this.cometGroup.visible = true;
  }

  public triggerSnowburst(): void {
    this.blizzardBoost = 1.45;
    this.spawnBurst(new THREE.Vector3(0, 5.6, 0), 48, '#e3f3ff');
  }

  public captureSnapshotDataUrl(): string {
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png', 0.96);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('resize', this.onResize);
  }

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private samplePlacementAtPointer(): { ornamentPos?: OrnamentPosition; boxPos?: BoxPosition } | null {
    if (!this.livePreviewConfig) return null;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.livePreviewConfig.placement === 'ornament') {
      const hits = this.raycaster.intersectObject(this.pickConeMesh, false);
      if (hits.length > 0) {
        const localPt = this.treeGroup.worldToLocal(hits[0].point.clone());
        const heightRatio = THREE.MathUtils.clamp(
          (localPt.y - TREE_BASE_Y) / TREE_HEIGHT,
          0.14,
          0.86
        );
        let angle = Math.atan2(localPt.z, localPt.x);
        if (angle < 0) angle += Math.PI * 2;
        return { ornamentPos: { heightRatio, angle } };
      }
    } else {
      const hits = this.raycaster.intersectObject(this.pickIsletMesh, false);
      if (hits.length > 0) {
        const localPt = this.treeGroup.worldToLocal(hits[0].point.clone());
        const radius = THREE.MathUtils.clamp(Math.hypot(localPt.x, localPt.z), 1.42, 2.78);
        let angle = Math.atan2(localPt.z, localPt.x);
        if (angle < 0) angle += Math.PI * 2;
        return {
          boxPos: {
            radius: Number(radius.toFixed(2)),
            angle: Number(angle.toFixed(3)),
            scale: this.livePreviewConfig.boxPos.scale,
            rotationY: Number((-angle + 0.5).toFixed(2)),
          },
        };
      }
    }
    return null;
  }

  private onPointerMove = (e: PointerEvent): void => {
    this.updatePointerNdc(e.clientX, e.clientY);

    if (this.livePreviewConfig) {
      if (!this.isPointerDown) {
        const hit = this.samplePlacementAtPointer();
        this.renderer.domElement.style.cursor = hit ? 'crosshair' : 'grab';
      }
      return;
    }

    if (this.isPointerDown) return;

    this.raycaster.setFromCamera(this.pointer, this.camera);

    const starHits = this.raycaster.intersectObject(this.starHitMesh, false);
    if (starHits.length > 0) {
      this.starHovered = true;
      this.hoveredGiftId = null;
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverGift(null);
      this.callbacks.onStarHover(true, e.clientX, e.clientY);
      return;
    } else if (this.starHovered) {
      this.starHovered = false;
      this.callbacks.onStarHover(false);
    }

    const hits = this.raycaster.intersectObjects(this.giftContainer.children, true);
    let foundId: string | null = null;
    for (const h of hits) {
      const id = h.object.userData?.giftId as string | undefined;
      if (id && this.giftNodes.has(id)) {
        foundId = id;
        break;
      }
    }

    if (foundId) {
      const entry = this.giftNodes.get(foundId)!;
      this.hoveredGiftId = foundId;
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHoverGift({
        gift: entry.gift,
        screenX: e.clientX,
        screenY: e.clientY,
      });
    } else {
      if (this.hoveredGiftId !== null) {
        this.hoveredGiftId = null;
        this.callbacks.onHoverGift(null);
      }
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.isPointerDown = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.updatePointerNdc(e.clientX, e.clientY);
    if (!this.livePreviewConfig && !this.hoveredGiftId && !this.starHovered) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.isPointerDown = false;
    const moved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moved > 8) return;

    this.updatePointerNdc(e.clientX, e.clientY);

    // Direct spatial placement click — moves the live 3D preview gift straight to the clicked branch or snow spot!
    if (this.livePreviewConfig) {
      const picked = this.samplePlacementAtPointer();
      if (picked) {
        const burstSpot = picked.ornamentPos
          ? ornamentPosToWorld(picked.ornamentPos).applyMatrix4(this.treeGroup.matrixWorld)
          : picked.boxPos
            ? boxPosToWorld(picked.boxPos).applyMatrix4(this.treeGroup.matrixWorld)
            : new THREE.Vector3();
        this.spawnBurst(burstSpot, 20, '#e6f4ff');
        this.callbacks.onLiveSpotChange(picked);
      }
      return;
    }

    this.raycaster.setFromCamera(this.pointer, this.camera);

    if (this.raycaster.intersectObject(this.starHitMesh, false).length > 0) {
      this.triggerWishSpectacle();
      this.callbacks.onStarClick();
      return;
    }

    const hits = this.raycaster.intersectObjects(this.giftContainer.children, true);
    for (const h of hits) {
      const id = h.object.userData?.giftId as string | undefined;
      if (id && this.giftNodes.has(id)) {
        const entry = this.giftNodes.get(id)!;
        this.setSelectedGift(id);
        this.callbacks.onSelectGift(entry.gift);
        return;
      }
    }

    // DIRECT TREE TOUCH INTERACTION:
    // Clicking anywhere on the pine boughs physically shakes & flutters those exact branches,
    // STRIPS accumulated white snow off the pine needles to reveal rich deep emerald beneath,
    // drops real tumbling snow clumps & powder clouds directly from the shaken needles,
    // flashes warm candlelight on the branch, ripples fairy lights & chimes!
    const treeHits = this.raycaster.intersectObject(this.pickConeMesh, false);
    if (treeHits.length > 0) {
      const hitWorld = treeHits[0].point.clone();
      const localPt = this.treeGroup.worldToLocal(hitWorld.clone());
      const heightRatio = THREE.MathUtils.clamp(
        (localPt.y - TREE_BASE_Y) / TREE_HEIGHT,
        0.05,
        0.95
      );

      // 1. Shake accumulated snow off nearby pine branches & trigger localized frond flutter!
      const { shedLocalPoints, shedAmount } = this.builtTree.shakeAt(localPt);

      // 2. Elastic spring branch shake impulse pushed softly away from camera
      const pushDir = hitWorld.clone().sub(this.camera.position).normalize();
      this.treeShakeVel.x += -pushDir.z * 0.34;
      this.treeShakeVel.y += pushDir.x * 0.34;
      this.ornamentTremor = 1.25;

      // 3. Warm candlelight flash on freshly shaken pine needles + radial fairy-light ripple!
      this.touchFlashLight.position.copy(localPt).addScaledVector(pushDir, -0.35);
      this.touchFlashLight.intensity = 5.6;
      this.fairyUniforms.uTouchPoint.value.copy(localPt);
      this.treeTouchAge = 0;
      this.fairyUniforms.uTouchAge.value = 0;

      // 4. Drop real tumbling snow clumps & drifting powder plumes directly off the shaken boughs!
      if (shedLocalPoints.length > 0) {
        const shedWorldPoints = shedLocalPoints.map((lp) =>
          lp.clone().applyMatrix4(this.treeGroup.matrixWorld)
        );
        this.spawnSnowShedCascade(shedWorldPoints, shedAmount);
      } else {
        // Even if freshly shaken, drop a light crisp frost puff right at fingertip
        this.spawnSnowShedCascade([hitWorld, hitWorld.clone().add(new THREE.Vector3(0.18, -0.1, 0.12))], 2);
      }
      // Subtle warm golden micro-sparkle right at the touched needles
      this.spawnBurst(hitWorld, 20, '#ffe8b8');

      this.callbacks.onTreeTouch?.(heightRatio);
      return;
    }

    // DIRECT MOONLIT OCEAN TOUCH INTERACTION: tapping the winter sea launches a luminous water ripple!
    const seaHits = this.raycaster.intersectObject(this.oceanMesh, false);
    if (seaHits.length > 0) {
      const pt = seaHits[0].point;
      if (Math.hypot(pt.x, pt.z) > 3.25) {
        this.oceanUniforms.uSeaTouchPos.value.set(pt.x, pt.z);
        this.seaTouchAge = 0;
        this.oceanUniforms.uSeaTouchAge.value = 0;
        this.spawnBurst(pt.clone().add(new THREE.Vector3(0, 0.08, 0)), 14, '#d8f0ff');
        this.callbacks.onSeaTouch?.();
      }
    }
  };

  private onPointerLeave = (): void => {
    this.isPointerDown = false;
    if (this.hoveredGiftId) {
      this.hoveredGiftId = null;
      this.callbacks.onHoverGift(null);
    }
    if (this.starHovered) {
      this.starHovered = false;
      this.callbacks.onStarHover(false);
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const pr = this.renderer.getPixelRatio();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
    this.smaaPass.setSize(Math.floor(width * pr), Math.floor(height * pr));
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    this.skyUniforms.uTime.value = elapsed;
    this.filmicPass.uniforms.uTime.value = elapsed;

    if (
      !this.isPointerDown &&
      !this.selectedGiftId &&
      !this.livePreviewConfig &&
      !this.camTransition.active
    ) {
      this.userIdleSeconds += dt;
      if (this.userIdleSeconds > 8) {
        this.controls.autoRotate = true;
      }
    }

    if (this.camTransition.active) {
      this.camTransition.progress = Math.min(
        1,
        this.camTransition.progress + dt / this.camTransition.duration
      );
      const ease = 1 - Math.pow(1 - this.camTransition.progress, 3);
      this.camera.position.lerpVectors(this.camTransition.startPos, this.camTransition.endPos, ease);
      this.controls.target.lerpVectors(this.camTransition.startTarget, this.camTransition.endTarget, ease);
      if (this.camTransition.progress >= 1) this.camTransition.active = false;
    }

    // Damped harmonic spring physics for interactive tree branch rustle & rebound
    const springK = 28.0;
    const damping = 4.6;
    this.treeShakeVel.x += (-springK * this.treeShakeRot.x - damping * this.treeShakeVel.x) * dt;
    this.treeShakeVel.y += (-springK * this.treeShakeRot.y - damping * this.treeShakeVel.y) * dt;
    this.treeShakeRot.x += this.treeShakeVel.x * dt;
    this.treeShakeRot.y += this.treeShakeVel.y * dt;
    if (this.ornamentTremor > 0) {
      this.ornamentTremor = Math.max(0, this.ornamentTremor - dt * 0.9);
    }

    this.treeGroup.rotation.z = Math.sin(elapsed * 0.5) * 0.004 + this.treeShakeRot.y;
    this.treeGroup.rotation.x = Math.cos(elapsed * 0.4) * 0.003 + this.treeShakeRot.x;

    // Continuously accumulate gentle snow onto the pine branches over time (faster during snowburst!)
    this.builtTree.updateSnow(dt, this.blizzardBoost);

    // Advance interactive touch light-ripple on tree & water-ripple on moonlit ocean
    if (this.treeTouchAge < 2.2) {
      this.treeTouchAge += dt;
      this.fairyUniforms.uTouchAge.value = this.treeTouchAge;
    }
    if (this.touchFlashLight.intensity > 0.01) {
      this.touchFlashLight.intensity = Math.max(0, this.touchFlashLight.intensity * Math.exp(-dt * 4.0));
    }
    if (this.seaTouchAge < 3.4) {
      this.seaTouchAge += dt;
      this.oceanUniforms.uSeaTouchAge.value = this.seaTouchAge;
    }

    // Star gentle sparkle
    this.starGroup.rotation.y = elapsed * 0.42;
    const starScale = this.starHovered
      ? 1.15 + Math.sin(elapsed * 5) * 0.03
      : 1.0 + Math.sin(elapsed * 1.9) * 0.025;
    this.starGroup.scale.setScalar(starScale);
    this.starFlareSprite.material.rotation = Math.sin(elapsed * 0.35) * 0.12;
    this.starGlowSprite.scale.setScalar(1.85 + Math.sin(elapsed * 1.7) * 0.14);

    this.treeInnerLights.forEach((pt, idx) => {
      const base = [2.3, 1.9, 1.45, 0.85][idx] ?? 1.2;
      pt.intensity = base + Math.sin(elapsed * (2.0 + idx * 0.6) + idx) * 0.14;
    });

    if (this.wishWaveTime >= 0) {
      this.wishWaveTime += dt * 0.52;
      this.fairyUniforms.uWishWave.value = this.wishWaveTime;
      this.oceanUniforms.uWishWave.value = this.wishWaveTime;
      if (this.wishWaveTime > 1.5) {
        this.wishWaveTime = -1;
        this.fairyUniforms.uWishWave.value = -1;
        this.oceanUniforms.uWishWave.value = -1;
      }
    }

    if (this.blizzardBoost > 0) {
      this.blizzardBoost = Math.max(0, this.blizzardBoost - dt * 0.28);
      this.snowUniforms.uBoost.value = this.blizzardBoost;
    }

    if (this.cometActive) {
      this.cometProgress += dt * 0.58;
      const p = this.cometProgress;
      const pos = new THREE.Vector3().lerpVectors(this.cometStart, this.cometEnd, p);
      pos.y += Math.sin(p * Math.PI) * 2.1;
      const prev = this.cometGroup.position.clone();
      this.cometGroup.position.copy(pos);
      if (p > 0.02) {
        const dir = pos.clone().sub(prev);
        this.cometGroup.rotation.z = Math.atan2(dir.y, dir.x);
      }
      if (Math.random() < 0.78) this.spawnBurst(pos, 1, '#e8f5ff');
      if (p >= 1) {
        this.cometActive = false;
        this.cometGroup.visible = false;
      }
    }

    // Pulse live placement preview reticle & gentle levitation
    if (this.livePreviewGroup.visible && this.livePreviewConfig) {
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.12;
      if (this.livePreviewConfig.placement === 'ornament') {
        this.livePreviewReticle.lookAt(this.camera.position);
        this.livePreviewReticle.scale.setScalar(pulse);
      } else {
        this.livePreviewReticle.scale.setScalar(1.55 * pulse);
      }
    }

    // Update interactive gifts + compute 2D screen projections for prominent floating crystal tags!
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const projectedTags: ProjectedGiftTag[] = [];

    for (const [id, entry] of this.giftNodes.entries()) {
      const isHovered = id === this.hoveredGiftId;
      const isSelected = id === this.selectedGiftId;
      const targetHover = isHovered || isSelected ? 1 : 0;
      entry.hoverValue += (targetHover - entry.hoverValue) * Math.min(1, dt * 10);

      if (entry.launchProgress < 1 && entry.launchStart) {
        entry.launchProgress = Math.min(1, entry.launchProgress + dt * 1.25);
        const ease = 1 - Math.pow(1 - entry.launchProgress, 3);
        const current = new THREE.Vector3().lerpVectors(entry.launchStart, entry.basePos, ease);
        current.y += Math.sin(entry.launchProgress * Math.PI) * 0.55;
        entry.group.position.copy(current);
        entry.group.scale.setScalar(0.35 + 0.65 * ease);
        if (entry.launchProgress >= 1) {
          const burstPos = entry.basePos.clone().applyMatrix4(this.treeGroup.matrixWorld);
          this.spawnBurst(burstPos, 48, PALETTES[entry.gift.colorKey]?.accent ?? '#eef6ff');
        }
        continue;
      }

      if (entry.gift.placement === 'ornament') {
        const swingAmp = 0.04 + entry.hoverValue * 0.12 + this.ornamentTremor * 0.16;
        entry.group.rotation.z =
          Math.sin(elapsed * (1.6 + entry.hoverValue * 2.2 + this.ornamentTremor * 4.5) + entry.phase) *
          swingAmp;
        entry.group.rotation.y = entry.baseRotY + Math.sin(elapsed * 0.75 + entry.phase) * 0.15;
        entry.group.scale.setScalar(1 + entry.hoverValue * 0.22);
        entry.hoverRing.lookAt(this.camera.position);
        (entry.hoverRing.material as THREE.MeshBasicMaterial).opacity = entry.hoverValue * 0.9;
      } else {
        entry.group.position.y = entry.basePos.y + entry.hoverValue * 0.08;
        entry.group.scale.setScalar(1 + entry.hoverValue * 0.09);
        (entry.hoverRing.material as THREE.MeshBasicMaterial).opacity = entry.hoverValue * 0.9;

        const targetOpen = isSelected ? 1 : 0;
        entry.openValue += (targetOpen - entry.openValue) * Math.min(1, dt * 6);
        if (entry.lidGroup) {
          const baseY = (entry.lidGroup.userData.baseY as number) ?? entry.lidGroup.position.y;
          entry.lidGroup.position.y = baseY + entry.openValue * 0.24;
          entry.lidGroup.rotation.x = -entry.openValue * 0.3;
        }
        if (entry.innerGlow) {
          (entry.innerGlow.material as THREE.MeshBasicMaterial).opacity = entry.openValue * 0.85;
        }
      }

      // Compute clean 2D screen coordinates for front-facing floating crystal gift badges
      if (this.callbacks.onProjectFrame) {
        const wp = this.projVec.copy(entry.basePos).applyMatrix4(this.treeGroup.matrixWorld);
        if (entry.gift.placement === 'box') wp.y += 0.56;
        else wp.y += 0.24;

        // Check if this gift is on the camera-facing front hemisphere of the tree
        const radial = new THREE.Vector2(wp.x, wp.z).normalize();
        const toCam = new THREE.Vector2(
          this.camera.position.x - wp.x,
          this.camera.position.z - wp.z
        ).normalize();
        const facingDot = radial.dot(toCam);
        const isFront = facingDot > 0.22;

        const ndc = wp.clone().project(this.camera);
        if (ndc.z < 1 && ndc.z > -1) {
          const sx = (ndc.x * 0.5 + 0.5) * width;
          const sy = (-ndc.y * 0.5 + 0.5) * height;
          const opacity = isFront ? THREE.MathUtils.smoothstep(facingDot, 0.22, 0.62) : 0;
          projectedTags.push({
            gift: entry.gift,
            x: sx,
            y: sy,
            opacity,
            isFront,
          });
        }
      }
    }

    if (this.callbacks.onProjectFrame) {
      this.callbacks.onProjectFrame(projectedTags);
    }

    // Update celebration bursts
    let activeCount = 0;
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.burstParticles.splice(i, 1);
        continue;
      }
      p.vel.y -= 1.6 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const fade = 1 - p.life / p.maxLife;
      this.burstPositions[activeCount * 3] = p.pos.x;
      this.burstPositions[activeCount * 3 + 1] = p.pos.y;
      this.burstPositions[activeCount * 3 + 2] = p.pos.z;
      this.burstColors[activeCount * 3] = p.color.r * fade;
      this.burstColors[activeCount * 3 + 1] = p.color.g * fade;
      this.burstColors[activeCount * 3 + 2] = p.color.b * fade;
      this.burstSizes[activeCount] = p.size * fade;
      activeCount++;
    }
    this.burstGeo.setDrawRange(0, activeCount);
    (this.burstGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.burstGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (this.burstGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;

    // Update shaken-off falling snow clumps & drifting powder clouds
    let shedCount = 0;
    for (let i = this.shedClumps.length - 1; i >= 0; i--) {
      const c = this.shedClumps[i];
      c.life += dt;
      if (c.life >= c.maxLife || c.pos.y < 0.06) {
        this.shedClumps.splice(i, 1);
        continue;
      }
      // Realistic snow gravity + air drag + swirling gentle winter breeze drift
      c.vel.y = Math.max(-2.1, c.vel.y - 1.85 * dt);
      c.vel.x *= 1 - 1.15 * dt;
      c.vel.z *= 1 - 1.15 * dt;
      c.vel.x += Math.sin(elapsed * 2.2 + c.angle) * 0.25 * dt;
      c.vel.z += Math.cos(elapsed * 1.9 + c.angle) * 0.25 * dt;
      c.pos.addScaledVector(c.vel, dt);
      c.angle += c.spin * dt;

      const tNorm = c.life / c.maxLife;
      const alpha =
        THREE.MathUtils.smoothstep(tNorm, 0.0, 0.08) *
        (1 - THREE.MathUtils.smoothstep(tNorm, 0.58, 1.0)) *
        0.92;

      this.shedPositions[shedCount * 3] = c.pos.x;
      this.shedPositions[shedCount * 3 + 1] = c.pos.y;
      this.shedPositions[shedCount * 3 + 2] = c.pos.z;
      this.shedSizes[shedCount] = c.size * (0.85 + 0.35 * tNorm);
      this.shedAlphas[shedCount] = alpha;
      this.shedTiles[shedCount] = c.tile;
      this.shedAngles[shedCount] = c.angle;
      shedCount++;
    }
    this.shedGeo.setDrawRange(0, shedCount);
    (this.shedGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.shedGeo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.shedGeo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (this.shedGeo.attributes.aTile as THREE.BufferAttribute).needsUpdate = true;
    (this.shedGeo.attributes.aAngle as THREE.BufferAttribute).needsUpdate = true;

    this.controls.update();
    // Keep gentle panning bounded cleanly around the tree & under-tree gifts
    this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -2.2, 2.2);
    this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -2.2, 2.2);
    this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, 0.75, 5.8);
    this.composer.render();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animFrameId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('resize', this.onResize);
    this.builtTree.dispose();
    this.artisanPack.dispose();
    this.snowAtlasTex.dispose();
    this.envTexture.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
