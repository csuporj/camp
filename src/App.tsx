import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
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
import 'leaflet/dist/leaflet.css';
import './App.css';
import campingsData from './data/campings.json';

interface Camping {
  id: number;
  name: string;
  lat: number;
  lng: number;
  price: number;
  priceCheckedDate: string;
  website?: string;
}

const EUROPE_BOUNDS = L.latLngBounds(
  L.latLng(36.8, -9.8),
  L.latLng(47.5, 19.04)
);
const INITIAL_BOUNDS_OPTIONS: L.FitBoundsOptions = { padding: [20, 20] };
const POPUP_CLOSE_ANIMATION_MS = 200;

function formatDate(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function BoundsTracker({
  onBoundsChange,
  onMapClick,
  onMapReady,
  onPopupClose,
}: {
  onBoundsChange: (bounds: L.LatLngBounds) => void;
  onMapClick: (event: L.LeafletMouseEvent) => void;
  onMapReady: (map: L.Map) => void;
  onPopupClose: () => void;
}) {
  const map = useMapEvents({
    moveend: () => onBoundsChange(map.getBounds()),
    zoomend: () => onBoundsChange(map.getBounds()),
    click: (event) => onMapClick(event),
    popupclose: () => onPopupClose(),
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

function getMarkerZIndex(price: number, isHighlighted: boolean): number {
  if (isHighlighted) return 100000;
  return (35 - price) * 1000;
}

export default function App() {
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef<Record<number, L.Marker | null>>({});
  const popupRef = useRef<L.Popup | null>(null);
  const popupCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const campings: Camping[] = useMemo(
    () => [...campingsData].sort((a, b) => b.price - a.price),
    []
  );

  const handleBoundsChange = useCallback((newBounds: L.LatLngBounds) => {
    setBounds(newBounds);
  }, []);

  const handleMapClick = useCallback((event: L.LeafletMouseEvent) => {
    const target = event.originalEvent.target;
    if (
      target instanceof Element &&
      target.closest('.leaflet-marker-icon, .leaflet-popup')
    ) {
      return;
    }

    const popup = popupRef.current;
    if (popup?.isOpen()) {
      mapRef.current?.closePopup(popup);
    } else if (!popup) {
      setSelectedId(null);
    }
  }, []);

  const handlePopupClose = useCallback(() => {
    if (popupCloseTimerRef.current !== null) {
      clearTimeout(popupCloseTimerRef.current);
    }

    popupCloseTimerRef.current = setTimeout(() => {
      if (!popupRef.current?.isOpen()) {
        setSelectedId(null);
      }
      popupCloseTimerRef.current = null;
    }, POPUP_CLOSE_ANIMATION_MS);
  }, []);

  const handleMapReady = useCallback((map: L.Map) => {
    mapRef.current = map;
  }, []);

  useEffect(() => {
    for (const camp of campings) {
      const marker = markerRefs.current[camp.id];
      const el = marker?.getElement();
      const badge = el?.querySelector('.price-badge');
      const isHighlighted = camp.id === hoveredId || camp.id === selectedId;

      if (badge) {
        badge.classList.toggle('highlighted', isHighlighted);
      }
      if (marker) {
        marker.setZIndexOffset(getMarkerZIndex(camp.price, isHighlighted));
      }
    }
  }, [campings, hoveredId, selectedId]);

  const visibleCampings = useMemo(() => {
    const trimmed = searchQuery.trim();
    const filtered = trimmed
      ? campings.filter((c) => normalizeText(c.name).includes(normalizeText(trimmed)))
      : bounds
        ? campings.filter((c) => bounds.contains(L.latLng(c.lat, c.lng)))
        : campings;

    return [...filtered].sort((a, b) => {
      if (a.price !== b.price) {
        return a.price - b.price;
      }
      return a.name.localeCompare(b.name);
    });
  }, [campings, bounds, searchQuery]);

  const selectedCamping = campings.find((camp) => camp.id === selectedId) ?? null;
  const selectedPosition = useMemo(
    () =>
      selectedCamping
        ? L.latLng(selectedCamping.lat, selectedCamping.lng)
        : null,
    [selectedCamping]
  );

  const selectCamping = (camp: Camping) => {
    if (popupCloseTimerRef.current !== null) {
      clearTimeout(popupCloseTimerRef.current);
      popupCloseTimerRef.current = null;
    }

    setSelectedId(camp.id);
    const popup = popupRef.current;
    const map = mapRef.current;
    if (popup && map && !popup.isOpen()) {
      popup.setLatLng(L.latLng(camp.lat, camp.lng));
      map.openPopup(popup);
    }
  };

  const handleSelectFromMap = (camp: Camping) => {
    selectCamping(camp);
  };

  const handleDoubleClickFromMap = (camp: Camping, event: L.LeafletMouseEvent) => {
    event.originalEvent.preventDefault();
    L.DomEvent.stopPropagation(event.originalEvent);

    selectCamping(camp);
    const map = mapRef.current;
    const marker = markerRefs.current[camp.id];
    if (!map || !marker) return;

    const target = marker.getLatLng();
    if (map.getCenter().equals(target)) {
      return;
    }

    map.flyTo(target, map.getZoom(), { duration: 0.6 });
  };

  const handleSelectFromList = (camp: Camping) => {
    selectCamping(camp);
  };

  const handleFocusFromList = (camp: Camping) => {
    const map = mapRef.current;
    const marker = markerRefs.current[camp.id];
    if (!map || !marker) return;

    const target = marker.getLatLng();
    const targetZoom = map.getZoom();
    if (map.getCenter().equals(target)) {
      return;
    }

    map.flyTo(target, targetZoom, { duration: 0.6 });
  };

  return (
    <div className="app-shell bg-white min-vh-100 pb-4">
      <div className="camp-map-layout">
        <div
          className={`map-wrapper ${
            selectedId !== null ? 'has-selected-popup' : ''
          }`}
        >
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
            onBoundsChange={handleBoundsChange}
            onMapClick={handleMapClick}
            onMapReady={handleMapReady}
            onPopupClose={handlePopupClose}
          />

          {visibleCampings.map((camp) => {
            const isHighlighted = camp.id === hoveredId || camp.id === selectedId;
            const zIndexOffset = getMarkerZIndex(camp.price, isHighlighted);

            return (
              <Marker
                key={camp.id}
                ref={(m) => {
                  markerRefs.current[camp.id] = m;
                  if (m) {
                    m.setZIndexOffset(zIndexOffset);
                  }
                }}
                position={L.latLng(camp.lat, camp.lng)}
                icon={getPriceIcon(camp.price)}
                zIndexOffset={zIndexOffset}
                bubblingMouseEvents={false}
                eventHandlers={{
                  click: () => handleSelectFromMap(camp),
                  dblclick: (event) => handleDoubleClickFromMap(camp, event),
                  mouseover: () => setHoveredId(camp.id),
                  mouseout: () => {
                    setHoveredId((prev) => (prev === camp.id ? null : prev));
                  },
                }}
              >
                <Tooltip
                  direction="top"
                  offset={L.point(0, -14)}
                >
                  {camp.name}
                </Tooltip>
              </Marker>
            );
            })}

          {selectedCamping && selectedPosition && (
            <Popup
              ref={popupRef}
              position={selectedPosition}
              offset={L.point(0, -10)}
              autoClose={false}
              closeOnClick={false}
              autoPan={false}
              keepInView={false}
            >
              <div>
                <strong>{selectedCamping.name}</strong>
                <div>
                  Price for one person with a small tent: {selectedCamping.price} €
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
          <button
            type="button"
            className="btn btn-light map-reset-button"
            onClick={() =>
              mapRef.current?.fitBounds(EUROPE_BOUNDS, INITIAL_BOUNDS_OPTIONS)
            }
            aria-label="Reset map zoom"
            title="Reset map zoom"
          >
            Reset
            <br />
            zoom
          </button>
        </div>

        <div className="container-fluid mt-2 px-2 camping-list-panel">
          <div className="camping-search-row mb-2">
            <div className="camping-search-slot">
              <div className="input-group search-box">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>

          {visibleCampings.length === 0 ? (
            <p className="text-center text-body-secondary my-3">
              {searchQuery.trim()
                ? 'No campings match your search.'
                : 'No campings visible in the current map area.'}
            </p>
          ) : (
            <div className="camping-grid">
              {visibleCampings.map((camp) => {
                const isSelected = camp.id === selectedId;
                return (
                  <div
                    key={camp.id}
                    className={`card border-0 h-100 camping-card ${
                      isSelected ? 'bg-primary-subtle' : ''
                    }`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredId(camp.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onMouseDown={(event) => {
                      if (event.detail > 1) event.preventDefault();
                    }}
                    onClick={() => handleSelectFromList(camp)}
                    onDoubleClick={() => handleFocusFromList(camp)}
                  >
                    <div className="card-body py-1 px-3 d-flex align-items-center justify-content-between gap-2">
                      <span className="text-truncate" title={camp.name}>
                        {camp.name}
                      </span>

                      <span
                        className="text-nowrap text-body-secondary"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {camp.price} €
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
