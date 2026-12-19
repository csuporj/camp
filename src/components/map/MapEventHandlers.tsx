import { useEffect } from 'react';
import L from 'leaflet';
import { useMapEvents } from 'react-leaflet';
import type { CampingMapProps } from './types';
import { MAP_MAX_ZOOM, TOPO_MAX_ZOOM } from './mapConstants';

export function BoundsTracker({
  onBoundsChange,
  onMapClick,
  onMapReady,
  onPopupClose,
}: Pick<
  CampingMapProps,
  'onBoundsChange' | 'onMapClick' | 'onMapReady' | 'onPopupClose'
>) {
  const map = useMapEvents({
    move: () => onBoundsChange(map.getBounds()),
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

export function PinchMarkerPositioning({
  campings,
  markerRefs,
}: Pick<CampingMapProps, 'campings' | 'markerRefs'>) {
  const map = useMapEvents({
    move: (event) => {
      if (!('pinch' in event) || event.pinch !== true) return;

      for (const camping of campings) {
        const marker = markerRefs.current[camping.name];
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
