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

function createPriceIcon(price: number) {
  return L.divIcon({
    className: '',
    html: `<div class="price-badge">${Math.round(price)}</div>`,
    iconSize: L.point(40, 26),
    iconAnchor: L.point(20, 13),
  });
}

export default function App() {
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const campings: Camping[] = campingsData;

  const handleBoundsChange = useCallback((newBounds: L.LatLngBounds) => {
    setBounds(newBounds);
  }, []);

  const visibleCampings = useMemo(() => {
    const filtered = bounds
      ? campings.filter((c) => bounds.contains([c.lat, c.lng]))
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
      <h1>Camping Map</h1>

      <div className="map-wrapper">
        <MapContainer center={[46.65, 23.58]} zoom={10} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <BoundsTracker onBoundsChange={handleBoundsChange} />

          {campings.map((camp) => (
            <Marker
              key={camp.id}
              position={[camp.lat, camp.lng]}
              icon={createPriceIcon(camp.price)}
            >
              <Tooltip direction="top" offset={[0, -14]}>
                <strong>{camp.name}</strong>
                <br />
                Price (1 person + small tent): <b>{Math.round(camp.price)}</b>
                <br />
                Checked: {camp.priceCheckedDate}
              </Tooltip>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <h2>Visible Campings ({visibleCampings.length})</h2>
      <div className="camping-list">
        {visibleCampings.length === 0 ? (
          <p>No campings visible in the current map area. Pan or zoom out to see more.</p>
        ) : (
          visibleCampings.map((camp) => (
            <div key={camp.id} className="camping-card">
              <div>
                <strong>{camp.name}</strong>
                <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                  GPS: {camp.lat.toFixed(4)}, {camp.lng.toFixed(4)} • Checked: {camp.priceCheckedDate}
                </div>
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold', color: '#16a34a' }}>
                {Math.round(camp.price)}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
