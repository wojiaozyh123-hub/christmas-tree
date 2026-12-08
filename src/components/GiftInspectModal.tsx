import React, { useState } from 'react';
import { Check, ExternalLink, Link2, Lock, Send, Sparkles, Unlock, X } from 'lucide-react';
import { SITE_CONFIG } from '../config';
import { getGiftItemSpec, getOrnamentSpec } from '../data/catalog';
import {
  buildDirectGiftLink,
  buildGiftParcelUrl,
  buildGitHubPublishUrl,
} from '../services/githubStorage';
import type { TreeGift } from '../types';
import { GiftItemArtwork, OrnamentArtwork } from './GiftArtwork';

interface GiftInspectModalProps {
  gift: TreeGift | null;
  sparkled: boolean;
  ownerUnlocked: boolean;
  onUnlockOwner: () => void;
  onToggleSparkle: (gift: TreeGift) => void;
  onClose: () => void;
}

function getChristmasRemaining(): { unlocked: boolean; label: string } {
  const target = new Date(SITE_CONFIG.christmasDateIso).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return { unlocked: true, label: '圣诞夜已至' };
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  return { unlocked: false, label: `距圣诞夜解封尚余 ${days} 日 ${hours} 时` };
}

/** Delicate hand-engraved botanical pine & celestial arch crowning the opened winter letter */
const LetterBotanicalArch: React.FC = () => (
  <svg className="letter-arch-svg" viewBox="0 0 320 44" fill="none" aria-hidden="true">
    <path
      d="M16 36C68 12 118 6 160 6C202 6 252 12 304 36"
      stroke="rgba(226, 238, 255, 0.2)"
      strokeWidth="0.8"
    />
    {/* Fine left & right pine needle strokes along arch */}
    <g stroke="rgba(226, 238, 255, 0.34)" strokeWidth="0.75" strokeLinecap="round">
      <path d="M52 24L44 17M64 20L58 13M78 16L74 9M58 24L52 31M72 19L68 26" />
      <path d="M268 24L276 17M256 20L262 13M242 16L246 9M262 24L268 31M248 19L252 26" />
    </g>
    {/* Polar 4-point star at crown of arch */}
    <path
      d="M160 1L161.4 4.6L165 6L161.4 7.4L160 11L158.6 7.4L155 6L158.6 4.6L160 1Z"
      fill="rgba(240, 246, 255, 0.72)"
    />
    <circle cx="132" cy="8.5" r="1" fill="rgba(226, 238, 255, 0.45)" />
    <circle cx="188" cy="8.5" r="1" fill="rgba(226, 238, 255, 0.45)" />
  </svg>
);

export const GiftInspectModal: React.FC<GiftInspectModalProps> = ({
  gift,
  sparkled,
  ownerUnlocked,
  onUnlockOwner,
  onToggleSparkle,
  onClose,
}) => {
  const [passcode, setPasscode] = useState('');
  const [passError, setPassError] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!gift) return null;

  const xmas = getChristmasRemaining();
  const isLocked = Boolean(gift.unlockAtChristmas) && !xmas.unlocked && !ownerUnlocked;

  const kindLabel =
    gift.placement === 'ornament'
      ? getOrnamentSpec(gift.ornamentStyle).name
      : getGiftItemSpec(gift.giftItem).name;

  const dateText = (() => {
    try {
      const d = new Date(gift.createdAt);
      return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
        d.getDate()
      ).padStart(2, '0')}`;
    } catch {
      return '2026.12';
    }
  })();

  const handlePassSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcode.trim() === SITE_CONFIG.ownerUnlockCode) {
      setPassError(false);
      setPasscode('');
      onUnlockOwner();
    } else {
      setPassError(true);
    }
  };

  const handleCopyLink = async () => {
    const url =
      gift.source === 'local' || gift.source === 'shared'
        ? buildGiftParcelUrl(gift)
        : buildDirectGiftLink(gift.id);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('复制链接分享这份礼物：', url);
    }
  };

  const displayReactions = (gift.reactions ?? 1) + (sparkled ? 1 : 0);

  return (
    <div className="letter-stage-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <article className="folio-card letter-folio" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="folio-close-icon abs" onClick={onClose} aria-label="关闭">
          <X size={15} strokeWidth={1.2} />
        </button>

        <LetterBotanicalArch />

        <div className="letter-medallion">
          {gift.placement === 'ornament' ? (
            <OrnamentArtwork
              style={gift.ornamentStyle ?? 'bauble'}
              colorKey={gift.colorKey}
              size={66}
            />
          ) : (
            <GiftItemArtwork
              item={gift.giftItem ?? 'mulled-wine'}
              colorKey={gift.colorKey}
              size={72}
            />
          )}
        </div>

        <p className="folio-latin center">{kindLabel}</p>
        <h2 className="letter-title">{gift.title}</h2>
        <p className="letter-colophon">
          {gift.sender} <span>·</span> {dateText}
        </p>

        <div className="folio-hairline-divider" />

        {isLocked ? (
          <div className="letter-locked">
            <div className="wax-emblem">
              <Lock size={15} strokeWidth={1.3} />
            </div>
            <p className="locked-line">火漆封存 · {xmas.label}</p>
            <form className="unlock-inline-form" onSubmit={handlePassSubmit}>
              <input
                type="password"
                className="folio-ink-input center"
                placeholder="主人暗号（2026）"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setPassError(false);
                }}
              />
              <button type="submit" className="folio-text-action">
                <Unlock size={13} strokeWidth={1.3} />
                <span>启封</span>
              </button>
            </form>
            {passError && <p className="folio-error center">暗号有误</p>}
          </div>
        ) : (
          <div className="letter-prose-wrap">
            <p className="letter-prose">{gift.message}</p>
            {gift.placement === 'box' && (
              <p className="letter-keepsake-note">
                藏礼 · {getGiftItemSpec(gift.giftItem).name} —{' '}
                {getGiftItemSpec(gift.giftItem).vibe}
              </p>
            )}
            {gift.wishTag && (
              <div className="letter-wax-stamp" aria-label={gift.wishTag}>
                <span>{gift.wishTag}</span>
              </div>
            )}
          </div>
        )}

        <div className="folio-hairline-divider" />

        <div className="folio-action-strip">
          <button
            type="button"
            className={`folio-text-action ${sparkled ? 'active' : ''}`}
            onClick={() => onToggleSparkle(gift)}
          >
            <Sparkles size={13} strokeWidth={1.3} />
            <span>星火 {displayReactions}</span>
          </button>

          <span className="strip-sep" />

          <button type="button" className="folio-text-action" onClick={handleCopyLink}>
            {copied ? <Check size={13} strokeWidth={1.3} /> : <Link2 size={13} strokeWidth={1.3} />}
            <span>{copied ? '已复制' : '递送'}</span>
          </button>

          {(gift.source === 'local' || gift.source === 'shared') && (
            <>
              <span className="strip-sep" />
              <a
                className="folio-text-action emphasis"
                href={buildGitHubPublishUrl(gift)}
                target="_blank"
                rel="noreferrer"
              >
                <Send size={13} strokeWidth={1.3} />
                <span>公开上树</span>
              </a>
            </>
          )}

          {gift.source === 'github' && gift.issueUrl && (
            <>
              <span className="strip-sep" />
              <a
                className="folio-text-action"
                href={gift.issueUrl}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={13} strokeWidth={1.3} />
                <span>原信</span>
              </a>
            </>
          )}
        </div>
      </article>
    </div>
  );
};
