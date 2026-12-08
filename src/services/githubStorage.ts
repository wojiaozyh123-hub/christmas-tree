import { getPublicSiteUrl, SITE_CONFIG } from '../config';
import { getGiftItemSpec, getOrnamentSpec, PALETTES } from '../data/catalog';
import { SEED_GIFTS } from '../data/seedGifts';
import type {
  BoxPosition,
  GiftDraftInput,
  GiftItemType,
  OrnamentPosition,
  OrnamentStyle,
  PaletteKey,
  TreeGift,
} from '../types';

const LOCAL_GIFTS_KEY = 'noel_atelier_local_gifts_v1';
const LOCAL_LIKES_KEY = 'noel_atelier_likes_v1';
const PAYLOAD_START = '<!-- CHRISTMAS_GIFT_JSON:';
const PAYLOAD_END = ':CHRISTMAS_GIFT_JSON -->';

const VALID_PALETTES = new Set<string>(Object.keys(PALETTES));
const VALID_ORNAMENTS = new Set<string>([
  'bauble',
  'star',
  'bell',
  'snowflake',
  'lantern',
  'letter',
]);
const VALID_ITEMS = new Set<string>([
  'mulled-wine',
  'scarf',
  'vinyl',
  'candle',
  'polaroid',
  'gingerbread',
  'star-jar',
  'snowglobe',
]);

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function sanitizeText(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}

/** Deterministic golden-angle slot finder so new ornaments never collide */
export function computeAutoOrnamentPosition(existing: TreeGift[]): OrnamentPosition {
  const occupied = existing
    .filter((g) => g.placement === 'ornament' && g.ornamentPos)
    .map((g) => g.ornamentPos!);

  let best: OrnamentPosition = { heightRatio: 0.45, angle: 0.8 };
  let bestMinDist = -1;

  for (let i = 0; i < 42; i++) {
    const idx = occupied.length + i + 3;
    const candidate: OrnamentPosition = {
      heightRatio: 0.16 + (((idx * 0.6180339887) % 1) * 0.68),
      angle: (idx * 2.3999632) % (Math.PI * 2),
    };
    let minDist = 999;
    for (const o of occupied) {
      const dh = (o.heightRatio - candidate.heightRatio) * 3.4;
      let da = Math.abs(o.angle - candidate.angle);
      if (da > Math.PI) da = Math.PI * 2 - da;
      const dist = Math.hypot(dh, da * (1.2 - candidate.heightRatio * 0.65));
      if (dist < minDist) minDist = dist;
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = candidate;
    }
  }
  return best;
}

/** Deterministic circular clearing slot finder so under-tree boxes look curated and non-overlapping */
export function computeAutoBoxPosition(existing: TreeGift[]): BoxPosition {
  const occupied = existing
    .filter((g) => g.placement === 'box' && g.boxPos)
    .map((g) => g.boxPos!);

  let best: BoxPosition = {
    radius: 1.85,
    angle: 1.1,
    scale: 0.96,
    rotationY: 0.4,
  };
  let bestMinDist = -1;

  for (let i = 0; i < 48; i++) {
    const idx = occupied.length + i + 1;
    const ring = idx % 3;
    const radius = 1.55 + ring * 0.42 + ((idx * 17) % 10) * 0.015;
    const angle = (idx * 2.3999632 + 0.4) % (Math.PI * 2);
    const cx = Math.cos(angle) * radius;
    const cz = Math.sin(angle) * radius;
    let minDist = 999;
    for (const b of occupied) {
      const bx = Math.cos(b.angle) * b.radius;
      const bz = Math.sin(b.angle) * b.radius;
      const d = Math.hypot(cx - bx, cz - bz);
      if (d < minDist) minDist = d;
    }
    if (minDist > bestMinDist) {
      bestMinDist = minDist;
      best = {
        radius: Number(radius.toFixed(2)),
        angle: Number(angle.toFixed(3)),
        scale: Number((0.88 + ((idx * 13) % 5) * 0.055).toFixed(2)),
        rotationY: Number(((idx * 1.1) % (Math.PI * 2)).toFixed(2)),
      };
    }
  }
  return best;
}

