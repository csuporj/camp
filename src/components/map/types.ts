import type L from 'leaflet';
import type { Camping } from '../../types';

export type MapRef = { current: L.Map | null };
export type MarkerRefs = { current: Record<string, L.Marker | null> };
export type PopupRef = { current: L.Popup | null };

export interface CampingMapProps {
  campings: Camping[];
  allCampings: Camping[];
  hoveredCardId: string | null;
  focusedCardId: string | null;
  hoveredIconId: string | null;
  focusedIconId: string | null;
  selectedId: string | null;
  panningToId: string | null;
  mapRef: MapRef;
  markerRefs: MarkerRefs;
  popupRef: PopupRef;
  onBoundsChange: (bounds: L.LatLngBounds) => void;
  onMapClick: (event: L.LeafletMouseEvent) => void;
  onMapReady: (map: L.Map) => void;
  onPopupClose: () => void;
  onSelect: (camping: Camping) => void;
  onDoubleClick: (camping: Camping, event: L.LeafletMouseEvent) => void;
  onIconFocus: (id: string) => void;
  onIconBlur: (id: string) => void;
  onIconHoverStart: (id: string) => void;
  onIconHoverEnd: (id: string) => void;
}
