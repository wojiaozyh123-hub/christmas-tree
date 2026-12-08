export type GiftPlacement = 'ornament' | 'box';

export type OrnamentStyle =
  | 'bauble'
  | 'star'
  | 'bell'
  | 'snowflake'
  | 'lantern'
  | 'letter';

export type GiftItemType =
  | 'mulled-wine'
  | 'scarf'
  | 'vinyl'
  | 'candle'
  | 'polaroid'
  | 'gingerbread'
  | 'star-jar'
  | 'snowglobe';

export type PaletteKey =
  | 'ruby'
  | 'champagne'
  | 'emerald'
  | 'sapphire'
  | 'pearl'
  | 'rose'
  | 'copper'
  | 'violet';

export type SceneTheme = 'candlelit' | 'aurora' | 'crimson' | 'rose';

export interface OrnamentPosition {
  /** Normalized height along the foliage: 0.14 (bottom boughs) to 0.87 (near top) */
  heightRatio: number;
  /** Azimuth angle in radians (0 .. 2*PI) */
  angle: number;
}

export interface BoxPosition {
  /** Radial distance from trunk center on the snowy island (1.45 .. 2.85) */
  radius: number;
  /** Azimuth angle in radians (0 .. 2*PI) */
  angle: number;
  /** Box visual size preset */
  scale: number;
  /** Box yaw rotation */
  rotationY: number;
}

export interface TreeGift {
  id: string;
  placement: GiftPlacement;
  ornamentStyle?: OrnamentStyle;
  giftItem?: GiftItemType;
  colorKey: PaletteKey;
  ribbonColorKey?: PaletteKey;
  sender: string;
  title: string;
  message: string;
  wishTag?: string;
  createdAt: string;
  unlockAtChristmas?: boolean;
  ornamentPos?: OrnamentPosition;
  boxPos?: BoxPosition;
  source: 'github' | 'seed' | 'local' | 'shared';
  issueNumber?: number;
  issueUrl?: string;
  reactions?: number;
}

export interface GiftDraftInput {
  placement: GiftPlacement;
  ornamentStyle: OrnamentStyle;
  giftItem: GiftItemType;
  colorKey: PaletteKey;
  ribbonColorKey: PaletteKey;
  sender: string;
  title: string;
  message: string;
  wishTag: string;
  unlockAtChristmas: boolean;
  customOrnamentPos?: OrnamentPosition;
  customBoxPos?: BoxPosition;
}

export interface LivePlacementPreview {
  placement: GiftPlacement;
  ornamentStyle: OrnamentStyle;
  giftItem: GiftItemType;
  colorKey: PaletteKey;
  ribbonColorKey: PaletteKey;
  ornamentPos: OrnamentPosition;
  boxPos: BoxPosition;
}

export interface HoveredGiftInfo {
  gift: TreeGift;
  screenX: number;
  screenY: number;
}

export interface ProjectedGiftTag {
  gift: TreeGift;
  x: number;
  y: number;
  opacity: number;
  isFront: boolean;
}