export function createGiftFromDraft(draft: GiftDraftInput, existing: TreeGift[]): TreeGift {
  const id = `gift-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const ornamentPos =
    draft.placement === 'ornament'
      ? draft.customOrnamentPos ?? computeAutoOrnamentPosition(existing)
      : undefined;
  const boxPos =
    draft.placement === 'box'
      ? draft.customBoxPos ?? computeAutoBoxPosition(existing)
      : undefined;

  return {
    id,
    placement: draft.placement,
    ornamentStyle: draft.placement === 'ornament' ? draft.ornamentStyle : undefined,
    giftItem: draft.placement === 'box' ? draft.giftItem : undefined,
    colorKey: draft.colorKey,
    ribbonColorKey: draft.placement === 'box' ? draft.ribbonColorKey : undefined,
    sender: sanitizeText(draft.sender, 32, '匿名冬夜来客'),
    title: sanitizeText(
      draft.title,
      48,
      draft.placement === 'ornament'
        ? getOrnamentSpec(draft.ornamentStyle).name
        : getGiftItemSpec(draft.giftItem).name
    ),
    message: sanitizeText(draft.message, 500, '祝你圣诞快乐，冬日顺遂！'),
    wishTag: sanitizeText(draft.wishTag, 24, '平安喜乐'),
    createdAt: new Date().toISOString(),
    unlockAtChristmas: Boolean(draft.unlockAtChristmas),
    ornamentPos,
    boxPos,
    source: 'local',
    reactions: 1,
  };
}

function normalizeParsedGift(
  raw: Record<string, unknown>,
  source: TreeGift['source'],
  meta?: { issueNumber?: number; issueUrl?: string; createdAt?: string; reactions?: number }
): TreeGift | null {
  const placement = raw.placement === 'box' ? 'box' : 'ornament';
  const id = sanitizeText(raw.id, 64, meta?.issueNumber ? `gh-${meta.issueNumber}` : '');
  if (!id) return null;

  const colorKey = (
    typeof raw.colorKey === 'string' && VALID_PALETTES.has(raw.colorKey)
      ? raw.colorKey
      : 'champagne'
  ) as PaletteKey;

  const ribbonColorKey = (
    typeof raw.ribbonColorKey === 'string' && VALID_PALETTES.has(raw.ribbonColorKey)
      ? raw.ribbonColorKey
      : 'champagne'
  ) as PaletteKey;

  const ornamentStyle = (
    typeof raw.ornamentStyle === 'string' && VALID_ORNAMENTS.has(raw.ornamentStyle)
      ? raw.ornamentStyle
      : 'bauble'
  ) as OrnamentStyle;

  const giftItem = (
    typeof raw.giftItem === 'string' && VALID_ITEMS.has(raw.giftItem)
      ? raw.giftItem
      : 'mulled-wine'
  ) as GiftItemType;

  let ornamentPos: OrnamentPosition | undefined;
  if (placement === 'ornament' && raw.ornamentPos && typeof raw.ornamentPos === 'object') {
    const p = raw.ornamentPos as Record<string, unknown>;
    if (typeof p.heightRatio === 'number' && typeof p.angle === 'number') {
      ornamentPos = {
        heightRatio: clamp(p.heightRatio, 0.12, 0.88),
        angle: ((p.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
      };
    }
  }

  let boxPos: BoxPosition | undefined;
  if (placement === 'box' && raw.boxPos && typeof raw.boxPos === 'object') {
    const b = raw.boxPos as Record<string, unknown>;
    if (typeof b.radius === 'number' && typeof b.angle === 'number') {
      boxPos = {
        radius: clamp(b.radius, 1.35, 3.1),
        angle: ((b.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
        scale: typeof b.scale === 'number' ? clamp(b.scale, 0.78, 1.2) : 0.96,
        rotationY: typeof b.rotationY === 'number' ? b.rotationY : 0,
      };
    }
  }

  return {
    id,
    placement,
    ornamentStyle: placement === 'ornament' ? ornamentStyle : undefined,
    giftItem: placement === 'box' ? giftItem : undefined,
    colorKey,
    ribbonColorKey: placement === 'box' ? ribbonColorKey : undefined,
    sender: sanitizeText(raw.sender, 32, '冬夜来客'),
    title: sanitizeText(raw.title, 48, '一份冬日心意'),
    message: sanitizeText(raw.message, 500, '愿这个冬天温暖常伴。'),
    wishTag: sanitizeText(raw.wishTag, 24, '平安喜乐'),
    createdAt:
      sanitizeText(raw.createdAt, 40) || meta?.createdAt || new Date().toISOString(),
    unlockAtChristmas: Boolean(raw.unlockAtChristmas),
    ornamentPos,
    boxPos,
    source,
    issueNumber: meta?.issueNumber,
    issueUrl: meta?.issueUrl,
    reactions: meta?.reactions ?? (typeof raw.reactions === 'number' ? raw.reactions : 1),
  };
}

interface GitHubIssueApiItem {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  created_at: string;
  pull_request?: unknown;
  reactions?: { total_count?: number };
  user?: { login?: string };
}

export function parseGiftFromIssueBody(issue: GitHubIssueApiItem): TreeGift | null {
  if (!issue.body || issue.pull_request) return null;
  const start = issue.body.indexOf(PAYLOAD_START);
  const end = issue.body.indexOf(PAYLOAD_END);

  if (start !== -1 && end !== -1 && end > start) {
    const jsonStr = issue.body.slice(start + PAYLOAD_START.length, end).trim();
    try {
      const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
      return normalizeParsedGift(parsed, 'github', {
        issueNumber: issue.number,
        issueUrl: issue.html_url,
        createdAt: issue.created_at,
        reactions: (issue.reactions?.total_count ?? 0) + 1,
      });
    } catch {
      return null;
    }
  }

  // Also gracefully support human-written GitHub issues labeled tree-gift!
  const cleanBody = issue.body.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!cleanBody) return null;
  return {
    id: `gh-issue-${issue.number}`,
    placement: issue.number % 2 === 0 ? 'ornament' : 'box',
    ornamentStyle: 'letter',
    giftItem: 'star-jar',
    colorKey: 'champagne',
    ribbonColorKey: 'ruby',
    sender: issue.user?.login || 'GitHub 来客',
    title: sanitizeText(issue.title.replace(/^\[.*?\]\s*/, ''), 48, '来自 GitHub 的圣诞祝福'),
    message: sanitizeText(cleanBody, 500),
    wishTag: 'Merry Christmas',
    createdAt: issue.created_at,
    unlockAtChristmas: false,
    source: 'github',
    issueNumber: issue.number,
    issueUrl: issue.html_url,
    reactions: (issue.reactions?.total_count ?? 0) + 1,
  };
}

/** Build a 1-click pre-filled GitHub Issue URL to permanently publish a gift to the public tree */
export function buildGitHubPublishUrl(gift: TreeGift): string {
  const payload = {
    id: gift.id,
    placement: gift.placement,
    ornamentStyle: gift.ornamentStyle,
    giftItem: gift.giftItem,
    colorKey: gift.colorKey,
    ribbonColorKey: gift.ribbonColorKey,
    sender: gift.sender,
    title: gift.title,
    message: gift.message,
    wishTag: gift.wishTag,
    createdAt: gift.createdAt,
    unlockAtChristmas: Boolean(gift.unlockAtChristmas),
    ornamentPos: gift.ornamentPos,
    boxPos: gift.boxPos,
  };

  const kindLabel =
    gift.placement === 'ornament'
      ? `树上挂饰 · ${getOrnamentSpec(gift.ornamentStyle).name}`
      : `树下礼盒 · ${getGiftItemSpec(gift.giftItem).name}`;

  const issueTitle = `[圣诞礼物] ${gift.sender}：${gift.title}`;
  const issueBody = [
    `### 🎄 给 ${SITE_CONFIG.ownerName} 的圣诞礼物`,
    '',
    `- **来自**：${gift.sender}`,
    `- **类型**：${kindLabel}`,
    `- **祝福标签**：${gift.wishTag || '平安喜乐'}`,
    `- **拆封方式**：${gift.unlockAtChristmas ? '圣诞夜 (12月25日) 解锁 🔒' : '立即拆封 ✨'}`,
    '',
    '#### 💌 暖心留言',
    `> ${gift.message.replace(/\n/g, '\n> ')}`,
    '',
    '---',
    '_直接点击下方绿色按钮 **Submit new issue / Create**，你的礼物就会立刻永久出现在公开圣诞树上！（请勿修改下方自动生成的定位数据）_',
    '',
    `${PAYLOAD_START}${JSON.stringify(payload)}${PAYLOAD_END}`,
  ].join('\n');

  const params = new URLSearchParams({
    template: 'christmas-gift.md',
    title: issueTitle,
    body: issueBody,
    labels: SITE_CONFIG.giftLabel,
  });

  return `https://github.com/${SITE_CONFIG.githubOwner}/${SITE_CONFIG.githubRepo}/issues/new?${params.toString()}`;
}

