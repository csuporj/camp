import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
import franceCampings from './data/france.json';
import portugalCampings from './data/portugal.json';
import romaniaCampings from './data/romania.json';
import hungaryCampings from './data/hungary.json';
import austriaCampings from './data/austria.json';
import switzerlandCampings from './data/switzerland.json';
import spainCampings from './data/spain.json';
import italyCampings from './data/italy.json';
import CampingList from './components/CampingList';
import CampingMap from './components/CampingMap';
import { normalizeText } from './campingUtils';
import type { Camping } from './types';

const POPUP_CLOSE_ANIMATION_MS = 200;
const campingsData: Camping[] = [
  ...franceCampings,
  ...portugalCampings,
  ...romaniaCampings,
  ...hungaryCampings,
  ...austriaCampings,
  ...switzerlandCampings,
  ...spainCampings,
  ...italyCampings,
];

export default function App() {
  const [bounds, setBounds] = useState<L.LatLngBounds | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [focusedCardId, setFocusedCardId] = useState<string | null>(null);
  const [hoveredIconId, setHoveredIconId] = useState<string | null>(null);
  const [focusedIconId, setFocusedIconId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panningToId, setPanningToId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef<Record<string, L.Marker | null>>({});
  const popupRef = useRef<L.Popup | null>(null);
  const popupCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEnterMarkerRef = useRef<HTMLElement | null>(null);
  const panSequenceRef = useRef(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const campings: Camping[] = useMemo(
    () => [...campingsData].sort((a, b) => b.price - a.price),
    []
  );

  const handleBoundsChange = useCallback((newBounds: L.LatLngBounds) => {
    setHoveredIconId(null);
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

    setHoveredIconId(null);

    const popup = popupRef.current;
    if (popup?.isOpen()) {
      mapRef.current?.closePopup(popup);
    } else if (!popup) {
      setSelectedId(null);
    }
  }, []);

  const handlePopupClose = useCallback(() => {
    setHoveredIconId(null);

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

  const searchedCampings = useMemo(() => {
    const trimmed = searchQuery.trim();
    return trimmed
      ? campings.filter((camping) =>
          normalizeText(
            `${camping.name}${camping.date ? ` ${camping.date}` : ''}`
          ).includes(normalizeText(trimmed))
        )
      : campings;
  }, [campings, searchQuery]);

  const visibleCampings = useMemo(() => {
    const filtered = bounds
      ? searchedCampings.filter((camping) =>
          bounds.contains(L.latLng(camping.lat, camping.lng))
        )
      : searchedCampings;
    return [...filtered].sort((a, b) => {
      if (a.price !== b.price) {
        return a.price - b.price;
      }
      return a.name.localeCompare(b.name);
    });
  }, [bounds, searchedCampings]);

  const selectCamping = (camping: Camping) => {
    if (popupCloseTimerRef.current !== null) {
      clearTimeout(popupCloseTimerRef.current);
      popupCloseTimerRef.current = null;
    }

    setSelectedId(camping.name);
    const popup = popupRef.current;
    const map = mapRef.current;
    if (popup && map && !popup.isOpen()) {
      popup.setLatLng(L.latLng(camping.lat, camping.lng));
      map.openPopup(popup);
    }
  };

  const focusCamping = (camping: Camping) => {
    const map = mapRef.current;
    const marker = markerRefs.current[camping.name];
    if (!map || !marker) return;

    marker
      .getElement()
      ?.querySelector('.price-badge')
      ?.classList.add('highlighted');

    const target = marker.getLatLng();
    if (map.getCenter().equals(target)) {
      return;
    }

    const panSequence = ++panSequenceRef.current;
    setPanningToId(camping.name);
    map.panTo(target, { duration: 0.6 });
    map.once('moveend', () => {
      if (panSequenceRef.current === panSequence) {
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

  const handleCardBlur = (id: string) => {
    setFocusedCardId((previousId) => (previousId === id ? null : previousId));
  };

  const handleIconBlur = (id: string) => {
    setFocusedIconId((previousId) => (previousId === id ? null : previousId));
  };

  const handleCardHoverEnd = (id: string) => {
    setHoveredCardId((previousId) => (previousId === id ? null : previousId));
  };

  const handleIconHoverEnd = (id: string) => {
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
      if (event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (!event.repeat) {
          searchInputRef.current?.focus();
        }
        return;
      }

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
        (item) => markerRefs.current[item.name]?.getElement() === target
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
    <main className="app-shell bg-white pb-2">
      <div className="camp-map-layout">
        <CampingMap
          campings={searchedCampings}
          allCampings={campings}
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
          hasSearchResults={searchedCampings.length > 0}
          selectedId={selectedId}
          searchQuery={searchQuery}
          searchInputRef={searchInputRef}
          onSearchQueryChange={setSearchQuery}
          onCardFocus={setFocusedCardId}
          onCardBlur={handleCardBlur}
          onCardHoverStart={setHoveredCardId}
          onCardHoverEnd={handleCardHoverEnd}
          onSelect={handleSelectFromList}
          onDoubleClick={handleDoubleClickFromList}
        />
      </div>
    </main>
  );
}
