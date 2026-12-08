import React from 'react';

interface GlyphProps {
  size?: number;
  active?: boolean;
}

/** 1. Hang a Gift / Write a Wish — Hanging keepsake ornament suspended from a curved pine twig */
export const GlyphHangGift: React.FC<GlyphProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    {/* Curved pine twig */}
    <path d="M4 7.5C9.5 6.2 18.5 6.2 24 8.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    <path d="M7.5 6.8L5.5 4.2M10.5 6.6L9.5 3.8M20.5 7.4L22.5 4.8" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
    {/* Delicate suspension thread & crown */}
    <path d="M14 6.6V10.5" stroke="currentColor" strokeWidth="1" />
    <path d="M12.2 10.6H15.8" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
    {/* Hand-blown keepsake bauble */}
    <circle cx="14" cy="17.2" r="6.4" stroke="currentColor" strokeWidth="1.15" />
    {/* Starlight glint etched inside bauble */}
    <path
      d="M14 13.6L14.7 16.5L17.6 17.2L14.7 17.9L14 20.8L13.3 17.9L10.4 17.2L13.3 16.5L14 13.6Z"
      fill="currentColor"
      opacity="0.88"
    />
  </svg>
);

/** 2. Wish Meteor — Engraved 8-ray celestial star with subtle arc */
export const GlyphWishStar: React.FC<GlyphProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path
      d="M14 3.5L15.6 12.4L24.5 14L15.6 15.6L14 24.5L12.4 15.6L3.5 14L12.4 12.4L14 3.5Z"
      stroke="currentColor"
      strokeWidth="1.05"
      strokeLinejoin="round"
    />
    <path d="M8.5 8.5L11.2 11.2M19.5 8.5L16.8 11.2M8.5 19.5L11.2 16.8M19.5 19.5L16.8 16.8" stroke="currentColor" strokeWidth="0.9" strokeLinecap="round" opacity="0.65" />
    <circle cx="14" cy="14" r="1.4" fill="currentColor" />
  </svg>
);

/** 3. Snowfall — Botanical 6-petal crystalline frost star */
export const GlyphSnowfall: React.FC<GlyphProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <g stroke="currentColor" strokeWidth="1.05" strokeLinecap="round">
      <line x1="14" y1="4" x2="14" y2="24" />
      <line x1="5.34" y1="9" x2="22.66" y2="19" />
      <line x1="22.66" y1="9" x2="5.34" y2="19" />
      <path d="M11.6 6.8L14 9.1L16.4 6.8" />
      <path d="M11.6 21.2L14 18.9L16.4 21.2" />
      <path d="M6.8 12.2L9.6 11.5L8.9 8.7" />
      <path d="M21.2 15.8L18.4 16.5L19.1 19.3" />
      <path d="M19.1 8.7L18.4 11.5L21.2 12.2" />
      <path d="M8.9 19.3L9.6 16.5L6.8 15.8" />
    </g>
    <circle cx="14" cy="14" r="1.8" stroke="currentColor" strokeWidth="1" fill="none" />
  </svg>
);

/** 4. Night Atmosphere — Engraved waning crescent moon & flowing aurora silk wave */
export const GlyphAtmosphere: React.FC<GlyphProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path
      d="M17.2 5.2C12.8 5.6 9.5 9.3 9.5 13.8C9.5 18.6 13.4 22.5 18.2 22.5C20.2 22.5 22 21.8 23.4 20.6C18.6 20.6 14.8 16.8 14.8 12C14.8 9.2 15.7 6.8 17.2 5.2Z"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <path d="M4.5 18.8C7.5 16.8 10 19.5 13.2 17.6" stroke="currentColor" strokeWidth="0.95" strokeLinecap="round" opacity="0.65" />
    <circle cx="7.5" cy="9.5" r="1" fill="currentColor" opacity="0.7" />
  </svg>
);

/** 5. Winter Music Box — Antique chime bell with acoustic resonance waves */
export const GlyphMusicBox: React.FC<GlyphProps> = ({ size = 20, active }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path
      d="M14 6.5C10.5 6.5 8.8 9.2 8.5 14C8.3 16.8 6.8 18.5 6 19.5H22C21.2 18.5 19.7 16.8 19.5 14C19.2 9.2 17.5 6.5 14 6.5Z"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <path d="M14 4.2V6.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
    <circle cx="14" cy="21.6" r="1.6" stroke="currentColor" strokeWidth="1.05" />
    {active ? (
      <>
        <path d="M4.5 11.5C3.4 13 3.4 15.2 4.5 16.8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.85" />
        <path d="M23.5 11.5C24.6 13 24.6 15.2 23.5 16.8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.85" />
      </>
    ) : (
      <path d="M5.5 22.5L22.5 5.5" stroke="currentColor" strokeWidth="0.95" strokeLinecap="round" opacity="0.52" />
    )}
  </svg>
);

/** 6. Letters & Gifts Archive — Wax-sealed folded winter letter */
export const GlyphArchive: React.FC<GlyphProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <rect x="4.5" y="7.5" width="19" height="13" rx="1" stroke="currentColor" strokeWidth="1.1" />
    <path d="M5 8.2L14 15.2L23 8.2" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
    <circle cx="14" cy="15.2" r="2.1" fill="currentColor" opacity="0.85" />
  </svg>
);

/** 7. Polaroid Keepsake — Fine-art optical viewfinder brackets with center starlight */
export const GlyphPolaroid: React.FC<GlyphProps> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M5 10V6H9M19 6H23V10M23 18V22H19M9 22H5V18" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="14" cy="14" r="3.4" stroke="currentColor" strokeWidth="1.05" />
    <circle cx="14" cy="14" r="0.9" fill="currentColor" />
  </svg>
);

/** 8. Share Constellation Link — Delicate celestial node link */
export const GlyphShareLink: React.FC<GlyphProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <circle cx="8" cy="14" r="2.3" stroke="currentColor" strokeWidth="1.1" />
    <circle cx="19.5" cy="8" r="2.3" stroke="currentColor" strokeWidth="1.1" />
    <circle cx="19.5" cy="20" r="2.3" stroke="currentColor" strokeWidth="1.1" />
    <path d="M10.1 12.9L17.4 9.1M10.1 15.1L17.4 18.9" stroke="currentColor" strokeWidth="1" />
  </svg>
);

/** 9. Engraved miniature Pine & Wrapped Box icons for Placement Folio toggle */
export const GlyphPineTree: React.FC<GlyphProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 3L7 11H10L5.5 18H18.5L14 11H17L12 3Z" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
    <line x1="12" y1="18" x2="12" y2="21.5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" />
  </svg>
);

export const GlyphGiftBox: React.FC<GlyphProps> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="4.5" y="10" width="15" height="10" rx="0.8" stroke="currentColor" strokeWidth="1.1" />
    <path d="M3.5 7.5H20.5V10H3.5V7.5Z" stroke="currentColor" strokeWidth="1.05" />
    <line x1="12" y1="7.5" x2="12" y2="20" stroke="currentColor" strokeWidth="1" />
    <path d="M12 7.5C10.5 4.5 7.5 4.5 7.5 6.3C7.5 7.5 10 7.5 12 7.5ZM12 7.5C13.5 4.5 16.5 4.5 16.5 6.3C16.5 7.5 14 7.5 12 7.5Z" stroke="currentColor" strokeWidth="1" />
  </svg>
);