/** UTF-8 safe Base64URL encoding for zero-account shareable gift links (?parcel=...) */
function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function buildGiftParcelUrl(gift: TreeGift): string {
  const compact = {
    id: gift.id,
    placement: gift.placement,
    ornamentStyle: gift.ornamentStyle,
    giftItem: gift.giftItem,
    colorKey: gift.colorKey,
    ribbonColorKey: gift.ribbonColorKey,
    sender: gift.sender,
    title: gift.title,
    message: gift.message,
    wishTag: gift.wishTag,
    createdAt: gift.createdAt,
    unlockAtChristmas: Boolean(gift.unlockAtChristmas),
    ornamentPos: gift.ornamentPos,
    boxPos: gift.boxPos,
  };
  const encoded = utf8ToBase64Url(JSON.stringify(compact));
  const url = new URL(getPublicSiteUrl());
  url.searchParams.set('parcel', encoded);
  return url.toString();
}

export function buildDirectGiftLink(giftId: string): string {
  const url = new URL(getPublicSiteUrl());
  url.searchParams.set('gift', giftId);
  return url.toString();
}

export function readGiftParcelFromLocation(): TreeGift | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const parcel = params.get('parcel');
  if (!parcel) return null;
  try {
    const json = base64UrlToUtf8(parcel);
    const parsed = JSON.parse(json) as Record<string, unknown>;
    return normalizeParsedGift(parsed, 'shared');
  } catch {
    return null;
  }
}

