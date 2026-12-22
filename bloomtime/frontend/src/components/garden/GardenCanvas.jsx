import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getDepthZIndex,
  getPerspectiveScale,
  validatePlacement,
} from '../../utils/campusGarden';
import { CampusBackground } from './CampusBackground';
import { FlowerDetails } from './FlowerDetails';
import { FlowerSprite } from './FlowerSprite';
import { GardenControls } from './GardenControls';
import { PlantingPreview } from './PlantingPreview';
import { PlantingZone } from './PlantingZone';

export function GardenCanvas({
  plantedFlowers = [],
  plantingMode = false,
  selectedInventoryFlower = null,
  onRequestPlanting,
  onCancelPlanting,
  onPlantAt,
  onMoveFlowerTo,
  onReturnFlower,
}) {
  const stageRef = useRef(null);
  const fullscreenHostRef = useRef(null);
  const toastTimerRef = useRef(null);
  const popTimerRef = useRef(null);

  const [zoom, setZoom] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoverPoint, setHoverPoint] = useState(null);
  const [selectedPlantedId, setSelectedPlantedId] = useState(null);
  const [movingFlower, setMovingFlower] = useState(null);
  const [recentlyPlantedId, setRecentlyPlantedId] = useState(null);
  const [feedbackToast, setFeedbackToast] = useState('');

  useEffect(() => {
    if (plantingMode) setSelectedPlantedId(null);
  }, [plantingMode]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const isInteractiveMode = Boolean(movingFlower) || (plantingMode && Boolean(selectedInventoryFlower));
  const activePreviewSlug = movingFlower?.flowerSlug || selectedInventoryFlower?.flowerSlug || null;

  const hoverValidation = useMemo(() => {
    if (!hoverPoint) return { valid: false, zoneId: null, reason: '' };
    return validatePlacement(hoverPoint, plantedFlowers, movingFlower?.id || null);
  }, [hoverPoint, plantedFlowers, movingFlower]);

  const renderedFlowers = useMemo(
    () =>
      [...plantedFlowers]
        .filter((f) => f.x !== null && f.y !== null)
        .sort((a, b) => (a.y || 0) - (b.y || 0))
        .map((flower, index) => ({
          flower,
          index,
          scale: getPerspectiveScale(flower.y || 70),
          zIndex: getDepthZIndex(flower.y || 70),
        })),
    [plantedFlowers],
  );

  const selectedPlantedFlower = useMemo(
    () => plantedFlowers.find((f) => f.id === selectedPlantedId) || null,
    [plantedFlowers, selectedPlantedId],
  );

  const modeBannerText = movingFlower
    ? `Moving ${movingFlower.flowerName} — pick a lawn spot`
    : selectedInventoryFlower
      ? `Planting ${selectedInventoryFlower.flowerName} — tap a green lawn`
      : 'Select a flower from your inventory';

  const showToast = (msg) => {
    setFeedbackToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setFeedbackToast(''), 2400);
  };

  const triggerPop = (id) => {
    setRecentlyPlantedId(id);
    if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    popTimerRef.current = window.setTimeout(() => setRecentlyPlantedId(null), 650);
  };

  const toNormalizedPoint = (event) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.round(((event.clientX - rect.left) / rect.width) * 1000) / 10,
      y: Math.round(((event.clientY - rect.top) / rect.height) * 1000) / 10,
    };
  };

  const handlePointerMove = (event) => {
    if (!isInteractiveMode) return;
    const pt = toNormalizedPoint(event);
    if (pt) setHoverPoint(pt);
  };

  const handlePointerUp = (event) => {
    if (!isInteractiveMode) return;
    const pt = toNormalizedPoint(event);
    if (!pt) return;
    setHoverPoint(pt);

    const check = validatePlacement(pt, plantedFlowers, movingFlower?.id || null);
    if (!check.valid || !check.zoneId) {
      showToast(check.reason);
      return;
    }

    if (movingFlower) {
      onMoveFlowerTo({ flowerId: movingFlower.id, x: pt.x, y: pt.y, zoneId: check.zoneId });
      triggerPop(movingFlower.id);
      setMovingFlower(null);
      setHoverPoint(null);
      showToast(`Moved ${movingFlower.flowerName} to its new spot`);
      return;
    }

    if (selectedInventoryFlower) {
      onPlantAt({ flower: selectedInventoryFlower, x: pt.x, y: pt.y, zoneId: check.zoneId });
      triggerPop(selectedInventoryFlower.id);
      setHoverPoint(null);
      showToast(`Planted ${selectedInventoryFlower.flowerName} on the YouCode lawn`);
    }
  };

  const handleFlowerClick = (event, flower) => {
    event.stopPropagation();
    if (isInteractiveMode) return;
    setSelectedPlantedId((prev) => (prev === flower.id ? null : flower.id));
  };

  const handleToggleFullscreen = async () => {
    const hostEl = fullscreenHostRef.current;
    if (!hostEl) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await hostEl.requestFullscreen();
    } catch {
      showToast('Fullscreen is unavailable in this viewport');
    }
  };

  return (
    <div
      ref={fullscreenHostRef}
      className={`flex flex-col gap-3 rounded-[2rem] border border-[#49634D]/15 bg-[#F4F2EC] p-3 shadow-sm sm:p-4 ${
        isFullscreen ? 'h-full justify-center bg-[#EEF2EC]' : ''
      }`}
    >
      <GardenControls
        plantingMode={plantingMode}
        movingMode={Boolean(movingFlower)}
        statusLabel={modeBannerText}
        zoom={zoom}
        isFullscreen={isFullscreen}
        onEnterPlanting={onRequestPlanting}
        onCancelMode={() => {
          setMovingFlower(null);
          setHoverPoint(null);
          onCancelPlanting();
        }}
        onZoomIn={() => setZoom((z) => Math.min(2, Math.round((z + 0.25) * 100) / 100))}
        onZoomOut={() => setZoom((z) => Math.max(1, Math.round((z - 0.25) * 100) / 100))}
        onResetZoom={() => setZoom(1)}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <div className="relative w-full overflow-auto rounded-[1.5rem] border border-[#49634D]/12 bg-[#FBFAF7]">
        <div className="relative mx-auto w-full origin-top-left transition-transform duration-200" style={{ width: `${zoom * 100}%` }}>
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => setHoverPoint(null)}
            onPointerUp={handlePointerUp}
            className={`relative aspect-[1672/941] w-full overflow-hidden select-none ${
              isInteractiveMode ? 'cursor-crosshair' : ''
            }`}
          >
            <CampusBackground />

            <PlantingZone
              visible={isInteractiveMode}
              hoveredZoneId={hoverValidation.valid ? hoverValidation.zoneId : null}
              showObstacles={isInteractiveMode}
            />

            {renderedFlowers.map(({ flower, index, scale, zIndex }) => (
              <button
                key={flower.id}
                type="button"
                onPointerUp={(e) => handleFlowerClick(e, flower)}
                aria-label={`${flower.flowerName} planted in the garden, ${flower.activity}`}
                className={`group absolute -translate-x-1/2 -translate-y-[88%] rounded-full p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#49634D] ${
                  isInteractiveMode && movingFlower?.id !== flower.id ? 'pointer-events-none' : ''
                } ${movingFlower?.id === flower.id ? 'opacity-45' : ''}`}
                style={{ left: `${flower.x}%`, top: `${flower.y}%`, width: '4.8%', zIndex }}
              >
                <span
                  className={`relative block aspect-[64/78] w-full transition-transform duration-200 group-hover:-translate-y-0.5 ${
                    recentlyPlantedId === flower.id ? 'animate-plant-pop' : ''
                  }`}
                  style={{ transform: `scale(${scale})`, transformOrigin: '50% 88%' }}
                >
                  <span
                    className={`absolute bottom-[4%] left-1/2 h-[22%] w-[78%] -translate-x-1/2 rounded-full border-2 border-[#49634D] bg-[#A8BFA0]/35 transition-opacity ${
                      selectedPlantedId === flower.id ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <FlowerSprite slug={flower.flowerSlug} sway swayOffset={index} className="h-full w-full" />
                </span>
              </button>
            ))}

            {isInteractiveMode && activePreviewSlug && (
              <PlantingPreview
                position={hoverPoint}
                slug={activePreviewSlug}
                valid={hoverValidation.valid}
                reason={hoverValidation.reason}
              />
            )}

            {feedbackToast && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-none absolute bottom-3 left-1/2 z-[980] -translate-x-1/2 rounded-full bg-[#263328]/92 px-4 py-1.5 text-xs font-medium text-[#FFF9F0] shadow-md"
              >
                {feedbackToast}
              </div>
            )}
          </div>
        </div>

        {selectedPlantedFlower && (
          <div className="hidden w-[290px] sm:absolute sm:right-3 sm:bottom-3 sm:z-[990] sm:block">
            <FlowerDetails
              flower={selectedPlantedFlower}
              onDismiss={() => setSelectedPlantedId(null)}
              onMoveRequested={(flower) => {
                setSelectedPlantedId(null);
                setMovingFlower(flower);
                showToast(`Tap a green lawn spot to move ${flower.flowerName}`);
              }}
              onReturnToInventory={(flower) => {
                setSelectedPlantedId(null);
                onReturnFlower(flower);
                showToast(`${flower.flowerName} returned to your inventory`);
              }}
            />
          </div>
        )}
      </div>

      {selectedPlantedFlower && (
        <div className="w-full sm:hidden">
          <FlowerDetails
            flower={selectedPlantedFlower}
            onDismiss={() => setSelectedPlantedId(null)}
            onMoveRequested={(flower) => {
              setSelectedPlantedId(null);
              setMovingFlower(flower);
              showToast(`Tap a green lawn spot to move ${flower.flowerName}`);
            }}
            onReturnToInventory={(flower) => {
              setSelectedPlantedId(null);
              onReturnFlower(flower);
              showToast(`${flower.flowerName} returned to your inventory`);
            }}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#556657]">
        <span>
          {isInteractiveMode
            ? 'Tap or click anywhere inside the sage-green lawns. Buildings, sidewalks, benches, lamps, and the YouCode sign are protected.'
            : 'Click any planted flower to inspect its focus session, move it, or return it to your inventory.'}
        </span>
        <span className="font-mono-num text-[11px] text-[#49634D]">
          {plantedFlowers.length} planted · 1672 × 941 campus
        </span>
      </div>
    </div>
  );
}
