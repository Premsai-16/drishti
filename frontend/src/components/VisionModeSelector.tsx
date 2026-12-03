import type { VisionMode } from '../types';
import { cn } from '../utils/cn';

type Language = 'en' | 'kn' | 'hi';
// App's setActiveMode also accepts 'safety' | 'memory'; only these 7 are selectable.
export type SelectorMode = VisionMode | 'safety' | 'memory' | null;

interface VisionModeSelectorProps {
  activeMode: SelectorMode;
  onSelect: (mode: VisionMode) => void;
  language: Language;
  t: (key: string, params?: Record<string, string>) => string;
}

const MODES: ReadonlyArray<{ id: VisionMode; labelKey: string; icon: string }> = [
  { id: 'read', labelKey: 'readText', icon: '📖' },
  { id: 'currency', labelKey: 'readCurrency', icon: '💵' },
  { id: 'scene', labelKey: 'readScene', icon: '🌄' },
  { id: 'document', labelKey: 'readDocument', icon: '📄' },
  { id: 'medicine', labelKey: 'readMedicine', icon: '💊' },
  { id: 'nutrition', labelKey: 'readNutrition', icon: '🥗' },
  { id: 'shopping', labelKey: 'readShopping', icon: '🛒' },
];

export function VisionModeSelector({ activeMode, onSelect, language, t }: VisionModeSelectorProps) {
  const fontClass = language === 'kn' ? 'font-kannada' : language === 'hi' ? 'font-devanagari' : '';
  const activeModeDef = MODES.find((m) => m.id === activeMode);

  return (
    <div className={cn('w-full max-w-md', fontClass)}>
      {/* Announces mode changes to screen readers */}
      <p aria-live="polite" className="sr-only">
        {activeModeDef ? t(activeModeDef.labelKey) : ''}
      </p>

      <div role="group" aria-label={t('vision')} className="grid grid-cols-2 gap-2">
        {MODES.map(({ id, labelKey, icon }) => {
          const isActive = activeMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-pressed={isActive}
              className={cn(
                'flex items-center gap-2 px-3 py-3 rounded-control text-base font-medium',
                'border transition-colors min-h-[48px]',
                isActive
                  ? 'bg-saffron text-night-ink border-saffron'
                  : 'bg-ink-text-dark text-ink-text border-border hover:border-saffron'
              )}
            >
              <span aria-hidden="true" className="text-xl">{icon}</span>
              <span className="text-left">{t(labelKey)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
