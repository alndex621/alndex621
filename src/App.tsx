import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Eye,
  Flame,
  Gamepad2,
  Gauge,
  MessageSquare,
  Shield,
  Sword,
  Users,
  Volume2,
  VolumeX,
  Crosshair,
  Wind,
  Zap,
  Send,
  ChevronDown,
  ChevronUp,
  Lock,
  X,
} from 'lucide-react';
import {
  BASE_MAX_ENERGY,
  BASE_MAX_HP,
  ISLANDS,
  MAX_JUMPS,
  MAX_LEVEL,
  MAX_MASTERY,
  MAX_OBS_DODGES,
  getFruit,
  getGun,
  getStyle,
  getSword,
  type AbilityKey,
  type EquipmentSlot,
} from './game/catalog';
import { GameEngine, type HudSnapshot } from './game/gameEngine';
import { NetworkClient, type ConnectionStatus } from './game/networkClient';
import type { ChatMessage, PlayerLoadout, PlayerNetState } from './game/protocol';
import { soundEngine } from './game/audio';
import { InventoryModal } from './components/InventoryModal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { TouchControls } from './components/TouchControls';

const DEFAULT_LOADOUT: PlayerLoadout = {
  fruit: 'kitsune',
  style: 'godhuman',
  sword: 'cursed_dual_katana',
  gun: 'skull_guitar',
  race: 'mink',
  activeSlot: 2,
};

function readInitialRoom(): { code: string; isPrivate: boolean } {
  if (typeof window === 'undefined') return { code: 'PUBLICO-1', isPrivate: false };
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('room')?.trim().toUpperCase();
  if (fromUrl) return { code: fromUrl.slice(0, 16), isPrivate: fromUrl !== 'PUBLICO-1' };
  return { code: 'PUBLICO-1', isPrivate: false };
}

function readSavedLoadout(): PlayerLoadout {
  try {
    const raw = localStorage.getItem('fh_loadout_v1');
    if (raw) return { ...DEFAULT_LOADOUT, ...JSON.parse(raw) };
  } catch {
    // ignore storage errors
  }
  return DEFAULT_LOADOUT;
}

function readSavedName(): string {
  try {
    return localStorage.getItem('fh_name_v1') || `Pirata-${Math.floor(100 + Math.random() * 899)}`;
  } catch {
    return 'Explorador';
  }
}

