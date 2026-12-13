import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
import campingsData from './data/campings.json';
import CampingList from './components/CampingList';
import CampingMap from './components/CampingMap';
import { normalizeText } from './campingUtils';
import type { Camping } from './types';

const POPUP_CLOSE_ANIMATION_MS = 200;

export default function App() {
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<number | null>(null);
  const [focusedCardId, setFocusedCardId] = useState<number | null>(null);
  const [hoveredIconId, setHoveredIconId] = useState<number | null>(null);
  const [focusedIconId, setFocusedIconId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [panningToId, setPanningToId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef<Record<number, L.Marker | null>>({});
  const popupRef = useRef<L.Popup | null>(null);
  const popupCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEnterMarkerRef = useRef<HTMLElement | null>(null);
  const panSequenceRef = useRef(0);
  const panningMarkerRef = useRef<L.Marker | null>(null);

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

  const visibleCampings = useMemo(() => {
    const trimmed = searchQuery.trim();
    const filtered = trimmed
      ? campings.filter((camping) =>
          normalizeText(camping.name).includes(normalizeText(trimmed))
        )
      : bounds
        ? campings.filter((camping) =>
            bounds.contains(L.latLng(camping.lat, camping.lng))
          )
        : campings;

    return [...filtered].sort((a, b) => {
      if (a.price !== b.price) {
        return a.price - b.price;
      }
      return a.name.localeCompare(b.name);
    });
  }, [campings, bounds, searchQuery]);

  const selectCamping = (camping: Camping) => {
    if (popupCloseTimerRef.current !== null) {
      clearTimeout(popupCloseTimerRef.current);
      popupCloseTimerRef.current = null;
    }

    setSelectedId(camping.id);
    const popup = popupRef.current;
    const map = mapRef.current;
    if (popup && map && !popup.isOpen()) {
      popup.setLatLng(L.latLng(camping.lat, camping.lng));
      map.openPopup(popup);
    }
  };

  const focusCamping = (camping: Camping) => {
    const map = mapRef.current;
    const marker = markerRefs.current[camping.id];
    if (!map || !marker) return;

    marker
      .getElement()
      ?.querySelector('.price-badge')
      ?.classList.add('highlighted');

    const target = marker.getLatLng();
    if (map.getCenter().equals(target)) {
      return;
    }

    panningMarkerRef.current?.setZIndexOffset(0);
    const panSequence = ++panSequenceRef.current;
    panningMarkerRef.current = marker;
    setPanningToId(camping.id);
    const highestZIndex = Math.max(
      0,
      ...Object.values(markerRefs.current).map(
        (visibleMarker) =>
          Number(visibleMarker?.getElement()?.style.zIndex ?? 0)
      )
    );
    const zIndexOffset = Math.ceil(
      highestZIndex + 6 - map.latLngToLayerPoint(target).y
    );
    marker.setZIndexOffset(zIndexOffset);
    map.flyTo(target, map.getZoom(), { duration: 0.6 });
    map.once('moveend', () => {
      if (panSequenceRef.current === panSequence) {
        marker.setZIndexOffset(0);
        panningMarkerRef.current = null;
        setPanningToId(null);
      }
    });
  };

  const handleDoubleClickFromMap = (
    camping: Camping,
    event: L.LeafletMouseEvent
  ) => {
    event.originalEvent.preventDefault();
    L.DomEvent.stopPropagation(event.originalEvent);

    selectCamping(camping);
    focusCamping(camping);
  };

  const handleSelectFromList = (camping: Camping) => {
    selectCamping(camping);
  };

  const handleDoubleClickFromList = (camping: Camping) => {
    selectCamping(camping);
    focusCamping(camping);
  };

  const handleCardBlur = (id: number) => {
    setFocusedCardId((previousId) => (previousId === id ? null : previousId));
  };

  const handleIconBlur = (id: number) => {
    setFocusedIconId((previousId) => (previousId === id ? null : previousId));
  };

  const handleCardHoverEnd = (id: number) => {
    setHoveredCardId((previousId) => (previousId === id ? null : previousId));
  };

  const handleIconHoverEnd = (id: number) => {
    setHoveredIconId((previousId) => (previousId === id ? null : previousId));
  };

  useEffect(
    () => () => {
      if (popupCloseTimerRef.current !== null) {
        clearTimeout(popupCloseTimerRef.current);
      }
    },
    []
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        lastEnterMarkerRef.current = null;
        const popup = popupRef.current;
        if (popup?.isOpen()) {
          mapRef.current?.closePopup(popup);
        }
        return;
      }

      if (event.key !== 'Enter') {
        lastEnterMarkerRef.current = null;
        return;
      }
      if (event.repeat) return;

      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        lastEnterMarkerRef.current = null;
        return;
      }

      const camping = campings.find(
        (item) => markerRefs.current[item.id]?.getElement() === target
      );
      if (!camping) {
        lastEnterMarkerRef.current = null;
        return;
      }

      if (lastEnterMarkerRef.current === target) {
        lastEnterMarkerRef.current = null;
        selectCamping(camping);
        focusCamping(camping);
      } else {
        lastEnterMarkerRef.current = target;
        selectCamping(camping);
      }
    };

    const handleFocusOut = () => {
      lastEnterMarkerRef.current = null;
    };
    const handlePointerDown = () => {
      lastEnterMarkerRef.current = null;
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusout', handleFocusOut);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusout', handleFocusOut);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [campings]);

  return (
    <div className="app-shell bg-white pb-2">
      <div className="camp-map-layout">
        <CampingMap
          campings={campings}
          visibleCampings={visibleCampings}
          hoveredCardId={hoveredCardId}
          focusedCardId={focusedCardId}
          hoveredIconId={hoveredIconId}
          focusedIconId={focusedIconId}
          selectedId={selectedId}
          panningToId={panningToId}
          mapRef={mapRef}
          markerRefs={markerRefs}
          popupRef={popupRef}
          onBoundsChange={handleBoundsChange}
          onMapClick={handleMapClick}
          onMapReady={handleMapReady}
          onPopupClose={handlePopupClose}
          onSelect={selectCamping}
          onDoubleClick={handleDoubleClickFromMap}
          onIconFocus={setFocusedIconId}
          onIconBlur={handleIconBlur}
          onIconHoverStart={setHoveredIconId}
          onIconHoverEnd={handleIconHoverEnd}
        />
        <CampingList
          campings={visibleCampings}
          selectedId={selectedId}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onCardFocus={setFocusedCardId}
          onCardBlur={handleCardBlur}
          onCardHoverStart={setHoveredCardId}
          onCardHoverEnd={handleCardHoverEnd}
          onSelect={handleSelectFromList}
          onDoubleClick={handleDoubleClickFromList}
        />
      </div>
    </div>
  );
}
