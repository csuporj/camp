import { useEffect, useMemo } from 'react';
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

const EUROPE_BOUNDS = L.latLngBounds(
  L.latLng(36.8, -9.8),
  L.latLng(47.5, 19.04)
);
const INITIAL_BOUNDS_OPTIONS: L.FitBoundsOptions = { padding: [20, 20] };

type MapRef = { current: L.Map | null };
type MarkerRefs = { current: Record<number, L.Marker | null> };
type PopupRef = { current: L.Popup | null };

interface CampingMapProps {
  campings: Camping[];
  visibleCampings: Camping[];
  hoveredId: number | null;
  selectedId: number | null;
  mapRef: MapRef;
  markerRefs: MarkerRefs;
  popupRef: PopupRef;
  onBoundsChange: (bounds: L.LatLngBounds) => void;
  onMapClick: (event: L.LeafletMouseEvent) => void;
  onMapReady: (map: L.Map) => void;
  onPopupClose: () => void;
  onSelect: (camping: Camping) => void;
  onDoubleClick: (camping: Camping, event: L.LeafletMouseEvent) => void;
  onHoverStart: (id: number) => void;
  onHoverEnd: (id: number) => void;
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
  });

  useEffect(() => {
    onMapReady(map);
    onBoundsChange(map.getBounds());
  }, [map, onBoundsChange, onMapReady]);

  return null;
}

const iconCache = new Map<number, L.DivIcon>();

function getPriceIcon(price: number): L.DivIcon {
  let icon = iconCache.get(price);
  if (!icon) {
    icon = L.divIcon({
      className: 'price-marker-icon',
      html: `<div class="price-badge">${price}</div>`,
      iconSize: L.point(38, 26),
      iconAnchor: L.point(19, 13),
    });
    iconCache.set(price, icon);
  }
  return icon;
}

function getMarkerZIndex(
  price: number,
  isSelected: boolean,
  isHovered: boolean
): number {
  if (isHovered) return 200000;
  if (isSelected) return 100000;
  return (35 - price) * 1000;
}

export default function CampingMap({
  campings,
  visibleCampings,
  hoveredId,
  selectedId,
  mapRef,
  markerRefs,
  popupRef,
  onBoundsChange,
  onMapClick,
  onMapReady,
  onPopupClose,
  onSelect,
  onDoubleClick,
  onHoverStart,
  onHoverEnd,
}: CampingMapProps) {
  useEffect(() => {
    for (const camping of campings) {
      const marker = markerRefs.current[camping.id];
      const badge = marker?.getElement()?.querySelector('.price-badge');
      const isHovered = camping.id === hoveredId;
      const isSelected = camping.id === selectedId;
      const isHighlighted = isHovered || isSelected;

      if (badge) {
        badge.classList.toggle('highlighted', isHighlighted);
      }
      if (marker) {
        marker.setZIndexOffset(
          getMarkerZIndex(camping.price, isSelected, isHovered)
        );
      }
    }
  }, [campings, hoveredId, markerRefs, selectedId]);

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
        bounds={EUROPE_BOUNDS}
        boundsOptions={INITIAL_BOUNDS_OPTIONS}
        doubleClickZoom={false}
        closePopupOnClick={false}
        style={{ height: '100%', width: '100%' }}
      >
        <LayersControl position="topright">
          <LayersControl.BaseLayer checked name="Standard">
            <TileLayer
              attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer name="Hiking / Topo">
            <TileLayer
              attribution='&copy; <a href="https://opentopomap.org">OpenTopoMap</a>'
              url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
              maxZoom={17}
            />
          </LayersControl.BaseLayer>

          <LayersControl.BaseLayer name="Satellite">
            <TileLayer
              attribution="Tiles &copy; Esri"
              url="http://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          </LayersControl.BaseLayer>

          <LayersControl.Overlay name="Hiking Trails">
            <TileLayer
              attribution='&copy; <a href="https://waymarkedtrails.org">Waymarked Trails</a>'
              url="https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png"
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
          const isHovered = camping.id === hoveredId;
          const isSelected = camping.id === selectedId;
          const zIndexOffset = getMarkerZIndex(
            camping.price,
            isSelected,
            isHovered
          );

          return (
            <Marker
              key={camping.id}
              ref={(marker) => {
                markerRefs.current[camping.id] = marker;
                marker?.setZIndexOffset(zIndexOffset);
              }}
              position={L.latLng(camping.lat, camping.lng)}
              icon={getPriceIcon(camping.price)}
              zIndexOffset={zIndexOffset}
              bubblingMouseEvents={false}
              eventHandlers={{
                click: () => onSelect(camping),
                dblclick: (event) => onDoubleClick(camping, event),
                mouseover: () => onHoverStart(camping.id),
                mouseout: () => onHoverEnd(camping.id),
              }}
            >
              {camping.id !== selectedId && (
                <Tooltip direction="top" offset={L.point(0, -14)}>
                  {camping.name}
                </Tooltip>
              )}
            </Marker>
          );
        })}

        {selectedCamping && selectedPosition && (
          <Popup
            ref={popupRef}
            position={selectedPosition}
            offset={L.point(0, -5)}
            autoClose={false}
            closeOnClick={false}
            autoPan={false}
            keepInView={false}
          >
            <div>
              <strong>{selectedCamping.name}</strong>
              <div>
                Price for one person with a small tent: {selectedCamping.price}{' '}
                €
              </div>
              <div className="text-body-secondary small">
                Website checked: {formatDate(selectedCamping.priceCheckedDate)}
              </div>
              {selectedCamping.website && (
                <a
                  href={selectedCamping.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="d-inline-block mt-1 text-decoration-none"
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
            mapRef.current?.fitBounds(EUROPE_BOUNDS, INITIAL_BOUNDS_OPTIONS)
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
