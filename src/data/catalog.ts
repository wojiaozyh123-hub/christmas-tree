import type {
  GiftItemType,
  OrnamentStyle,
  PaletteKey,
  SceneTheme,
} from '../types';

export interface PaletteSpec {
  key: PaletteKey;
  name: string;
  hex: string;
  emissive: string;
  accent: string;
  metalness: number;
  roughness: number;
}

export const PALETTES: Record<PaletteKey, PaletteSpec> = {
  ruby: {
    key: 'ruby',
    name: '丝绒绯红',
    hex: '#b91c3b',
    emissive: '#4d0718',
    accent: '#f7d694',
    metalness: 0.35,
    roughness: 0.18,
  },
  champagne: {
    key: 'champagne',
    name: '香槟鎏金',
    hex: '#e2b866',
    emissive: '#594013',
    accent: '#fff3d4',
    metalness: 0.85,
    roughness: 0.2,
  },
  emerald: {
    key: 'emerald',
    name: '松林祖母绿',
    hex: '#197554',
    emissive: '#072e1f',
    accent: '#e8cb86',
    metalness: 0.38,
    roughness: 0.2,
  },
  sapphire: {
    key: 'sapphire',
    name: '午夜星蓝',
    hex: '#2252a6',
    emissive: '#0a1f4d',
    accent: '#d9ecff',
    metalness: 0.42,
    roughness: 0.18,
  },
  pearl: {
    key: 'pearl',
    name: '月光霜白',
    hex: '#eef3fa',
    emissive: '#38465c',
    accent: '#e8c782',
    metalness: 0.22,
    roughness: 0.16,
  },
  rose: {
    key: 'rose',
    name: '玫瑰金粉',
    hex: '#d98695',
    emissive: '#4d222c',
    accent: '#fce4b8',
    metalness: 0.55,
    roughness: 0.2,
  },
  copper: {
    key: 'copper',
    name: '壁炉琥珀',
    hex: '#c96f32',
    emissive: '#522508',
    accent: '#ffe0a8',
    metalness: 0.65,
    roughness: 0.22,
  },
  violet: {
    key: 'violet',
    name: '极光紫晶',
    hex: '#7652b8',
    emissive: '#2c1854',
    accent: '#ecd9ff',
    metalness: 0.45,
    roughness: 0.18,
  },
};

export const PALETTE_LIST: PaletteSpec[] = Object.values(PALETTES);

export interface OrnamentStyleSpec {
  key: OrnamentStyle;
  name: string;
  en: string;
  desc: string;
}

export const ORNAMENT_STYLES: OrnamentStyleSpec[] = [
  {
    key: 'bauble',
    name: '吹制玻璃球',
    en: 'Glass Bauble',
    desc: '经典镜面釉彩，映出整棵树的暖光',
  },
  {
    key: 'star',
    name: '鎏金星芒',
    en: 'Gilded Star',
    desc: '立体八角星坠，挂在枝头替你许愿',
  },
  {
    key: 'bell',
    name: '黄铜圣诞铃',
    en: 'Jingle Bell',
    desc: '轻晃便响起清脆冬夜铃音',
  },
  {
    key: 'snowflake',
    name: '冰晶雪花',
    en: 'Ice Crystal',
    desc: '剔透棱面雪花，泛起微冷星辉',
  },
  {
    key: 'lantern',
    name: '暖光灯笼',
    en: 'Glow Lantern',
    desc: '内藏微光烛火，照亮整片枝桠',
  },
  {
    key: 'letter',
    name: '火漆信封',
    en: 'Wax Letter',
    desc: '系着金丝带的冬夜明信片',
  },
];

export interface GiftItemSpec {
  key: GiftItemType;
  name: string;
  en: string;
  vibe: string;
}

export const GIFT_ITEMS: GiftItemSpec[] = [
  {
    key: 'mulled-wine',
    name: '肉桂热红酒',
    en: 'Mulled Wine',
    vibe: '微醺暖意，驱散整晚风雪',
  },
  {
    key: 'scarf',
    name: '羊绒手织围巾',
    en: 'Cashmere Scarf',
    vibe: '软糯温暖，陪你过完这个冬天',
  },
  {
    key: 'vinyl',
    name: '冬夜爵士黑胶',
    en: 'Winter Vinyl',
    vibe: '壁炉噼啪声里的老派浪漫',
  },
  {
    key: 'candle',
    name: '雪松香薰蜡烛',
    en: 'Cedar Candle',
    vibe: '松针与冷杉木的静谧气息',
  },
  {
    key: 'polaroid',
    name: '限定拍立得',
    en: 'Instant Polaroid',
    vibe: '定格此刻漫天星光与笑脸',
  },
  {
    key: 'gingerbread',
    name: '姜饼屋礼盒',
    en: 'Gingerbread House',
    vibe: '藏着糖霜与童话的甜蜜祝福',
  },
  {
    key: 'star-jar',
    name: '一整瓶星光',
    en: 'Jar of Starlight',
    vibe: '把今年所有的好运都装进去',
  },
  {
    key: 'snowglobe',
    name: '水晶雪球',
    en: 'Glass Snowglobe',
    vibe: '摇一摇就下起永不融化的雪',
  },
];

