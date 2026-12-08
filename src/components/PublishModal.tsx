import React, { useState } from 'react';
import { ArrowRight, Camera, Check, ExternalLink, Link2, RefreshCw, X } from 'lucide-react';
import { SITE_CONFIG } from '../config';
import { buildGiftParcelUrl, buildGitHubPublishUrl } from '../services/githubStorage';
import type { TreeGift } from '../types';
import { GiftItemArtwork, OrnamentArtwork } from './GiftArtwork';

interface PublishModalProps {
  gift: TreeGift | null;
  onRefreshPublic: () => void;
  onOpenPolaroid: (caption: string) => void;
  onClose: () => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
  gift,
  onRefreshPublic,
  onOpenPolaroid,
  onClose,
}) => {
  const [copiedParcel, setCopiedParcel] = useState(false);
  const [openedGithub, setOpenedGithub] = useState(false);

  if (!gift) return null;

  const githubUrl = buildGitHubPublishUrl(gift);
  const parcelUrl = buildGiftParcelUrl(gift);

  const handleCopyParcel = async () => {
    try {
      await navigator.clipboard.writeText(parcelUrl);
      setCopiedParcel(true);
      setTimeout(() => setCopiedParcel(false), 2600);
    } catch {
      window.prompt('复制这份专属礼物链接：', parcelUrl);
    }
  };

  return (
    /* BOXLESS NIGHT-MIST VEIL BESIDE THE NEWLY PLACED 3D GIFT */
    <div className="mist-overlay-clickzone" onClick={onClose} role="dialog" aria-modal="true">
      <button type="button" className="floating-exit-glyph" onClick={onClose} aria-label="关闭">
        <X size={18} strokeWidth={1.2} />
      </button>

      <div className="mist-reading-column" onClick={(e) => e.stopPropagation()}>
        <div className="mist-reading-emblem">
          {gift.placement === 'ornament' ? (
            <OrnamentArtwork
              style={gift.ornamentStyle ?? 'bauble'}
              colorKey={gift.colorKey}
              size={60}
            />
          ) : (
            <GiftItemArtwork
              item={gift.giftItem ?? 'mulled-wine'}
              colorKey={gift.colorKey}
              size={64}
            />
          )}
        </div>

        <p className="mist-kicker">PLACED IN WINTER LIGHT</p>
        <h2 className="mist-reading-title">心意已落于树间</h2>
        <p className="mist-sub-note">
          择一方式，让 {SITE_CONFIG.ownerName} 与所有来客长久见此礼
        </p>

        <span className="mist-short-rule" />

        <div className="mist-publish-list">
          <div className="mist-publish-choice">
            <a
              className="poetic-proceed-btn"
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpenedGithub(true)}
            >
              <ExternalLink size={14} strokeWidth={1.25} />
              <span>前往 GitHub 永久公开上树</span>
              <ArrowRight size={14} strokeWidth={1.2} />
            </a>
            <small>打开已填妥的公开信笺，轻点提交即刻全站可见</small>
            {openedGithub && (
              <button
                type="button"
                className="folio-text-action emphasis"
                onClick={() => {
                  onRefreshPublic();
                  onClose();
                }}
              >
                <RefreshCw size={13} strokeWidth={1.3} />
                <span>提交完毕 · 立即同步</span>
              </button>
            )}
          </div>

          <div className="mist-publish-choice">
            <button type="button" className="poetic-proceed-btn subtle" onClick={handleCopyParcel}>
              {copiedParcel ? <Check size={14} strokeWidth={1.25} /> : <Link2 size={14} strokeWidth={1.25} />}
              <span>{copiedParcel ? '已复制专属递送链接' : '免账号 · 复制专属递送链接'}</span>
            </button>
            <small>直接发给 {SITE_CONFIG.ownerName}，点开即见此礼飞落树梢</small>
          </div>
        </div>

        <div className="mist-reading-actions">
          <button
            type="button"
            className="folio-text-action"
            onClick={() => {
              onClose();
              onOpenPolaroid(`${gift.sender} · ${gift.title}`);
            }}
          >
            <Camera size={13} strokeWidth={1.3} />
            <span>留影印片</span>
          </button>
          <span className="strip-sep" />
          <button type="button" className="folio-text-action" onClick={onClose}>
            <span>继续赏雪</span>
          </button>
        </div>
      </div>
    </div>
  );
};
