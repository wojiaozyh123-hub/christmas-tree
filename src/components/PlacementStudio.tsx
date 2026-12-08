import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { SITE_CONFIG } from '../config';
import {
  GIFT_ITEMS,
  ORNAMENT_STYLES,
  PALETTE_LIST,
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

const WaxSealGlyph: React.FC<{ sealed: boolean }> = ({ sealed }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="9.5"
      fill={sealed ? 'rgba(154, 34, 56, 0.92)' : 'transparent'}
      stroke={sealed ? 'rgba(244, 210, 218, 0.72)' : 'rgba(226, 238, 255, 0.42)'}
      strokeWidth="1"
    />
    <circle
      cx="12"
      cy="12"
      r="6.2"
      stroke={sealed ? 'rgba(248, 224, 228, 0.48)' : 'rgba(226, 238, 255, 0.18)'}
      strokeWidth="0.75"
      strokeDasharray="1.8 1.8"
    />
    <path
      d="M12 7.8L12.9 11.1L16.2 12L12.9 12.9L12 16.2L11.1 12.9L7.8 12L11.1 11.1L12 7.8Z"
      fill={sealed ? '#fff2f4' : 'rgba(226, 238, 255, 0.55)'}
    />
  </svg>
);

export const PlacementStudio: React.FC<PlacementStudioProps> = ({
  open,
  preview,
  onUpdatePreview,
  onFocusPlacement,
  onClose,
  onSubmit,
}) => {
  const [step, setStep] = useState<'craft' | 'write'>('craft');
  const [sender, setSender] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [wishTag, setWishTag] = useState(WISH_TAGS[0]);
  const [unlockAtChristmas, setUnlockAtChristmas] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleClose = () => {
    setStep('craft');
    setError('');
    onClose();
  };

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
    if (!message.trim()) {
      setError('请写下一句冬夜寄语');
      return;
    }
    if (!sender.trim()) {
      setError('请留下一枚署名');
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
    setStep('craft');
    setTitle('');
    setMessage('');
    setUnlockAtChristmas(false);
  };

  const sealChoices = WISH_TAGS.slice(0, 5);

  return (
    <>
      {/* Top-Right Bare Escape Symbol */}
      <button
        type="button"
        className="floating-exit-glyph"
        onClick={handleClose}
        aria-label="退出赠礼"
      >
        <X size={18} strokeWidth={1.2} />
      </button>

      {step === 'craft' ? (
        /* ==================== STEP 1: ZERO-BOX FLOATING ARTIFACTS OVER THE NIGHT SEA ==================== */
        <>
          {/* Whisper-bare spatial hint at top center */}
          <div className="sky-whisper-top">
            {preview.placement === 'ornament'
              ? '轻点松枝择位 · 也可轻拨右侧微调'
              : '轻点雪地置礼 · 也可轻拨右侧微调'}
          </div>

          {/* Right Open Sky: Bare Floating Vertical Spatial Sliders + Next Gesture (NO BOX!) */}
          <div className="floating-right-stage" role="region" aria-label="方位微调">
            <div className="bare-switch-row">
              <button
                type="button"
                className={`bare-mode-btn ${preview.placement === 'ornament' ? 'active' : ''}`}
                onClick={() => handlePlacementSwitch('ornament')}
              >
                <GlyphPineTree size={16} />
                <span>树梢</span>
              </button>
              <span className="bare-sep" />
              <button
                type="button"
                className={`bare-mode-btn ${preview.placement === 'box' ? 'active' : ''}`}
                onClick={() => handlePlacementSwitch('box')}
              >
                <GlyphGiftBox size={16} />
                <span>树下</span>
              </button>
            </div>

            {preview.placement === 'ornament' ? (
              <div className="bare-sliders">
                <label className="bare-slider-line">
                  <span>高度</span>
                  <input
                    type="range"
                    min={0.16}
                    max={0.85}
                    step={0.01}
                    value={preview.ornamentPos.heightRatio}
                    onChange={(e) => updateOrnamentPos({ heightRatio: Number(e.target.value) })}
                  />
                </label>
                <label className="bare-slider-line">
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
                </label>
              </div>
            ) : (
              <div className="bare-sliders">
                <label className="bare-slider-line">
                  <span>距离</span>
                  <input
                    type="range"
                    min={1.45}
                    max={2.75}
                    step={0.03}
                    value={preview.boxPos.radius}
                    onChange={(e) => updateBoxPos({ radius: Number(e.target.value) })}
                  />
                </label>
                <label className="bare-slider-line">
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
                </label>
              </div>
            )}

            <button
              type="button"
              className="poetic-proceed-btn"
              onClick={() => setStep('write')}
            >
              <span>落 笔 写 信</span>
              <ArrowRight size={15} strokeWidth={1.2} />
            </button>
          </div>

          {/* Bottom Open Sea: Pure Floating Artifacts & Jewelled Pigment Beads (ZERO CONTAINER BOX!) */}
          <div className="floating-bottom-tray" role="region" aria-label="选择礼物与釉色">
            <div className="floating-artifact-strip">
              {preview.placement === 'ornament'
                ? ORNAMENT_STYLES.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`floating-artifact ${
                        preview.ornamentStyle === item.key ? 'selected' : ''
                      }`}
                      onClick={() =>
                        onUpdatePreview({ ...preview, ornamentStyle: item.key as OrnamentStyle })
                      }
                    >
                      <OrnamentArtwork style={item.key} colorKey={preview.colorKey} size={40} />
                      <span>{item.name}</span>
                    </button>
                  ))
                : GIFT_ITEMS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`floating-artifact ${
                        preview.giftItem === item.key ? 'selected' : ''
                      }`}
                      onClick={() =>
                        onUpdatePreview({ ...preview, giftItem: item.key as GiftItemType })
                      }
                    >
                      <GiftItemArtwork item={item.key} colorKey={preview.colorKey} size={42} />
                      <span>{item.name}</span>
                    </button>
                  ))}
            </div>

            <div className="floating-beads-row">
              {PALETTE_LIST.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`jewel-bead ${preview.colorKey === p.key ? 'selected' : ''}`}
                  style={{
                    background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.72) 0%, ${p.hex} 38%, ${p.emissive} 100%)`,
                  }}
                  title={p.name}
                  onClick={() => onUpdatePreview({ ...preview, colorKey: p.key as PaletteKey })}
                />
              ))}

              {preview.placement === 'box' && (
                <>
                  <span className="bead-sep" />
                  {PALETTE_LIST.slice(0, 5).map((p) => (
                    <button
                      key={`rib-${p.key}`}
                      type="button"
                      className={`jewel-bead small ${
                        preview.ribbonColorKey === p.key ? 'selected' : ''
                      }`}
                      style={{
                        background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.72) 0%, ${p.hex} 38%, ${p.emissive} 100%)`,
                      }}
                      title={`丝带 · ${p.name}`}
                      onClick={() =>
                        onUpdatePreview({ ...preview, ribbonColorKey: p.key as PaletteKey })
                      }
                    />
                  ))}
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        /* ==================== STEP 2: BORDERLESS NIGHT-MIST CALLIGRAPHY WRITING ==================== */
        <div className="mist-veil-right">
          <form className="mist-letter-canvas" onSubmit={handleSubmit}>
            <div className="mist-emblem-head">
              {preview.placement === 'ornament' ? (
                <OrnamentArtwork
                  style={preview.ornamentStyle}
                  colorKey={preview.colorKey}
                  size={48}
                />
              ) : (
                <GiftItemArtwork
                  item={preview.giftItem}
                  colorKey={preview.colorKey}
                  size={52}
                />
              )}
              <input
                className="mist-title-input"
                type="text"
                maxLength={48}
                placeholder="为这份冬礼题名（选填）"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <textarea
              className="mist-prose-input"
              rows={6}
              maxLength={500}
              placeholder={`致 ${SITE_CONFIG.ownerName}：\n\n在这个落雪的冬夜，把想说的话写进星光里……`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              autoFocus
            />

            <div className="mist-signature-row">
              <span>——</span>
              <input
                className="mist-signature-input"
                type="text"
                maxLength={32}
                placeholder="你的署名 *"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
              />
            </div>

            <div className="mist-seal-strip">
              {sealChoices.map((tag) => (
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

            <button
              type="button"
              className={`mist-wax-row ${unlockAtChristmas ? 'sealed' : ''}`}
              onClick={() => setUnlockAtChristmas((v) => !v)}
              aria-pressed={unlockAtChristmas}
            >
              <WaxSealGlyph sealed={unlockAtChristmas} />
              <span>
                {unlockAtChristmas
                  ? '已加盖火漆 · 圣诞夜 12.25 自动启封'
                  : '加盖圣诞火漆印（12.25 前仅主人可启）'}
              </span>
            </button>

            {error && <p className="folio-error">{error}</p>}

            <div className="mist-footer-actions">
              <button
                type="button"
                className="folio-text-action"
                onClick={() => setStep('craft')}
              >
                <ArrowLeft size={13} strokeWidth={1.25} />
                <span>重择</span>
              </button>

              <button type="submit" className="poetic-proceed-btn">
                <span>{preview.placement === 'ornament' ? '封 缄 挂 树' : '封 缄 置 礼'}</span>
                <ArrowRight size={15} strokeWidth={1.2} />
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
