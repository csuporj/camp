import { useEffect, useLayoutEffect, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Tooltip,
  Popup,
  LayersControl,
  ScaleControl,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import type { Camping } from '../types';
import { formatDate } from '../campingUtils';

const INITIAL_BOUNDS_OPTIONS: L.FitBoundsOptions = { padding: [20, 20] };
const MAP_MAX_ZOOM = 17;
const TOPO_MAX_ZOOM = 16;

type MapRef = { current: L.Map | null };
type MarkerRefs = { current: Record<number, L.Marker | null> };
type PopupRef = { current: L.Popup | null };

interface CampingMapProps {
  campings: Camping[];
  visibleCampings: Camping[];
  hoveredCardId: number | null;
  focusedCardId: number | null;
  hoveredIconId: number | null;
  focusedIconId: number | null;
  selectedId: number | null;
  panningToId: number | null;
  mapRef: MapRef;
  markerRefs: MarkerRefs;
  popupRef: PopupRef;
  onBoundsChange: (bounds: L.LatLngBounds) => void;
  onMapClick: (event: L.LeafletMouseEvent) => void;
  onMapReady: (map: L.Map) => void;
  onPopupClose: () => void;
  onSelect: (camping: Camping) => void;
  onDoubleClick: (camping: Camping, event: L.LeafletMouseEvent) => void;
  onIconFocus: (id: number) => void;
  onIconBlur: (id: number) => void;
  onIconHoverStart: (id: number) => void;
  onIconHoverEnd: (id: number) => void;
}

function BoundsTracker({
  onBoundsChange,
  onMapClick,
  onMapReady,
  onPopupClose,
}: Pick<
  CampingMapProps,
  'onBoundsChange' | 'onMapClick' | 'onMapReady' | 'onPopupClose'
>) {
  const map = useMapEvents({
    moveend: () => onBoundsChange(map.getBounds()),
    zoomend: () => onBoundsChange(map.getBounds()),
    click: onMapClick,
    popupclose: onPopupClose,
    baselayerchange: (event) =>
      map.setMaxZoom(
        event.name === 'Hiking / Topo' ? TOPO_MAX_ZOOM : MAP_MAX_ZOOM
      ),
  });

  useEffect(() => {
    onMapReady(map);
    onBoundsChange(map.getBounds());
  }, [map, onBoundsChange, onMapReady]);

  return null;
}

function PinchMarkerPositioning({
  visibleCampings,
  markerRefs,
}: Pick<CampingMapProps, 'visibleCampings' | 'markerRefs'>) {
  const map = useMapEvents({
    move: (event) => {
      if (!('pinch' in event) || event.pinch !== true) return;

      for (const camping of visibleCampings) {
        const marker = markerRefs.current[camping.id];
        const element = marker?.getElement();
        if (!marker || !element) continue;

        const position = map
          .project(marker.getLatLng())
          .subtract(map.getPixelOrigin());
        L.DomUtil.setPosition(element, position);
      }
    },
  });

  return null;
}

const iconCache = new Map<string, L.DivIcon>();

function getPriceIcon(price: number, isSelected: boolean): L.DivIcon {
  const cacheKey = `${price}-${isSelected}`;
  let icon = iconCache.get(cacheKey);
  if (!icon) {
    icon = L.divIcon({
      className: 'price-marker-icon',
      html: `<div class="price-badge${isSelected ? ' highlighted' : ''}">${price}</div>`,
      iconSize: L.point(24, 24),
      iconAnchor: L.point(12, 12),
    });
    iconCache.set(cacheKey, icon);
  }
  return icon;
}

function getMarkerPriority(
  id: number,
  hoveredCardId: number | null,
  hoveredIconId: number | null,
  focusedIconId: number | null,
  focusedCardId: number | null,
  selectedId: number | null,
  panningToId: number | null
): number {
  if (id === panningToId) return 6;
  if (id === hoveredCardId) return 5;
  if (id === hoveredIconId) return 4;
  if (id === focusedIconId) return 3;
  if (id === focusedCardId) return 2;
  if (id === selectedId) return 1;
  return 0;
}

function getMarkerZIndexOffset(price: number): number {
  return (35 - price) * 1000;
}

export default function CampingMap({
  campings,
  visibleCampings,
  hoveredCardId,
  focusedCardId,
  hoveredIconId,
  focusedIconId,
  selectedId,
  panningToId,
  mapRef,
  markerRefs,
  popupRef,
  onBoundsChange,
  onMapClick,
  onMapReady,
  onPopupClose,
  onSelect,
  onDoubleClick,
  onIconFocus,
  onIconBlur,
  onIconHoverStart,
  onIconHoverEnd,
}: CampingMapProps) {
  const campingBounds = useMemo(
    () =>
      L.latLngBounds(
        campings.map((camping) => L.latLng(camping.lat, camping.lng))
      ),
    [campings]
  );

  useEffect(() => {
    for (const camping of visibleCampings) {
      const marker = markerRefs.current[camping.id];
      const element = marker?.getElement();
      if (!marker || !element) continue;

      const priority = getMarkerPriority(
        camping.id,
        hoveredCardId,
        hoveredIconId,
        focusedIconId,
        focusedCardId,
        selectedId,
        panningToId
      );

      for (let priorityLevel = 1; priorityLevel <= 6; priorityLevel += 1) {
        element.classList.toggle(
          `marker-priority-${priorityLevel}`,
          priorityLevel === priority
        );
      }
      element
        .querySelector('.price-badge')
        ?.classList.toggle('highlighted', priority > 0);
    }
  }, [
    focusedCardId,
    focusedIconId,
    hoveredCardId,
    hoveredIconId,
    markerRefs,
    panningToId,
    selectedId,
    visibleCampings,
  ]);

  useLayoutEffect(() => {
    for (const camping of visibleCampings) {
      const marker = markerRefs.current[camping.id];
      const tooltip = marker?.getTooltip();
      if (!marker || !tooltip) continue;

      const shouldShowTooltip =
        camping.id === hoveredIconId && camping.id !== selectedId;
      tooltip.setOpacity(shouldShowTooltip ? 1 : 0);

      if (shouldShowTooltip) {
        marker.openTooltip();
      } else {
        marker.closeTooltip();
      }
    }
  }, [hoveredIconId, markerRefs, selectedId, visibleCampings]);

  useEffect(() => {
    const cleanupFunctions: Array<() => void> = [];

    for (const camping of visibleCampings) {
      const marker = markerRefs.current[camping.id];
      const element = marker?.getElement();
      if (!marker || !element) continue;

      const handleFocus = () => {
        if (element.matches(':focus-visible')) {
          onIconFocus(camping.id);
        }
      };
      const handleKeyDown = () => {
        if (element.matches(':focus-visible')) {
          onIconFocus(camping.id);
        }
      };
      const handleBlur = () => onIconBlur(camping.id);
      const handlePointerEnter = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        onIconHoverStart(camping.id);
      };
      const handlePointerLeave = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return;
        onIconHoverEnd(camping.id);
      };

      element.addEventListener('focus', handleFocus);
      element.addEventListener('keydown', handleKeyDown);
      element.addEventListener('blur', handleBlur);
      element.addEventListener('pointerenter', handlePointerEnter);
      element.addEventListener('pointerleave', handlePointerLeave);
      cleanupFunctions.push(() => {
        element.removeEventListener('focus', handleFocus);
        element.removeEventListener('keydown', handleKeyDown);
        element.removeEventListener('blur', handleBlur);
        element.removeEventListener('pointerenter', handlePointerEnter);
        element.removeEventListener('pointerleave', handlePointerLeave);
      });
    }

    return () => cleanupFunctions.forEach((cleanup) => cleanup());
  }, [
    markerRefs,
    onIconBlur,
    onIconFocus,
    onIconHoverEnd,
    onIconHoverStart,
    visibleCampings,
  ]);

  const selectedCamping = campings.find(
    (camping) => camping.id === selectedId
  ) ?? null;
  const selectedPosition = useMemo(
    () =>
      selectedCamping
        ? L.latLng(selectedCamping.lat, selectedCamping.lng)
        : null,
    [selectedCamping]
  );

  return (
    <div className="map-wrapper">
      <MapContainer
        bounds={campingBounds}
        boundsOptions={INITIAL_BOUNDS_OPTIONS}
        maxZoom={MAP_MAX_ZOOM}
        doubleClickZoom={false}
        closePopupOnClick={false}
        style={{ height: '100%', width: '100%' }}
      >
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Standard">
            <TileLayer
              attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              detectRetina
            />
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer name="Hiking / Topo">
            <TileLayer
              attribution='&copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
              url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
              maxZoom={17}
              detectRetina
            />
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer name="Satellite">
            <TileLayer
              attribution="Tiles &copy; Esri"
              url="http://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}{r}"
              detectRetina
            />
          </LayersControl.BaseLayer>

          <LayersControl.Overlay name="Hiking Trails">
            <TileLayer
              attribution='&copy; <a href="https://waymarkedtrails.org">Waymarked Trails</a>'
              url="https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png"
              detectRetina
            />
          </LayersControl.Overlay>
        </LayersControl>

        <ScaleControl position="bottomleft" metric imperial={false} />

        <BoundsTracker
          onBoundsChange={onBoundsChange}
          onMapClick={onMapClick}
          onMapReady={onMapReady}
          onPopupClose={onPopupClose}
        />

        {visibleCampings.map((camping) => {
          return (
            <Marker
              key={camping.id}
              ref={(marker) => {
                markerRefs.current[camping.id] = marker;
              }}
              position={L.latLng(camping.lat, camping.lng)}
              icon={getPriceIcon(camping.price, camping.id === selectedId)}
              opacity={0.9}
              zIndexOffset={getMarkerZIndexOffset(camping.price)}
              bubblingMouseEvents={false}
              eventHandlers={{
                click: () => onSelect(camping),
                dblclick: (event) => onDoubleClick(camping, event),
              }}
            >
              <Tooltip
                direction="top"
                offset={L.point(0, -14)}
                opacity={0}
              >
                {camping.name}
              </Tooltip>
            </Marker>
          );
        })}

        <PinchMarkerPositioning
          visibleCampings={visibleCampings}
          markerRefs={markerRefs}
        />

        {selectedCamping && selectedPosition && (
          <Popup
            ref={popupRef}
            position={selectedPosition}
            offset={L.point(0, -4)}
            autoClose={false}
            closeOnClick={false}
            autoPan={false}
            keepInView={false}
          >
            <div>
              <div className="camping-popup-title">{selectedCamping.name}</div>
              <div>
                Price for one person with a small tent: {selectedCamping.price}{' '}
                €
              </div>
              <div>
                Website checked: {formatDate(selectedCamping.priceCheckedDate)}
              </div>
              {selectedCamping.website && (
                <a
                  href={selectedCamping.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="camping-popup-website text-decoration-none"
                >
                  Open website
                </a>
              )}
            </div>
          </Popup>
        )}
      </MapContainer>
      <div className="map-reset-control">
        <button
          type="button"
          className="map-reset-button"
          onClick={() =>
            mapRef.current?.fitBounds(campingBounds, INITIAL_BOUNDS_OPTIONS)
          }
          aria-label="Reset map zoom"
          title="Reset map zoom"
        >
          <span className="map-reset-text">
            Reset
            <br />
            zoom
          </span>
        </button>
      </div>
    </div>
  );
}
