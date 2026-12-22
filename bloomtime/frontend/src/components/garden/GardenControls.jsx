export function GardenControls({
  plantingMode = false,
  movingMode = false,
  statusLabel = '',
  zoom = 1,
  isFullscreen = false,
  onEnterPlanting,
  onCancelMode,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {!plantingMode && !movingMode ? (
          <button
            type="button"
            onClick={onEnterPlanting}
            className="inline-flex items-center gap-2 rounded-full bg-[#49634D] px-4 py-2 text-xs font-semibold text-[#FFF9F0] shadow-sm transition-colors hover:bg-[#3A503E] sm:text-sm"
          >
            Plant a Flower
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onCancelMode}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#8F3147] px-4 py-2 text-xs font-semibold text-[#FFF9F0] shadow-sm transition-colors hover:bg-[#732638] sm:text-sm"
            >
              {movingMode ? 'Cancel Move' : 'Done Planting'}
            </button>
            <span className="rounded-full border border-[#49634D]/20 bg-[#FFF9F0]/95 px-3 py-1.5 text-xs font-medium text-[#263328] shadow-sm">
              {statusLabel}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-1 rounded-full border border-[#49634D]/18 bg-[#FFF9F0]/95 p-1 shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={onZoomOut}
          disabled={zoom <= 1}
          aria-label="Zoom out campus garden"
          className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium text-[#263328] transition-colors hover:bg-[#A8BFA0]/30 disabled:opacity-40"
        >
          −
        </button>
        <span className="font-mono-num min-w-[44px] text-center text-xs font-medium text-[#263328]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          disabled={zoom >= 2}
          aria-label="Zoom in campus garden"
          className="flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium text-[#263328] transition-colors hover:bg-[#A8BFA0]/30 disabled:opacity-40"
        >
          +
        </button>
        <div className="mx-0.5 h-4 w-px bg-[#49634D]/15" />
        <button
          type="button"
          onClick={onResetZoom}
          aria-label="Reset campus zoom"
          className="flex h-8 items-center justify-center rounded-full px-2.5 text-xs font-medium text-[#49634D] transition-colors hover:bg-[#A8BFA0]/30"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen garden' : 'Enter fullscreen garden'}
          className="flex h-8 items-center justify-center rounded-full px-2.5 text-xs font-medium text-[#49634D] transition-colors hover:bg-[#A8BFA0]/30"
        >
          {isFullscreen ? 'Exit' : 'Full'}
        </button>
      </div>
    </div>
  );
}
