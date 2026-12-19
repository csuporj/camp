import L from 'leaflet';

const iconCache = new Map<string, L.DivIcon>();

export function getPriceIcon(price: number, isSelected: boolean): L.DivIcon {
  const cacheKey = `${price}-${isSelected}`;
  let icon = iconCache.get(cacheKey);
  if (!icon) {
    icon = L.divIcon({
      className: 'price-marker-icon',
      html: `<div class="price-badge${isSelected ? ' highlighted' : ''}">${price}</div>`,
      iconSize: L.point(24, 24),
      iconAnchor: L.point(12, 12),
    });
    iconCache.set(cacheKey, icon);
  }
  return icon;
}

export function getMarkerPriority(
  id: string,
  hoveredCardId: string | null,
  hoveredIconId: string | null,
  focusedIconId: string | null,
  focusedCardId: string | null,
  selectedId: string | null,
  panningToId: string | null
): number {
  if (id === panningToId) return 6;
  if (id === hoveredCardId) return 5;
  if (id === hoveredIconId) return 4;
  if (id === focusedIconId) return 3;
  if (id === focusedCardId) return 2;
  if (id === selectedId) return 1;
  return 0;
}

export function getMarkerZIndexOffset(price: number): number {
  return (35 - price) * 1000;
}
