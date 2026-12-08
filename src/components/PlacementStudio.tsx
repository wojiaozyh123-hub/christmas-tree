import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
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

const MiniPineDivider: React.FC = () => (
  <svg className="folio-pine-divider" viewBox="0 0 280 22" fill="none" aria-hidden="true">
    <path d="M0 11H112M168 11H280" stroke="rgba(226,238,255,0.16)" strokeWidth="0.75" />
    <path
      d="M140 3L141.6 9.4L148 11L141.6 12.6L140 19L138.4 12.6L132 11L138.4 9.4L140 3Z"
      fill="rgba(236,244,255,0.68)"
    />
    <path
      d="M104 11L98 7M108 11L103 15M176 11L182 7M172 11L177 15"
      stroke="rgba(226,238,255,0.34)"
      strokeWidth="0.75"
      strokeLinecap="round"
    />
  </svg>
);

const WaxSealGlyph: React.FC<{ sealed: boolean }> = ({ sealed }) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="9.5"
      fill={sealed ? 'rgba(154, 34, 56, 0.92)' : 'transparent'}
      stroke={sealed ? 'rgba(244, 210, 218, 0.65)' : 'rgba(226, 238, 255, 0.34)'}
      strokeWidth="1"
    />
    <circle
      cx="12"
      cy="12"
      r="6.5"
      stroke={sealed ? 'rgba(248, 224, 228, 0.45)' : 'rgba(226, 238, 255, 0.16)'}
      strokeWidth="0.75"
      strokeDasharray="1.8 1.8"
    />
    <path
      d="M12 7.8L12.9 11.1L16.2 12L12.9 12.9L12 16.2L11.1 12.9L7.8 12L11.1 11.1L12 7.8Z"
      fill={sealed ? '#fff2f4' : 'rgba(226, 238, 255, 0.5)'}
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

  const activePal = PALETTES[preview.colorKey];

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

  const angleDeg = Math.round(
    ((preview.placement === 'ornament' ? preview.ornamentPos.angle : preview.boxPos.angle) * 180) /
      Math.PI
  );

  const sealChoices = WISH_TAGS.slice(0, 5);

  return (
    <>
      <div className="folio-whisper-guide">
        {step === 'craft'
          ? preview.placement === 'ornament'
            ? '轻点左侧松枝任一处，实时调定挂饰位置'
            : '轻点树下雪地任一空处，实时摆放礼盒'
          : '纸短情长 · 写完即封缄挂上冬夜圣诞树'}
      </div>

      {/* Floating Double-Hairline Museum Archival Folio (Consistent with opened letter aesthetic!) */}
      <aside className="atelier-folio-sheet" role="dialog" aria-label="定制并放置圣诞礼物">
        <button type="button" className="folio-close-icon abs" onClick={handleClose} aria-label="关闭">
          <X size={15} strokeWidth={1.25} />
        </button>

        {/* Step Indicator Header */}
        <div className="ritual-steps" aria-label="步骤">
          <button
            type="button"
            className={`ritual-step ${step === 'craft' ? 'active' : ''}`}
            onClick={() => setStep('craft')}
          >
            <em>I</em> 择 礼
          </button>
          <span className="ritual-line" />
          <button
            type="button"
            className={`ritual-step ${step === 'write' ? 'active' : ''}`}
            onClick={() => setStep('write')}
          >
            <em>II</em> 落 笔
          </button>
        </div>

        {step === 'craft' ? (
          <div className="ritual-body">
            {/* Hero Emblem Showcase */}
            <div className="craft-hero-emblem">
              <div
                className="craft-emblem-aura"
                style={{ background: `radial-gradient(circle, ${activePal.hex}36 0%, transparent 70%)` }}
              />
              {preview.placement === 'ornament' ? (
                <OrnamentArtwork
                  style={preview.ornamentStyle}
                  colorKey={preview.colorKey}
                  size={60}
                />
              ) : (
                <GiftItemArtwork
                  item={preview.giftItem}
                  colorKey={preview.colorKey}
                  size={64}
                />
              )}
            </div>

            {/* Placement Mode Switch: Tree vs Snow */}
            <div className="folio-tab-bar">
              <button
                type="button"
                className={`folio-tab-item ${preview.placement === 'ornament' ? 'active' : ''}`}
                onClick={() => handlePlacementSwitch('ornament')}
              >
                <GlyphPineTree size={16} />
                <span>挂于树梢</span>
              </button>
              <button
                type="button"
                className={`folio-tab-item ${preview.placement === 'box' ? 'active' : ''}`}
                onClick={() => handlePlacementSwitch('box')}
              >
                <GlyphGiftBox size={16} />
                <span>置于树下</span>
              </button>
            </div>

            {/* Unboxed Floating Keepsake Emblems (Soft Halo Selection — ZERO boxy squares!) */}
            <div className="folio-block">
              {preview.placement === 'ornament' ? (
                <div className="keepsake-gallery cols-3">
                  {ORNAMENT_STYLES.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`keepsake-choice ${
                        preview.ornamentStyle === item.key ? 'selected' : ''
                      }`}
                      onClick={() =>
                        onUpdatePreview({ ...preview, ornamentStyle: item.key as OrnamentStyle })
                      }
                    >
                      <OrnamentArtwork style={item.key} colorKey={preview.colorKey} size={36} />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="keepsake-gallery cols-4">
                  {GIFT_ITEMS.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`keepsake-choice ${
                        preview.giftItem === item.key ? 'selected' : ''
                      }`}
                      onClick={() =>
                        onUpdatePreview({ ...preview, giftItem: item.key as GiftItemType })
                      }
                    >
                      <GiftItemArtwork item={item.key} colorKey={preview.colorKey} size={36} />
                      <span>{item.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <MiniPineDivider />

            {/* Jewelled Glass Pigment Beads */}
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
                    className={`jewel-bead ${preview.colorKey === p.key ? 'selected' : ''}`}
                    style={{
                      background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.68) 0%, ${p.hex} 36%, ${p.emissive} 100%)`,
                    }}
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
                      className={`jewel-bead ${preview.ribbonColorKey === p.key ? 'selected' : ''}`}
                      style={{
                        background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.68) 0%, ${p.hex} 36%, ${p.emissive} 100%)`,
                      }}
                      title={p.name}
                      onClick={() =>
                        onUpdatePreview({ ...preview, ribbonColorKey: p.key as PaletteKey })
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Whisper-Fine Spatial Tuning */}
            <div className="folio-block">
              <span className="folio-label">方位</span>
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

            <div className="ritual-footer">
              <button
                type="button"
                className="folio-plate-btn primary full"
                onClick={() => setStep('write')}
              >
                <span>落 笔 写 信</span>
                <ArrowRight size={14} strokeWidth={1.25} />
              </button>
            </div>
          </div>
        ) : (
          <form className="ritual-body write-stationery" onSubmit={handleSubmit}>
            <div className="stationery-head">
              <p className="folio-latin center">WINTER LETTER · FOR {SITE_CONFIG.ownerName.toUpperCase()}</p>
              <input
                className="stationery-title-input"
                type="text"
                maxLength={48}
                placeholder="为这份冬礼题个名字（选填）"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <MiniPineDivider />

            {/* Spacious Unhurried Archival Letter Body (Zero ugly resize handle!) */}
            <textarea
              className="stationery-prose-input"
              rows={6}
              maxLength={500}
              placeholder={`致 ${SITE_CONFIG.ownerName}：\n\n在这个落雪的冬夜，把想说的话与祝福写在这里……`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              autoFocus
            />

            {/* Right-aligned poetic signature line */}
            <div className="stationery-signature-row">
              <span>落款</span>
              <input
                className="folio-ink-input signature-input"
                type="text"
                maxLength={32}
                placeholder="你的署名 *"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
              />
            </div>

            {/* Single-row Poetic Seal Stamp Words (Zero orphan wrapping!) */}
            <div className="folio-block">
              <span className="folio-label">印章</span>
              <div className="folio-seal-words single-line">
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
            </div>

            {/* Custom Hand-Drawn Crimson Wax-Seal Toggle (Kills ugly OS default checkbox!) */}
            <button
              type="button"
              className={`wax-toggle-btn ${unlockAtChristmas ? 'sealed' : ''}`}
              onClick={() => setUnlockAtChristmas((v) => !v)}
              aria-pressed={unlockAtChristmas}
            >
              <WaxSealGlyph sealed={unlockAtChristmas} />
              <span className="wax-toggle-text">
                <strong>{unlockAtChristmas ? '已加盖圣诞火漆印' : '加盖圣诞夜火漆印'}</strong>
                <small>12 月 25 日前封存，仅主人凭暗号可启</small>
              </span>
            </button>

            {error && <p className="folio-error center">{error}</p>}

            <div className="ritual-footer split-footer">
              <button
                type="button"
                className="folio-text-action"
                onClick={() => setStep('craft')}
              >
                <ArrowLeft size={13} strokeWidth={1.25} />
                <span>重择</span>
              </button>

              <button type="submit" className="folio-plate-btn primary grow">
                {preview.placement === 'ornament' ? '封 缄 挂 树' : '封 缄 置 礼'}
              </button>
            </div>
          </form>
        )}
      </aside>
    </>
  );
};
