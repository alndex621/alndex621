import { useState } from 'react';
import { Copy, Check, Users, X, Lock, Globe } from 'lucide-react';
import type { ConnectionStatus } from '../game/networkClient';
import type { PlayerNetState } from '../game/protocol';

interface MultiplayerModalProps {
  roomCode: string;
  isPrivate: boolean;
  playerName: string;
  status: ConnectionStatus;
  players: PlayerNetState[];
  onJoinRoom: (code: string, isPrivate: boolean, name: string) => void;
  onClose: () => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'HORIZ-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function MultiplayerModal({
  roomCode,
  isPrivate,
  playerName,
  status,
  players,
  onJoinRoom,
  onClose,
}: MultiplayerModalProps) {
  const [nameInput, setNameInput] = useState(playerName);
  const [codeInput, setCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`
      : '';

  const copyInvite = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      ok = true;
    } catch {
      try {
        const el = document.createElement('textarea');
        el.value = inviteUrl;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand('copy');
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 12, 22, 0.78)' }}
    >
      <div className="w-full max-w-lg bg-[#0c1626] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <h2 className="font-display font-bold text-lg text-white">Salas e Amigos</h2>
            <p className="text-xs text-slate-400">
              {status === 'connected' ? 'Conectado' : status === 'connecting' ? 'Conectando...' : 'Reconectando...'} · Sala {roomCode} ({isPrivate ? 'Privada' : 'Pública'})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar painel multiplayer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Invite link */}
          <div className="p-3.5 rounded-lg bg-[#0f1b2d] border border-slate-700/80">
            <div className="text-xs font-semibold text-slate-300 mb-1.5">
              Link de Convite da Sala Atual
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={inviteUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 px-2.5 py-1.5 rounded bg-[#08101c] border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={copyInvite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Envie este link para outros jogadores entrarem direto nesta sala.
            </p>
          </div>

          {/* Nickname */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Seu Nome no Jogo
            </label>
            <input
              type="text"
              maxLength={22}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Seu apelido"
              className="w-full px-3 py-2 rounded-lg bg-[#08101c] border border-slate-700 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>

          {/* Quick actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                const code = generateRoomCode();
                onJoinRoom(code, true, nameInput.trim() || playerName);
              }}
              className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              Criar Sala Privada
            </button>
            <button
              type="button"
              onClick={() => onJoinRoom('PUBLICO-1', false, nameInput.trim() || playerName)}
              className="inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs border border-slate-600 cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              Sala Pública
            </button>
          </div>

          {/* Join by code */}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!codeInput.trim()) return;
              onJoinRoom(codeInput.trim().toUpperCase(), true, nameInput.trim() || playerName);
              setCodeInput('');
            }}
          >
            <input
              type="text"
              maxLength={16}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Código da sala (ex: HORIZ-A7K2)"
              className="flex-1 px-3 py-2 rounded-lg bg-[#08101c] border border-slate-700 text-sm font-mono text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              Entrar
            </button>
          </form>

          {/* Active players */}
          <div className="pt-2 border-t border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
              <Users className="w-3.5 h-3.5 text-sky-400" />
              Jogadores na Sala ({players.length})
            </div>
            <div className="max-h-32 overflow-y-auto fh-scroll space-y-1.5">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-1.5 rounded bg-[#0f1b2d] text-xs"
                >
                  <span className="font-semibold text-slate-100 truncate">{p.name}</span>
                  <span className="text-slate-400 tabular-nums shrink-0">
                    {p.loadout.race === 'mink' ? 'Mink' : 'Human'} · {p.kos} KOs
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
