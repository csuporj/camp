import { useRef } from 'react';
import type { RefObject } from 'react';
import './CampingList.css';
import type { Camping } from '../types';

interface CampingListProps {
  campings: Camping[];
  hasSearchResults?: boolean;
  selectedId: string | null;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchQueryChange: (query: string) => void;
  onCardFocus: (id: string) => void;
  onCardBlur: (id: string) => void;
  onCardHoverStart: (id: string) => void;
  onCardHoverEnd: (id: string) => void;
  onSelect: (camping: Camping) => void;
  onDoubleClick: (camping: Camping) => void;
}

export default function CampingList({
  campings,
  hasSearchResults = false,
  selectedId,
  searchQuery,
  searchInputRef,
  onSearchQueryChange,
  onCardFocus,
  onCardBlur,
  onCardHoverStart,
  onCardHoverEnd,
  onSelect,
  onDoubleClick,
}: CampingListProps) {
  const lastEnterId = useRef<string | null>(null);

  return (
    <div className="container-fluid mt-2 px-1 camping-list-panel">
      <div className="camping-search-row mb-2">
        <div className="camping-search-slot">
          <div className="input-group search-box">
            <input
              ref={searchInputRef}
              id="search"
              name="search"
              type="text"
              className="form-control"
              placeholder="Search..."
              aria-keyshortcuts="Alt+S"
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
            ? hasSearchResults
              ? 'Your search matches campings outside the current map area.'
              : 'No campings match your search.'
            : 'No campings visible in the current map area.'}
        </p>
      ) : (
        <div className="camping-grid">
          {campings.map((camping) => {
            const isSelected = camping.name === selectedId;
            return (
              <button
                type="button"
                key={camping.name}
                className={`card border-0 h-100 camping-card ${
                  isSelected ? 'camping-card-selected' : ''
                }`}
                onMouseEnter={() => onCardHoverStart(camping.name)}
                onMouseLeave={() => onCardHoverEnd(camping.name)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) {
                    onCardFocus(camping.name);
                  }
                }}
                onBlur={() => {
                  lastEnterId.current = null;
                  onCardBlur(camping.name);
                }}
                onClick={(event) => {
                  if (event.detail > 0) {
                    lastEnterId.current = null;
                  }
                  onSelect(camping);
                }}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') {
                    lastEnterId.current = null;
                    return;
                  }
                  if (event.repeat) return;

                  if (lastEnterId.current === camping.name) {
                    lastEnterId.current = null;
                    onDoubleClick(camping);
                  } else {
                    lastEnterId.current = camping.name;
                  }
                }}
                onDoubleClick={() => onDoubleClick(camping)}
              >
                <div className="card-body d-flex align-items-center justify-content-between gap-2">
                  <span className="text-truncate">
                    {camping.name}
                    {camping.date ? ` (${camping.date})` : ''}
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
