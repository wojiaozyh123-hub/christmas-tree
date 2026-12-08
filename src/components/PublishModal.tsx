import React, { useState } from 'react';
import { Camera, Check, ExternalLink, Link2, RefreshCw, X } from 'lucide-react';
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
    <div className="folio-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="folio-card publish-folio" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="folio-close-icon abs" onClick={onClose} aria-label="关闭">
          <X size={16} strokeWidth={1.3} />
        </button>

        <div className="letter-medallion compact">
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

        <p className="folio-latin center">PLACED IN WINTER LIGHT</p>
        <h2 className="letter-title">心意已落于树间</h2>
        <p className="publish-sub">
          选择以下任一方式，使 {SITE_CONFIG.ownerName} 与所有来客长久见此礼
        </p>

        <div className="publish-folio-rows">
          <div className="publish-folio-row">
            <span className="folio-label">方式一 · 全站公开永久存留</span>
            <p>前往已填妥的 GitHub 公开信笺，轻点提交即可永久点亮在公开圣诞树上。</p>
            <a
              className="folio-plate-btn primary full"
              href={githubUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpenedGithub(true)}
            >
              <ExternalLink size={14} strokeWidth={1.3} />
              <span>前往 GitHub 一键上树</span>
            </a>
            {openedGithub && (
              <button
                type="button"
                className="folio-text-action center-mt"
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

          <div className="folio-hairline-divider" />

          <div className="publish-folio-row">
            <span className="folio-label">方式二 · 无需账号直递主人</span>
            <p>复制加密礼盒链接发给 {SITE_CONFIG.ownerName}，开启即见此礼飞落枝头。</p>
            <button type="button" className="folio-plate-btn full" onClick={handleCopyParcel}>
              {copiedParcel ? <Check size={14} strokeWidth={1.3} /> : <Link2 size={14} strokeWidth={1.3} />}
              <span>{copiedParcel ? '已复制专属递送链接' : '复制专属递送链接'}</span>
            </button>
          </div>
        </div>

        <div className="folio-action-strip mt">
          <button
            type="button"
            className="folio-text-action"
            onClick={() => {
              onClose();
              onOpenPolaroid(`${gift.sender} · ${gift.title}`);
            }}
          >
            <Camera size={13} strokeWidth={1.3} />
            <span>留影明信片</span>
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
