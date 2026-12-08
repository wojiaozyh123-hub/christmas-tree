export const SITE_CONFIG = {
  ownerName: 'Yuanhe',
  treeTitle: '冬夜星愿圣诞树',
  englishEyebrow: 'NOEL ATELIER · WINTER 2026',
  welcomeTagline: '在漫天落雪的冬夜，挂上一颗发光的挂饰，或在树下留一份写满心意的圣诞礼物。',
  githubOwner: 'wojiaozyh123-hub',
  githubRepo: 'christmas-tree',
  giftLabel: 'tree-gift',
  // Christmas Day 2026 (local time)
  christmasDateIso: '2026-12-25T00:00:00',
  // Owner secret code to preview Christmas-locked gifts early (also ?owner=1)
  ownerUnlockCode: '2026',
  // Maximum gifts rendered smoothly at 60fps
  maxVisibleGifts: 90,
} as const;

export function getPublicSiteUrl(): string {
  if (typeof window !== 'undefined' && window.location.origin !== 'null') {
    return `${window.location.origin}${window.location.pathname}`;
  }
  return `https://${SITE_CONFIG.githubOwner}.github.io/${SITE_CONFIG.githubRepo}/`;
}
