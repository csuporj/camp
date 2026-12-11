import { useState, useMemo, useCallback, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Tooltip, useMapEvents } from 'react-leaflet';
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

function BoundsTracker({ onBoundsChange }: { onBoundsChange: (bounds: L.LatLngBounds) => void }) {
  const map = useMapEvents({
    moveend: () => onBoundsChange(map.getBounds()),
    zoomend: () => onBoundsChange(map.getBounds()),
  });

  useEffect(() => {
    onBoundsChange(map.getBounds());
  }, [map, onBoundsChange]);

  return null;
}

function createPriceIcon(price: number, isHighlighted: boolean, hasWebsite: boolean) {
  const classes = ['price-badge'];
  if (isHighlighted) classes.push('highlighted');
  if (!hasWebsite) classes.push('no-link');

  return L.divIcon({
    className: '',
    html: `<div class="${classes.join(' ')}">${Math.round(price)}</div>`,
    iconSize: L.point(38, 26),
    iconAnchor: L.point(19, 13),
  });
}

export default function App() {
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const campings: Camping[] = campingsData;

  const handleBoundsChange = useCallback((newBounds: L.LatLngBounds) => {
    setBounds(newBounds);
  }, []);

  const visibleCampings = useMemo(() => {
    const filtered = bounds
      ? campings.filter((c) => bounds.contains(L.latLng(c.lat, c.lng)))
      : campings;

    return [...filtered].sort((a, b) => {
      if (a.price !== b.price) {
        return a.price - b.price;
      }
      return a.name.localeCompare(b.name);
    });
  }, [campings, bounds]);

  return (
    <div className="app-container">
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
          <BoundsTracker onBoundsChange={handleBoundsChange} />

          {campings.map((camp) => {
            const isHighlighted = camp.id === hoveredId;
            const hasWebsite = Boolean(camp.website);
            return (
              <Marker
                key={camp.id}
                position={L.latLng(camp.lat, camp.lng)}
                icon={createPriceIcon(camp.price, isHighlighted, hasWebsite)}
                interactive={true}
                zIndexOffset={isHighlighted ? 1000 : 0}
                eventHandlers={{
                  click: () => {
                    if (camp.website) {
                      window.open(camp.website, '_blank', 'noopener,noreferrer');
                    }
                  },
                }}
              >
                <Tooltip direction="top" offset={L.point(0, -14)}>
                  <strong>{camp.name}</strong>
                  <br />
                  Price (one person with small tent): <b>{Math.round(camp.price)} €</b>
                  <br />
                  Checked: {formatDate(camp.priceCheckedDate)}
                </Tooltip>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      <div className="list-section">
        <div className="camping-list">
          {visibleCampings.length === 0 ? (
            <div className="empty-message">
              No campings visible in the current map area. Pan or zoom out to see more.
            </div>
          ) : (
            visibleCampings.map((camp) => (
              <div
                key={camp.id}
                className="camping-row"
                onMouseEnter={() => setHoveredId(camp.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <div className="camping-price-cell">
                  <span className="camping-price-pill">{Math.round(camp.price)} €</span>
                </div>

                <div className="camping-name" title={camp.name}>
                  {camp.website ? (
                    <a href={camp.website} target="_blank" rel="noopener noreferrer">
                      <span className="camping-name-text">{camp.name}</span>
                      <span className="external-icon" aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <span className="camping-name-text">{camp.name}</span>
                  )}
                </div>

                <div className="camping-checked" title="Date of price check">
                  {formatDate(camp.priceCheckedDate)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
