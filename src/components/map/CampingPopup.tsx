import { useMemo } from 'react';
import { Popup } from 'react-leaflet';
import L from 'leaflet';
import { formatDate } from '../../campingUtils';
import type { Camping } from '../../types';
import type { PopupRef } from './types';

interface CampingPopupProps {
  camping: Camping | null;
  popupRef: PopupRef;
}

export default function CampingPopup({
  camping,
  popupRef,
}: CampingPopupProps) {
  const position = useMemo(
    () => (camping ? L.latLng(camping.lat, camping.lng) : null),
    [camping]
  );

  if (!camping || !position) return null;

  return (
    <Popup
      ref={popupRef}
      position={position}
      offset={L.point(0, -4)}
      autoClose={false}
      closeOnClick={false}
      autoPan={false}
      keepInView={false}
    >
      <div>
        <div
          className={`camping-popup-title${
            !camping.date ? ' camping-popup-title-with-price' : ''
          }`}
        >
          {camping.name}
        </div>
        {camping.date && (
          <div className="camping-popup-date">{camping.date}</div>
        )}
        <div>
          Price for one person with a small tent: {camping.price} €
        </div>
        <div>Website checked: {formatDate(camping.priceCheckedDate)}</div>
        {camping.website && (
          <a
            href={camping.website}
            target="_blank"
            rel="noopener noreferrer"
            className="camping-popup-website text-decoration-none"
          >
            Open website
          </a>
        )}
      </div>
    </Popup>
  );
}
