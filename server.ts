import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import crypto from 'crypto';
import {
  BASE_MAX_ENERGY,
  BASE_MAX_HP,
  ISLANDS,
  MAX_JUMPS,
  MAX_OBS_DODGES,
  NPC_TEMPLATES,
  getGroundHeightAt,
  getRace,
} from './src/game/catalog.ts';
import type {
  ChatMessage,
  ClientToServerMessage,
  DamageEvent,
  NpcNetState,
  PlayerLoadout,
  PlayerNetState,
  ServerToClientMessage,
  SkillCastEvent,
} from './src/game/protocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface RoomClient {
  id: string;
  ws: WebSocket;
  state: PlayerNetState;
  lastHitAt: number;
}

interface RoomState {
  code: string;
  isPrivate: boolean;
  clients: Map<string, RoomClient>;
  npcs: Map<string, NpcNetState>;
  messages: ChatMessage[];
  lastTick: number;
  npcAttackCooldowns: Map<string, number>;
}

const rooms = new Map<string, RoomState>();

function sanitizeRoomCode(raw: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
  return cleaned || 'HORIZONTE-1';
}

function sanitizeName(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[<>\n\r]/g, '')
    .slice(0, 22);
  return cleaned || `Explorador-${Math.floor(100 + Math.random() * 900)}`;
}

function createInitialNpcs(): Map<string, NpcNetState> {
  const map = new Map<string, NpcNetState>();
  for (const tpl of NPC_TEMPLATES) {
    const island = ISLANDS.find((i) => i.id === tpl.islandId) || ISLANDS[0];
    const x = island.center.x + tpl.offset.x;
    const z = island.center.z + tpl.offset.z;
    const y = getGroundHeightAt(x, z);
    map.set(tpl.id, {
      id: tpl.id,
      name: tpl.name,
      islandId: tpl.islandId,
      role: tpl.role,
      x,
      y,
      z,
      yaw: Math.PI,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      alive: true,
      respawnAt: 0,
    });
  }
  return map;
}

function getOrCreateRoom(code: string, isPrivate: boolean): RoomState {
  const safeCode = sanitizeRoomCode(code);
  let room = rooms.get(safeCode);
  if (!room) {
    room = {
      code: safeCode,
      isPrivate,
      clients: new Map(),
      npcs: createInitialNpcs(),
      messages: [
        {
          id: crypto.randomUUID(),
          senderId: 'system',
          senderName: 'Horizonte',
          text: `Sala ${safeCode} aberta. Todos iniciam no Nível 2600 com Maestria 600.`,
          timestamp: Date.now(),
          system: true,
        },
      ],
      lastTick: Date.now(),
      npcAttackCooldowns: new Map(),
    };
    rooms.set(safeCode, room);
  }
  return room;
}

