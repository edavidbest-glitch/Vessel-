import { X, MapPin } from 'lucide-react';
import { formatStateLabel, getCitiesForState, NIGERIA_STATES } from '../data/nigeria';

interface LocationSelectorModalProps {
  open: boolean;
  selectedState: string;
  selectedCity: string;
  onSelect: (state: string, city: string) => void;
  onClose: () => void;
}

export function LocationSelectorModal({
  open,
  selectedState,
  selectedCity,
  onSelect,
  onClose,
}: LocationSelectorModalProps) {
  if (!open) return null;

  const cities = selectedState ? getCitiesForState(selectedState) : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[85vh] bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden animate-sheet-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-700 mx-auto mt-3" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0F5C4D] dark:text-[#2BA088]" />
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Select location · Nigeria
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location picker"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2.5">
              State
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelect('', '');
                  onClose();
                }}
                className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                  !selectedState
                    ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white border-transparent'
                    : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                All Nigeria
              </button>
              {NIGERIA_STATES.map((st) => {
                const active = selectedState === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onSelect(st, '')}
                    className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0F5C4D] dark:bg-[#2BA088] text-white border-transparent'
                        : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                    }`}
                  >
                    {formatStateLabel(st)}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedState && cities.length > 0 && (
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2.5">
                City in {formatStateLabel(selectedState)}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSelect(selectedState, '');
                    onClose();
                  }}
                  className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                    !selectedCity
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                      : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  All cities
                </button>
                {cities.map((city) => {
                  const active = selectedCity === city;
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => {
                        onSelect(selectedState, city);
                        onClose();
                      }}
                      className={`px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-transparent'
                          : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <p className="text-xs text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-200 dark:border-zinc-800">
            Default currency: Nigerian Naira (₦). Architecture supports Ghana, Kenya, and international markets.
          </p>
        </div>

        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[44px] rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Apply location
          </button>
        </div>
      </div>
    </div>
  );
}
