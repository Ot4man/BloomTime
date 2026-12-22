import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CLEAN_CAMPUS_IMAGE_PATH,
  GRID_COLS,
  GRID_ROWS,
  PLANT_CATALOG,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  buildTerrainTiles,
  checkFootprintPlacement,
  computeIsoGardenLevel,
  createInitialGardenState,
  getFootprintCoords,
  getPlantDef,
  getTileDiamond,
  gridToScreen,
  loadGardenState,
  saveGardenState,
  screenToGrid,
} from '../../game/isometricGrid';
import { IsoPlantSvg } from './IsoPlantSvg';

export function IsoGardenWorld() {
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const panStateRef = useRef({ startX: 0, startY: 0, originX: 0, originY: 0, moved: 0 });
  const toastTimerRef = useRef(null);

  const [gardenState, setGardenState] = useState(() => loadGardenState());
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [toolMode, setToolMode] = useState('SELECT');
  const [catalogTab, setCatalogTab] = useState('FLOWER');
  const [hoveredTile, setHoveredTile] = useState(null);
  const [selectedTile, setSelectedTile] = useState(null);
  const [selectedSeedId, setSelectedSeedId] = useState(null);
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [movingObject, setMovingObject] = useState(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [showTerrainGrid, setShowTerrainGrid] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState('');

  // Floating preview timer state
  const [durationMin, setDurationMin] = useState(25);
  const [timerState, setTimerState] = useState('IDLE');
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [clockNow, setClockNow] = useState(() => Date.now());

  const tiles = useMemo(() => buildTerrainTiles(gardenState.plantedObjects), [gardenState.plantedObjects]);
  const levelInfo = computeIsoGardenLevel(gardenState.xp);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2600);
  }, []);

  const persist = useCallback((next) => {
    setGardenState(saveGardenState(next));
  }, []);

  const fitCamera = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw <= 0 || vh <= 0) return;
    const scale = Math.max(0.4, Math.min(1.25, Math.round(Math.min((vw * 0.94) / WORLD_WIDTH, (vh * 0.88) / WORLD_HEIGHT) * 100) / 100));
    setZoom(scale);
    setPan({ x: Math.round((vw - WORLD_WIDTH * scale) / 2), y: Math.round((vh - WORLD_HEIGHT * scale) / 2 + 8) });
  }, []);

  useEffect(() => {
    fitCamera();
    window.addEventListener('resize', fitCamera);
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    const onKeyDown = (e) => {
      if (e.code === 'Space') setSpaceHeld(true);
      if (e.key === 'Escape') {
        setMovingObject(null);
        setSelectedTile(null);
        setSelectedObjectId(null);
        setConfirmRemoveId(null);
        setSettingsOpen(false);
        setToolMode('SELECT');
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') {
        setSpaceHeld(false);
        setIsPanning(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('resize', fitCamera);
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [fitCamera]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockNow(Date.now());
      if (timerState === 'RUNNING') {
        setRemainingSec((s) => {
          if (s <= 1) {
            setTimerState('IDLE');
            showToast('Focus block finished! (Reward economy activates in Phase 2.)');
            return durationMin * 60;
          }
          return s - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerState, durationMin, showToast]);

  const diamondPoints = (row, col) =>
    getTileDiamond(row, col)
      .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');

  const clientToTile = (clientX, clientY) => {
    const vp = viewportRef.current;
    if (!vp) return null;
    const rect = vp.getBoundingClientRect();
    const wx = (clientX - rect.left - pan.x) / zoom;
    const wy = (clientY - rect.top - pan.y) / zoom;
    const cont = screenToGrid(wx, wy);
    const row = Math.round(cont.row);
    const col = Math.round(cont.col);
    if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) return null;
    return tiles.find((t) => t.row === row && t.col === col) || null;
  };

  const plantOnTile = (tile, plantId) => {
    const def = getPlantDef(plantId);
    const qty = gardenState.inventory[plantId] || 0;
    if (qty <= 0) return;
    const check = checkFootprintPlacement(tile.row, tile.col, def.footprint, tiles);
    if (!check.valid) {
      showToast(check.reason);
      return;
    }
    const newObj = {
      id: `plt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      plantId,
      row: tile.row,
      col: tile.col,
      footprint: def.footprint,
      plantedAt: new Date().toISOString(),
    };
    const nextInv = { ...gardenState.inventory, [plantId]: qty - 1 };
    if (nextInv[plantId] <= 0) delete nextInv[plantId];
    persist({ ...gardenState, inventory: nextInv, plantedObjects: [...gardenState.plantedObjects, newObj] });
    setSelectedTile(null);
    if (!nextInv[plantId]) setSelectedSeedId(null);
    showToast(`Planted ${def.name}! Saved in localStorage.`);
  };

  const sortedObjects = useMemo(
    () =>
      [...gardenState.plantedObjects]
        .sort((a, b) => a.row + a.col - (b.row + b.col))
        .map((obj) => {
          const offset = obj.footprint === 2 ? 0.5 : 0;
          return {
            obj,
            anchor: gridToScreen(obj.row + offset, obj.col + offset),
            width: obj.footprint === 2 ? 84 : 44,
            zIndex: Math.round((obj.row + obj.col) * 10) + 100,
          };
        }),
    [gardenState.plantedObjects],
  );

  const selectedObj = gardenState.plantedObjects.find((o) => o.id === selectedObjectId) || null;

  return (
    <div ref={rootRef} className="relative h-dvh w-full overflow-hidden bg-[#A7C15D] select-none">
      <div
        ref={viewportRef}
        className={`absolute inset-0 overflow-hidden touch-none ${isPanning ? 'cursor-grabbing' : spaceHeld ? 'cursor-grab' : ''}`}
        onPointerDown={(e) => {
          if (e.button === 2) return;
          panStateRef.current = { startX: e.clientX, startY: e.clientY, originX: pan.x, originY: pan.y, moved: 0 };
          if (spaceHeld) setIsPanning(true);
        }}
        onPointerMove={(e) => {
          const p = panStateRef.current;
          const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
          if (e.buttons === 1 && (spaceHeld || (dist > 6 && toolMode === 'SELECT' && !movingObject))) {
            setIsPanning(true);
            p.moved = dist;
            setPan({ x: p.originX + (e.clientX - p.startX), y: p.originY + (e.clientY - p.startY) });
            return;
          }
          setHoveredTile(clientToTile(e.clientX, e.clientY));
        }}
        onPointerUp={(e) => {
          const wasPanning = isPanning || panStateRef.current.moved > 6;
          setIsPanning(false);
          if (wasPanning || e.button === 2) return;
          const tile = clientToTile(e.clientX, e.clientY);
          if (!tile) {
            setSelectedTile(null);
            setSelectedObjectId(null);
            return;
          }
          if (movingObject) {
            const check = checkFootprintPlacement(tile.row, tile.col, movingObject.footprint, tiles, movingObject.id);
            if (!check.valid) return showToast(check.reason);
            persist({
              ...gardenState,
              plantedObjects: gardenState.plantedObjects.map((o) =>
                o.id === movingObject.id ? { ...o, row: tile.row, col: tile.col } : o,
              ),
            });
            setMovingObject(null);
            setToolMode('SELECT');
            return showToast('Plant moved!');
          }
          if (tile.occupied && tile.plantedObjectId) {
            setSelectedTile(null);
            setSelectedObjectId(tile.plantedObjectId);
            setConfirmRemoveId(toolMode === 'REMOVE' ? tile.plantedObjectId : null);
            return;
          }
          if (tile.terrain !== 'GRASS') {
            setSelectedTile(null);
            return showToast('Plant only on green lawn tiles');
          }
          if (toolMode === 'PLANT' && selectedSeedId && (gardenState.inventory[selectedSeedId] || 0) > 0) {
            plantOnTile(tile, selectedSeedId);
            return;
          }
          setSelectedTile(tile);
          if (!selectedSeedId) {
            const first = Object.entries(gardenState.inventory).find(([, c]) => c > 0);
            setSelectedSeedId(first ? first[0] : null);
          }
        }}
        onWheel={(e) => {
          e.preventDefault();
          const vp = viewportRef.current;
          if (!vp) return;
          const rect = vp.getBoundingClientRect();
          const nextZoom = Math.max(0.45, Math.min(2.6, Math.round((zoom + (e.deltaY < 0 ? 0.14 : -0.14)) * 100) / 100));
          const vx = e.clientX - rect.left;
          const vy = e.clientY - rect.top;
          const wx = (vx - pan.x) / zoom;
          const wy = (vy - pan.y) / zoom;
          setZoom(nextZoom);
          setPan({ x: Math.round(vx - wx * nextZoom), y: Math.round(vy - wy * nextZoom) });
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          setMovingObject(null);
          setSelectedTile(null);
          setToolMode('SELECT');
        }}
      >
        <div
          className="relative origin-top-left"
          style={{ width: WORLD_WIDTH, height: WORLD_HEIGHT, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
        >
          <img
            src={CLEAN_CAMPUS_IMAGE_PATH}
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            alt="Clean empty YouCode Youssoufia isometric campus"
            draggable={false}
            className="pointer-events-none block h-full w-full select-none"
          />

          <svg viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`} className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
            {showTerrainGrid &&
              tiles.map((t) => (
                <polygon
                  key={t.id}
                  points={diamondPoints(t.row, t.col)}
                  fill={t.terrain === 'GRASS' ? 'rgba(104,180,96,0.22)' : 'rgba(180,140,120,0.16)'}
                  stroke={t.terrain === 'GRASS' ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.15)'}
                  strokeWidth="0.9"
                />
              ))}
            {hoveredTile &&
              getFootprintCoords(hoveredTile.row, hoveredTile.col, movingObject?.footprint || 1).map((c) => (
                <polygon
                  key={`${c.row}_${c.col}`}
                  points={diamondPoints(c.row, c.col)}
                  fill={hoveredTile.terrain === 'GRASS' ? 'rgba(168,191,160,0.34)' : 'rgba(181,86,108,0.28)'}
                  stroke={hoveredTile.terrain === 'GRASS' ? '#FFFFFF' : '#B5566C'}
                  strokeWidth="2"
                />
              ))}
            {selectedTile && (
              <polygon
                points={diamondPoints(selectedTile.row, selectedTile.col)}
                fill="rgba(73,99,77,0.24)"
                stroke="#FFFFFF"
                strokeWidth="2.4"
              />
            )}
          </svg>

          {sortedObjects.map(({ obj, anchor, width, zIndex }) => (
            <div
              key={obj.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-[92%]"
              style={{ left: anchor.x, top: anchor.y, width, zIndex }}
            >
              <div className="aspect-[80/96] w-full">
                <IsoPlantSvg plantId={obj.plantId} sway />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upper-left timer */}
      <div className="absolute top-3 left-3 z-30 flex flex-col gap-2">
        <Link to="/" className="storybook-panel inline-flex w-fit items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-[#35452E]">
          BloomTime
        </Link>
        <div className="storybook-panel w-[238px] rounded-2xl p-3">
          <p className="font-mono-num text-[11px] font-semibold text-[#718F43]">
            {new Date(clockNow).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
          </p>
          <p className="font-mono-num mt-1 text-3xl font-semibold text-[#35452E]">
            {String(Math.floor(remainingSec / 60)).padStart(2, '0')}:{String(remainingSec % 60).padStart(2, '0')}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1">
            {[5, 15, 25].map((d) => (
              <button
                key={d}
                type="button"
                disabled={timerState !== 'IDLE'}
                onClick={() => {
                  setDurationMin(d);
                  setRemainingSec(d * 60);
                }}
                className={`rounded-full py-1 text-[11px] font-semibold ${durationMin === d ? 'bg-[#718F43] text-[#FFF5DF]' : 'bg-[#F4E7CA] text-[#35452E]'}`}
              >
                {d}m
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            {timerState === 'RUNNING' ? (
              <button type="button" onClick={() => setTimerState('PAUSED')} className="storybook-btn-primary flex-1 rounded-full py-1.5 text-xs font-semibold">
                Pause
              </button>
            ) : (
              <button type="button" onClick={() => setTimerState('RUNNING')} className="storybook-btn-primary flex-1 rounded-full py-1.5 text-xs font-semibold">
                {timerState === 'PAUSED' ? 'Resume' : 'Start'}
              </button>
            )}
            {timerState !== 'IDLE' && (
              <button
                type="button"
                onClick={() => {
                  setTimerState('IDLE');
                  setRemainingSec(durationMin * 60);
                }}
                className="rounded-full border border-[#35452E]/22 bg-[#F4E7CA] px-3 py-1.5 text-xs font-semibold text-[#35452E]"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Upper-right status */}
      <div className="storybook-panel absolute top-3 right-3 z-30 hidden w-[212px] rounded-2xl px-3.5 py-2.5 sm:block">
        <p className="text-[10px] font-semibold tracking-wide text-[#5A6B4F] uppercase">
          Lv {levelInfo.level} · {levelInfo.title}
        </p>
        <p className="font-mono-num text-base font-semibold text-[#35452E]">{gardenState.xp} XP</p>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EADDC0]">
          <div className="h-full rounded-full bg-[#718F43]" style={{ width: `${levelInfo.progressPct}%` }} />
        </div>
        <div className="mt-2 grid grid-cols-2 text-[11px]">
          <span className="text-[#5A6B4F]">Focus</span>
          <span className="font-mono-num text-right font-semibold text-[#35452E]">{gardenState.focusMinutes}m</span>
          <span className="text-[#5A6B4F]">Planted</span>
          <span className="font-mono-num text-right font-semibold text-[#35452E]">{gardenState.plantedObjects.length}</span>
        </div>
        <p className="mt-1.5 text-[10px] text-[#5A6B4F]">Saved in localStorage (Phase 1)</p>
      </div>

      {/* Contextual planting menu */}
      {selectedTile && (
        <div className="storybook-panel absolute top-28 left-1/2 z-40 w-[290px] -translate-x-1/2 rounded-2xl p-3">
          <div className="flex items-center justify-between border-b border-[#35452E]/15 pb-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#35452E]">Seed Journal · Plant Here</h3>
              <p className="font-mono-num text-[10px] text-[#5A6B4F]">Row {selectedTile.row} · Col {selectedTile.col}</p>
            </div>
            <button type="button" onClick={() => setSelectedTile(null)} className="text-sm font-semibold text-[#5A6B4F]">×</button>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-[#EADDC0] p-0.5 text-[11px]">
            {['FLOWER', 'TREE', 'DECORATION'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCatalogTab(tab)}
                className={`rounded-full py-1 ${catalogTab === tab ? 'bg-[#FFF5DF] font-semibold text-[#35452E]' : 'text-[#5A6B4F]'}`}
              >
                {tab === 'FLOWER' ? 'Flowers' : tab === 'TREE' ? 'Trees' : 'Decor'}
              </button>
            ))}
          </div>
          <div className="mt-2 max-h-[200px] space-y-1.5 overflow-y-auto">
            {PLANT_CATALOG.filter((p) => p.category === catalogTab).map((item) => {
              const qty = gardenState.inventory[item.id] || 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={qty <= 0}
                  onClick={() => {
                    setSelectedSeedId(item.id);
                    setToolMode('PLANT');
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl border p-2 text-left disabled:opacity-60 ${selectedSeedId === item.id && qty > 0 ? 'border-[#718F43] bg-[#E8F0D8]' : 'border-[#35452E]/14 bg-[#FFFDF8]'}`}
                >
                  <div className="h-9 w-9 shrink-0"><IsoPlantSvg plantId={item.id} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-xs font-semibold text-[#35452E]">
                      <span>{item.name}</span>
                      <span className="text-[#718F43]">{qty > 0 ? `×${qty}` : `${item.xpCost} XP`}</span>
                    </div>
                    <p className="truncate text-[10px] text-[#5A6B4F]">{item.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
          {selectedSeedId && (
            <button
              type="button"
              onClick={() => plantOnTile(selectedTile, selectedSeedId)}
              className="storybook-btn-primary mt-2 w-full rounded-full py-1.5 text-xs font-semibold"
            >
              Plant {getPlantDef(selectedSeedId).name}
            </button>
          )}
        </div>
      )}

      {/* Selected plant actions */}
      {selectedObj && (
        <div className="storybook-panel absolute right-4 bottom-20 z-40 w-[232px] rounded-2xl p-3">
          <p className="font-display text-sm font-semibold text-[#35452E]">{getPlantDef(selectedObj.plantId).name}</p>
          {confirmRemoveId === selectedObj.id ? (
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  persist({
                    ...gardenState,
                    inventory: { ...gardenState.inventory, [selectedObj.plantId]: (gardenState.inventory[selectedObj.plantId] || 0) + 1 },
                    plantedObjects: gardenState.plantedObjects.filter((o) => o.id !== selectedObj.id),
                  });
                  setSelectedObjectId(null);
                  setConfirmRemoveId(null);
                  showToast('Returned plant to inventory');
                }}
                className="flex-1 rounded-full bg-[#8F3147] py-1.5 text-xs font-semibold text-[#FFF5DF]"
              >
                Confirm
              </button>
              <button type="button" onClick={() => setConfirmRemoveId(null)} className="rounded-full border border-[#35452E]/22 bg-[#F4E7CA] px-3 py-1.5 text-xs font-semibold text-[#35452E]">
                Cancel
              </button>
            </div>
          ) : (
            <div className="mt-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMovingObject(selectedObj);
                  setSelectedObjectId(null);
                  setToolMode('MOVE');
                }}
                className="storybook-btn-primary flex-1 rounded-full py-1.5 text-xs font-semibold"
              >
                Move
              </button>
              <button
                type="button"
                onClick={() => setConfirmRemoveId(selectedObj.id)}
                className="flex-1 rounded-full border border-[#8F3147]/30 bg-[#F9E3EB] py-1.5 text-xs font-semibold text-[#8F3147]"
              >
                Remove
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom floating toolbar */}
      <div className="absolute inset-x-0 bottom-3 z-30 flex flex-col items-center gap-2 px-2">
        {toast && <div className="rounded-full border border-[#FFF5DF]/25 bg-[#35452E]/94 px-3.5 py-1 text-[11px] font-medium text-[#FFF5DF]">{toast}</div>}
        <div className="storybook-panel flex flex-wrap items-center justify-center gap-1 rounded-full px-2 py-1.5">
          {['SELECT', 'PLANT', 'MOVE', 'REMOVE'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setToolMode(m)}
              className={`rounded-full px-2.5 py-1.5 text-xs font-semibold ${toolMode === m ? 'bg-[#718F43] text-[#FFF5DF]' : 'text-[#35452E] hover:bg-[#EADDC0]'}`}
            >
              {m.charAt(0) + m.slice(1).toLowerCase()}
            </button>
          ))}
          <button type="button" onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.2) * 100) / 100))} className="px-2 py-1 text-xs text-[#35452E]">−</button>
          <span className="font-mono-num text-[11px] text-[#35452E]">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(2.6, Math.round((z + 0.2) * 100) / 100))} className="px-2 py-1 text-xs text-[#35452E]">+</button>
          <button type="button" onClick={fitCamera} className="px-2 py-1 text-xs font-medium text-[#35452E]">Reset</button>
          <button
            type="button"
            onClick={() => (document.fullscreenElement ? document.exitFullscreen() : rootRef.current?.requestFullscreen())}
            className="px-2 py-1 text-xs font-medium text-[#35452E]"
          >
            {isFullscreen ? 'Exit' : 'Full'}
          </button>
          <button type="button" onClick={() => setSettingsOpen((v) => !v)} className="px-2 py-1 text-xs font-medium text-[#35452E]">
            Settings
          </button>
        </div>
      </div>

      {settingsOpen && (
        <div className="storybook-panel absolute right-3 bottom-20 z-40 w-[248px] rounded-2xl p-4">
          <button
            type="button"
            onClick={() => setShowTerrainGrid((v) => !v)}
            className="mb-2 flex w-full justify-between rounded-xl border border-[#35452E]/18 bg-[#FFFDF8] px-3 py-2 text-xs text-[#35452E]"
          >
            <span>Show terrain grid</span>
            <strong className="text-[#718F43]">{showTerrainGrid ? 'ON' : 'OFF'}</strong>
          </button>
          <button
            type="button"
            onClick={() => {
              persist(createInitialGardenState());
              setSettingsOpen(false);
              showToast('Campus reset to empty clean grass');
            }}
            className="w-full rounded-xl border border-[#8F3147]/25 bg-[#F9E3EB] px-3 py-2 text-xs font-semibold text-[#8F3147]"
          >
            Reset Empty Campus
          </button>
        </div>
      )}
    </div>
  );
}
