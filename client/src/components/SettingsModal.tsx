import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CarTypeFilter } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  carTypeFilter: CarTypeFilter;
  onApply: (filter: CarTypeFilter) => void;
  canEdit: boolean;
  willRestart?: boolean;
}

export function SettingsModal({
  isOpen,
  onClose,
  carTypeFilter,
  onApply,
  canEdit,
  willRestart,
}: SettingsModalProps) {
  const [carType, setCarType] = useState<CarTypeFilter>(carTypeFilter);

  useEffect(() => {
    if (isOpen) setCarType(carTypeFilter);
  }, [isOpen, carTypeFilter]);

  if (!isOpen) {
    return null;
  }

  const handleApply = () => {
    if (canEdit) {
      onApply(carType);
    }
    onClose();
  };

  const handleClose = () => {
    setCarType(carTypeFilter);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={handleClose}
      />

      <div className="relative w-full max-w-md mx-4 bg-gray-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/5">
          <h2 className="text-xl font-bold italic text-white">Settings</h2>
          <button
            onClick={handleClose}
            className="p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <p className="text-sm text-white/50">
            Choose which cars can appear as the target.
          </p>

          <div className="space-y-2">
            <label className="text-sm font-medium text-white/70">
              Car type filter
            </label>
            <select
              value={carType}
              disabled={!canEdit}
              onChange={(e) => setCarType(e.target.value as CarTypeFilter)}
              className="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-lg
                         text-white disabled:opacity-40
                         focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
            >
              <option value="Road">Road cars only</option>
              <option value="Race">Race cars only</option>
              <option value="Tuner">Tuner cars only</option>
              <option value="All">Everything</option>
            </select>
          </div>

          {!canEdit && (
            <p className="text-xs text-amber-400/90">
              Only the host can change this before the round starts.
            </p>
          )}

          {canEdit && willRestart && carType !== carTypeFilter && (
            <p className="text-xs text-amber-400/90">
              Changing the filter will restart your current round.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end space-x-3 px-6 py-4 border-t border-white/10 bg-white/5">
          <button
            onClick={handleClose}
            className="px-4 py-2 text-white/70 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleApply}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium
                       rounded-lg transition-colors shadow-lg shadow-blue-600/20"
          >
            {canEdit ? 'Apply' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
