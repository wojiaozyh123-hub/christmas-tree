import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { SITE_CONFIG } from '../config';
import {
  GIFT_ITEMS,
  ORNAMENT_STYLES,
  PALETTE_LIST,
  PALETTES,
  WISH_TAGS,
} from '../data/catalog';
import type {
  BoxPosition,
  GiftDraftInput,
  GiftItemType,
  GiftPlacement,
  LivePlacementPreview,
  OrnamentPosition,
  OrnamentStyle,
  PaletteKey,
} from '../types';
import { GlyphGiftBox, GlyphPineTree } from './GalleryGlyphs';
import { GiftItemArtwork, OrnamentArtwork } from './GiftArtwork';

interface PlacementStudioProps {
  open: boolean;
  preview: LivePlacementPreview;
  onUpdatePreview: (next: LivePlacementPreview) => void;
  onFocusPlacement: (placement: GiftPlacement, angle: number, heightRatio?: number) => void;
  onClose: () => void;
  onSubmit: (draft: GiftDraftInput) => void;
}

export const PlacementStudio: React.FC<PlacementStudioProps> = ({
  open,
  preview,
  onUpdatePreview,
  onFocusPlacement,
  onClose,
  onSubmit,
}) => {
  const [sender, setSender] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [wishTag, setWishTag] = useState(WISH_TAGS[0]);
  const [unlockAtChristmas, setUnlockAtChristmas] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const activePal = PALETTES[preview.colorKey];

  const handlePlacementSwitch = (nextPlacement: GiftPlacement) => {
    const next: LivePlacementPreview = { ...preview, placement: nextPlacement };
    onUpdatePreview(next);
    if (nextPlacement === 'ornament') {
      onFocusPlacement('ornament', next.ornamentPos.angle, next.ornamentPos.heightRatio);
    } else {
      onFocusPlacement('box', next.boxPos.angle);
    }
  };

  const updateOrnamentPos = (partial: Partial<OrnamentPosition>) => {
    onUpdatePreview({ ...preview, ornamentPos: { ...preview.ornamentPos, ...partial } });
  };

  const updateBoxPos = (partial: Partial<BoxPosition>) => {
    onUpdatePreview({ ...preview, boxPos: { ...preview.boxPos, ...partial } });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sender.trim()) {
      setError('请留下一枚署名');
      return;
    }
    if (!message.trim()) {
      setError('请写下一句冬夜寄语');
      return;
    }
    setError('');
    onSubmit({
      placement: preview.placement,
      ornamentStyle: preview.ornamentStyle,
      giftItem: preview.giftItem,
      colorKey: preview.colorKey,
      ribbonColorKey: preview.ribbonColorKey,
      sender: sender.trim(),
      title: title.trim(),
      message: message.trim(),
      wishTag,
      unlockAtChristmas,
      customOrnamentPos: preview.placement === 'ornament' ? preview.ornamentPos : undefined,
      customBoxPos: preview.placement === 'box' ? preview.boxPos : undefined,
    });
    setTitle('');
    setMessage('');
    setUnlockAtChristmas(false);
  };

  const angleDeg = Math.round(
    ((preview.placement === 'ornament' ? preview.ornamentPos.angle : preview.boxPos.angle) * 180) /
      Math.PI
  );

  return (
    <>
      <div className="folio-whisper-guide">
        {preview.placement === 'ornament'
          ? '轻点左侧树梢任一枝桠以择位'
          : '轻点树下雪地任一空处以置礼'}
      </div>

      <aside className="folio-side-panel" role="dialog" aria-label="定制并放置圣诞礼物">
        <div className="folio-panel-head">
          <div className="folio-head-identity">
            <div className="folio-mini-emblem">
              {preview.placement === 'ornament' ? (
                <OrnamentArtwork
                  style={preview.ornamentStyle}
                  colorKey={preview.colorKey}
                  size={40}
                />
              ) : (
                <GiftItemArtwork
                  item={preview.giftItem}
                  colorKey={preview.colorKey}
                  size={44}
                />
              )}
            </div>
            <div>
              <p className="folio-latin">GIFT ATELIER</p>
              <h2 className="folio-heading">致 {SITE_CONFIG.ownerName} 一份冬礼</h2>
            </div>
          </div>

          <button type="button" className="folio-close-icon" onClick={onClose} aria-label="关闭">
            <X size={16} strokeWidth={1.3} />
          </button>
        </div>

        {/* Pictorial Placement Switch: Tree vs Under-Tree */}
        <div className="folio-tab-bar">
          <button
            type="button"
            className={`folio-tab-item ${preview.placement === 'ornament' ? 'active' : ''}`}
            onClick={() => handlePlacementSwitch('ornament')}
          >
            <GlyphPineTree size={17} />
            <span>挂于树梢</span>
          </button>
          <button
            type="button"
            className={`folio-tab-item ${preview.placement === 'box' ? 'active' : ''}`}
            onClick={() => handlePlacementSwitch('box')}
          >
            <GlyphGiftBox size={17} />
            <span>置于树下</span>
          </button>
        </div>

        <form className="folio-form" onSubmit={handleSubmit}>
          {/* Hairline Fine-Tune Spatial Sliders */}
          <div className="folio-block">
            <span className="folio-label">方位微调</span>
            {preview.placement === 'ornament' ? (
              <div className="folio-sliders">
                <label className="folio-slider-line">
                  <span>高度</span>
                  <input
                    type="range"
                    min={0.16}
                    max={0.85}
                    step={0.01}
                    value={preview.ornamentPos.heightRatio}
                    onChange={(e) => updateOrnamentPos({ heightRatio: Number(e.target.value) })}
                  />
                  <em>{Math.round(preview.ornamentPos.heightRatio * 100)}%</em>
                </label>
                <label className="folio-slider-line">
                  <span>角度</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.PI * 2}
                    step={0.04}
                    value={preview.ornamentPos.angle}
                    onChange={(e) => {
                      const nextAngle = Number(e.target.value);
                      updateOrnamentPos({ angle: nextAngle });
                      onFocusPlacement('ornament', nextAngle, preview.ornamentPos.heightRatio);
                    }}
                  />
                  <em>{angleDeg}°</em>
                </label>
              </div>
            ) : (
              <div className="folio-sliders">
                <label className="folio-slider-line">
                  <span>距离</span>
                  <input
                    type="range"
                    min={1.45}
                    max={2.75}
                    step={0.03}
                    value={preview.boxPos.radius}
                    onChange={(e) => updateBoxPos({ radius: Number(e.target.value) })}
                  />
                  <em>{preview.boxPos.radius.toFixed(1)}</em>
                </label>
                <label className="folio-slider-line">
                  <span>角度</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.PI * 2}
                    step={0.04}
                    value={preview.boxPos.angle}
                    onChange={(e) => {
                      const nextAngle = Number(e.target.value);
                      updateBoxPos({
                        angle: nextAngle,
                        rotationY: Number((-nextAngle + 0.5).toFixed(2)),
                      });
                      onFocusPlacement('box', nextAngle);
                    }}
                  />
                  <em>{angleDeg}°</em>
                </label>
              </div>
            )}
          </div>

          {/* Pictorial Artifact Picker (Unboxed Fine-Art Grid) */}
          <div className="folio-block">
            <span className="folio-label">
              {preview.placement === 'ornament' ? '择一挂饰' : '择一盒内藏礼'}
            </span>
            {preview.placement === 'ornament' ? (
              <div className="folio-artifact-grid cols-3">
                {ORNAMENT_STYLES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`folio-artifact-btn ${
                      preview.ornamentStyle === item.key ? 'selected' : ''
                    }`}
                    onClick={() =>
                      onUpdatePreview({ ...preview, ornamentStyle: item.key as OrnamentStyle })
                    }
                  >
                    <OrnamentArtwork style={item.key} colorKey={preview.colorKey} size={34} />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="folio-artifact-grid cols-4">
                {GIFT_ITEMS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`folio-artifact-btn ${
                      preview.giftItem === item.key ? 'selected' : ''
                    }`}
                    onClick={() =>
                      onUpdatePreview({ ...preview, giftItem: item.key as GiftItemType })
                    }
                  >
                    <GiftItemArtwork item={item.key} colorKey={preview.colorKey} size={34} />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Pigment Swatches */}
          <div className="folio-block">
            <span className="folio-label">
              {preview.placement === 'ornament' ? '釉色' : '包纸'}
              <em> · {activePal.name}</em>
            </span>
            <div className="folio-swatches">
              {PALETTE_LIST.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`folio-dot ${preview.colorKey === p.key ? 'selected' : ''}`}
                  style={{ background: p.hex }}
                  title={p.name}
                  onClick={() => onUpdatePreview({ ...preview, colorKey: p.key as PaletteKey })}
                />
              ))}
            </div>
          </div>

          {preview.placement === 'box' && (
            <div className="folio-block">
              <span className="folio-label">
                丝带<em> · {PALETTES[preview.ribbonColorKey].name}</em>
              </span>
              <div className="folio-swatches">
                {PALETTE_LIST.slice(0, 6).map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className={`folio-dot ${preview.ribbonColorKey === p.key ? 'selected' : ''}`}
                    style={{ background: p.hex }}
                    title={p.name}
                    onClick={() =>
                      onUpdatePreview({ ...preview, ribbonColorKey: p.key as PaletteKey })
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {/* Fine Stationery Underlined Ink Inputs */}
          <div className="folio-ink-pair">
            <input
              className="folio-ink-input"
              type="text"
              maxLength={32}
              placeholder="署名 *"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
            />
            <input
              className="folio-ink-input"
              type="text"
              maxLength={48}
              placeholder="题名（选填）"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <textarea
            className="folio-ink-textarea"
            rows={3}
            maxLength={500}
            placeholder={`写给 ${SITE_CONFIG.ownerName} 的冬夜寄语 *`}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          {/* Quiet Wax-Seal Word Selection */}
          <div className="folio-seal-words">
            {WISH_TAGS.slice(0, 6).map((tag) => (
              <button
                key={tag}
                type="button"
                className={`folio-seal-word ${wishTag === tag ? 'selected' : ''}`}
                onClick={() => setWishTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>

          <label className="folio-lock-row">
            <input
              type="checkbox"
              checked={unlockAtChristmas}
              onChange={(e) => setUnlockAtChristmas(e.target.checked)}
            />
            <Lock size={12} strokeWidth={1.3} />
            <span>圣诞夜（12月25日）前火漆封存</span>
          </label>

          {error && <p className="folio-error">{error}</p>}

          <div className="folio-sticky-bar">
            <button type="submit" className="folio-plate-btn primary full">
              {preview.placement === 'ornament' ? '挂 上 树 梢' : '置 于 树 下'}
            </button>
          </div>
        </form>
      </aside>
    </>
  );
};
