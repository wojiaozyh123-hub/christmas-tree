import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GlyphArchive,
  GlyphAtmosphere,
  GlyphHangGift,
  GlyphMusicBox,
  GlyphPolaroid,
  GlyphShareLink,
  GlyphSnowfall,
  GlyphWishStar,
} from './components/GalleryGlyphs';
import { GiftInspectModal } from './components/GiftInspectModal';
import { PlacementStudio } from './components/PlacementStudio';
import { PolaroidModal } from './components/PolaroidModal';
import { PublishModal } from './components/PublishModal';
import { WishesDrawer } from './components/WishesDrawer';
import { getPublicSiteUrl, SITE_CONFIG } from './config';
import {
  getGiftItemSpec,
  getOrnamentSpec,
  SCENE_THEME_LIST,
  SCENE_THEMES,
} from './data/catalog';
import { ChristmasTreeScene } from './scene/ChristmasTreeScene';
import {
  computeAutoBoxPosition,
  computeAutoOrnamentPosition,
  createGiftFromDraft,
  fetchAllPublicGifts,
  getSparkledIds,
  readGiftParcelFromLocation,
  saveLocalGift,
  toggleSparkleId,
} from './services/githubStorage';
import { soundEngine } from './services/soundEngine';
import type {
  GiftDraftInput,
  HoveredGiftInfo,
  LivePlacementPreview,
  SceneTheme,
  TreeGift,
} from './types';

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChristmasTreeScene | null>(null);

  const [gifts, setGifts] = useState<TreeGift[]>([]);
  const [syncing, setSyncing] = useState(true);
  const [syncedLive, setSyncedLive] = useState(false);

  const [theme, setTheme] = useState<SceneTheme>('candlelit');
  const [themeOpen, setThemeOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(false);

  const [hoveredGift, setHoveredGift] = useState<HoveredGiftInfo | null>(null);
  const [starHoverPos, setStarHoverPos] = useState<{ x: number; y: number } | null>(null);

  const [selectedGift, setSelectedGift] = useState<TreeGift | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [livePreview, setLivePreview] = useState<LivePlacementPreview>({
    placement: 'ornament',
    ornamentStyle: 'bauble',
    giftItem: 'mulled-wine',
    colorKey: 'ruby',
    ribbonColorKey: 'pearl',
    ornamentPos: { heightRatio: 0.56, angle: 1.45 },
    boxPos: { radius: 2.1, angle: 1.35, scale: 1.0, rotationY: -0.85 },
  });

  const [justCreatedGift, setJustCreatedGift] = useState<TreeGift | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [polaroidCaption, setPolaroidCaption] = useState('');

  const [sparkledIds, setSparkledIds] = useState<Set<string>>(() => getSparkledIds());
  const [ownerUnlocked, setOwnerUnlocked] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('owner') === '1';
  });

  const [whisper, setWhisper] = useState<string | null>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const lastHoveredIdRef = useRef<string | null>(null);

  const showWhisper = useCallback((msg: string, ms = 2800) => {
    setWhisper(msg);
    if (whisperTimerRef.current) window.clearTimeout(whisperTimerRef.current);
    whisperTimerRef.current = window.setTimeout(() => setWhisper(null), ms);
  }, []);

  const refreshPublicGifts = useCallback(
    async (silent = false) => {
      setSyncing(true);
      const res = await fetchAllPublicGifts();
      const parcelGift = readGiftParcelFromLocation();
      let merged = res.gifts;
      if (parcelGift) {
        const exists = merged.some((g) => g.id === parcelGift.id);
        if (!exists) {
          saveLocalGift(parcelGift);
          merged = [parcelGift, ...merged];
        }
      }
      setGifts(merged);
      setSyncedLive(res.syncedLive);
      setSyncing(false);

      if (!silent) {
        showWhisper(`已同步 · 共 ${merged.length} 份冬夜来信`);
      }
      return { merged, parcelGift };
    },
    [showWhisper]
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const treeScene = new ChristmasTreeScene(container, {
      onSelectGift: (gift) => {
        soundEngine.playUnwrapChord();
        setSelectedGift(gift);
      },
      onHoverGift: (info) => {
        setHoveredGift(info);
        const nextId = info?.gift.id ?? null;
        if (nextId && nextId !== lastHoveredIdRef.current) {
          soundEngine.playOrnamentChime(info?.gift.ornamentPos?.heightRatio ?? 0.35);
        }
        lastHoveredIdRef.current = nextId;
      },
      onStarHover: (hovered, x, y) => {
        if (hovered && x !== undefined && y !== undefined) {
          setStarHoverPos({ x, y });
        } else {
          setStarHoverPos(null);
        }
      },
      onStarClick: () => {
        soundEngine.playWishGlissando();
        showWhisper('流星划过冬夜海面');
      },
      onTreeTouch: (heightRatio) => {
        soundEngine.playOrnamentChime(heightRatio);
      },
      onSeaTouch: () => {
        soundEngine.playSnowShimmer();
      },
      onLiveSpotChange: (spot) => {
        soundEngine.playOrnamentChime(spot.ornamentPos?.heightRatio ?? 0.45);
        setLivePreview((prev) => ({
          ...prev,
          ornamentPos: spot.ornamentPos ?? prev.ornamentPos,
          boxPos: spot.boxPos ?? prev.boxPos,
        }));
      },
    });

    sceneRef.current = treeScene;
    return () => {
      treeScene.dispose();
      sceneRef.current = null;
    };
  }, [showWhisper]);

  useEffect(() => {
    let active = true;
    (async () => {
      const { merged, parcelGift } = await refreshPublicGifts(true);
      if (!active) return;

      const params = new URLSearchParams(window.location.search);
      const targetGiftId = params.get('gift');

      if (parcelGift) {
        sceneRef.current?.syncGifts(merged, parcelGift.id);
        setTimeout(() => {
          sceneRef.current?.setSelectedGift(parcelGift.id);
          setSelectedGift(parcelGift);
          showWhisper(`收到来自 ${parcelGift.sender} 的冬夜来礼`, 4000);
        }, 1200);
      } else if (targetGiftId) {
        sceneRef.current?.syncGifts(merged);
        const found = merged.find((g) => g.id === targetGiftId);
        if (found) {
          setTimeout(() => {
            sceneRef.current?.setSelectedGift(found.id);
            setSelectedGift(found);
          }, 900);
        }
      } else {
        sceneRef.current?.syncGifts(merged);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshPublicGifts, showWhisper]);

  useEffect(() => {
    if (gifts.length > 0) {
      sceneRef.current?.syncGifts(gifts);
    }
  }, [gifts]);

  useEffect(() => {
    if (studioOpen) {
      sceneRef.current?.setLivePreview(livePreview);
    } else {
      sceneRef.current?.setLivePreview(null);
    }
  }, [studioOpen, livePreview]);

  useEffect(() => {
    const onFocus = () => {
      refreshPublicGifts(true);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshPublicGifts]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (studioOpen) {
          setStudioOpen(false);
          sceneRef.current?.resetCamera();
        } else if (selectedGift) {
          setSelectedGift(null);
          sceneRef.current?.resetCamera();
        } else if (drawerOpen) {
          setDrawerOpen(false);
          sceneRef.current?.resetCamera();
        } else if (snapshotUrl) {
          setSnapshotUrl(null);
        } else if (themeOpen) {
          setThemeOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studioOpen, selectedGift, drawerOpen, snapshotUrl, themeOpen]);

  const openPlacementStudio = (initialPlacement: 'ornament' | 'box' = 'ornament') => {
    setThemeOpen(false);
    setSelectedGift(null);
    setDrawerOpen(false);
    const autoOrn = computeAutoOrnamentPosition(gifts);
    const autoBox = computeAutoBoxPosition(gifts);
    const startOrn = {
      heightRatio: Math.max(0.32, Math.min(0.72, autoOrn.heightRatio)),
      angle: 1.48,
    };
    const startBox = { ...autoBox, radius: 2.1, angle: 1.38, rotationY: -0.9 };
    const nextPreview: LivePlacementPreview = {
      ...livePreview,
      placement: initialPlacement,
      ornamentPos: startOrn,
      boxPos: startBox,
    };
    setLivePreview(nextPreview);
    setStudioOpen(true);
    sceneRef.current?.focusCameraForPlacement(
      initialPlacement,
      initialPlacement === 'ornament' ? startOrn.angle : startBox.angle,
      startOrn.heightRatio
    );
  };

  const handleCloseStudio = () => {
    setStudioOpen(false);
    sceneRef.current?.setLivePreview(null);
    sceneRef.current?.resetCamera();
  };

  const handleCreateGift = (draft: GiftDraftInput) => {
    const newGift = createGiftFromDraft(draft, gifts);
    saveLocalGift(newGift);
    const nextGifts = [newGift, ...gifts];
    setGifts(nextGifts);
    setStudioOpen(false);
    sceneRef.current?.setLivePreview(null);

    sceneRef.current?.syncGifts(nextGifts, newGift.id);
    sceneRef.current?.flyToGiftId(newGift.id);
    soundEngine.playWishGlissando();

    window.setTimeout(() => {
      setJustCreatedGift(newGift);
    }, 1050);
  };

  const handleThemeChange = (next: SceneTheme) => {
    setTheme(next);
    sceneRef.current?.setTheme(next);
    setThemeOpen(false);
    soundEngine.playOrnamentChime(0.7);
    showWhisper(SCENE_THEMES[next].name);
  };

  const handleToggleMusic = () => {
    const playing = soundEngine.toggleMusic();
    setMusicOn(playing);
    showWhisper(playing ? '八音盒 · 启' : '八音盒 · 止');
  };

  const handleSnowburst = () => {
    sceneRef.current?.triggerSnowburst();
    soundEngine.playSnowShimmer();
    showWhisper('落雪渐厚 · 轻点松枝可抖落');
  };

  const handleWishStar = () => {
    sceneRef.current?.triggerWishSpectacle();
    soundEngine.playWishGlissando();
    showWhisper('星愿已寄');
  };

  const handleRandomUnwrap = () => {
    if (gifts.length === 0) return;
    const pool = gifts.filter((g) => g.id !== selectedGift?.id);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? gifts[0];
    soundEngine.playUnwrapChord();
    sceneRef.current?.setSelectedGift(chosen.id);
    setSelectedGift(chosen);
  };

  const handleCapturePolaroid = (customCaption = '') => {
    const dataUrl = sceneRef.current?.captureSnapshotDataUrl();
    if (!dataUrl) return;
    soundEngine.playOrnamentChime(0.85);
    setPolaroidCaption(customCaption || `${SITE_CONFIG.ownerName} · 冬夜留影`);
    setSnapshotUrl(dataUrl);
  };

  const handleShareSite = async () => {
    const url = getPublicSiteUrl();
    try {
      await navigator.clipboard.writeText(url);
      showWhisper('画卷链接已复制');
    } catch {
      window.prompt('复制网址分享给朋友：', url);
    }
  };

  const handleToggleSparkle = (gift: TreeGift) => {
    const added = toggleSparkleId(gift.id);
    setSparkledIds(getSparkledIds());
    if (added) {
      soundEngine.playOrnamentChime(0.9);
      showWhisper('已点亮一缕星火');
    }
  };

  const railHidden =
    studioOpen || drawerOpen || Boolean(selectedGift) || Boolean(justCreatedGift) || Boolean(snapshotUrl);

  return (
    <div className="gallery-root">
      {/* Uninterrupted Full-Bleed 3D Winter Painting */}
      <div ref={mountRef} className="canvas-viewport" />

      {/* Whisper-Subtle Exhibition Frame & Corner Crosshairs */}
      <div className="gallery-frame" aria-hidden="true">
        <span className="frame-tick tl" />
        <span className="frame-tick tr" />
        <span className="frame-tick bl" />
        <span className="frame-tick br" />
      </div>

      {/* Quiet Museum Plate Colophon (Top-Left, bare hairline Latin numerals — ZERO loud title!) */}
      <div className="gallery-colophon" aria-hidden="true">
        <span>N O E L</span>
        <i />
        <span>M M X X V I</span>
      </div>

      {/* Symmetrical Quiet Share Constellation Glyph (Bottom-Left) */}
      {!railHidden && (
        <button
          type="button"
          className="corner-glyph-btn"
          onClick={handleShareSite}
          aria-label="分享画卷网址"
        >
          <GlyphShareLink size={17} />
          <span className="glyph-whisper right">分享</span>
        </button>
      )}

      {/* ONE UNIFIED RESTRAINED ENGRAVED GLYPH RAIL ALONG THE RIGHT MARGIN (ZERO CAPSULES!) */}
      {!railHidden && (
        <nav className="gallery-rail" aria-label="画卷交互">
          {/* 1. Featured Primary Emblem: Hang a Gift / Write Blessing */}
          <button
            type="button"
            className="rail-glyph featured"
            onClick={() => openPlacementStudio('ornament')}
            aria-label="挂上礼物与祝福"
          >
            <span className="diamond-frame" aria-hidden="true" />
            <GlyphHangGift size={21} />
            <span className="glyph-whisper">赠礼</span>
          </button>

          <span className="rail-thread" aria-hidden="true" />

          {/* 2. Wish Star Meteor */}
          <button
            type="button"
            className="rail-glyph"
            onClick={handleWishStar}
            aria-label="许愿流星"
          >
            <GlyphWishStar size={19} />
            <span className="glyph-whisper">许愿</span>
          </button>

          {/* 3. Snowfall Intensify */}
          <button
            type="button"
            className="rail-glyph"
            onClick={handleSnowburst}
            aria-label="唤起落雪"
          >
            <GlyphSnowfall size={19} />
            <span className="glyph-whisper">落雪</span>
          </button>

          {/* 4. Atmosphere Pigment Orbs (Blooms 4 pure orbs horizontally left — zero box!) */}
          <div className="rail-theme-slot">
            <button
              type="button"
              className={`rail-glyph ${themeOpen ? 'active' : ''}`}
              onClick={() => setThemeOpen((v) => !v)}
              aria-label="切换极夜光影"
            >
              <GlyphAtmosphere size={19} />
              {!themeOpen && <span className="glyph-whisper">光影</span>}
            </button>

            {themeOpen && (
              <div className="pigment-fan" role="menu">
                {SCENE_THEME_LIST.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`pigment-orb ${theme === t.key ? 'active' : ''}`}
                    style={{ background: t.swatch }}
                    title={t.name}
                    aria-label={t.name}
                    onClick={() => handleThemeChange(t.key)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 5. Winter Music Box */}
          <button
            type="button"
            className={`rail-glyph ${musicOn ? 'active' : ''}`}
            onClick={handleToggleMusic}
            aria-label={musicOn ? '关闭八音盒' : '开启八音盒'}
          >
            <GlyphMusicBox size={19} active={musicOn} />
            <span className="glyph-whisper">{musicOn ? '静音' : '音律'}</span>
          </button>

          <span className="rail-thread short" aria-hidden="true" />

          {/* 6. Letters & Gifts Archive */}
          <button
            type="button"
            className="rail-glyph"
            onClick={() => {
              setDrawerOpen(true);
              sceneRef.current?.focusCameraForArchive();
            }}
            aria-label="浏览全部来信与藏礼"
          >
            <GlyphArchive size={19} />
            <em className="glyph-num">{gifts.length}</em>
            <span className="glyph-whisper">来信</span>
          </button>

          {/* 7. Archival Polaroid Print */}
          <button
            type="button"
            className="rail-glyph"
            onClick={() => handleCapturePolaroid()}
            aria-label="留影印片"
          >
            <GlyphPolaroid size={19} />
            <span className="glyph-whisper">留影</span>
          </button>
        </nav>
      )}

      {/* Bare Whisper Status Line along Bottom Margin (Zero Box, Pure Moonlight Typography) */}
      {whisper && (
        <div className="gallery-whisper-status" role="status">
          {whisper}
        </div>
      )}

      {/* Pure Bare Whisper Caption on 3D Ornament / Box Hover (Zero Tooltip Box!) */}
      {hoveredGift && !studioOpen && !selectedGift && (
        <div
          className="bare-hover-caption"
          style={{
            left: Math.min(window.innerWidth - 220, Math.max(24, hoveredGift.screenX + 18)),
            top: Math.max(24, hoveredGift.screenY - 12),
          }}
        >
          <strong>{hoveredGift.gift.sender}</strong>
          <span>
            {hoveredGift.gift.placement === 'ornament'
              ? getOrnamentSpec(hoveredGift.gift.ornamentStyle).name
              : getGiftItemSpec(hoveredGift.gift.giftItem).name}
          </span>
        </div>
      )}

      {starHoverPos && !studioOpen && !selectedGift && (
        <div
          className="bare-hover-caption"
          style={{
            left: Math.min(window.innerWidth - 180, Math.max(24, starHoverPos.x + 18)),
            top: Math.max(24, starHoverPos.y - 12),
          }}
        >
          <strong>伯利恒星</strong>
          <span>轻点许愿</span>
        </div>
      )}

      {/* Architectural Right-Leaf Placement & Blessing Folio */}
      <PlacementStudio
        open={studioOpen}
        preview={livePreview}
        onUpdatePreview={setLivePreview}
        onFocusPlacement={(pl, ang, h) => sceneRef.current?.focusCameraForPlacement(pl, ang, h)}
        onClose={handleCloseStudio}
        onSubmit={handleCreateGift}
      />

      {/* Midnight Vellum Letterpress Inspect Folio */}
      <GiftInspectModal
        gift={selectedGift}
        sparkled={selectedGift ? sparkledIds.has(selectedGift.id) : false}
        ownerUnlocked={ownerUnlocked}
        onUnlockOwner={() => {
          setOwnerUnlocked(true);
          soundEngine.playUnwrapChord();
          showWhisper('火漆已启封');
        }}
        onToggleSparkle={handleToggleSparkle}
        onClose={() => {
          setSelectedGift(null);
          sceneRef.current?.resetCamera();
        }}
      />

      {/* Publish Folio */}
      <PublishModal
        gift={justCreatedGift}
        onRefreshPublic={() => {
          refreshPublicGifts(false);
        }}
        onOpenPolaroid={(cap) => handleCapturePolaroid(cap)}
        onClose={() => {
          setJustCreatedGift(null);
          sceneRef.current?.resetCamera();
        }}
      />

      {/* Winter Archive Folio */}
      <WishesDrawer
        open={drawerOpen}
        gifts={gifts}
        syncing={syncing}
        syncedLive={syncedLive}
        onRefresh={() => refreshPublicGifts(false)}
        onSelectGift={(gift) => {
          soundEngine.playUnwrapChord();
          sceneRef.current?.setSelectedGift(gift.id);
          setSelectedGift(gift);
        }}
        onRandomGift={handleRandomUnwrap}
        onOpenCreator={() => openPlacementStudio('ornament')}
        onClose={() => {
          setDrawerOpen(false);
          sceneRef.current?.resetCamera();
        }}
      />

      {/* Archival Polaroid Print Folio */}
      <PolaroidModal
        snapshotUrl={snapshotUrl}
        initialCaption={polaroidCaption}
        onClose={() => setSnapshotUrl(null)}
      />
    </div>
  );
};

export default App;
