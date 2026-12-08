import React from 'react';
import { PALETTES } from '../data/catalog';
import type { GiftItemType, OrnamentStyle, PaletteKey } from '../types';

interface OrnamentArtProps {
  style: OrnamentStyle;
  colorKey: PaletteKey;
  size?: number;
}

export const OrnamentArtwork: React.FC<OrnamentArtProps> = ({
  style,
  colorKey,
  size = 64,
}) => {
  const pal = PALETTES[colorKey] ?? PALETTES.champagne;
  const uid = `orn-${style}-${colorKey}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-g`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.82" />
          <stop offset="28%" stopColor={pal.hex} />
          <stop offset="100%" stopColor={pal.emissive} />
        </radialGradient>
        <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="80" y2="80">
          <stop offset="0%" stopColor="#fff2c2" />
          <stop offset="50%" stopColor="#e4b961" />
          <stop offset="100%" stopColor="#9c7224" />
        </linearGradient>
      </defs>

      {style === 'bauble' && (
        <>
          <circle cx="40" cy="14" r="4.5" stroke={`url(#${uid}-gold)`} strokeWidth="2.4" />
          <rect x="33" y="18" width="14" height="7" rx="2.5" fill={`url(#${uid}-gold)`} />
          <circle cx="40" cy="48" r="24" fill={`url(#${uid}-g)`} stroke={pal.accent} strokeOpacity="0.45" />
          <path d="M17 48C26 53 54 53 63 48" stroke={`url(#${uid}-gold)`} strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="32" cy="38" rx="6" ry="9" transform="rotate(-24 32 38)" fill="#ffffff" fillOpacity="0.28" />
        </>
      )}

      {style === 'star' && (
        <>
          <line x1="40" y1="7" x2="40" y2="17" stroke={`url(#${uid}-gold)`} strokeWidth="2" />
          <path
            d="M40 14L46.8 31.2L65 32.8L51.1 44.5L55.5 62.5L40 52.8L24.5 62.5L28.9 44.5L15 32.8L33.2 31.2L40 14Z"
            fill={`url(#${uid}-g)`}
            stroke={`url(#${uid}-gold)`}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="40" cy="41" r="5" fill="#fff7dc" fillOpacity="0.85" />
        </>
      )}

      {style === 'bell' && (
        <>
          <circle cx="40" cy="14" r="4.5" stroke={`url(#${uid}-gold)`} strokeWidth="2.4" />
          <path
            d="M40 19C28 19 23 29 22 44C21.5 51 17 55 15 58H65C63 55 58.5 51 58 44C57 29 52 19 40 19Z"
            fill={`url(#${uid}-g)`}
            stroke={`url(#${uid}-gold)`}
            strokeWidth="2"
          />
          <circle cx="40" cy="63" r="5.5" fill={`url(#${uid}-gold)`} />
          <path d="M29 31C30 26 33 23 36 22" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}

      {style === 'snowflake' && (
        <g stroke={pal.accent} strokeWidth="2.6" strokeLinecap="round">
          <line x1="40" y1="12" x2="40" y2="68" />
          <line x1="15.7" y1="26" x2="64.3" y2="54" />
          <line x1="64.3" y1="26" x2="15.7" y2="54" />
          <path d="M34 19L40 25L46 19" />
          <path d="M34 61L40 55L46 61" />
          <path d="M20 35L27 33L25 25" />
          <path d="M60 45L53 47L55 55" />
          <path d="M55 25L53 33L60 35" />
          <path d="M25 55L27 47L20 45" />
          <circle cx="40" cy="40" r="6" fill={pal.hex} stroke="#ffffff" strokeWidth="1.8" />
        </g>
      )}

      {style === 'lantern' && (
        <>
          <circle cx="40" cy="11" r="4" stroke={`url(#${uid}-gold)`} strokeWidth="2.2" />
          <path d="M26 24L40 15L54 24H26Z" fill={`url(#${uid}-gold)`} />
          <rect x="26" y="24" width="28" height="36" rx="4" fill="#ffe6a8" fillOpacity="0.88" stroke={`url(#${uid}-gold)`} strokeWidth="2.6" />
          <line x1="40" y1="24" x2="40" y2="60" stroke={`url(#${uid}-gold)`} strokeWidth="2" />
          <ellipse cx="40" cy="44" rx="5.5" ry="9" fill="#ff9d2e" />
          <ellipse cx="40" cy="46" rx="2.8" ry="5" fill="#fffbe6" />
          <rect x="22" y="60" width="36" height="6" rx="3" fill={`url(#${uid}-gold)`} />
        </>
      )}

      {style === 'letter' && (
        <>
          <rect x="13" y="21" width="54" height="38" rx="5" fill="#f7eedc" stroke={`url(#${uid}-gold)`} strokeWidth="2.2" />
          <path d="M15 23L40 43L65 23" stroke="#cbb082" strokeWidth="2" strokeLinejoin="round" />
          <path d="M15 57L32 41" stroke="#d9c39b" strokeWidth="1.6" />
          <path d="M65 57L48 41" stroke="#d9c39b" strokeWidth="1.6" />
          <circle cx="40" cy="43" r="8.5" fill={pal.hex} stroke={`url(#${uid}-gold)`} strokeWidth="1.8" />
          <path d="M40 38.5L41.4 41.5L44.6 42L42.2 44.1L42.9 47.2L40 45.6L37.1 47.2L37.8 44.1L35.4 42L38.6 41.5L40 38.5Z" fill="#fff2cf" />
        </>
      )}
    </svg>
  );
};

