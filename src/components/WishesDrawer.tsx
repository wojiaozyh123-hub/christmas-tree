import React, { useMemo, useState } from 'react';
import { ArrowRight, Lock, RefreshCw, Shuffle, X } from 'lucide-react';
import { getGiftItemSpec, getOrnamentSpec } from '../data/catalog';
import type { TreeGift } from '../types';
import { GiftItemArtwork, OrnamentArtwork } from './GiftArtwork';

interface WishesDrawerProps {
  open: boolean;
  gifts: TreeGift[];
  syncing: boolean;
  syncedLive: boolean;
  onRefresh: () => void;
  onSelectGift: (gift: TreeGift) => void;
  onRandomGift: () => void;
  onOpenCreator: () => void;
  onClose: () => void;
}

export const WishesDrawer: React.FC<WishesDrawerProps> = ({
  open,
  gifts,
  syncing,
  syncedLive,
  onRefresh,
  onSelectGift,
  onRandomGift,
  onOpenCreator,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | 'ornament' | 'box'>('all');

  const filtered = useMemo(() => {
    return gifts.filter((g) => (filter === 'all' ? true : g.placement === filter));
  }, [gifts, filter]);

  const ornamentCount = gifts.filter((g) => g.placement === 'ornament').length;
  const boxCount = gifts.filter((g) => g.placement === 'box').length;

  if (!open) return null;

  return (
    /* COMPLETELY BORDERLESS NIGHT-MIST ARCHIVE INDEX (ZERO DRAWER BOX!) */
    <div className="mist-overlay-clickzone" onClick={onClose} role="dialog" aria-label="冬夜来信集">
      <button type="button" className="floating-exit-glyph" onClick={onClose} aria-label="关闭">
        <X size={18} strokeWidth={1.2} />
      </button>

      <aside className="mist-archive-column" onClick={(e) => e.stopPropagation()}>
        <div className="mist-archive-head">
          <div>
            <p className="mist-kicker">WINTER ARCHIVE {syncedLive ? '· LIVE' : ''}</p>
            <h2 className="mist-reading-title small">冬夜来信与藏礼</h2>
          </div>
          <div className="archive-head-tools">
            <button
              type="button"
              className="folio-close-icon"
              onClick={() => {
                onClose();
                onRandomGift();
              }}
              title="随机拆阅一封"
            >
              <Shuffle size={14} strokeWidth={1.25} />
            </button>
            <button
              type="button"
              className="folio-close-icon"
              onClick={onRefresh}
              disabled={syncing}
              title="同步公开来信"
            >
              <RefreshCw size={14} strokeWidth={1.25} className={syncing ? 'spin' : ''} />
            </button>
          </div>
        </div>

        <div className="bare-filter-row">
          <button
            type="button"
            className={`folio-seal-word ${filter === 'all' ? 'selected' : ''}`}
            onClick={() => setFilter('all')}
          >
            全部 {gifts.length}
          </button>
          <button
            type="button"
            className={`folio-seal-word ${filter === 'ornament' ? 'selected' : ''}`}
            onClick={() => setFilter('ornament')}
          >
            树梢 {ornamentCount}
          </button>
          <button
            type="button"
            className={`folio-seal-word ${filter === 'box' ? 'selected' : ''}`}
            onClick={() => setFilter('box')}
          >
            树下 {boxCount}
          </button>
        </div>

        <div className="mist-archive-list">
          {filtered.map((gift) => {
            const subLabel =
              gift.placement === 'ornament'
                ? getOrnamentSpec(gift.ornamentStyle).name
                : getGiftItemSpec(gift.giftItem).name;
            return (
              <button
                key={gift.id}
                type="button"
                className="mist-archive-row"
                onClick={() => {
                  onClose();
                  onSelectGift(gift);
                }}
              >
                <div className="archive-thumb">
                  {gift.placement === 'ornament' ? (
                    <OrnamentArtwork
                      style={gift.ornamentStyle ?? 'bauble'}
                      colorKey={gift.colorKey}
                      size={36}
                    />
                  ) : (
                    <GiftItemArtwork
                      item={gift.giftItem ?? 'mulled-wine'}
                      colorKey={gift.colorKey}
                      size={38}
                    />
                  )}
                </div>
                <div className="archive-copy">
                  <div className="archive-meta">
                    <strong>{gift.sender}</strong>
                    <span>
                      {gift.unlockAtChristmas && <Lock size={10} />}
                      {subLabel}
                    </span>
                  </div>
                  <p className="archive-item-title">{gift.title}</p>
                  <p className="archive-item-excerpt">
                    {gift.unlockAtChristmas ? '火漆封存 · 圣诞夜启封' : gift.message}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mist-archive-foot">
          <button
            type="button"
            className="poetic-proceed-btn"
            onClick={() => {
              onClose();
              onOpenCreator();
            }}
          >
            <span>挂 上 一 份 新 礼</span>
            <ArrowRight size={14} strokeWidth={1.2} />
          </button>
        </div>
      </aside>
    </div>
  );
};
