import React, { useEffect, useRef, useState } from 'react';
import { Download, X } from 'lucide-react';
import { SITE_CONFIG } from '../config';

interface PolaroidModalProps {
  snapshotUrl: string | null;
  initialCaption: string;
  onClose: () => void;
}

export const PolaroidModal: React.FC<PolaroidModalProps> = ({
  snapshotUrl,
  initialCaption,
  onClose,
}) => {
  const [caption, setCaption] = useState(
    initialCaption || `${SITE_CONFIG.ownerName} · 冬夜留影`
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [composedUrl, setComposedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialCaption) setCaption(initialCaption);
  }, [initialCaption]);

  useEffect(() => {
    if (!snapshotUrl) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = 960;
      const H = 1140;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d')!;

      // Museum cotton archival print paper
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, '#f9f6f0');
      bgGrad.addColorStop(1, '#efeae0');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(42, 38, 34, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(24, 24, W - 48, H - 48);

      const padX = 56;
      const padTop = 58;
      const photoW = W - padX * 2;
      const photoH = 824;

      const srcAspect = img.width / img.height;
      const dstAspect = photoW / photoH;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;
      if (srcAspect > dstAspect) {
        sw = img.height * dstAspect;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / dstAspect;
        sy = (img.height - sh) / 2;
      }

      ctx.fillStyle = '#050b18';
      ctx.fillRect(padX, padTop, photoW, photoH);
      ctx.drawImage(img, sx, sy, sw, sh, padX, padTop, photoW, photoH);

      ctx.fillStyle = '#252320';
      ctx.textAlign = 'center';
      ctx.font = '500 30px "Noto Serif SC", "Cormorant Garamond", serif';
      ctx.fillText(caption.slice(0, 34), W / 2, padTop + photoH + 98);

      ctx.fillStyle = '#7c766c';
      ctx.font = '400 17px "Cormorant Garamond", Georgia, serif';
      const now = new Date();
      const stamp = `NOEL  ·  ${now.getFullYear()}.${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}.${String(now.getDate()).padStart(2, '0')}  ·  WINTER FOLIO`;
      ctx.fillText(stamp, W / 2, padTop + photoH + 148);

      setComposedUrl(canvas.toDataURL('image/png', 0.96));
    };
    img.src = snapshotUrl;
    return () => {
      cancelled = true;
    };
  }, [snapshotUrl, caption]);

  if (!snapshotUrl) return null;

  const handleDownload = () => {
    if (!composedUrl) return;
    const link = document.createElement('a');
    link.href = composedUrl;
    link.download = `winter-pine-folio-${Date.now().toString(36)}.png`;
    link.click();
  };

  return (
    <div className="folio-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="folio-card polaroid-folio" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="folio-close-icon abs" onClick={onClose} aria-label="关闭">
          <X size={16} strokeWidth={1.3} />
        </button>

        <p className="folio-latin center">ARCHIVAL PRINT</p>
        <h2 className="letter-title">冬夜留影印片</h2>

        <canvas ref={canvasRef} style={{ display: 'none' }} />

        <div className="polaroid-stage">
          {composedUrl ? (
            <img src={composedUrl} alt="冬夜留影印片" className="polaroid-print" />
          ) : (
            <div className="polaroid-loading">显影中...</div>
          )}
        </div>

        <input
          className="folio-ink-input center"
          maxLength={34}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="印片题字"
        />

        <div className="folio-action-strip mt">
          <button
            type="button"
            className="folio-plate-btn primary"
            onClick={handleDownload}
            disabled={!composedUrl}
          >
            <Download size={14} strokeWidth={1.3} />
            <span>珍藏高清印片</span>
          </button>
        </div>
      </div>
    </div>
  );
};