export function loadLocalGifts(): TreeGift[] {
  try {
    const raw = localStorage.getItem(LOCAL_GIFTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as Record<string, unknown>[];
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => normalizeParsedGift(item, item.source === 'shared' ? 'shared' : 'local'))
      .filter((g): g is TreeGift => g !== null);
  } catch {
    return [];
  }
}

export function saveLocalGift(gift: TreeGift): void {
  const existing = loadLocalGifts().filter((g) => g.id !== gift.id);
  existing.unshift(gift);
  try {
    localStorage.setItem(LOCAL_GIFTS_KEY, JSON.stringify(existing.slice(0, 40)));
  } catch {
    // ignore quota error
  }
}

export function removeLocalGift(id: string): void {
  const remaining = loadLocalGifts().filter((g) => g.id !== id);
  try {
    localStorage.setItem(LOCAL_GIFTS_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
}

export function getSparkledIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LOCAL_LIKES_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

export function toggleSparkleId(id: string): boolean {
  const set = getSparkledIds();
  let added = false;
  if (set.has(id)) {
    set.delete(id);
  } else {
    set.add(id);
    added = true;
  }
  try {
    localStorage.setItem(LOCAL_LIKES_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
  return added;
}

/** Fetch public gifts from bundled gifts.json + live GitHub Issues API, merged seamlessly */
export async function fetchAllPublicGifts(): Promise<{
  gifts: TreeGift[];
  githubCount: number;
  syncedLive: boolean;
}> {
  const byId = new Map<string, TreeGift>();

  // 1. Starter seed gifts so the tree always feels radiant and alive
  SEED_GIFTS.forEach((g) => byId.set(g.id, { ...g }));

  // 2. Bundled static snapshot updated by GitHub Actions (instant, zero rate limit)
  try {
    const snapRes = await fetch('./gifts.json', { cache: 'no-cache' });
    if (snapRes.ok) {
      const snapData = (await snapRes.json()) as Record<string, unknown>[];
      if (Array.isArray(snapData)) {
        snapData.forEach((raw) => {
          const g = normalizeParsedGift(raw, 'github', {
            issueNumber: typeof raw.issueNumber === 'number' ? raw.issueNumber : undefined,
            issueUrl: typeof raw.issueUrl === 'string' ? raw.issueUrl : undefined,
            reactions: typeof raw.reactions === 'number' ? raw.reactions : undefined,
          });
          if (g) byId.set(g.id, g);
        });
      }
    }
  } catch {
    // gifts.json optional during local dev
  }

  // 3. Live GitHub Issues API fetch (picks up brand-new gifts seconds after submission!)
  let syncedLive = false;
  let githubCount = 0;
  try {
    const apiUrl = `https://api.github.com/repos/${SITE_CONFIG.githubOwner}/${SITE_CONFIG.githubRepo}/issues?state=open&per_page=100`;
    const res = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (res.ok) {
      const issues = (await res.json()) as GitHubIssueApiItem[];
      syncedLive = true;
      for (const issue of issues) {
        const parsed = parseGiftFromIssueBody(issue);
        if (parsed) {
          byId.set(parsed.id, parsed);
          githubCount++;
        }
      }
    }
  } catch {
    // Gracefully fall back to snapshot + seed if offline or rate-limited
  }

  // 4. Local visitor drafts (only keep if not already synced to GitHub!)
  const localGifts = loadLocalGifts();
  for (const lg of localGifts) {
    if (!byId.has(lg.id)) {
      byId.set(lg.id, lg);
    } else if (byId.get(lg.id)?.source === 'github') {
      // Already confirmed live on GitHub — prune local staging duplicate
      removeLocalGift(lg.id);
    }
  }

  // 5. Ensure every gift has a non-overlapping valid position
  const result = Array.from(byId.values());
  for (let i = 0; i < result.length; i++) {
    const g = result[i];
    if (g.placement === 'ornament' && !g.ornamentPos) {
      g.ornamentPos = computeAutoOrnamentPosition(result.slice(0, i));
    }
    if (g.placement === 'box' && !g.boxPos) {
      g.boxPos = computeAutoBoxPosition(result.slice(0, i));
    }
  }

  return {
    gifts: result.slice(0, SITE_CONFIG.maxVisibleGifts),
    githubCount: result.filter((g) => g.source === 'github').length || githubCount,
    syncedLive,
  };
}
