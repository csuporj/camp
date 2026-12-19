import { useEffect, useLayoutEffect } from 'react';
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import type { CampingMapProps } from './types';
import { getMarkerPriority, getMarkerZIndexOffset, getPriceIcon } from './markerUtils';

type CampingMarkersProps = Pick<
  CampingMapProps,
  | 'campings'
  | 'hoveredCardId'
  | 'focusedCardId'
  | 'hoveredIconId'
  | 'focusedIconId'
  | 'selectedId'
  | 'panningToId'
  | 'markerRefs'
  | 'onSelect'
  | 'onDoubleClick'
  | 'onIconFocus'
  | 'onIconBlur'
  | 'onIconHoverStart'
  | 'onIconHoverEnd'
>;

export default function CampingMarkers({
  campings,
  hoveredCardId,
  focusedCardId,
  hoveredIconId,
  focusedIconId,
  selectedId,
  panningToId,
  markerRefs,
  onSelect,
  onDoubleClick,
  onIconFocus,
  onIconBlur,
  onIconHoverStart,
  onIconHoverEnd,
}: CampingMarkersProps) {
  useEffect(() => {
    for (const camping of campings) {
      const marker = markerRefs.current[camping.name];
      const element = marker?.getElement();
      if (!marker || !element) continue;

      const priority = getMarkerPriority(
        camping.name,
        hoveredCardId,
        hoveredIconId,
        focusedIconId,
        focusedCardId,
        selectedId,
        panningToId
      );

      for (let priorityLevel = 1; priorityLevel <= 6; priorityLevel += 1) {
        element.classList.toggle(
          `marker-priority-${priorityLevel}`,
          priorityLevel === priority
        );
      }
      element
        .querySelector('.price-badge')
        ?.classList.toggle('highlighted', priority > 0);
    }
  }, [
    focusedCardId,
    focusedIconId,
    hoveredCardId,
    hoveredIconId,
    markerRefs,
    panningToId,
    selectedId,
    campings,
  ]);

  useLayoutEffect(() => {
    for (const camping of campings) {
      const marker = markerRefs.current[camping.name];
      const tooltip = marker?.getTooltip();
      if (!marker || !tooltip) continue;

      const shouldShowTooltip =
        camping.name === hoveredIconId && camping.name !== selectedId;
      tooltip.setOpacity(shouldShowTooltip ? 1 : 0);

      if (shouldShowTooltip) {
        marker.openTooltip();
      } else {
        marker.closeTooltip();
      }
    }
  }, [campings, hoveredIconId, markerRefs, selectedId]);

  useEffect(() => {
    const cleanupFunctions: Array<() => void> = [];

    for (const camping of campings) {
      const marker = markerRefs.current[camping.name];
      const element = marker?.getElement();
      if (!marker || !element) continue;

      const handleFocus = () => {
        if (element.matches(':focus-visible')) {
          onIconFocus(camping.name);
        }
      };
      const handleKeyDown = () => {
        if (element.matches(':focus-visible')) {
          onIconFocus(camping.name);
        }
      };
      const handleBlur = () => onIconBlur(camping.name);

      element.addEventListener('focus', handleFocus);
      element.addEventListener('keydown', handleKeyDown);
      element.addEventListener('blur', handleBlur);
      cleanupFunctions.push(() => {
        element.removeEventListener('focus', handleFocus);
        element.removeEventListener('keydown', handleKeyDown);
        element.removeEventListener('blur', handleBlur);
      });
    }

    return () => cleanupFunctions.forEach((cleanup) => cleanup());
  }, [markerRefs, onIconBlur, onIconFocus, campings]);

  return (
    <>
      {campings.map((camping) => (
        <Marker
          key={camping.name}
          ref={(marker) => {
            markerRefs.current[camping.name] = marker;
          }}
          position={L.latLng(camping.lat, camping.lng)}
          icon={getPriceIcon(camping.price, camping.name === selectedId)}
          opacity={1}
          zIndexOffset={getMarkerZIndexOffset(camping.price)}
          bubblingMouseEvents={false}
          eventHandlers={{
            click: () => onSelect(camping),
            dblclick: (event) => onDoubleClick(camping, event),
            mouseover: () => {
              onIconHoverStart(camping.name);
              if (camping.name !== selectedId) {
                markerRefs.current[camping.name]?.getTooltip()?.setOpacity(1);
                markerRefs.current[camping.name]?.openTooltip();
              }
            },
            mouseout: () => {
              onIconHoverEnd(camping.name);
              markerRefs.current[camping.name]?.getTooltip()?.setOpacity(0);
              markerRefs.current[camping.name]?.closeTooltip();
            },
          }}
        >
          <Tooltip direction="top" offset={L.point(0, -14)} opacity={0}>
            <div className="camping-tooltip-title">{camping.name}</div>
            {camping.date && <div>{camping.date}</div>}
          </Tooltip>
        </Marker>
      ))}
    </>
  );
}
