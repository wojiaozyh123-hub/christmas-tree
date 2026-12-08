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
    /* COMPLETELY BOXLESS NIGHT-MIST READING VEIL — Poem floats right beside the zoomed 3D gift! */
    <div className="mist-overlay-clickzone" onClick={onClose} role="dialog" aria-modal="true">
      <button
        type="button"
        className="floating-exit-glyph"
        onClick={onClose}
        aria-label="关闭"
      >
        <X size={18} strokeWidth={1.2} />
      </button>

      <article className="mist-reading-column" onClick={(e) => e.stopPropagation()}>
        <div className="mist-reading-emblem">
          {gift.placement === 'ornament' ? (
            <OrnamentArtwork
              style={gift.ornamentStyle ?? 'bauble'}
              colorKey={gift.colorKey}
              size={64}
            />
          ) : (
            <GiftItemArtwork
              item={gift.giftItem ?? 'mulled-wine'}
              colorKey={gift.colorKey}
              size={70}
            />
          )}
        </div>

        <p className="mist-kicker">
          {kindLabel} · {dateText}
        </p>
        <h2 className="mist-reading-title">{gift.title}</h2>

        <span className="mist-short-rule" />

        {isLocked ? (
          <div className="mist-locked-block">
            <div className="wax-emblem left">
              <Lock size={15} strokeWidth={1.3} />
            </div>
            <p className="locked-line">火漆封存 · {xmas.label}</p>
            <form className="unlock-inline-form left" onSubmit={handlePassSubmit}>
              <input
                type="password"
                className="mist-signature-input left"
                placeholder="主人暗号（2026）"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  setPassError(false);
                }}
              />
              <button type="submit" className="folio-text-action emphasis">
                <Unlock size={13} strokeWidth={1.3} />
                <span>启封</span>
              </button>
            </form>
            {passError && <p className="folio-error">暗号有误</p>}
          </div>
        ) : (
          <>
            <p className="mist-reading-prose">{gift.message}</p>
            {gift.placement === 'box' && (
              <p className="mist-keepsake-caption">
                盒内藏礼 · {getGiftItemSpec(gift.giftItem).name} —{' '}
                {getGiftItemSpec(gift.giftItem).vibe}
              </p>
            )}
            <div className="mist-reading-signoff">
              <span className="mist-sender-name">—— {gift.sender}</span>
              {gift.wishTag && <em className="mist-crimson-seal">{gift.wishTag}</em>}
            </div>
          </>
        )}

        <div className="mist-reading-actions">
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
