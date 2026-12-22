import { useRef } from 'react';
import type { AbilityKey } from '../game/catalog';

interface TouchControlsProps {
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onDash: () => void;
  onM1: () => void;
  onSkill: (key: AbilityKey) => void;
  onObsHaki: () => void;
  onArmHaki: () => void;
  jumpsRemaining: number;
  obsActive: boolean;
  armActive: boolean;
  availableKeys: AbilityKey[];
}

export function TouchControls({
  onMove,
  onLook,
  onJump,
  onDash,
  onM1,
  onSkill,
  onObsHaki,
  onArmHaki,
  jumpsRemaining,
  obsActive,
  armActive,
  availableKeys,
}: TouchControlsProps) {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const stickOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);

  const handleStickStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rect = stickRef.current?.getBoundingClientRect();
    if (!rect) return;
    stickOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateStick(e.clientX, e.clientY);
  };

  const updateStick = (cx: number, cy: number) => {
    if (!stickOrigin.current || !knobRef.current) return;
    const maxR = 38;
    let dx = cx - stickOrigin.current.x;
    let dy = cy - stickOrigin.current.y;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    onMove(dx / maxR, -dy / maxR);
  };

  const handleStickEnd = (e: React.PointerEvent) => {
    e.stopPropagation();
    stickOrigin.current = null;
    if (knobRef.current) knobRef.current.style.transform = 'translate(0px, 0px)';
    onMove(0, 0);
  };

  const btnBase =
    'flex items-center justify-center rounded-full font-display font-bold text-xs border active:scale-95 transition-transform select-none';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none">
      {/* Right-side transparent camera look drag pad */}
      <div
        className="absolute right-0 top-16 bottom-36 w-[44%] pointer-events-auto"
        onPointerDown={(e) => {
          lookLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!lookLast.current) return;
          const dx = e.clientX - lookLast.current.x;
          const dy = e.clientY - lookLast.current.y;
          lookLast.current = { x: e.clientX, y: e.clientY };
          onLook(dx * 1.4, dy * 1.4);
        }}
        onPointerUp={() => {
          lookLast.current = null;
        }}
        onPointerCancel={() => {
          lookLast.current = null;
        }}
      />

      {/* Left analog stick */}
      <div
        ref={stickRef}
        onPointerDown={handleStickStart}
        onPointerMove={(e) => {
          if (stickOrigin.current) updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={handleStickEnd}
        onPointerCancel={handleStickEnd}
        className="absolute left-5 bottom-24 w-28 h-28 rounded-full border-2 border-white/25 pointer-events-auto flex items-center justify-center"
        style={{ backgroundColor: 'rgba(12, 22, 38, 0.55)' }}
      >
        <div
          ref={knobRef}
          className="w-12 h-12 rounded-full bg-sky-400/80 border border-white/60 pointer-events-none"
        />
      </div>

      {/* Right special touch action pad */}
      <div className="absolute right-4 bottom-24 flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onObsHaki();
            }}
            className={`${btnBase} w-11 h-11 ${
              obsActive ? 'bg-sky-400 text-slate-950 border-white' : 'bg-[#0c1626]/80 text-sky-200 border-sky-400/50'
            }`}
          >
            E
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onArmHaki();
            }}
            className={`${btnBase} w-11 h-11 ${
              armActive ? 'bg-violet-400 text-slate-950 border-white' : 'bg-[#0c1626]/80 text-violet-200 border-violet-400/50'
            }`}
          >
            J
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDash();
            }}
            className={`${btnBase} w-12 h-11 bg-[#0c1626]/85 text-amber-200 border-amber-400/60`}
          >
            Q
          </button>
        </div>

        <div className="flex gap-2">
          {availableKeys.map((k) => (
            <button
              key={k}
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onSkill(k);
              }}
              className={`${btnBase} w-11 h-11 bg-[#16263d]/90 text-white border-sky-400/70`}
            >
              {k}
            </button>
          ))}
        </div>

        <div className="flex gap-2.5 mt-1">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onM1();
            }}
            className={`${btnBase} w-14 h-14 bg-rose-500/90 text-white border-white/50 text-sm`}
          >
            M1
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className={`${btnBase} w-16 h-16 bg-sky-500/90 text-slate-950 border-white/70 flex-col leading-none`}
          >
            <span className="text-sm">Pular</span>
            <span className="text-[10px] font-mono tabular-nums mt-0.5">{jumpsRemaining}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
