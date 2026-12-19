import { useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  LayersControl,
  ScaleControl,
} from 'react-leaflet';
import L from 'leaflet';
import './CampingMap.css';
import { BoundsTracker, PinchMarkerPositioning } from './map/MapEventHandlers';
import CampingMarkers from './map/CampingMarkers';
import CampingPopup from './map/CampingPopup';
import { INITIAL_BOUNDS_OPTIONS, MAP_MAX_ZOOM } from './map/mapConstants';
import type { CampingMapProps } from './map/types';

export default function CampingMap({
  campings,
  allCampings,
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
        allCampings.map((camping) => L.latLng(camping.lat, camping.lng))
      ),
    [allCampings]
  );

  const selectedCamping = campings.find(
    (camping) => camping.name === selectedId
  ) ?? null;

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

        <CampingMarkers
          campings={campings}
          hoveredCardId={hoveredCardId}
          focusedCardId={focusedCardId}
          hoveredIconId={hoveredIconId}
          focusedIconId={focusedIconId}
          selectedId={selectedId}
          panningToId={panningToId}
          markerRefs={markerRefs}
          onSelect={onSelect}
          onDoubleClick={onDoubleClick}
          onIconFocus={onIconFocus}
          onIconBlur={onIconBlur}
          onIconHoverStart={onIconHoverStart}
          onIconHoverEnd={onIconHoverEnd}
        />

        <PinchMarkerPositioning
          campings={campings}
          markerRefs={markerRefs}
        />

        <CampingPopup camping={selectedCamping} popupRef={popupRef} />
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
