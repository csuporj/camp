import type { Camping } from '../types';

interface CampingListProps {
  campings: Camping[];
  selectedId: number | null;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onHoverStart: (id: number) => void;
  onHoverEnd: (id: number) => void;
  onSelect: (camping: Camping) => void;
  onDoubleClick: (camping: Camping) => void;
}

export default function CampingList({
  campings,
  selectedId,
  searchQuery,
  onSearchQueryChange,
  onHoverStart,
  onHoverEnd,
  onSelect,
  onDoubleClick,
}: CampingListProps) {
  return (
    <div className="container-fluid mt-2 px-2 camping-list-panel">
      <div className="camping-search-row mb-2">
        <div className="camping-search-slot">
          <div className="input-group search-box">
            <input
              type="text"
              className="form-control"
              placeholder="Search..."
              value={searchQuery}
              onChange={(event) => onSearchQueryChange(event.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
        </div>
      </div>

      {campings.length === 0 ? (
        <p className="text-center text-body-secondary my-3">
          {searchQuery.trim()
            ? 'No campings match your search.'
            : 'No campings visible in the current map area.'}
        </p>
      ) : (
        <div className="camping-grid">
          {campings.map((camping) => {
            const isSelected = camping.id === selectedId;
            return (
              <button
                type="button"
                key={camping.id}
                className={`card border-0 h-100 camping-card ${
                  isSelected ? 'bg-primary-subtle' : ''
                }`}
                onMouseEnter={() => onHoverStart(camping.id)}
                onMouseLeave={() => onHoverEnd(camping.id)}
                onClick={() => onSelect(camping)}
                onDoubleClick={() => onDoubleClick(camping)}
              >
                <div className="card-body py-1 px-3 d-flex align-items-center justify-content-between gap-2">
                  <span className="text-truncate" title={camping.name}>
                    {camping.name}
                  </span>

                  <span
                    className="text-nowrap text-body-secondary"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {camping.price} €
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