interface GiftItemArtProps {
  item: GiftItemType;
  colorKey: PaletteKey;
  size?: number;
}

export const GiftItemArtwork: React.FC<GiftItemArtProps> = ({
  item,
  colorKey,
  size = 76,
}) => {
  const pal = PALETTES[colorKey] ?? PALETTES.ruby;
  const uid = `item-${item}-${colorKey}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-gold`} x1="10" y1="10" x2="86" y2="86">
          <stop offset="0%" stopColor="#fff2c4" />
          <stop offset="50%" stopColor="#e4ba64" />
          <stop offset="100%" stopColor="#9c7224" />
        </linearGradient>
        <radialGradient id={`${uid}-bg`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={pal.hex} stopOpacity="0.34" />
          <stop offset="100%" stopColor={pal.hex} stopOpacity="0" />
        </radialGradient>
      </defs>

      <circle cx="48" cy="48" r="44" fill={`url(#${uid}-bg)`} />

      {item === 'mulled-wine' && (
        <>
          <path d="M36 22C36 17 41 16 40 11" stroke="#ffdba3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          <path d="M48 20C48 15 53 14 52 9" stroke="#ffdba3" strokeWidth="2.2" strokeLinecap="round" opacity="0.8" />
          <path d="M27 32H63V56C63 67 55 75 45 75C35 75 27 67 27 56V32Z" fill="#7d132b" stroke={`url(#${uid}-gold)`} strokeWidth="2.5" />
          <path d="M63 39H69C73 39 76 42 76 46.5C76 51 73 54 69 54H63" stroke={`url(#${uid}-gold)`} strokeWidth="2.8" />
          <circle cx="38" cy="34" r="6.5" fill="#f29238" stroke="#ffe1a8" strokeWidth="1.5" />
          <rect x="49" y="21" width="5" height="22" rx="2" transform="rotate(20 49 21)" fill="#8a4b25" stroke="#d9a06c" strokeWidth="1.2" />
          <ellipse cx="45" cy="79" rx="22" ry="4" fill="#e4ba64" fillOpacity="0.3" />
        </>
      )}

      {item === 'scarf' && (
        <>
          <rect x="24" y="24" width="48" height="20" rx="10" fill={pal.hex} stroke={`url(#${uid}-gold)`} strokeWidth="2.2" />
          <path d="M34 40V75H50V40" fill={pal.hex} stroke={`url(#${uid}-gold)`} strokeWidth="2.2" />
          <path d="M52 40V68H66V40" fill={pal.emissive} stroke={`url(#${uid}-gold)`} strokeWidth="2" />
          <line x1="34" y1="66" x2="50" y2="66" stroke="#fff0c9" strokeWidth="3" />
          <line x1="52" y1="60" x2="66" y2="60" stroke="#fff0c9" strokeWidth="2.5" />
          <path d="M37 75V82M42 75V82M47 75V82M56 68V75M62 68V75" stroke={`url(#${uid}-gold)`} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}

      {item === 'vinyl' && (
        <>
          <rect x="16" y="22" width="44" height="52" rx="4" fill={pal.hex} stroke={`url(#${uid}-gold)`} strokeWidth="2.2" />
          <circle cx="58" cy="48" r="24" fill="#161820" stroke="#454b5e" strokeWidth="2" />
          <circle cx="58" cy="48" r="18" stroke="#2c3140" strokeWidth="1.4" />
          <circle cx="58" cy="48" r="13" stroke="#2c3140" strokeWidth="1.4" />
          <circle cx="58" cy="48" r="8" fill={`url(#${uid}-gold)`} />
          <circle cx="58" cy="48" r="2.2" fill="#161820" />
          <path d="M28 36L32 45L42 46L34 52L36 61L28 56L20 61L22 52L14 46L24 45L28 36Z" fill="#fff1c7" opacity="0.8" transform="scale(0.62) translate(22 36)" />
        </>
      )}

      {item === 'candle' && (
        <>
          <path d="M48 14C53 22 55 28 48 34C41 28 43 22 48 14Z" fill="#ffad3b" />
          <path d="M48 21C50.5 25 51 28 48 32C45 28 45.5 25 48 21Z" fill="#fffbe0" />
          <rect x="29" y="38" width="38" height="40" rx="6" fill={pal.hex} fillOpacity="0.88" stroke={`url(#${uid}-gold)`} strokeWidth="2.4" />
          <rect x="35" y="49" width="26" height="18" rx="2.5" fill="#f7eed9" stroke={`url(#${uid}-gold)`} strokeWidth="1.5" />
          <line x1="40" y1="56" x2="56" y2="56" stroke="#7c623a" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="43" y1="61" x2="53" y2="61" stroke="#a68a5c" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {item === 'polaroid' && (
        <>
          <rect x="20" y="16" width="56" height="64" rx="4" fill="#faf4e8" stroke={`url(#${uid}-gold)`} strokeWidth="2" />
          <rect x="26" y="22" width="44" height="39" rx="2" fill="#0d1e38" />
          <path d="M48 29L36 53H60L48 29Z" fill="#1b5e40" />
          <circle cx="48" cy="28" r="3" fill="#ffe494" />
          <circle cx="35" cy="34" r="1.5" fill="#ffffff" />
          <circle cx="60" cy="31" r="1.8" fill="#ffe6a8" />
          <circle cx="58" cy="41" r="1.3" fill="#ffffff" />
          <line x1="34" y1="70" x2="62" y2="70" stroke="#bfa47a" strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {item === 'gingerbread' && (
        <>
          <path d="M20 47L48 22L76 47V76H20V47Z" fill="#9c5c31" stroke="#fff4dc" strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M16 49L48 20L80 49" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="41" y="55" width="14" height="21" rx="7" fill="#592e14" stroke="#fff4dc" strokeWidth="2" />
          <circle cx="32" cy="56" r="5" fill="#ffd98a" stroke="#fff4dc" strokeWidth="2" />
          <circle cx="64" cy="56" r="5" fill="#ffd98a" stroke="#fff4dc" strokeWidth="2" />
          <circle cx="48" cy="38" r="4" fill="#d9384e" stroke="#fff4dc" strokeWidth="1.5" />
        </>
      )}

      {item === 'star-jar' && (
        <>
          <rect x="35" y="17" width="26" height="9" rx="3" fill={`url(#${uid}-gold)`} />
          <path d="M31 28H65C69 34 71 42 71 54C71 69 62 77 48 77C34 77 25 69 25 54C25 42 27 34 31 28Z" fill="#182a4a" fillOpacity="0.65" stroke="#d9ebff" strokeWidth="2.2" />
          <circle cx="41" cy="46" r="4" fill="#ffe794" />
          <circle cx="55" cy="54" r="5" fill="#ffd166" />
          <circle cx="43" cy="63" r="3.5" fill="#fff7d6" />
          <circle cx="54" cy="40" r="2.6" fill="#ffffff" />
          <circle cx="36" cy="57" r="2.2" fill="#ffe194" />
        </>
      )}

      {item === 'snowglobe' && (
        <>
          <circle cx="48" cy="44" r="27" fill="#132b4d" fillOpacity="0.78" stroke="#dceeff" strokeWidth="2.4" />
          <path d="M27 56C35 52 61 52 69 56C65 65 57 70 48 70C39 70 31 65 27 56Z" fill="#e6f2ff" />
          <path d="M48 27L37 53H59L48 27Z" fill="#175c3e" />
          <circle cx="48" cy="26" r="2.8" fill="#ffe48f" />
          <circle cx="36" cy="36" r="1.8" fill="#ffffff" />
          <circle cx="60" cy="34" r="1.6" fill="#ffffff" />
          <circle cx="33" cy="47" r="1.5" fill="#ffffff" />
          <circle cx="62" cy="46" r="2" fill="#ffffff" />
          <path d="M29 69H67L71 79H25L29 69Z" fill={`url(#${uid}-gold)`} />
        </>
      )}
    </svg>
  );
};
