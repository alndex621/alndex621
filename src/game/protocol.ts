import type {
  AbilityKey,
  EquipmentSlot,
  FruitId,
  GunId,
  RaceId,
  StyleId,
  SwordId,
  VfxKind,
} from './catalog';

export interface PlayerLoadout {
  fruit: FruitId;
  style: StyleId;
  sword: SwordId;
  gun: GunId;
  race: RaceId;
  activeSlot: EquipmentSlot;
}

export interface PlayerNetState {
  id: string;
  name: string;
  roomCode: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vy: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  anim: 'idle' | 'run' | 'jump' | 'dash' | 'attack';
  loadout: PlayerLoadout;
  obsHaki: boolean;
  obsDodges: number;
  armHaki: boolean;
  jumpsRemaining: number;
  kos: number;
  kitsuneTransformed?: boolean;
}

export interface NpcNetState {
  id: string;
  name: string;
  islandId: string;
  role: 'enemy' | 'boss' | 'guide' | 'dummy';
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnAt: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface SkillCastEvent {
  id: string;
  casterId: string;
  casterName: string;
  slot: EquipmentSlot;
  key: AbilityKey | 'M1';
  originX: number;
  originY: number;
  originZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  color: string;
  accentColor: string;
  vfx: VfxKind;
  radius: number;
  range: number;
  name: string;
  equipId?: string;
  comboIndex?: number;
  animKind?: string;
}

export interface DamageEvent {
  id: string;
  targetId: string;
  targetType: 'player' | 'npc';
  amount: number;
  x: number;
  y: number;
  z: number;
  dodged?: boolean;
  instinctBroken?: boolean;
  healed?: number;
  attackerId: string;
  killed?: boolean;
  stunMs?: number;
  freezeMs?: number;
  knockX?: number;
  knockZ?: number;
}

export type ClientToServerMessage =
  | {
      type: 'join_room';
      roomCode: string;
      isPrivate: boolean;
      name: string;
      loadout: PlayerLoadout;
    }
  | {
      type: 'state_update';
      x: number;
      y: number;
      z: number;
      yaw: number;
      vy: number;
      anim: PlayerNetState['anim'];
      energy: number;
      obsHaki: boolean;
      obsDodges: number;
      armHaki: boolean;
      jumpsRemaining: number;
      kitsuneTransformed?: boolean;
    }
  | {
      type: 'loadout_update';
      loadout: PlayerLoadout;
    }
  | {
      type: 'cast_skill';
      cast: Omit<SkillCastEvent, 'id' | 'casterId' | 'casterName'>;
      damage: number;
      knockback: number;
      stunMs?: number;
      freezeMs?: number;
      breakInstinct?: boolean;
      lifestealPct?: number;
    }
  | {
      type: 'chat';
      text: string;
    }
  | {
      type: 'respawn';
      x: number;
      y: number;
      z: number;
    };

export type ServerToClientMessage =
  | {
      type: 'room_joined';
      selfId: string;
      roomCode: string;
      isPrivate: boolean;
      players: PlayerNetState[];
      npcs: NpcNetState[];
      messages: ChatMessage[];
    }
  | {
      type: 'player_joined';
      player: PlayerNetState;
    }
  | {
      type: 'player_left';
      playerId: string;
    }
  | {
      type: 'player_state';
      player: PlayerNetState;
    }
  | {
      type: 'npc_sync';
      npcs: NpcNetState[];
    }
  | {
      type: 'skill_cast';
      cast: SkillCastEvent;
    }
  | {
      type: 'damage_event';
      event: DamageEvent;
    }
  | {
      type: 'chat_message';
      message: ChatMessage;
    }
  | {
      type: 'error';
      message: string;
    };
