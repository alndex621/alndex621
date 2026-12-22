import { useState } from 'react';
import { Flame, Shield, Sparkles, Sword, Crosshair, X, Check } from 'lucide-react';
import {
  FIGHTING_STYLES,
  FRUITS,
  GUNS,
  MAX_LEVEL,
  MAX_MASTERY,
  RACES,
  SWORDS,
  type EquipmentDef,
  type FruitId,
  type GunId,
  type RaceId,
  type StyleId,
  type SwordId,
} from '../game/catalog';
import type { PlayerLoadout } from '../game/protocol';

interface InventoryModalProps {
  loadout: PlayerLoadout;
  onSelectLoadout: (patch: Partial<PlayerLoadout>) => void;
  onClose: () => void;
}

type TabKey = 'fruit' | 'style' | 'sword' | 'gun' | 'race';

const TABS: Array<{ key: TabKey; label: string; icon: typeof Flame }> = [
  { key: 'style', label: 'Estilos (1)', icon: Shield },
  { key: 'fruit', label: 'Frutas (2)', icon: Flame },
  { key: 'sword', label: 'Espadas (3)', icon: Sword },
  { key: 'gun', label: 'Armas (4)', icon: Crosshair },
  { key: 'race', label: 'Raças', icon: Sparkles },
];

export function InventoryModal({
  loadout,
  onSelectLoadout,
  onClose,
}: InventoryModalProps) {
  const [tab, setTab] = useState<TabKey>('fruit');

  const renderEquipmentGrid = <T extends string>(
    items: EquipmentDef<T>[],
    selectedId: T,
    slotNum: 1 | 2 | 3 | 4,
    field: 'style' | 'fruit' | 'sword' | 'gun',
  ) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {items.map((item) => {
        const active = item.id === selectedId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectLoadout({ [field]: item.id, activeSlot: slotNum } as Partial<PlayerLoadout>)}
            className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
              active
                ? 'bg-[#16263d] border-sky-400'
                : 'bg-[#0f1b2d] border-slate-700/70 hover:border-slate-500'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-sm shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-slate-50 text-base leading-tight truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {item.rarity} · Maestria {MAX_MASTERY}
                  </div>
                </div>
              </div>
              {active && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 shrink-0">
                  <Check className="w-3.5 h-3.5" />
                  Equipado
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">{item.summary}</p>
            <div className="mt-2.5 pt-2 border-t border-slate-700/60 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-300">
              <span className="whitespace-nowrap">
                <span className="font-mono font-semibold text-amber-300">M1</span>{' '}
                {item.m1Name}
              </span>
              {item.abilities.map((ab) => (
                <span key={ab.key} className="whitespace-nowrap">
                  <span className="font-mono font-semibold text-sky-300">{ab.key}</span>{' '}
                  {ab.name}
                </span>
              ))}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(6, 12, 22, 0.78)' }}
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#0c1626] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 shrink-0">
          <div>
            <h2 className="font-display font-bold text-lg text-white leading-tight">
              Arsenal e Personagem
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Nível {MAX_LEVEL} MAX · Todas as Maestrias em {MAX_MASTERY} · Tudo Liberado
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar arsenal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary strip (Project Impera organization style) */}
        <div className="px-5 py-2.5 bg-[#091220] border-b border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-300 shrink-0">
          <span>
            <span className="text-slate-500">1.</span>{' '}
            <strong className="text-white">{FIGHTING_STYLES.find((s) => s.id === loadout.style)?.name}</strong>
          </span>
          <span>
            <span className="text-slate-500">2.</span>{' '}
            <strong className="text-white">{FRUITS.find((f) => f.id === loadout.fruit)?.name}</strong>
          </span>
          <span>
            <span className="text-slate-500">3.</span>{' '}
            <strong className="text-white">{SWORDS.find((s) => s.id === loadout.sword)?.name}</strong>
          </span>
          <span>
            <span className="text-slate-500">4.</span>{' '}
            <strong className="text-white">{GUNS.find((g) => g.id === loadout.gun)?.name}</strong>
          </span>
          <span>
            <span className="text-slate-500">Raça:</span>{' '}
            <strong className="text-amber-300">{RACES.find((r) => r.id === loadout.race)?.name}</strong>
          </span>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-800 overflow-x-auto fh-scroll shrink-0">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto fh-scroll p-4 sm:p-5">
          {tab === 'style' &&
            renderEquipmentGrid<StyleId>(FIGHTING_STYLES, loadout.style, 1, 'style')}
          {tab === 'fruit' &&
            renderEquipmentGrid<FruitId>(FRUITS, loadout.fruit, 2, 'fruit')}
          {tab === 'sword' &&
            renderEquipmentGrid<SwordId>(SWORDS, loadout.sword, 3, 'sword')}
          {tab === 'gun' &&
            renderEquipmentGrid<GunId>(GUNS, loadout.gun, 4, 'gun')}

          {tab === 'race' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {RACES.map((race) => {
                const active = loadout.race === race.id;
                return (
                  <button
                    key={race.id}
                    type="button"
                    onClick={() => onSelectLoadout({ race: race.id as RaceId })}
                    className={`text-left p-5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#16263d] border-amber-400'
                        : 'bg-[#0f1b2d] border-slate-700/70 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-xl text-white">
                        {race.name}
                      </span>
                      {active && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                          <Check className="w-4 h-4" />
                          Ativa
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-300 mt-2 leading-relaxed">{race.summary}</p>
                    <div className="mt-4 pt-3 border-t border-slate-700/70 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-sky-200">
                      {race.perks.map((p) => (
                        <span key={p}>{p}</span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
