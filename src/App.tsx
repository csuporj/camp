import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, Popup, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
import campingsData from './data/campings.json';

interface Camping {
  id: string;
  name: string;
  lat: number;
  lng: number;
  price: number;
  priceCheckedDate: string;
  website?: string;
}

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
}: {
  onBoundsChange: (bounds: L.LatLngBounds) => void;
  onMapClick: () => void;
}) {
  const map = useMapEvents({
    moveend: () => onBoundsChange(map.getBounds()),
    zoomend: () => onBoundsChange(map.getBounds()),
    click: () => onMapClick(),
  });

  useEffect(() => {
    onBoundsChange(map.getBounds());
  }, [map, onBoundsChange]);

  return null;
}

function PanToTarget({ target }: { target: { lat: number; lng: number; seq: number } | null }) {
  const map = useMap();

  useEffect(() => {
    if (target) {
      map.panTo(L.latLng(target.lat, target.lng), { animate: true });
    }
  }, [target, map]);

  return null;
}

const iconCache = new Map<number, L.DivIcon>();

function getPriceIcon(price: number): L.DivIcon {
  const rounded = Math.round(price);
  let icon = iconCache.get(rounded);
  if (!icon) {
    icon = L.divIcon({
      className: '',
      html: `<div class="price-badge">${rounded}</div>`,
      iconSize: L.point(38, 26),
      iconAnchor: L.point(19, 13),
    });
    iconCache.set(rounded, icon);
  }
  return icon;
}

export default function App() {
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [panTarget, setPanTarget] = useState<{ lat: number; lng: number; seq: number } | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const campings: Camping[] = campingsData;

  const handleBoundsChange = useCallback((newBounds: L.LatLngBounds) => {
    setBounds(newBounds);
  }, []);

  const handleMapClick = useCallback(() => {
    setSelectedId(null);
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
        marker.setZIndexOffset(isHighlighted ? 1000 : 0);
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

  const handleSelectFromMap = (camp: Camping) => {
    setSelectedId(camp.id);
    const cardEl = cardRefs.current[camp.id];
    if (cardEl) {
      const rect = cardEl.getBoundingClientRect();
      const isOffScreen = rect.top < 0 || rect.bottom > window.innerHeight;
      if (isOffScreen) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const handleSelectFromList = (camp: Camping) => {
    setSelectedId(camp.id);
    setPanTarget((prev) => ({
      lat: camp.lat,
      lng: camp.lng,
      seq: (prev?.seq ?? 0) + 1,
    }));
    const marker = markerRefs.current[camp.id];
    if (marker) {
      marker.openPopup();
    }
  };

  return (
    <div className="bg-white min-vh-100 pb-4">
      <div className="map-wrapper">
        <MapContainer
          center={L.latLng(46.65, 23.58)}
          zoom={10}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <BoundsTracker onBoundsChange={handleBoundsChange} onMapClick={handleMapClick} />
          <PanToTarget target={panTarget} />

          {campings.map((camp) => (
            <Marker
              key={camp.id}
              ref={(m) => {
                markerRefs.current[camp.id] = m;
              }}
              position={L.latLng(camp.lat, camp.lng)}
              icon={getPriceIcon(camp.price)}
              eventHandlers={{
                click: () => handleSelectFromMap(camp),
                popupclose: () => {
                  setSelectedId((prev) => (prev === camp.id ? null : prev));
                },
              }}
            >
              {selectedId === null && (
                <Tooltip direction="top" offset={L.point(0, -14)}>
                  <strong>{camp.name}</strong>
                  <br />
                  Price (one person with small tent): <b>{Math.round(camp.price)} €</b>
                  <br />
                  Checked: {formatDate(camp.priceCheckedDate)}
                </Tooltip>
              )}

              <Popup offset={L.point(0, -10)} autoPan={false}>
                <div>
                  <strong>{camp.name}</strong>
                  <div>
                    Price (one person with small tent): <b>{Math.round(camp.price)} €</b>
                  </div>
                  <div className="text-body-secondary small">
                    Checked: {formatDate(camp.priceCheckedDate)}
                  </div>
                  {camp.website && (
                    <a
                      href={camp.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="d-inline-block mt-1 text-decoration-none"
                    >
                      Open website
                    </a>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <div className="container-fluid mt-2 px-3">
        <div className="mx-auto mb-2" style={{ maxWidth: '340px' }}>
          <div className="input-group input-group-sm">
            <input
              type="text"
              className="form-control"
              placeholder="Search camping by name..."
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

        {visibleCampings.length === 0 ? (
          <p className="text-center text-body-secondary my-3">
            {searchQuery.trim()
              ? 'No campings match your search.'
              : 'No campings visible in the current map area.'}
          </p>
        ) : (
          <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-2 justify-content-center">
            {visibleCampings.map((camp) => {
              const isSelected = camp.id === selectedId;
              return (
                <div key={camp.id} className="col">
                  <div
                    ref={(el) => {
                      cardRefs.current[camp.id] = el;
                    }}
                    className={`card h-100 shadow-sm camping-card ${
                      isSelected ? 'border-primary bg-primary-subtle' : ''
                    }`}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredId(camp.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => handleSelectFromList(camp)}
                  >
                    <div className="card-body py-2 px-3 d-flex align-items-center justify-content-between gap-2">
                      <span className="text-truncate" title={camp.name}>
                        {camp.name}
                      </span>

                      <span
                        className="text-nowrap text-body-secondary"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {Math.round(camp.price)} €
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