const INITIAL_HUD: HudSnapshot = {
  hp: BASE_MAX_HP,
  maxHp: BASE_MAX_HP,
  energy: BASE_MAX_ENERGY,
  maxEnergy: BASE_MAX_ENERGY,
  jumpsRemaining: MAX_JUMPS,
  maxJumps: MAX_JUMPS,
  obsHaki: false,
  obsDodges: MAX_OBS_DODGES,
  maxObsDodges: MAX_OBS_DODGES,
  armHaki: false,
  dashCooldown: 0,
  cooldowns: {},
  islandName: 'Porto Alvorada',
  pos: { x: 0, y: 4, z: 18 },
  yaw: Math.PI,
  pointerLocked: false,
  shiftLock: false,
  flashTpMode: false,
  flashTpCooldown: 0,
  kitsuneTransformed: false,
  stunned: false,
  fps: 60,
  nearbyGuideText: null,
  activeSkillFlash: null,
  damageFlash: false,
  floatingDamages: [],
  overheadTags: [],
  minimapPlayers: [],
  minimapNpcs: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const netRef = useRef<NetworkClient | null>(null);

  const initialRoom = useMemo(() => readInitialRoom(), []);
  const [started, setStarted] = useState(false);
  const [playerName, setPlayerName] = useState(readSavedName);
  const [roomCode, setRoomCode] = useState(initialRoom.code);
  const [isPrivateRoom, setIsPrivateRoom] = useState(initialRoom.isPrivate);
  const [loadout, setLoadout] = useState<PlayerLoadout>(readSavedLoadout);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [netStatus, setNetStatus] = useState<ConnectionStatus>('disconnected');
  const [roomPlayers, setRoomPlayers] = useState<PlayerNetState[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatOpen, setChatOpen] = useState(false);

  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [multiplayerOpen, setMultiplayerOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState(() =>
    typeof window !== 'undefined' ? 'ontouchstart' in window || navigator.maxTouchPoints > 0 : false,
  );
  const [muted, setMuted] = useState(false);
  const [perfMode, setPerfMode] = useState<'balanced' | 'performance'>('balanced');

  const inventoryOpenRef = useRef(false);
  inventoryOpenRef.current = inventoryOpen;
  const multiplayerOpenRef = useRef(false);
  multiplayerOpenRef.current = multiplayerOpen;
  const startedRef = useRef(false);
  startedRef.current = started;

  // Keep engine input blocked while overlays/start screen/map are open
  useEffect(() => {
    engineRef.current?.setInputBlocked(!started || inventoryOpen || multiplayerOpen || mapOpen);
  }, [started, inventoryOpen, multiplayerOpen, mapOpen]);

  // Close map when another modal opens
  useEffect(() => {
    if (inventoryOpen || multiplayerOpen) setMapOpen(false);
  }, [inventoryOpen, multiplayerOpen]);

  // Toggle map overlay exclusively with M key (Escape closes it)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (!startedRef.current || inventoryOpenRef.current || multiplayerOpenRef.current) return;
      if (e.code === 'KeyM' && !e.repeat) {
        e.preventDefault();
        setMapOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        setMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Mount Three.js engine and WebSocket client once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const net = new NetworkClient(
      (msg) => {
        const eng = engineRef.current;
        if (msg.type === 'room_joined') {
          eng?.setSelfId(msg.selfId);
          eng?.syncRoomPlayers(msg.players);
          eng?.syncNpcs(msg.npcs);
          setRoomCode(msg.roomCode);
          setIsPrivateRoom(msg.isPrivate);
          setRoomPlayers(msg.players);
          setMessages(msg.messages);
        } else if (msg.type === 'player_joined') {
          eng?.upsertRemotePlayer(msg.player);
          setRoomPlayers((prev) =>
            prev.some((p) => p.id === msg.player.id)
              ? prev.map((p) => (p.id === msg.player.id ? msg.player : p))
              : [...prev, msg.player],
          );
        } else if (msg.type === 'player_left') {
          eng?.removeRemotePlayer(msg.playerId);
          setRoomPlayers((prev) => prev.filter((p) => p.id !== msg.playerId));
        } else if (msg.type === 'player_state') {
          eng?.upsertRemotePlayer(msg.player);
          setRoomPlayers((prev) =>
            prev.some((p) => p.id === msg.player.id)
              ? prev.map((p) => (p.id === msg.player.id ? msg.player : p))
              : prev,
          );
        } else if (msg.type === 'npc_sync') {
          eng?.syncNpcs(msg.npcs);
        } else if (msg.type === 'skill_cast') {
          eng?.handleRemoteSkillCast(msg.cast);
        } else if (msg.type === 'damage_event') {
          eng?.handleDamageEvent(msg.event);
        } else if (msg.type === 'chat_message') {
          setMessages((prev) => [...prev.slice(-39), msg.message]);
        }
      },
      (status) => setNetStatus(status),
    );
    netRef.current = net;

    const engine = new GameEngine(container, readSavedLoadout(), {
      onHudUpdate: (snap) => setHud(snap),
      onLoadoutChange: (next) => {
        setLoadout(next);
        try {
          localStorage.setItem('fh_loadout_v1', JSON.stringify(next));
        } catch {
          // ignore
        }
        net.send({ type: 'loadout_update', loadout: next });
      },
      onLocalStateSend: (payload) => {
        net.send({ type: 'state_update', ...payload });
      },
      onSkillCastSend: (cast, damage, knockback, stunMs, extras) => {
        net.send({
          type: 'cast_skill',
          cast,
          damage,
          knockback,
          stunMs,
          freezeMs: extras?.freezeMs,
          breakInstinct: extras?.breakInstinct,
          lifestealPct: extras?.lifestealPct,
        });
      },
      onRespawnSend: (x, y, z) => {
        net.send({ type: 'respawn', x, y, z });
      },
      onToggleInventory: () => {
        if (!startedRef.current) return;
        if (multiplayerOpenRef.current) return;
        setInventoryOpen((o) => !o);
      },
    });
    engineRef.current = engine;
    engine.setInputBlocked(true);

    return () => {
      engine.dispose();
      engineRef.current = null;
      net.disconnect();
      netRef.current = null;
    };
  }, []);

  const joinRoom = useCallback(
    (code: string, isPriv: boolean, name: string) => {
      const cleanName = name.trim().slice(0, 22) || 'Explorador';
      const cleanCode = code.trim().toUpperCase().slice(0, 16) || 'PUBLICO-1';
      setPlayerName(cleanName);
      setRoomCode(cleanCode);
      setIsPrivateRoom(isPriv);
      try {
        localStorage.setItem('fh_name_v1', cleanName);
      } catch {
        // ignore
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('room', cleanCode);
        window.history.replaceState({}, '', url.toString());
      }
      netRef.current?.connectAndJoin(cleanCode, isPriv, cleanName, loadout);
    },
    [loadout],
  );

  const handleStart = (createPrivate = false) => {
    soundEngine.unlock();
    const code = createPrivate
      ? `HORIZ-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
      : roomCode;
    const priv = createPrivate ? true : isPrivateRoom;
    setStarted(true);
    joinRoom(code, priv, playerName);
  };

  const handleSelectLoadout = (patch: Partial<PlayerLoadout>) => {
    setLoadout((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current?.setLoadout(next);
      netRef.current?.send({ type: 'loadout_update', loadout: next });
      try {
        localStorage.setItem('fh_loadout_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSlotClick = (slot: EquipmentSlot) => {
    engineRef.current?.selectSlot(slot);
  };

  const handleSkillClick = (key: AbilityKey) => {
    engineRef.current?.triggerAbility(key);
  };

  const togglePerfMode = () => {
    const next = perfMode === 'balanced' ? 'performance' : 'balanced';
    setPerfMode(next);
    engineRef.current?.setQualityMode(next);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const activeEquip = useMemo(() => {
    if (loadout.activeSlot === 1) return getStyle(loadout.style);
    if (loadout.activeSlot === 3) return getSword(loadout.sword);
    if (loadout.activeSlot === 4) return getGun(loadout.gun);
    return getFruit(loadout.fruit);
  }, [loadout]);

  const slotsMeta = useMemo(
    () => [
      { slot: 1 as EquipmentSlot, label: getStyle(loadout.style).name, color: getStyle(loadout.style).color, icon: Shield },
      { slot: 2 as EquipmentSlot, label: getFruit(loadout.fruit).name, color: getFruit(loadout.fruit).color, icon: Flame },
      { slot: 3 as EquipmentSlot, label: getSword(loadout.sword).name, color: getSword(loadout.sword).color, icon: Sword },
      { slot: 4 as EquipmentSlot, label: getGun(loadout.gun).name, color: getGun(loadout.gun).color, icon: Crosshair },
    ],
    [loadout],
  );

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const enPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatText.trim();
    if (!txt) return;
    netRef.current?.send({ type: 'chat', text: txt });
    setChatText('');
  };

  // Map coordinate transform (expanded bounds to fit the 3x colossal Colosseum island cleanly)
  const mapCoord = (wx: number, wz: number) => ({
    left: `${((wx + 280) / 560) * 100}%`,
    top: `${((wz + 235) / 845) * 100}%`,
  });

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1726]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Damage screen flash */}
      {hud.damageFlash && (
        <div
          className="fixed inset-0 z-10 pointer-events-none animate-screen-flash"
          style={{ boxShadow: 'inset 0 0 90px rgba(244, 63, 94, 0.7)' }}
        />
      )}

      {/* Centered crosshair when Shift Lock is active */}
      {started && hud.shiftLock && !hud.flashTpMode && !inventoryOpen && !multiplayerOpen && !mapOpen && (
        <div className="fixed inset-0 z-15 pointer-events-none flex items-center justify-center">
          <div className="relative w-5 h-5 flex items-center justify-center">
            <span className="absolute w-4 h-[2px] bg-white/90 shadow-sm" />
            <span className="absolute h-4 w-[2px] bg-white/90 shadow-sm" />
            <span className="absolute w-1.5 h-1.5 rounded-full bg-sky-300 ring-1 ring-slate-950/80" />
          </div>
        </div>
      )}

      {/* World-space projected overhead tags (NPCs / players / Obs Haki highlights) */}
      {started && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {hud.overheadTags.map((tag) => {
            const pct = Math.max(0, Math.min(100, (tag.hp / Math.max(1, tag.maxHp)) * 100));
            return (
              <div
                key={tag.id}
                className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
                style={{ left: tag.x, top: tag.y }}
              >
                <div
                  className={`text-[11px] font-semibold whitespace-nowrap px-1.5 py-0.5 rounded ${
                    tag.highlighted
                      ? 'bg-sky-500/85 text-slate-950'
                      : tag.kind === 'boss'
                      ? 'bg-amber-950/85 text-amber-200'
                      : tag.kind === 'player'
                      ? 'bg-slate-900/80 text-white'
                      : 'bg-slate-900/75 text-slate-100'
                  }`}
                >
                  {tag.name}
                  {tag.highlighted ? ` · ${tag.distance}m` : ''}
                </div>
                {tag.kind !== 'guide' && (
                  <div className="w-16 h-1.5 bg-slate-950/80 rounded-full overflow-hidden mt-0.5 border border-black/40">
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          tag.kind === 'boss' ? '#f59e0b' : tag.kind === 'player' ? '#38bdf8' : '#ef4444',
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}

          {hud.floatingDamages.map((d) => (
            <div
              key={d.id}
              className="absolute font-display font-extrabold text-lg tabular-nums animate-dmg-float"
              style={{
                left: d.x,
                top: d.y,
                color: d.color,
                textShadow: '0 2px 6px rgba(0,0,0,0.85)',
              }}
            >
              {d.text}
            </div>
          ))}
        </div>
      )}

      {/* Start Overlay directly over live sunlit 3D islands */}
      {!started && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 17, 30, 0.56)' }}
        >
          <div className="w-full max-w-md bg-[#0c1626] border border-slate-700 rounded-xl p-6 shadow-2xl">
            <div className="text-xs font-semibold text-sky-400 tracking-wide">
              RPG Multiplayer 3D
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white mt-1 leading-tight">
              Frutas do Horizonte
            </h1>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Comece no Nível {MAX_LEVEL} MAX com todas as 7 frutas, 6 estilos, 5 espadas, 4 armas, Maestria {MAX_MASTERY} e a nova Ilha do Coliseu Imperial para PvP.
            </p>

            <div className="mt-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nome do Personagem
                </label>
                <input
                  type="text"
                  maxLength={22}
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#08101c] border border-slate-700 text-sm text-white focus:border-sky-400 focus:outline-none"
                  placeholder="Digite seu apelido"
                />
              </div>

              {isPrivateRoom && (
                <div className="text-xs text-amber-300 bg-amber-950/50 border border-amber-700/60 rounded-lg px-3 py-2">
                  Convite recebido para a sala <span className="font-mono font-bold">{roomCode}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleStart(false)}
                className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer"
              >
                {isPrivateRoom ? `Entrar na Sala ${roomCode}` : 'Jogar Agora'}
              </button>

              <button
                type="button"
                onClick={() => handleStart(true)}
                className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-600 transition-colors cursor-pointer"
              >
                Criar Sala Privada para Amigos
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-800 text-[11px] text-slate-400 leading-relaxed">
              Controles: <span className="text-slate-200 font-mono">WASD</span> mover ·{' '}
              <span className="text-slate-200 font-mono">Botão Esq. arrastar</span> câmera ·{' '}
              <span className="text-slate-200 font-mono">Shift</span> Shift Lock ·{' '}
              <span className="text-slate-200 font-mono">Espaço</span> 10 pulos ·{' '}
              <span className="text-slate-200 font-mono">Q</span> dash ·{' '}
              <span className="text-slate-200 font-mono">R</span> TP 14m ·{' '}
              <span className="text-slate-200 font-mono">E/J</span> Haki ·{' '}
              <span className="text-slate-200 font-mono">1-4</span> equipar ·{' '}
              <span className="text-slate-200 font-mono">Z X C V F</span> habilidades ·{' '}
              <span className="text-slate-200 font-mono">M</span> mapa
            </div>
          </div>
        </div>
      )}

      {/* Active Gameplay HUD */}
      {started && (
        <>
          {/* Top-Left: Vitals & Status */}
          <div className="fixed top-3 left-3 z-20 flex flex-col gap-2 pointer-events-none max-w-[270px] sm:max-w-[300px]">
            <div
              className="rounded-lg border border-slate-700/80 px-3 py-2.5 pointer-events-auto"
              style={{ backgroundColor: 'rgba(10, 19, 34, 0.86)' }}
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display font-bold text-sm text-white truncate">
                  {playerName}
                </span>
                <span className="text-[11px] font-mono text-amber-300 whitespace-nowrap shrink-0 tabular-nums">
                  Nv. {MAX_LEVEL} · M{MAX_MASTERY}
                </span>
              </div>

              {/* HP Bar */}
              <div className="mt-2">
                <div className="flex justify-between text-[11px] text-slate-300 tabular-nums mb-0.5">
                  <span>Vida</span>
                  <span>
                    {hud.hp} / {hud.maxHp}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-slate-900 rounded-sm overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{ width: `${hpPct}%`, backgroundColor: '#ef4444' }}
                  />
                </div>
              </div>

              {/* Energy Bar */}
              <div className="mt-1.5">
                <div className="flex justify-between text-[11px] text-slate-300 tabular-nums mb-0.5">
                  <span>Energia</span>
                  <span>
                    {hud.energy} / {hud.maxEnergy}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-900 rounded-sm overflow-hidden">
                  <div
                    className="h-full transition-all duration-100"
                    style={{ width: `${enPct}%`, backgroundColor: '#38bdf8' }}
                  />
                </div>
              </div>

              {/* Compact static indicators for 10x Jump + Haki */}
              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-300">
                <span className="inline-flex items-center gap-1" title="Pulos aéreos disponíveis">
                  <Wind className="w-3.5 h-3.5 text-sky-300" />
                  {hud.jumpsRemaining}/{hud.maxJumps}
                </span>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleObsHaki()}
                  className={`inline-flex items-center gap-1 cursor-pointer ${
                    hud.obsHaki ? 'text-sky-300 font-bold' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Haki da Observação (E)"
                >
                  <Eye className="w-3.5 h-3.5" />
                  E·{hud.obsDodges}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleArmHaki()}
                  className={`inline-flex items-center gap-1 cursor-pointer ${
                    hud.armHaki ? 'text-violet-300 font-bold' : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Haki do Armamento (J)"
                >
                  <Zap className="w-3.5 h-3.5" />
                  J·{hud.armHaki ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Island Banner */}
            <div
              className="px-3 py-1 rounded-md border border-slate-700/70 text-xs font-medium text-slate-200 flex items-center justify-between gap-2"
              style={{ backgroundColor: 'rgba(10, 19, 34, 0.82)' }}
            >
              <span>{hud.islandName}</span>
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                {hud.fps} FPS
              </span>
            </div>
          </div>

          {/* Top-Right: Action Buttons */}
          <div className="fixed top-3 right-3 z-20 flex flex-col items-end gap-2">
            <div className="flex flex-wrap justify-end gap-1.5">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleFlashTpMode()}
                disabled={hud.flashTpCooldown > 0.05 && !hud.flashTpMode}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer tabular-nums ${
                  hud.flashTpMode
                    ? 'bg-cyan-300 text-slate-950 border-white ring-2 ring-cyan-300/60'
                    : hud.flashTpCooldown > 0.05
                    ? 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                    : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 border-cyan-300'
                }`}
                title="Clique para escolher o destino (ou pressione R para TP instantâneo de até 14m)"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>
                  {hud.flashTpMode
                    ? 'Clique...'
                    : hud.flashTpCooldown > 0.05
                    ? `${hud.flashTpCooldown.toFixed(1)}s`
                    : 'TP 14m'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setInventoryOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0c1626]/90 hover:bg-[#16263d] border border-slate-600 text-xs font-semibold text-white cursor-pointer"
                title="Arsenal e Equipamentos (Tab)"
              >
                <Backpack className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Arsenal</span>
              </button>
              <button
                type="button"
                onClick={() => setMultiplayerOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0c1626]/90 hover:bg-[#16263d] border border-slate-600 text-xs font-semibold text-white cursor-pointer"
                title="Salas Privadas e Convites"
              >
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span className="font-mono tabular-nums">{roomPlayers.length || 1}</span>
                <span className="hidden sm:inline">Sala</span>
              </button>
              <button
                type="button"
                onClick={togglePerfMode}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  perfMode === 'performance'
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-[#0c1626]/90 text-slate-300 border-slate-600 hover:text-white'
                }`}
                title={
                  perfMode === 'performance'
                    ? 'Modo Chromebook (Desempenho) Ativo'
                    : 'Alternar para Modo Chromebook (4 GB RAM)'
                }
              >
                <Gauge className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setTouchEnabled((t) => !t)}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  touchEnabled
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-[#0c1626]/90 text-slate-300 border-slate-600 hover:text-white'
                }`}
                title="Controles de Toque (Touch)"
              >
                <Gamepad2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleShiftLock()}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  hud.shiftLock
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-[#0c1626]/90 text-slate-300 border-slate-600 hover:text-white'
                }`}
                title="Shift Lock — girar câmera apenas movendo o mouse (Shift)"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Shift</span>
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="p-1.5 rounded-lg bg-[#0c1626]/90 text-slate-300 border border-slate-600 hover:text-white cursor-pointer"
                title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Toggleable Map Overlay (opened only via M key) */}
          {mapOpen && !inventoryOpen && !multiplayerOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
              <div
                className="pointer-events-auto w-full max-w-md rounded-xl border border-slate-600/90 shadow-2xl overflow-hidden"
                style={{ backgroundColor: 'rgba(8, 22, 38, 0.94)' }}
              >
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-700/80">
                  <div>
                    <h2 className="font-display font-bold text-sm text-white">Mapa do Arquipélago</h2>
                    <p className="text-[11px] text-slate-400">Visualização das ilhas e jogadores · M para fechar</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMapOpen(false)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                    aria-label="Fechar mapa"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div
                  className="relative w-full aspect-[4/3] overflow-hidden"
                  style={{ backgroundColor: 'rgba(10, 32, 54, 0.95)' }}
                >
                  {ISLANDS.map((isl) => {
                    const pos = mapCoord(isl.center.x, isl.center.z);
                    return (
                      <div
                        key={isl.id}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
                        style={{ left: pos.left, top: pos.top }}
                      >
                        <span
                          className="rounded-full border-2 border-white/50 shadow-md"
                          style={{
                            width: Math.min(112, Math.max(22, isl.radius * 0.42)),
                            height: Math.min(112, Math.max(22, isl.radius * 0.42)),
                            backgroundColor: isl.groundColor,
                          }}
                        />
                        <span className="mt-0.5 text-[10px] font-semibold text-white whitespace-nowrap px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10">
                          {isl.name}
                        </span>
                      </div>
                    );
                  })}
                  {hud.minimapNpcs.map((n) => {
                    const pos = mapCoord(n.x, n.z);
                    return (
                      <span
                        key={n.id}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none ring-1 ring-black/60"
                        style={{
                          left: pos.left,
                          top: pos.top,
                          backgroundColor: n.role === 'boss' ? '#f59e0b' : '#22c55e',
                        }}
                      />
                    );
                  })}
                  {hud.minimapPlayers.map((p) => {
                    const pos = mapCoord(p.x, p.z);
                    return (
                      <span
                        key={p.id}
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none ring-1 ring-black/70"
                        style={{
                          left: pos.left,
                          top: pos.top,
                          width: p.self ? 10 : 8,
                          height: p.self ? 10 : 8,
                          backgroundColor: p.self ? '#ffffff' : '#ec4899',
                        }}
                      />
                    );
                  })}
                </div>

                <div className="px-4 py-2 border-t border-slate-700/80 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-white ring-1 ring-black/50" /> Você
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-pink-500" /> Jogadores
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500" /> Chefes
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" /> Guias
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Active skill / status banner */}
          {(hud.stunned || hud.flashTpMode || hud.activeSkillFlash || hud.kitsuneTransformed) && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1">
              {hud.flashTpMode && (
                <div className="px-3.5 py-1 rounded-md font-display font-bold text-xs bg-cyan-400 text-slate-950 shadow-lg">
                  Clique para TP (até 14m) · Botão dir. ou Esc cancela
                </div>
              )}
              {hud.stunned && (
                <div className="px-3.5 py-1 rounded-md font-display font-extrabold text-xs tracking-wide bg-amber-400 text-slate-950 shadow-lg">
                  ATORDOADO
                </div>
              )}
              {hud.kitsuneTransformed && !hud.stunned && (
                <div
                  className="px-3 py-0.5 rounded-md font-display font-bold text-[11px] text-fuchsia-200 border border-indigo-400/70"
                  style={{ backgroundColor: 'rgba(30, 27, 75, 0.88)' }}
                >
                  Forma Kitsune Ativa
                </div>
              )}
              {hud.activeSkillFlash && (
                <div
                  className="px-4 py-1 rounded-md font-display font-bold text-sm text-white border border-white/25"
                  style={{ backgroundColor: 'rgba(12, 22, 38, 0.85)' }}
                >
                  {hud.activeSkillFlash}
                </div>
              )}
            </div>
          )}

          {/* Guide NPC proximity speech bar */}
          {hud.nearbyGuideText && (
            <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-20 max-w-md w-[90vw] pointer-events-none">
              <div
                className="px-4 py-2.5 rounded-lg border border-amber-400/70 text-xs text-amber-50 leading-relaxed"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
              >
                <strong className="text-amber-300">Capitã Helena:</strong> {hud.nearbyGuideText}
              </div>
            </div>
          )}

          {/* Bottom-Left: Collapsible quick room chat */}
          <div className="fixed bottom-3 left-3 z-20 hidden md:flex flex-col w-64">
            <button
              type="button"
              onClick={() => setChatOpen((o) => !o)}
              className="flex items-center justify-between px-3 py-1.5 rounded-t-lg border border-slate-700/80 text-xs font-semibold text-slate-200 cursor-pointer"
              style={{ backgroundColor: 'rgba(10, 19, 34, 0.86)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                Chat · {roomCode}
              </span>
              {chatOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
            {chatOpen && (
              <div
                className="border-x border-b border-slate-700/80 rounded-b-lg p-2 flex flex-col gap-2"
                style={{ backgroundColor: 'rgba(10, 19, 34, 0.92)' }}
              >
                <div className="h-32 overflow-y-auto fh-scroll space-y-1 text-[11px]">
                  {messages.map((m) => (
                    <div key={m.id} className={m.system ? 'text-sky-300' : 'text-slate-200'}>
                      <strong className={m.system ? 'text-amber-300' : 'text-white'}>
                        {m.senderName}:
                      </strong>{' '}
                      {m.text}
                    </div>
                  ))}
                </div>
                <form onSubmit={sendChat} className="flex gap-1.5">
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="Mensagem..."
                    maxLength={140}
                    className="flex-1 px-2 py-1 rounded bg-[#08101c] border border-slate-700 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded bg-sky-500 text-slate-950 cursor-pointer"
                    aria-label="Enviar mensagem"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Bottom-Center: Equipment Slots (1-4) + Abilities (Z X C V F) */}
          <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[96vw]">
            {/* Z X C V F Abilities bar */}
            <div className="flex items-center gap-1.5">
              {activeEquip.abilities.map((ab) => {
                const cdKey = `${loadout.activeSlot}:${activeEquip.id}:${ab.key}`;
                const rem = hud.cooldowns[cdKey] || 0;
                const onCd = rem > 0.05;
                return (
                  <button
                    key={ab.key}
                    type="button"
                    onClick={() => handleSkillClick(ab.key)}
                    title={`${ab.key} · ${ab.name}: ${ab.description}`}
                    className="relative px-2.5 sm:px-3 py-1.5 rounded-lg border text-left min-w-[58px] sm:min-w-[82px] overflow-hidden cursor-pointer transition-colors"
                    style={{
                      backgroundColor: onCd ? 'rgba(15, 23, 42, 0.85)' : 'rgba(12, 24, 42, 0.9)',
                      borderColor: onCd ? '#475569' : activeEquip.color,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="font-mono font-bold text-xs"
                        style={{ color: onCd ? '#94a3b8' : activeEquip.accentColor }}
                      >
                        {ab.key}
                      </span>
                      {onCd && (
                        <span className="font-mono text-[10px] text-amber-300 tabular-nums">
                          {rem.toFixed(1)}s
                        </span>
                      )}
                    </div>
                    <div className="hidden sm:block text-[10px] text-slate-200 truncate mt-0.5">
                      {ab.name}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 1 2 3 4 Equipment Slots */}
            <div
              className="flex items-center gap-1 p-1 rounded-lg border border-slate-700/80"
              style={{ backgroundColor: 'rgba(10, 19, 34, 0.9)' }}
            >
              {slotsMeta.map((s) => {
                const Icon = s.icon;
                const active = loadout.activeSlot === s.slot;
                return (
                  <button
                    key={s.slot}
                    type="button"
                    onClick={() => handleSlotClick(s.slot)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#1a2f4d] text-white border border-sky-400'
                        : 'text-slate-300 hover:bg-slate-800 border border-transparent'
                    }`}
                  >
                    <span className="font-mono text-[10px] text-slate-400">{s.slot}</span>
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: s.color }} />
                    <span className="hidden md:inline font-semibold max-w-[100px] truncate">
                      {s.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Touch Controls overlay */}
          {touchEnabled && !inventoryOpen && !multiplayerOpen && (
            <TouchControls
              onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
              onLook={(dx, dy) => engineRef.current?.addTouchLook(dx, dy)}
              onJump={() => engineRef.current?.triggerJump()}
              onDash={() => engineRef.current?.triggerDash()}
              onM1={() => engineRef.current?.triggerM1()}
              onSkill={(k) => engineRef.current?.triggerAbility(k)}
              onObsHaki={() => engineRef.current?.toggleObsHaki()}
              onArmHaki={() => engineRef.current?.toggleArmHaki()}
              jumpsRemaining={hud.jumpsRemaining}
              obsActive={hud.obsHaki}
              armActive={hud.armHaki}
              availableKeys={activeEquip.abilities.map((a) => a.key)}
            />
          )}

          {/* Modals */}
          {inventoryOpen && (
            <InventoryModal
              loadout={loadout}
              onSelectLoadout={handleSelectLoadout}
              onClose={() => setInventoryOpen(false)}
            />
          )}

          {multiplayerOpen && (
            <MultiplayerModal
              roomCode={roomCode}
              isPrivate={isPrivateRoom}
              playerName={playerName}
              status={netStatus}
              players={roomPlayers}
              onJoinRoom={(code, priv, name) => joinRoom(code, priv, name)}
              onClose={() => setMultiplayerOpen(false)}
            />
          )}
        </>
      )}
    </div>
  );
}