function sendJson(ws: WebSocket, msg: ServerToClientMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: RoomState, msg: ServerToClientMessage, excludeId?: string) {
  const payload = JSON.stringify(msg);
  for (const client of room.clients.values()) {
    if (excludeId && client.id === excludeId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function appendMessage(room: RoomState, message: ChatMessage) {
  room.messages.push(message);
  if (room.messages.length > 40) {
    room.messages.shift();
  }
  broadcastRoom(room, { type: 'chat_message', message });
}

function distanceToSegmentSq(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const lenSq = abx * abx + aby * aby + abz * abz;
  if (lenSq < 0.0001) {
    const dx = px - ax;
    const dy = py - ay;
    const dz = pz - az;
    return dx * dx + dy * dy + dz * dz;
  }
  let t = ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  return dx * dx + dy * dy + dz * dz;
}

function processSkillDamage(
  room: RoomState,
  attacker: RoomClient,
  cast: SkillCastEvent,
  rawDamage: number,
  rawKnockback = 0,
  rawStunMs = 0,
  rawFreezeMs = 0,
  breakInstinct = false,
  rawLifestealPct = 0,
) {
  const clampedDamage = Math.max(0, Math.min(rawDamage, 8500));
  const clampedKnock = Math.max(-24, Math.min(34, Number(rawKnockback) || 0));
  const clampedStunMs = Math.max(0, Math.min(Math.round(rawStunMs), 2200));
  const clampedFreezeMs = Math.max(0, Math.min(Math.round(rawFreezeMs), 2200));
  const clampedLifesteal = Math.max(0, Math.min(0.45, Number(rawLifestealPct) || 0));
  const race = getRace(attacker.state.loadout.race);
  const armBonus = attacker.state.armHaki ? 1.25 : 1.0;
  const kitsuneBonus = attacker.state.kitsuneTransformed ? 1.28 : 1.0;
  const hitRadius = Math.max(3, Math.min(cast.radius, 24));
  const isLinear = cast.vfx === 'beam' || cast.vfx === 'projectile' || cast.vfx === 'dash_attack' || cast.vfx === 'slash';

  const computeKnockVec = (tx: number, tz: number) => {
    if (Math.abs(clampedKnock) < 0.1) return { knockX: 0, knockZ: 0 };
    let dx: number;
    let dz: number;
    if (clampedKnock < 0) {
      // Negative knockback pulls toward the vortex/skill target center
      dx = tx - cast.targetX;
      dz = tz - cast.targetZ;
    } else if (isLinear) {
      dx = cast.dirX;
      dz = cast.dirZ;
    } else {
      dx = tx - cast.originX;
      dz = tz - cast.originZ;
    }
    const len = Math.hypot(dx, dz) || 1;
    const scale = clampedKnock * 0.42;
    return { knockX: (dx / len) * scale, knockZ: (dz / len) * scale };
  };

  let totalHealed = 0;

  // Hit NPCs
  for (const npc of room.npcs.values()) {
    if (!npc.alive || npc.role === 'guide') continue;
    let dSq: number;
    if (isLinear) {
      dSq = distanceToSegmentSq(
        npc.x,
        npc.y + 1.5,
        npc.z,
        cast.originX,
        cast.originY,
        cast.originZ,
        cast.targetX,
        cast.targetY,
        cast.targetZ,
      );
    } else {
      const dx = npc.x - cast.targetX;
      const dz = npc.z - cast.targetZ;
      const dy = npc.y + 1.5 - cast.targetY;
      dSq = dx * dx + dz * dz + dy * dy * 0.4;
    }

    const r = hitRadius + (npc.role === 'boss' ? 2.8 : 1.9);
    if (dSq <= r * r) {
      const finalDmg = Math.round(clampedDamage * race.damageMultiplier * armBonus * kitsuneBonus);
      npc.hp = Math.max(0, npc.hp - finalDmg);
      let killed = false;
      if (npc.role === 'dummy') {
        if (npc.hp <= 0) npc.hp = npc.maxHp;
      } else if (npc.hp <= 0) {
        npc.alive = false;
        npc.respawnAt = Date.now() + 9000;
        killed = true;
        attacker.state.kos += 1;
      } else if (Math.abs(clampedKnock) >= 0.5) {
        const kv = computeKnockVec(npc.x, npc.z);
        const isl = ISLANDS.find((i) => i.id === npc.islandId) || ISLANDS[0];
        const nx = npc.x + kv.knockX * 0.55;
        const nz = npc.z + kv.knockZ * 0.55;
        if (Math.hypot(nx - isl.center.x, nz - isl.center.z) < isl.radius - 5) {
          npc.x = nx;
          npc.z = nz;
          npc.y = getGroundHeightAt(npc.x, npc.z);
        }
      }

      if (clampedLifesteal > 0) {
        totalHealed += Math.round(finalDmg * clampedLifesteal);
      }

      const ev: DamageEvent = {
        id: crypto.randomUUID(),
        targetId: npc.id,
        targetType: 'npc',
        amount: finalDmg,
        x: npc.x,
        y: npc.y + 3.4,
        z: npc.z,
        attackerId: attacker.id,
        killed,
        stunMs: !killed && clampedStunMs > 0 ? clampedStunMs : undefined,
        freezeMs: !killed && clampedFreezeMs > 0 ? clampedFreezeMs : undefined,
      };
      broadcastRoom(room, { type: 'damage_event', event: ev });
      if (killed) {
        appendMessage(room, {
          id: crypto.randomUUID(),
          senderId: 'system',
          senderName: 'Combate',
          text: `${attacker.state.name} derrotou ${npc.name}!`,
          timestamp: Date.now(),
          system: true,
        });
      }
    }
  }

  // Hit other players (PvP)
  for (const target of room.clients.values()) {
    if (target.id === attacker.id || target.state.hp <= 0) continue;
    let dSq: number;
    if (isLinear) {
      dSq = distanceToSegmentSq(
        target.state.x,
        target.state.y + 1.5,
        target.state.z,
        cast.originX,
        cast.originY,
        cast.originZ,
        cast.targetX,
        cast.targetY,
        cast.targetZ,
      );
    } else {
      const dx = target.state.x - cast.targetX;
      const dz = target.state.z - cast.targetZ;
      const dy = target.state.y + 1.5 - cast.targetY;
      dSq = dx * dx + dz * dz + dy * dy * 0.4;
    }

    const r = hitRadius + 1.8;
    if (dSq <= r * r) {
      // Check Observation Haki auto-dodge or Instinct Break
      let instinctBroken = false;
      if (target.state.obsHaki && target.state.obsDodges > 0) {
        if (breakInstinct) {
          target.state.obsHaki = false;
          target.state.obsDodges = Math.max(0, target.state.obsDodges - 2);
          instinctBroken = true;
        } else {
          target.state.obsDodges -= 1;
          const ev: DamageEvent = {
            id: crypto.randomUUID(),
            targetId: target.id,
            targetType: 'player',
            amount: 0,
            x: target.state.x,
            y: target.state.y + 3.3,
            z: target.state.z,
            dodged: true,
            attackerId: attacker.id,
          };
          broadcastRoom(room, { type: 'damage_event', event: ev });
          broadcastRoom(room, { type: 'player_state', player: target.state });
          continue;
        }
      }

      const defRace = getRace(target.state.loadout.race);
      const defArm = target.state.armHaki ? 0.78 : 1.0;
      const finalDmg = Math.max(
        1,
        Math.round(clampedDamage * race.damageMultiplier * armBonus * kitsuneBonus * (1 - defRace.damageReduction) * defArm),
      );
      target.state.hp = Math.max(0, target.state.hp - finalDmg);
      target.lastHitAt = Date.now();
      let killed = false;
      if (target.state.hp <= 0) {
        killed = true;
        attacker.state.kos += 1;
        appendMessage(room, {
          id: crypto.randomUUID(),
          senderId: 'system',
          senderName: 'PvP',
          text: `${attacker.state.name} venceu o duelo contra ${target.state.name}!`,
          timestamp: Date.now(),
          system: true,
        });
      }
      if (clampedLifesteal > 0) {
        totalHealed += Math.round(finalDmg * clampedLifesteal);
      }
      const kv = computeKnockVec(target.state.x, target.state.z);
      const ev: DamageEvent = {
        id: crypto.randomUUID(),
        targetId: target.id,
        targetType: 'player',
        amount: finalDmg,
        x: target.state.x,
        y: target.state.y + 3.3,
        z: target.state.z,
        instinctBroken: instinctBroken || undefined,
        attackerId: attacker.id,
        killed,
        stunMs: !killed && clampedStunMs > 0 ? clampedStunMs : undefined,
        freezeMs: !killed && clampedFreezeMs > 0 ? clampedFreezeMs : undefined,
        knockX: !killed ? kv.knockX : undefined,
        knockZ: !killed ? kv.knockZ : undefined,
      };
      broadcastRoom(room, { type: 'damage_event', event: ev });
      broadcastRoom(room, { type: 'player_state', player: target.state });
    }
  }

  // Apply Sanguine Art lifesteal heal back to attacker
  if (totalHealed > 0 && attacker.state.hp > 0) {
    const cappedHeal = Math.min(totalHealed, 2200, attacker.state.maxHp - attacker.state.hp);
    if (cappedHeal > 0) {
      attacker.state.hp = Math.min(attacker.state.maxHp, attacker.state.hp + cappedHeal);
      broadcastRoom(room, {
        type: 'damage_event',
        event: {
          id: crypto.randomUUID(),
          targetId: attacker.id,
          targetType: 'player',
          amount: 0,
          healed: cappedHeal,
          x: attacker.state.x,
          y: attacker.state.y + 3.5,
          z: attacker.state.z,
          attackerId: attacker.id,
        },
      });
      broadcastRoom(room, { type: 'player_state', player: attacker.state });
    }
  }
}

// Authoritative room loop (NPC AI, regeneration, respawn)
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.clients.size === 0 && code !== 'PUBLICO-1') {
      rooms.delete(code);
      continue;
    }
    const dt = Math.min(0.2, (now - room.lastTick) / 1000);
    room.lastTick = now;

    let npcsChanged = false;
    for (const npc of room.npcs.values()) {
      const tpl = NPC_TEMPLATES.find((t) => t.id === npc.id);
      if (!tpl) continue;
      if (!npc.alive) {
        if (now >= npc.respawnAt) {
          const isl = ISLANDS.find((i) => i.id === tpl.islandId) || ISLANDS[0];
          npc.alive = true;
          npc.hp = npc.maxHp;
          npc.x = isl.center.x + tpl.offset.x;
          npc.z = isl.center.z + tpl.offset.z;
          npc.y = getGroundHeightAt(npc.x, npc.z);
          npcsChanged = true;
        }
        continue;
      }

      if (npc.role === 'enemy' || npc.role === 'boss') {
        const isl = ISLANDS.find((i) => i.id === tpl.islandId) || ISLANDS[0];
        const homeX = isl.center.x + tpl.offset.x;
        const homeZ = isl.center.z + tpl.offset.z;
        // Find nearest alive player on same island
        let nearest: RoomClient | null = null;
        let nearestDist = 28;
        for (const c of room.clients.values()) {
          if (c.state.hp <= 0) continue;
          const d = Math.hypot(c.state.x - npc.x, c.state.z - npc.z);
          if (d < nearestDist && Math.hypot(c.state.x - homeX, c.state.z - homeZ) < tpl.patrolRadius + 24) {
            nearestDist = d;
            nearest = c;
          }
        }

        if (nearest) {
          const dx = nearest.state.x - npc.x;
          const dz = nearest.state.z - npc.z;
          const d = Math.hypot(dx, dz) || 1;
          npc.yaw = Math.atan2(dx, dz);
          const stopDist = npc.role === 'boss' ? 6.5 : 4.2;
          if (d > stopDist) {
            const speed = npc.role === 'boss' ? 6.2 : 5.2;
            const nx = npc.x + (dx / d) * speed * dt;
            const nz = npc.z + (dz / d) * speed * dt;
            if (Math.hypot(nx - isl.center.x, nz - isl.center.z) < isl.radius - 6) {
              npc.x = nx;
              npc.z = nz;
              npc.y = getGroundHeightAt(npc.x, npc.z);
              npcsChanged = true;
            }
          } else {
            const lastAtk = room.npcAttackCooldowns.get(npc.id) || 0;
            if (now - lastAtk > 2400 && Math.abs(nearest.state.y - npc.y) < 6) {
              room.npcAttackCooldowns.set(npc.id, now);
              if (nearest.state.obsHaki && nearest.state.obsDodges > 0) {
                nearest.state.obsDodges -= 1;
                broadcastRoom(room, {
                  type: 'damage_event',
                  event: {
                    id: crypto.randomUUID(),
                    targetId: nearest.id,
                    targetType: 'player',
                    amount: 0,
                    x: nearest.state.x,
                    y: nearest.state.y + 3.2,
                    z: nearest.state.z,
                    dodged: true,
                    attackerId: npc.id,
                  },
                });
              } else {
                const defRace = getRace(nearest.state.loadout.race);
                const defArm = nearest.state.armHaki ? 0.78 : 1.0;
                const dmg = Math.max(1, Math.round(tpl.damage * (1 - defRace.damageReduction) * defArm));
                nearest.state.hp = Math.max(0, nearest.state.hp - dmg);
                nearest.lastHitAt = now;
                broadcastRoom(room, {
                  type: 'damage_event',
                  event: {
                    id: crypto.randomUUID(),
                    targetId: nearest.id,
                    targetType: 'player',
                    amount: dmg,
                    x: nearest.state.x,
                    y: nearest.state.y + 3.2,
                    z: nearest.state.z,
                    attackerId: npc.id,
                    killed: nearest.state.hp <= 0,
                  },
                });
              }
              broadcastRoom(room, { type: 'player_state', player: nearest.state });
            }
          }
        } else if (tpl.patrolRadius > 0) {
          const angle = now * 0.0005 + npc.id.length;
          const tx = homeX + Math.cos(angle) * (tpl.patrolRadius * 0.45);
          const tz = homeZ + Math.sin(angle) * (tpl.patrolRadius * 0.45);
          const dx = tx - npc.x;
          const dz = tz - npc.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.3) {
            npc.x += (dx / d) * 2.4 * dt;
            npc.z += (dz / d) * 2.4 * dt;
            npc.y = getGroundHeightAt(npc.x, npc.z);
            npc.yaw = Math.atan2(dx, dz);
            npcsChanged = true;
          }
        }
      }
    }

    // Regenerate player HP out of combat
    for (const c of room.clients.values()) {
      if (c.state.hp > 0 && c.state.hp < c.state.maxHp && now - c.lastHitAt > 3500) {
        c.state.hp = Math.min(c.state.maxHp, c.state.hp + Math.round(600 * dt));
      }
    }

    if (npcsChanged && room.clients.size > 0) {
      broadcastRoom(room, { type: 'npc_sync', npcs: Array.from(room.npcs.values()) });
    }
  }
}, 200);

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json());
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    getOrCreateRoom('PUBLICO-1', false);
    const list = Array.from(rooms.values())
      .filter((r) => !r.isPrivate)
      .map((r) => ({
        code: r.code,
        players: r.clients.size,
        isPrivate: r.isPrivate,
      }));
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', perMessageDeflate: false });

  // Keep Cloud Run / reverse proxy WebSocket connections alive across friends
  const heartbeatMap = new WeakMap<WebSocket, boolean>();
  const heartbeatTimer = setInterval(() => {
    for (const client of wss.clients) {
      if (heartbeatMap.get(client) === false) {
        client.terminate();
        continue;
      }
      heartbeatMap.set(client, false);
      try {
        client.ping();
      } catch {
        client.terminate();
      }
    }
  }, 25000);
  wss.on('close', () => clearInterval(heartbeatTimer));

  wss.on('connection', (ws) => {
    heartbeatMap.set(ws, true);
    ws.on('pong', () => heartbeatMap.set(ws, true));
    ws.on('error', () => {
      // Prevent proxy resets from bubbling as unhandled socket errors
    });
    let currentRoom: RoomState | null = null;
    let clientRecord: RoomClient | null = null;

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientToServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'join_room') {
        if (currentRoom && clientRecord) {
          currentRoom.clients.delete(clientRecord.id);
          broadcastRoom(currentRoom, { type: 'player_left', playerId: clientRecord.id });
        }

        const room = getOrCreateRoom(msg.roomCode, Boolean(msg.isPrivate));
        const selfId = crypto.randomUUID();
        const safeName = sanitizeName(msg.name);
        const spawn = ISLANDS[0].spawnPoint;
        const offsetX = (Math.random() - 0.5) * 10;
        const offsetZ = (Math.random() - 0.5) * 8;
        const sx = spawn.x + offsetX;
        const sz = spawn.z + offsetZ;
        const sy = getGroundHeightAt(sx, sz);

        const defaultLoadout: PlayerLoadout = msg.loadout || {
          fruit: 'kitsune',
          style: 'godhuman',
          sword: 'cursed_dual_katana',
          gun: 'skull_guitar',
          race: 'mink',
          activeSlot: 2,
        };

        const playerState: PlayerNetState = {
          id: selfId,
          name: safeName,
          roomCode: room.code,
          x: sx,
          y: sy,
          z: sz,
          yaw: Math.PI,
          vy: 0,
          hp: BASE_MAX_HP,
          maxHp: BASE_MAX_HP,
          energy: BASE_MAX_ENERGY,
          maxEnergy: BASE_MAX_ENERGY,
          anim: 'idle',
          loadout: defaultLoadout,
          obsHaki: false,
          obsDodges: MAX_OBS_DODGES,
          armHaki: false,
          jumpsRemaining: MAX_JUMPS,
          kos: 0,
        };

        clientRecord = {
          id: selfId,
          ws,
          state: playerState,
          lastHitAt: 0,
        };
        currentRoom = room;
        room.clients.set(selfId, clientRecord);

        sendJson(ws, {
          type: 'room_joined',
          selfId,
          roomCode: room.code,
          isPrivate: room.isPrivate,
          players: Array.from(room.clients.values()).map((c) => c.state),
          npcs: Array.from(room.npcs.values()),
          messages: room.messages,
        });

        broadcastRoom(room, { type: 'player_joined', player: playerState }, selfId);
        appendMessage(room, {
          id: crypto.randomUUID(),
          senderId: 'system',
          senderName: 'Sala',
          text: `${safeName} entrou em ${room.code}.`,
          timestamp: Date.now(),
          system: true,
        });
        return;
      }

      if (!currentRoom || !clientRecord) return;

      if (msg.type === 'state_update') {
        const s = clientRecord.state;
        s.x = Math.max(-380, Math.min(380, Number(msg.x) || 0));
        s.y = Math.max(-2, Math.min(200, Number(msg.y) || 0));
        s.z = Math.max(-300, Math.min(640, Number(msg.z) || 0));
        s.yaw = Number(msg.yaw) || 0;
        s.vy = Number(msg.vy) || 0;
        s.anim = msg.anim || 'idle';
        s.energy = Math.max(0, Math.min(s.maxEnergy, Number(msg.energy) || 0));
        s.obsHaki = Boolean(msg.obsHaki);
        s.obsDodges = Math.max(0, Math.min(MAX_OBS_DODGES, Math.round(msg.obsDodges ?? s.obsDodges)));
        s.armHaki = Boolean(msg.armHaki);
        s.jumpsRemaining = Math.max(0, Math.min(MAX_JUMPS, Math.round(msg.jumpsRemaining ?? s.jumpsRemaining)));
        s.kitsuneTransformed = Boolean(msg.kitsuneTransformed);
        broadcastRoom(currentRoom, { type: 'player_state', player: s }, clientRecord.id);
        return;
      }

      if (msg.type === 'loadout_update') {
        clientRecord.state.loadout = msg.loadout;
        broadcastRoom(currentRoom, { type: 'player_state', player: clientRecord.state }, clientRecord.id);
        return;
      }

      if (msg.type === 'cast_skill') {
        const castEvent: SkillCastEvent = {
          ...msg.cast,
          id: crypto.randomUUID(),
          casterId: clientRecord.id,
          casterName: clientRecord.state.name,
        };
        broadcastRoom(currentRoom, { type: 'skill_cast', cast: castEvent }, clientRecord.id);
        processSkillDamage(
          currentRoom,
          clientRecord,
          castEvent,
          Number(msg.damage) || 0,
          Number(msg.knockback) || 0,
          Number(msg.stunMs) || 0,
          Number(msg.freezeMs) || 0,
          Boolean(msg.breakInstinct),
          Number(msg.lifestealPct) || 0,
        );
        return;
      }

      if (msg.type === 'chat') {
        const text = String(msg.text || '').trim().slice(0, 160);
        if (!text) return;
        appendMessage(currentRoom, {
          id: crypto.randomUUID(),
          senderId: clientRecord.id,
          senderName: clientRecord.state.name,
          text,
          timestamp: Date.now(),
        });
        return;
      }

      if (msg.type === 'respawn') {
        const s = clientRecord.state;
        s.hp = s.maxHp;
        s.energy = s.maxEnergy;
        s.obsDodges = MAX_OBS_DODGES;
        s.jumpsRemaining = MAX_JUMPS;
        s.x = Number(msg.x) || ISLANDS[0].spawnPoint.x;
        s.y = Number(msg.y) || ISLANDS[0].spawnPoint.y;
        s.z = Number(msg.z) || ISLANDS[0].spawnPoint.z;
        broadcastRoom(currentRoom, { type: 'player_state', player: s });
      }
    });

    ws.on('close', () => {
      if (currentRoom && clientRecord) {
        currentRoom.clients.delete(clientRecord.id);
        broadcastRoom(currentRoom, { type: 'player_left', playerId: clientRecord.id });
        appendMessage(currentRoom, {
          id: crypto.randomUUID(),
          senderId: 'system',
          senderName: 'Sala',
          text: `${clientRecord.state.name} saiu da sala.`,
          timestamp: Date.now(),
          system: true,
        });
      }
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Ensure default public room exists on boot
  getOrCreateRoom('PUBLICO-1', false);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Frutas do Horizonte server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