export const WISH_TAGS = [
  '平安喜乐',
  '冬日顺遂',
  '好运连连',
  '闪闪发光',
  '暴富自由',
  '温暖相逢',
  'Merry Christmas',
  'Happy 2027',
];

export interface ThemeSpec {
  key: SceneTheme;
  name: string;
  en: string;
  swatch: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  auroraA: string;
  auroraB: string;
  fogColor: string;
  lightPrimary: string;
  lightSecondary: string;
  lightAccent: string;
  ribbonColor: string;
  snowTint: string;
  ambientLight: string;
  groundGlow: string;
  bloomStrength: number;
}

export const SCENE_THEMES: Record<SceneTheme, ThemeSpec> = {
  candlelit: {
    key: 'candlelit',
    name: '暖冬烛夜',
    en: 'Candlelit Gold',
    swatch: 'linear-gradient(135deg, #f3c46b, #8f2336)',
    skyTop: '#030816',
    skyMid: '#0a162e',
    skyHorizon: '#182742',
    auroraA: '#22b58f',
    auroraB: '#6a5acd',
    fogColor: '#0c172b',
    lightPrimary: '#ffcf75',
    lightSecondary: '#ff9642',
    lightAccent: '#fff3d1',
    ribbonColor: '#e4be70',
    snowTint: '#edf4ff',
    ambientLight: '#6882b0',
    groundGlow: '#ffba52',
    bloomStrength: 0.72,
  },
  aurora: {
    key: 'aurora',
    name: '极光冰境',
    en: 'Aurora Frost',
    swatch: 'linear-gradient(135deg, #52f2c8, #3d7cf0)',
    skyTop: '#020b14',
    skyMid: '#071f2e',
    skyHorizon: '#12384a',
    auroraA: '#3cf7c2',
    auroraB: '#5ca9ff',
    fogColor: '#092233',
    lightPrimary: '#94f7ff',
    lightSecondary: '#65b8ff',
    lightAccent: '#e8fffb',
    ribbonColor: '#c9e8ff',
    snowTint: '#dff7ff',
    ambientLight: '#6ca8cc',
    groundGlow: '#61e6e8',
    bloomStrength: 0.82,
  },
  crimson: {
    key: 'crimson',
    name: '绯红平安夜',
    en: 'Crimson Noel',
    swatch: 'linear-gradient(135deg, #e03c58, #f2b75c)',
    skyTop: '#12040a',
    skyMid: '#240b15',
    skyHorizon: '#3d1522',
    auroraA: '#e0536d',
    auroraB: '#e6a24c',
    fogColor: '#1f0b14',
    lightPrimary: '#ffb35c',
    lightSecondary: '#ff526c',
    lightAccent: '#ffe8bd',
    ribbonColor: '#f0b865',
    snowTint: '#fff0eb',
    ambientLight: '#9e6272',
    groundGlow: '#ff7d52',
    bloomStrength: 0.76,
  },
  rose: {
    key: 'rose',
    name: '梦境粉雪',
    en: 'Rose Champagne',
    swatch: 'linear-gradient(135deg, #f5b5c8, #f7dfb5)',
    skyTop: '#0e081a',
    skyMid: '#211433',
    skyHorizon: '#3c2448',
    auroraA: '#f29eb8',
    auroraB: '#a68cff',
    fogColor: '#1e1230',
    lightPrimary: '#ffd6df',
    lightSecondary: '#f5b878',
    lightAccent: '#fff5f8',
    ribbonColor: '#f2c4cf',
    snowTint: '#fff2f7',
    ambientLight: '#a686b8',
    groundGlow: '#f7adc4',
    bloomStrength: 0.78,
  },
};

export const SCENE_THEME_LIST: ThemeSpec[] = Object.values(SCENE_THEMES);

export function getOrnamentSpec(key?: OrnamentStyle): OrnamentStyleSpec {
  return ORNAMENT_STYLES.find((s) => s.key === key) ?? ORNAMENT_STYLES[0];
}

export function getGiftItemSpec(key?: GiftItemType): GiftItemSpec {
  return GIFT_ITEMS.find((s) => s.key === key) ?? GIFT_ITEMS[0];
}
