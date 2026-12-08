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

      ctx.fillStyle = '#5f5a52';
      ctx.font = '500 18px "Cormorant Garamond", Georgia, serif';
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
    /* FLOATING PHYSICAL ARCHIVAL PHOTOGRAPH DIRECTLY IN THE NIGHT AIR — ZERO MODAL BOX AROUND IT! */
    <div className="polaroid-air-stage" onClick={onClose} role="dialog" aria-modal="true">
      <button type="button" className="floating-exit-glyph" onClick={onClose} aria-label="关闭">
        <X size={18} strokeWidth={1.2} />
      </button>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      <div className="polaroid-air-wrap" onClick={(e) => e.stopPropagation()}>
        {composedUrl ? (
          <img src={composedUrl} alt="冬夜留影印片" className="polaroid-air-photo" />
        ) : (
          <div className="polaroid-loading">显影中...</div>
        )}

        <input
          className="mist-title-input center-caption"
          maxLength={34}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="印片题字"
        />

        <button
          type="button"
          className="poetic-proceed-btn"
          onClick={handleDownload}
          disabled={!composedUrl}
        >
          <Download size={14} strokeWidth={1.25} />
          <span>珍 藏 高 清 印 片</span>
        </button>
      </div>
    </div>
  );
};
