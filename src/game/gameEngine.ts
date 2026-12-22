import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BASE_MAX_ENERGY,
  BASE_MAX_HP,
  ISLANDS,
  MAX_JUMPS,
  MAX_OBS_DODGES,
  NPC_TEMPLATES,
  getAbilityStunMs,
  getFruit,
  getGroundHeightAt,
  getGun,
  getRace,
  getStyle,
  getSword,
  type AbilityDef,
  type AbilityKey,
  type EquipmentDef,
  type EquipmentSlot,
} from './catalog';
import { createCharacterRig, createNpcRig, type AttackAnimKind, type CharacterRig } from './characterRig';
import { buildSkillVfxGroup, pickBloxAttackAnim } from './attackVisuals';
import { buildWorld, getSupportFloorY, resolveHorizontalCollisions, type WorldRefs } from './worldBuilder';
import { soundEngine } from './audio';
import type {
  DamageEvent,
  NpcNetState,
  PlayerLoadout,
  PlayerNetState,
  SkillCastEvent,
} from './protocol';

export interface FloatingDamage {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
  createdAt: number;
}

export interface OverheadTag {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  kind: 'player' | 'enemy' | 'boss' | 'guide' | 'dummy';
  distance: number;
  highlighted: boolean;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  jumpsRemaining: number;
  maxJumps: number;
  obsHaki: boolean;
  obsDodges: number;
  maxObsDodges: number;
  armHaki: boolean;
  dashCooldown: number;
  cooldowns: Record<string, number>;
  islandName: string;
  pos: { x: number; y: number; z: number };
  yaw: number;
  pointerLocked: boolean;
  shiftLock: boolean;
  flashTpMode: boolean;
  flashTpCooldown: number;
  kitsuneTransformed: boolean;
  stunned: boolean;
  fps: number;
  nearbyGuideText: string | null;
  activeSkillFlash: string | null;
  damageFlash: boolean;
  floatingDamages: FloatingDamage[];
  overheadTags: OverheadTag[];
  minimapPlayers: Array<{ id: string; x: number; z: number; self?: boolean }>;
  minimapNpcs: Array<{ id: string; x: number; z: number; role: string }>;
}

interface ActiveVfx {
  mesh: THREE.Object3D;
  life: number;
  maxLife: number;
  kind: SkillCastEvent['vfx'] | 'ring';
  vx: number;
  vy: number;
  vz: number;
  spin: number;
}

interface RemoteActor {
  state: PlayerNetState;
  rig: CharacterRig;
  targetPos: THREE.Vector3;
  targetYaw: number;
}

interface NpcActor {
  state: NpcNetState;
  group: THREE.Group;
  targetPos: THREE.Vector3;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onLoadoutChange: (loadout: PlayerLoadout) => void;
  onLocalStateSend: (payload: {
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
  }) => void;
  onSkillCastSend: (
    cast: Omit<SkillCastEvent, 'id' | 'casterId' | 'casterName'>,
    damage: number,
    knockback: number,
    stunMs?: number,
    extras?: { freezeMs?: number; breakInstinct?: boolean; lifestealPct?: number },
  ) => void;
  onRespawnSend: (x: number, y: number, z: number) => void;
  onToggleInventory?: () => void;
}

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rayHit = new THREE.Vector3();
const FLASH_TP_RANGE = 14;
const FLASH_TP_COOLDOWN = 1.0;

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  private world: WorldRefs;
  private playerRig: CharacterRig;
  private isSoftwareGl: boolean;
  private qualityMode: 'balanced' | 'performance' = 'balanced';

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private lastHudEmit = 0;
  private lastNetEmit = 0;
  private fpsSamples = 0;
  private fpsTimer = 0;
  private currentFps = 60;

  // Player physics & combat state
  private selfId = '';
  private pos = new THREE.Vector3(ISLANDS[0].spawnPoint.x, ISLANDS[0].spawnPoint.y, ISLANDS[0].spawnPoint.z);
  private vel = new THREE.Vector3(0, 0, 0);
  private playerYaw = Math.PI;
  private camYaw = Math.PI;
  private camPitch = 0.28;
  private camDist = 14.5;
  private grounded = true;
  private jumpsRemaining = MAX_JUMPS;
  private hp = BASE_MAX_HP;
  private maxHp = BASE_MAX_HP;
  private energy = BASE_MAX_ENERGY;
  private maxEnergy = BASE_MAX_ENERGY;
  private obsHaki = false;
  private obsDodges = MAX_OBS_DODGES;
  private obsRegenTimer = 0;
  private armHaki = false;
  private kitsuneTransformed = false;
  private stunTimer = 0;
  private freezeTimer = 0;
  private remoteStunTimers = new Map<string, number>();
  private remoteFreezeTimers = new Map<string, number>();
  private knockVel = new THREE.Vector3(0, 0, 0);
  private multiHitTimers: number[] = [];
  private m1ResetTimer = 0;
  private dashCooldown = 0;
  private dashTimer = 0;
  private dashDir = new THREE.Vector3();
  private flightTimer = 0;
  private flightDir = new THREE.Vector3();
  private m1Cooldown = 0;
  private shakeTime = 0;
  private shakeAmp = 0;
  private fovPunch = 0;
  private activeSkillFlash: string | null = null;
  private activeSkillFlashTimer = 0;
  private damageFlashTimer = 0;
  private respawnTimer = 0;

  private loadout: PlayerLoadout;
  private cooldowns: Record<string, number> = {};

  // Input state
  private keys = new Set<string>();
  private draggingLook = false;
  private leftMouseDown = false;
  private leftDragged = false;
  private mouseDownX = 0;
  private mouseDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private shiftLock = false;
  private freeMouseInit = false;
  private lastFreeX = 0;
  private lastFreeY = 0;
  private touchMove = { x: 0, y: 0 };

  // Entities & VFX
  private remotePlayers = new Map<string, RemoteActor>();
  private npcs = new Map<string, NpcActor>();
  private vfxList: ActiveVfx[] = [];
  private worldDamages: Array<{ id: string; text: string; color: string; pos: THREE.Vector3; createdAt: number }> = [];
  private npcHitTimers = new Map<string, number>();
  private m1Combo = 0;

  private inputBlocked = false;
  private flashTpMode = false;
  private flashTpCooldown = 0;
  private lastCursorX = -1;
  private lastCursorY = -1;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private flashTpPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private flashTpRing: THREE.Mesh;
  private flashTpMarker: THREE.Group;

  constructor(container: HTMLElement, initialLoadout: PlayerLoadout, callbacks: GameEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.loadout = { ...initialLoadout };
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7dd3fc');
    this.scene.fog = new THREE.FogExp2('#93d5f8', 0.0014);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 960);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Studio reflection environment for crisp metallic Haki/swords/ice
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm sun key + cool sky/ocean hemisphere + subtle rim fill
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0c4a6e', 1.15);
    this.scene.add(hemi);

    this.sun = new THREE.DirectionalLight('#fff7ed', 2.0);
    this.sun.position.set(70, 120, 65);
    this.sun.castShadow = !this.isSoftwareGl;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.near = 20;
    this.sun.shadow.camera.far = 260;
    const d = 64;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    const rim = new THREE.DirectionalLight('#60a5fa', 0.65);
    rim.position.set(-80, 45, -90);
    this.scene.add(rim);

    // Build 3D archipelago
    this.world = buildWorld();
    this.scene.add(this.world.group);

    // Build local player rig
    this.playerRig = createCharacterRig('#0f172a', '#38bdf8');
    this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki);
    this.playerRig.root.position.copy(this.pos);
    this.scene.add(this.playerRig.root);

    // Lightweight 7m Flash TP range ring & target beacon
    const tpRingGeo = new THREE.RingGeometry(FLASH_TP_RANGE - 0.32, FLASH_TP_RANGE, 48);
    tpRingGeo.rotateX(-Math.PI / 2);
    const tpRingMat = new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.flashTpRing = new THREE.Mesh(tpRingGeo, tpRingMat);
    this.flashTpRing.visible = false;
    this.scene.add(this.flashTpRing);

    this.flashTpMarker = new THREE.Group();
    const markerRingGeo = new THREE.TorusGeometry(0.95, 0.11, 6, 20);
    markerRingGeo.rotateX(Math.PI / 2);
    const markerRingMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const markerDotGeo = new THREE.CircleGeometry(0.45, 16);
    markerDotGeo.rotateX(-Math.PI / 2);
    const markerDotMat = new THREE.MeshBasicMaterial({
      color: '#06b6d4',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const markerBeamGeo = new THREE.CylinderGeometry(0.14, 0.32, 3.2, 8, 1, true);
    const markerBeamMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const markerBeam = new THREE.Mesh(markerBeamGeo, markerBeamMat);
    markerBeam.position.y = 1.6;
    this.flashTpMarker.add(new THREE.Mesh(markerRingGeo, markerRingMat));
    this.flashTpMarker.add(new THREE.Mesh(markerDotGeo, markerDotMat));
    this.flashTpMarker.add(markerBeam);
    this.flashTpMarker.visible = false;
    this.scene.add(this.flashTpMarker);

    // Seed local NPC placeholders so world is alive immediately even before socket join
    for (const tpl of NPC_TEMPLATES) {
      const isl = ISLANDS.find((i) => i.id === tpl.islandId) || ISLANDS[0];
      const x = isl.center.x + tpl.offset.x;
      const z = isl.center.z + tpl.offset.z;
      const y = getGroundHeightAt(x, z);
      this.upsertNpc({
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

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  public setInputBlocked(blocked: boolean) {
    this.inputBlocked = blocked;
    if (blocked) {
      this.keys.clear();
      this.draggingLook = false;
      this.leftMouseDown = false;
      this.leftDragged = false;
      this.freeMouseInit = false;
      this.flashTpMode = false;
      this.flashTpRing.visible = false;
      this.flashTpMarker.visible = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
    }
  }

  public toggleShiftLock(forceState?: boolean) {
    const next = typeof forceState === 'boolean' ? forceState : !this.shiftLock;
    this.shiftLock = next;
    this.freeMouseInit = false;
    if (next) {
      this.draggingLook = false;
      this.leftMouseDown = false;
      if (!this.inputBlocked) {
        try {
          const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              // Fallback free-mouse delta remains active in restricted iframes
            });
          }
        } catch {
          // Fallback free-mouse delta remains active
        }
      }
    } else if (document.pointerLockElement === this.renderer.domElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    this.emitHud(performance.now());
  }

  public setQualityMode(mode: 'balanced' | 'performance') {
    this.qualityMode = mode;
    if (this.isSoftwareGl) return;
    if (mode === 'performance') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sun.castShadow = false;
      this.camera.far = 420;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sun.castShadow = true;
      this.camera.far = 960;
    }
    this.camera.updateProjectionMatrix();
  }

  public getQualityMode() {
    return this.qualityMode;
  }

  public setSelfId(id: string) {
    this.selfId = id;
  }

  public setLoadout(loadout: PlayerLoadout) {
    this.loadout = { ...loadout };
    if (loadout.fruit !== 'kitsune' && this.kitsuneTransformed) {
      this.kitsuneTransformed = false;
    }
    this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki, this.kitsuneTransformed);
  }

  public getActiveEquipment(): EquipmentDef {
    if (this.loadout.activeSlot === 1) return getStyle(this.loadout.style);
    if (this.loadout.activeSlot === 3) return getSword(this.loadout.sword);
    if (this.loadout.activeSlot === 4) return getGun(this.loadout.gun);
    return getFruit(this.loadout.fruit);
  }

  public selectSlot(slot: EquipmentSlot) {
    if (this.loadout.activeSlot === slot) return;
    this.loadout = { ...this.loadout, activeSlot: slot };
    this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki, this.kitsuneTransformed);
    this.callbacks.onLoadoutChange({ ...this.loadout });
  }

  public syncRoomPlayers(players: PlayerNetState[]) {
    const aliveIds = new Set<string>();
    for (const p of players) {
      if (p.id === this.selfId) {
        this.hp = p.hp;
        this.maxHp = p.maxHp;
        this.pos.set(p.x, p.y, p.z);
        this.grounded = true;
        this.jumpsRemaining = MAX_JUMPS;
        continue;
      }
      aliveIds.add(p.id);
      this.upsertRemotePlayer(p);
    }
    for (const [id, actor] of this.remotePlayers.entries()) {
      if (!aliveIds.has(id)) {
        actor.rig.dispose();
        this.scene.remove(actor.rig.root);
        this.remotePlayers.delete(id);
      }
    }
  }

  public upsertRemotePlayer(p: PlayerNetState) {
    if (p.id === this.selfId) {
      if (p.hp < this.hp) this.damageFlashTimer = 0.28;
      this.hp = p.hp;
      this.obsDodges = p.obsDodges;
      if (this.hp <= 0 && this.respawnTimer <= 0) {
        this.respawnTimer = 2.0;
      }
      return;
    }
    let actor = this.remotePlayers.get(p.id);
    if (!actor) {
      const rig = createCharacterRig('#1e293b', '#ec4899');
      rig.root.position.set(p.x, p.y, p.z);
      rig.root.rotation.y = p.yaw;
      rig.updateVisuals(p.loadout, p.obsHaki, p.armHaki, Boolean(p.kitsuneTransformed));
      this.scene.add(rig.root);
      actor = {
        state: { ...p },
        rig,
        targetPos: new THREE.Vector3(p.x, p.y, p.z),
        targetYaw: p.yaw,
      };
      this.remotePlayers.set(p.id, actor);
    } else {
      actor.state = { ...p };
      actor.targetPos.set(p.x, p.y, p.z);
      actor.targetYaw = p.yaw;
      actor.rig.updateVisuals(p.loadout, p.obsHaki, p.armHaki, Boolean(p.kitsuneTransformed));
    }
  }

  public removeRemotePlayer(playerId: string) {
    const actor = this.remotePlayers.get(playerId);
    if (actor) {
      actor.rig.dispose();
      this.scene.remove(actor.rig.root);
      this.remotePlayers.delete(playerId);
    }
  }

  public syncNpcs(npcs: NpcNetState[]) {
    for (const n of npcs) {
      this.upsertNpc(n);
    }
  }

  private upsertNpc(n: NpcNetState) {
    let actor = this.npcs.get(n.id);
    if (!actor) {
      const tpl = NPC_TEMPLATES.find((t) => t.id === n.id);
      const group = createNpcRig(
        n.role,
        tpl?.color || '#ef4444',
        tpl?.accentColor || '#ffffff',
        tpl?.scale || 1,
      );
      group.position.set(n.x, n.y, n.z);
      group.rotation.y = n.yaw;
      group.visible = n.alive;
      this.scene.add(group);
      actor = { state: { ...n }, group, targetPos: new THREE.Vector3(n.x, n.y, n.z) };
      this.npcs.set(n.id, actor);
    } else {
      actor.state = { ...n };
      actor.targetPos.set(n.x, n.y, n.z);
      actor.group.visible = n.alive;
    }
  }

  public handleRemoteSkillCast(cast: SkillCastEvent) {
    if (cast.casterId === this.selfId) return;
    this.spawnSkillVfx(cast);
    const actor = this.remotePlayers.get(cast.casterId);
    if (actor) {
      const animKind = (cast.animKind as AttackAnimKind | undefined) ||
        pickBloxAttackAnim(cast.equipId, cast.vfx, cast.slot, cast.key, cast.comboIndex);
      actor.rig.triggerAttack(animKind, cast.key === 'M1' ? 0.28 : cast.vfx === 'flight' ? 0.9 : 0.52);
    }
    const d = Math.hypot(cast.originX - this.pos.x, cast.originZ - this.pos.z);
    if (d < 55) soundEngine.playSkill(cast.vfx);
  }

  public handleDamageEvent(ev: DamageEvent) {
    if (ev.healed && ev.healed > 0) {
      this.worldDamages.push({
        id: ev.id,
        text: `+${ev.healed} VIDA`,
        color: '#4ade80',
        pos: new THREE.Vector3(ev.x, ev.y + 0.6, ev.z),
        createdAt: performance.now(),
      });
      if (this.worldDamages.length > 28) this.worldDamages.shift();
      if (ev.targetId === this.selfId) {
        this.hp = Math.min(this.maxHp, this.hp + ev.healed);
      }
      return;
    }

    const text = ev.dodged ? 'DESVIOU' : `-${ev.amount}`;
    const color = ev.dodged ? '#38bdf8' : ev.killed ? '#facc15' : '#fb7185';
    this.worldDamages.push({
      id: ev.id,
      text,
      color,
      pos: new THREE.Vector3(ev.x + (Math.random() - 0.5) * 1.1, ev.y, ev.z),
      createdAt: performance.now(),
    });
    if (ev.instinctBroken) {
      this.worldDamages.push({
        id: `${ev.id}_brk`,
        text: 'QUEBROU HAKI!',
        color: '#f97316',
        pos: new THREE.Vector3(ev.x, ev.y + 1.45, ev.z),
        createdAt: performance.now(),
      });
    }
    if (this.worldDamages.length > 28) this.worldDamages.shift();

    if (ev.attackerId === this.selfId || ev.targetId === this.selfId) {
      soundEngine.playHit(Boolean(ev.dodged));
      if (ev.attackerId === this.selfId && !ev.dodged) {
        this.shake(0.14, 0.25);
      }
      if (ev.targetId === this.selfId && !ev.dodged) {
        this.playerRig.triggerHitRecoil();
        if (ev.instinctBroken) {
          this.obsHaki = false;
          this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki, this.kitsuneTransformed);
        }
        if (ev.knockX || ev.knockZ) {
          this.knockVel.x = (ev.knockX || 0) * 5.2;
          this.knockVel.z = (ev.knockZ || 0) * 5.2;
        }
        if (ev.freezeMs && ev.freezeMs > 0) {
          this.freezeTimer = Math.max(this.freezeTimer, ev.freezeMs / 1000);
          this.stunTimer = Math.max(this.stunTimer, ev.freezeMs / 1000);
          this.playerRig.setFrozen(true);
          this.playerRig.setStunned(true);
          this.dashTimer = 0;
          this.flightTimer = 0;
          this.worldDamages.push({
            id: `${ev.id}_frz`,
            text: 'CONGELADO!',
            color: '#7dd3fc',
            pos: new THREE.Vector3(ev.x, ev.y + 1.0, ev.z),
            createdAt: performance.now(),
          });
        } else if (ev.stunMs && ev.stunMs > 0) {
          this.stunTimer = Math.max(this.stunTimer, ev.stunMs / 1000);
          this.playerRig.setStunned(true);
          this.dashTimer = 0;
          this.flightTimer = 0;
          this.worldDamages.push({
            id: `${ev.id}_stun`,
            text: 'ATORDOADO!',
            color: '#fde047',
            pos: new THREE.Vector3(ev.x, ev.y + 1.0, ev.z),
            createdAt: performance.now(),
          });
        }
      }
    }
    if (ev.targetType === 'player' && !ev.dodged && ev.targetId !== this.selfId) {
      const rem = this.remotePlayers.get(ev.targetId);
      rem?.rig.triggerHitRecoil();
      if (rem && ev.freezeMs && ev.freezeMs > 0) {
        this.remoteFreezeTimers.set(ev.targetId, Math.max(this.remoteFreezeTimers.get(ev.targetId) || 0, ev.freezeMs / 1000));
        rem.rig.setFrozen(true);
      }
      if (rem && ev.stunMs && ev.stunMs > 0) {
        this.remoteStunTimers.set(ev.targetId, Math.max(this.remoteStunTimers.get(ev.targetId) || 0, ev.stunMs / 1000));
        rem.rig.setStunned(true);
      }
    }
    if (ev.targetType === 'npc') {
      const npc = this.npcs.get(ev.targetId);
      if (npc && !ev.dodged) {
        npc.state.hp = Math.max(0, npc.state.hp - ev.amount);
        this.npcHitTimers.set(ev.targetId, Math.max(this.npcHitTimers.get(ev.targetId) || 0, ev.stunMs ? Math.min(1.6, ev.stunMs / 1000) : 0.25));
        if (ev.freezeMs && ev.freezeMs > 0) {
          this.worldDamages.push({
            id: `${ev.id}_frz`,
            text: 'CONGELADO!',
            color: '#7dd3fc',
            pos: new THREE.Vector3(ev.x, ev.y + 1.1, ev.z),
            createdAt: performance.now(),
          });
        } else if (ev.stunMs && ev.stunMs > 0) {
          this.worldDamages.push({
            id: `${ev.id}_stun`,
            text: 'STUN',
            color: '#fde047',
            pos: new THREE.Vector3(ev.x, ev.y + 1.1, ev.z),
            createdAt: performance.now(),
          });
        }
        if (ev.killed) {
          npc.state.alive = false;
          npc.group.visible = false;
        }
      }
    }
  }

  public teleportToIsland(islandId: string) {
    const isl = ISLANDS.find((i) => i.id === islandId) || ISLANDS[0];
    this.pos.set(isl.spawnPoint.x, isl.spawnPoint.y + 0.5, isl.spawnPoint.z);
    this.vel.set(0, 0, 0);
    this.jumpsRemaining = MAX_JUMPS;
    this.grounded = true;
    this.spawnRingVfx(this.pos.x, this.pos.y + 0.2, this.pos.z, isl.accentColor, 6.5, 0.45);
    soundEngine.playDash();
  }

  public toggleFlashTpMode(forceState?: boolean) {
    const next = typeof forceState === 'boolean' ? forceState : !this.flashTpMode;
    if (next) {
      if (this.hp <= 0 || this.stunTimer > 0 || this.flashTpCooldown > 0.05) return;
      this.flashTpMode = true;
      this.draggingLook = false;
      this.leftMouseDown = false;
      this.leftDragged = false;
      // Release pointer lock so the user can freely click the destination on screen
      if (document.pointerLockElement === this.renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
      this.flashTpRing.position.set(this.pos.x, this.pos.y + 0.2, this.pos.z);
      this.flashTpRing.visible = true;
      const fx = this.pos.x - Math.sin(this.camYaw) * Math.min(FLASH_TP_RANGE, 5.5);
      const fz = this.pos.z - Math.cos(this.camYaw) * Math.min(FLASH_TP_RANGE, 5.5);
      const fy = this.getWalkFloorY(fx, fz);
      this.flashTpMarker.position.set(fx, fy + 0.16, fz);
      this.flashTpMarker.visible = true;
      this.renderer.domElement.style.cursor = 'crosshair';
    } else {
      this.flashTpMode = false;
      this.flashTpRing.visible = false;
      this.flashTpMarker.visible = false;
      this.renderer.domElement.style.cursor = '';
    }
    this.emitHud(performance.now());
  }

  private getWalkFloorY(x: number, z: number): number {
    const terrainY = getGroundHeightAt(x, z);
    const isIceWalk = this.loadout.fruit === 'ice' && this.loadout.activeSlot === 2;
    const base = terrainY <= 0.15 ? (isIceWalk ? 0.25 : 0.05) : terrainY;
    return this.world ? getSupportFloorY(this.world.colliders, x, z, this.pos.y, 0.85, base) : base;
  }

  private computeFlashTpDestination(clientX: number, clientY: number, out: THREE.Vector3) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.flashTpPlane.constant = -this.pos.y;
    const hit = this.raycaster.ray.intersectPlane(this.flashTpPlane, _rayHit);

    let dx: number;
    let dz: number;
    if (hit) {
      dx = _rayHit.x - this.pos.x;
      dz = _rayHit.z - this.pos.z;
    } else {
      dx = this.raycaster.ray.direction.x * FLASH_TP_RANGE;
      dz = this.raycaster.ray.direction.z * FLASH_TP_RANGE;
    }

    const dist = Math.hypot(dx, dz);
    if (dist > FLASH_TP_RANGE) {
      const s = FLASH_TP_RANGE / dist;
      dx *= s;
      dz *= s;
    }

    const destX = THREE.MathUtils.clamp(this.pos.x + dx, -360, 360);
    const destZ = THREE.MathUtils.clamp(this.pos.z + dz, -280, 620);
    const destY = this.getWalkFloorY(destX, destZ);
    out.set(destX, destY, destZ);
  }

  private updateFlashTpPreview(clientX: number, clientY: number) {
    if (!this.flashTpMode) return;
    this.computeFlashTpDestination(clientX, clientY, _v1);
    this.flashTpMarker.position.set(_v1.x, _v1.y + 0.16, _v1.z);
    this.flashTpMarker.visible = true;
  }

  public triggerInstantFlashTp() {
    if (this.hp <= 0 || this.stunTimer > 0 || this.flashTpCooldown > 0.05) return;
    soundEngine.unlock();
    if (!this.pointerLocked && !this.shiftLock && this.lastCursorX >= 0) {
      this.executeFlashTp(this.lastCursorX, this.lastCursorY);
      return;
    }
    const dx = -Math.sin(this.camYaw) * FLASH_TP_RANGE;
    const dz = -Math.cos(this.camYaw) * FLASH_TP_RANGE;
    const destX = THREE.MathUtils.clamp(this.pos.x + dx, -360, 360);
    const destZ = THREE.MathUtils.clamp(this.pos.z + dz, -280, 620);
    const destY = this.getWalkFloorY(destX, destZ);
    this.performFlashTpTo(destX, destY, destZ);
  }

  private executeFlashTp(clientX: number, clientY: number) {
    if (this.hp <= 0 || this.stunTimer > 0 || this.flashTpCooldown > 0.05) {
      this.toggleFlashTpMode(false);
      return;
    }
    this.computeFlashTpDestination(clientX, clientY, _v1);
    this.performFlashTpTo(_v1.x, _v1.y, _v1.z);
  }

  private performFlashTpTo(destX: number, destY: number, destZ: number) {
    const originX = this.pos.x;
    const originY = this.pos.y;
    const originZ = this.pos.z;
    const moveDx = destX - originX;
    const moveDz = destZ - originZ;

    // Origin burst + iconic Blox Fruits ghost afterimage!
    this.spawnAfterimage(originX, originY, originZ, this.playerYaw, '#22d3ee', 0.34);
    this.spawnRingVfx(originX, originY + 1.2, originZ, '#22d3ee', 4.6, 0.34);
    this.spawnRingVfx(originX, originY + 0.3, originZ, '#e0f2fe', 3.4, 0.28);

    this.pos.set(destX, destY, destZ);
    resolveHorizontalCollisions(this.world.colliders, this.pos, 0.9, 3.2);
    this.pos.y = this.getWalkFloorY(this.pos.x, this.pos.z);
    this.vel.y = 0;
    this.dashTimer = 0;
    this.flightTimer = 0;
    this.grounded = true;
    this.jumpsRemaining = MAX_JUMPS;
    if (Math.hypot(moveDx, moveDz) > 0.15) {
      this.playerYaw = Math.atan2(moveDx, moveDz);
    }

    // Destination burst
    this.spawnRingVfx(this.pos.x, this.pos.y + 0.45, this.pos.z, '#22d3ee', 5.4, 0.38);
    this.spawnRingVfx(this.pos.x, this.pos.y + 1.8, this.pos.z, '#ffffff', 3.2, 0.28);
    soundEngine.playDash();

    this.flashTpCooldown = FLASH_TP_COOLDOWN;
    this.activeSkillFlash = 'Flash TP';
    this.activeSkillFlashTimer = 0.7;
    this.lastNetEmit = 0;
    this.toggleFlashTpMode(false);
  }

  public setTouchMove(x: number, y: number) {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public addTouchLook(dx: number, dy: number) {
    this.camYaw -= dx * 0.006;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.005, -0.25, 1.15);
  }

  public triggerJump() {
    if (this.jumpsRemaining <= 0 || this.hp <= 0 || this.stunTimer > 0) return;
    soundEngine.unlock();
    const jumpIndex = MAX_JUMPS - this.jumpsRemaining;
    this.jumpsRemaining -= 1;
    this.grounded = false;
    const kitJumpBoost = this.kitsuneTransformed ? 1.18 : 1.0;
    this.vel.y = (jumpIndex === 0 ? 15.8 : 14.6) * kitJumpBoost;
    if (jumpIndex > 0) {
      // Air jump / Geppo crisp ring beneath feet + back/front tuck flip!
      this.playerRig.triggerJumpFlip();
      this.spawnRingVfx(this.pos.x, this.pos.y + 0.1, this.pos.z, this.kitsuneTransformed ? '#c084fc' : '#e0f2fe', 3.6, 0.35);
    }
    soundEngine.playJump(jumpIndex);
  }

  public triggerDash() {
    if (this.dashCooldown > 0 || this.energy < 140 || this.hp <= 0 || this.stunTimer > 0) return;
    soundEngine.unlock();
    const race = getRace(this.loadout.race);
    this.energy = Math.max(0, this.energy - 140);
    this.dashCooldown = this.kitsuneTransformed ? 0.72 : 1.05;
    this.dashTimer = 0.22;

    this.getMoveDirection(_v1);
    if (_v1.lengthSq() < 0.01) {
      _v1.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    }
    this.dashDir.copy(_v1).normalize();
    this.playerYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    this.dashDir.multiplyScalar(48 * race.dashMultiplier * (this.kitsuneTransformed ? 1.32 : 1));
    this.spawnAfterimage(this.pos.x, this.pos.y, this.pos.z, this.playerYaw, this.kitsuneTransformed ? '#60a5fa' : race.color, 0.28);
    this.spawnRingVfx(this.pos.x, this.pos.y + 1.4, this.pos.z, this.kitsuneTransformed ? '#60a5fa' : race.color, 3.8, 0.32);
    soundEngine.playDash();
  }

  public toggleObsHaki() {
    soundEngine.unlock();
    this.obsHaki = !this.obsHaki;
    this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki, this.kitsuneTransformed);
    soundEngine.playHaki('obs', this.obsHaki);
    this.spawnRingVfx(this.pos.x, this.pos.y + 1.5, this.pos.z, '#38bdf8', 5.2, 0.38);
  }

  public toggleArmHaki() {
    soundEngine.unlock();
    this.armHaki = !this.armHaki;
    this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki, this.kitsuneTransformed);
    soundEngine.playHaki('arm', this.armHaki);
    this.spawnRingVfx(this.pos.x, this.pos.y + 1.5, this.pos.z, '#a78bfa', 4.2, 0.32);
  }

  public triggerM1() {
    if (this.m1Cooldown > 0 || this.hp <= 0 || this.stunTimer > 0) return;
    soundEngine.unlock();
    const eq = this.getActiveEquipment();
    const maxHits = eq.m1ComboHits || 4;
    const comboIdx = this.m1Combo % maxHits;
    const isFinisher = comboIdx === maxHits - 1;
    this.m1Combo = (comboIdx + 1) % maxHits;
    this.m1ResetTimer = 1.35;
    this.m1Cooldown = eq.m1Cooldown * (isFinisher ? 1.28 : 1.0);

    const vfxKind: SkillCastEvent['vfx'] =
      eq.category === 'gun' ? 'projectile' : eq.category === 'sword' || eq.id === 'ice' || eq.id === 'light' || eq.id === 'kitsune' ? 'slash' : 'dash_attack';
    const animKind = pickBloxAttackAnim(eq.id, vfxKind, this.loadout.activeSlot, 'M1', comboIdx);
    this.playerRig.triggerAttack(animKind, Math.max(0.24, eq.m1Cooldown + (isFinisher ? 0.14 : 0.05)));

    _forward.set(-Math.sin(this.camYaw), -Math.sin(this.camPitch) * 0.25, -Math.cos(this.camYaw)).normalize();
    this.playerYaw = Math.atan2(_forward.x, _forward.z);

    const kitScale = this.kitsuneTransformed && eq.id === 'kitsune' ? 1.22 : 1.0;
    const range = eq.m1Range * kitScale;
    const originX = this.pos.x;
    const originY = this.pos.y + 2.0;
    const originZ = this.pos.z;
    const targetX = originX + _forward.x * range;
    const targetY = originY + _forward.y * range;
    const targetZ = originZ + _forward.z * range;

    const cast: Omit<SkillCastEvent, 'id' | 'casterId' | 'casterName'> = {
      slot: this.loadout.activeSlot,
      key: 'M1',
      originX,
      originY,
      originZ,
      dirX: _forward.x,
      dirY: _forward.y,
      dirZ: _forward.z,
      targetX,
      targetY,
      targetZ,
      color: eq.color,
      accentColor: eq.accentColor,
      vfx: vfxKind,
      radius: (eq.category === 'gun' ? 3.2 : 5.4) * (isFinisher ? 1.25 : 1.0) * kitScale,
      range,
      name: eq.m1Name,
      equipId: eq.id,
      comboIndex: comboIdx,
      animKind,
    };
    this.spawnSkillVfx({ ...cast, id: 'local', casterId: this.selfId, casterName: '' });
    soundEngine.playSkill(vfxKind);
    if (isFinisher) this.shake(0.16, 0.22);
    const dmg = Math.round(eq.m1Damage * (isFinisher ? 1.35 : 1.0));
    this.callbacks.onSkillCastSend(cast, dmg, isFinisher ? 16 : 6, getAbilityStunMs(eq.id, 'M1'));
  }

  public triggerAbility(key: AbilityKey) {
    if (this.hp <= 0 || this.stunTimer > 0) return;
    soundEngine.unlock();
    const eq = this.getActiveEquipment();
    const ability = eq.abilities.find((a) => a.key === key);
    if (!ability) return;
    const cdKey = `${this.loadout.activeSlot}:${eq.id}:${key}`;
    if ((this.cooldowns[cdKey] || 0) > 0) return;
    if (this.energy < ability.energyCost) return;

    this.cooldowns[cdKey] = ability.cooldown;
    this.energy = Math.max(0, this.energy - ability.energyCost);

    // Special toggleable Kitsune V Transformation!
    if (eq.id === 'kitsune' && key === 'V') {
      this.kitsuneTransformed = !this.kitsuneTransformed;
      this.playerRig.updateVisuals(this.loadout, this.obsHaki, this.armHaki, this.kitsuneTransformed);
      this.playerRig.triggerAttack('cast_sky', 0.65);
      this.activeSkillFlash = this.kitsuneTransformed ? 'Transformation ATIVA!' : 'Forma Humana';
      this.activeSkillFlashTimer = 1.6;
      this.spawnRingVfx(this.pos.x, this.pos.y + 0.5, this.pos.z, '#3b82f6', 14, 0.65);
      this.spawnRingVfx(this.pos.x, this.pos.y + 2.2, this.pos.z, '#f0abfc', 10, 0.55);
      this.shake(0.32, 0.42);
      soundEngine.playSkill('aoe_burst');
      if (this.kitsuneTransformed) {
        const cast: Omit<SkillCastEvent, 'id' | 'casterId' | 'casterName'> = {
          slot: this.loadout.activeSlot,
          key: 'V',
          originX: this.pos.x,
          originY: this.pos.y + 2.0,
          originZ: this.pos.z,
          dirX: 0,
          dirY: 0,
          dirZ: 1,
          targetX: this.pos.x,
          targetY: this.pos.y + 1.5,
          targetZ: this.pos.z,
          color: '#4f46e5',
          accentColor: '#f0abfc',
          vfx: 'aoe_burst',
          radius: 18,
          range: 18,
          name: 'Transformation',
          equipId: 'kitsune',
          animKind: 'cast_sky',
        };
        this.spawnSkillVfx({ ...cast, id: 'local', casterId: this.selfId, casterName: '' });
        this.callbacks.onSkillCastSend(cast, ability.damage, ability.knockback || 18, ability.stunMs ?? 950);
      }
      return;
    }

    const animKind = pickBloxAttackAnim(eq.id, ability.vfx, this.loadout.activeSlot, ability.key, 0);
    this.playerRig.triggerAttack(
      animKind,
      ability.vfx === 'flight' ? ability.duration || 0.9 : 0.54,
    );
    this.activeSkillFlash = `${ability.name}`;
    this.activeSkillFlashTimer = 1.1;

    _forward.set(-Math.sin(this.camYaw), -Math.sin(this.camPitch) * 0.25, -Math.cos(this.camYaw)).normalize();
    this.playerYaw = Math.atan2(_forward.x, _forward.z);

    if (ability.vfx === 'flight') {
      this.flightTimer = ability.duration || 0.9;
      this.flightDir.copy(_forward).multiplyScalar((ability.dashDistance || 30) * 1.45 * (this.kitsuneTransformed ? 1.25 : 1));
    } else if (ability.dashDistance) {
      this.dashTimer = 0.24;
      this.dashDir.copy(_forward).multiplyScalar(ability.dashDistance * 2.1 * (this.kitsuneTransformed ? 1.2 : 1));
    }

    const isHeavy = ability.vfx === 'aoe_burst' || ability.vfx === 'pillar' || ability.vfx === 'vortex';
    this.shake(isHeavy ? 0.34 : 0.15, isHeavy ? 0.42 : 0.28);
    if (isHeavy) this.fovPunch = Math.max(this.fovPunch, 6.5);

    const hits = Math.max(1, Math.min(3, ability.multiHit || 1));
    const perHitDmg = Math.round(ability.damage / hits);
    const extras = {
      freezeMs: ability.freezeMs,
      breakInstinct: ability.breakInstinct,
      lifestealPct: ability.lifestealPct,
    };

    const firePulse = (pulseIndex: number) => {
      if (this.disposed) return;
      const spread = pulseIndex === 0 ? 0 : (pulseIndex % 2 === 1 ? -1 : 1) * 0.08;
      const fx = _forward.x * Math.cos(spread) - _forward.z * Math.sin(spread);
      const fz = _forward.x * Math.sin(spread) + _forward.z * Math.cos(spread);
      const fy = _forward.y;
      const originX = this.pos.x;
      const originY = this.pos.y + 2.0;
      const originZ = this.pos.z;
      const effectiveRange =
        ability.vfx === 'aoe_burst' ? Math.min(ability.range, 8) : ability.range;
      const targetX = originX + fx * effectiveRange;
      const targetY = Math.max(
        getGroundHeightAt(targetX, originZ + fz * effectiveRange) + 0.8,
        originY + fy * effectiveRange,
      );
      const targetZ = originZ + fz * effectiveRange;

      const cast: Omit<SkillCastEvent, 'id' | 'casterId' | 'casterName'> = {
        slot: this.loadout.activeSlot,
        key: ability.key,
        originX,
        originY,
        originZ,
        dirX: fx,
        dirY: fy,
        dirZ: fz,
        targetX,
        targetY,
        targetZ,
        color: ability.color,
        accentColor: ability.accentColor,
        vfx: ability.vfx,
        radius: ability.radius * (this.kitsuneTransformed && eq.id === 'kitsune' ? 1.18 : 1.0),
        range: ability.range,
        name: ability.name,
        equipId: eq.id,
        comboIndex: pulseIndex,
        animKind,
      };

      this.spawnSkillVfx({ ...cast, id: 'local', casterId: this.selfId, casterName: '' });
      if (pulseIndex === 0 || ability.vfx === 'projectile' || ability.vfx === 'slash') {
        soundEngine.playSkill(ability.vfx);
      }
      this.callbacks.onSkillCastSend(
        cast,
        perHitDmg,
        ability.knockback ?? 10,
        pulseIndex === 0 ? (ability.stunMs ?? getAbilityStunMs(eq.id, ability.key)) : 0,
        pulseIndex === 0 ? extras : { lifestealPct: ability.lifestealPct },
      );
    };

    firePulse(0);
    for (let i = 1; i < hits; i++) {
      const tid = window.setTimeout(() => firePulse(i), i * 165);
      this.multiHitTimers.push(tid);
      if (this.multiHitTimers.length > 24) this.multiHitTimers.shift();
    }
  }

  private shake(amp: number, time: number) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, time);
  }

  private spawnAfterimage(x: number, y: number, z: number, yaw: number, color: string, maxLife = 0.32) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.62), mat);
    torso.position.y = 1.95;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), mat);
    head.position.y = 3.02;
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.25, 0.52), mat);
    legs.position.y = 0.72;
    g.add(torso, head, legs);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    this.scene.add(g);
    this.vfxList.push({ mesh: g, life: 0, maxLife, kind: 'dash_attack', vx: 0, vy: 0.5, vz: 0, spin: 0 });
  }

  private spawnRingVfx(x: number, y: number, z: number, color: string, scale = 3.5, maxLife = 0.36) {
    const geo = new THREE.TorusGeometry(0.6, 0.1, 6, 18);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale * 0.3);
    this.scene.add(mesh);
    this.vfxList.push({ mesh, life: 0, maxLife, kind: 'ring', vx: 0, vy: 0, vz: 0, spin: scale });
  }

  private spawnSkillVfx(cast: SkillCastEvent) {
    const built = buildSkillVfxGroup(cast);

    // Cap VFX objects for 4GB RAM Chromebook stability
    if (this.vfxList.length > 36) {
      const old = this.vfxList.shift();
      if (old) this.disposeVfx(old);
    }

    this.scene.add(built.group);
    this.vfxList.push({
      mesh: built.group,
      life: 0,
      maxLife: built.maxLife,
      kind: cast.vfx,
      vx: built.vx,
      vy: built.vy,
      vz: built.vz,
      spin: built.spin,
    });
  }

  private disposeVfx(v: ActiveVfx) {
    this.scene.remove(v.mesh);
    const disposedGeos = new Set<THREE.BufferGeometry>();
    v.mesh.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        if (!disposedGeos.has(o.geometry)) {
          disposedGeos.add(o.geometry);
          o.geometry.dispose();
        }
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      } else if (o instanceof THREE.Sprite) {
        o.material.dispose();
      }
    });
  }

  private getMoveDirection(out: THREE.Vector3) {
    let f = 0;
    let s = 0;
    if (!this.inputBlocked) {
      if (this.keys.has('KeyW')) f += 1;
      if (this.keys.has('KeyS')) f -= 1;
      if (this.keys.has('KeyD')) s += 1;
      if (this.keys.has('KeyA')) s -= 1;
    }
    f += this.touchMove.y;
    s += this.touchMove.x;
    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    out.set(0, 0, 0);
    if (f !== 0) out.addScaledVector(_forward, f);
    if (s !== 0) out.addScaledVector(_right, s);
    if (out.lengthSq() > 1) out.normalize();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mouseup', this.handleMouseUp);
    dom.addEventListener('mousedown', this.handleMouseDown);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handleResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.freeMouseInit = false;
  };

  private handleMouseDown = (e: MouseEvent) => {
    soundEngine.unlock();
    if (this.inputBlocked) return;
    if (this.flashTpMode) {
      if (e.button === 0) {
        this.executeFlashTp(e.clientX, e.clientY);
      } else if (e.button === 2) {
        this.toggleFlashTpMode(false);
      }
      return;
    }
    if (e.button === 2) {
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 0) {
      if (this.shiftLock) {
        this.triggerM1();
        if (!this.pointerLocked) {
          try {
            const maybePromise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
            if (maybePromise && typeof maybePromise.catch === 'function') {
              maybePromise.catch(() => {
                // ignore when pointer lock is blocked
              });
            }
          } catch {
            // ignore
          }
        }
      } else {
        this.leftMouseDown = true;
        this.leftDragged = false;
        this.draggingLook = true;
        this.mouseDownX = e.clientX;
        this.mouseDownY = e.clientY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0 && this.leftMouseDown) {
      if (!this.leftDragged && !this.shiftLock && !this.inputBlocked) {
        this.triggerM1();
      }
      this.leftMouseDown = false;
      this.leftDragged = false;
    }
    this.draggingLook = false;
  };

  private handleMouseMove = (e: MouseEvent) => {
    this.lastCursorX = e.clientX;
    this.lastCursorY = e.clientY;
    if (this.inputBlocked) return;
    if (this.flashTpMode) {
      this.updateFlashTpPreview(e.clientX, e.clientY);
      return;
    }
    if (this.pointerLocked) {
      this.camYaw -= e.movementX * 0.0032;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0028, -0.22, 1.15);
    } else if (this.shiftLock) {
      let dx = 0;
      let dy = 0;
      if (e.movementX !== 0 || e.movementY !== 0) {
        dx = e.movementX;
        dy = e.movementY;
        this.freeMouseInit = true;
        this.lastFreeX = e.clientX;
        this.lastFreeY = e.clientY;
      } else if (!this.freeMouseInit) {
        this.freeMouseInit = true;
        this.lastFreeX = e.clientX;
        this.lastFreeY = e.clientY;
        return;
      } else {
        dx = e.clientX - this.lastFreeX;
        dy = e.clientY - this.lastFreeY;
        this.lastFreeX = e.clientX;
        this.lastFreeY = e.clientY;
      }
      this.camYaw -= dx * 0.0046;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0038, -0.22, 1.15);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.leftMouseDown && Math.hypot(e.clientX - this.mouseDownX, e.clientY - this.mouseDownY) >= 6) {
        this.leftDragged = true;
      }
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.22, 1.15);
    }
  };

  private handleWheel = (e: WheelEvent) => {
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.015, 7.5, 28);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || this.inputBlocked) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.triggerJump();
      return;
    }
    this.keys.add(e.code);

    if (e.repeat) return;

    switch (e.code) {
      case 'ShiftLeft':
      case 'ShiftRight':
        e.preventDefault();
        this.toggleShiftLock();
        break;
      case 'KeyQ':
        this.triggerDash();
        break;
      case 'KeyE':
        this.toggleObsHaki();
        break;
      case 'KeyJ':
        this.toggleArmHaki();
        break;
      case 'Digit1':
        this.selectSlot(1);
        break;
      case 'Digit2':
        this.selectSlot(2);
        break;
      case 'Digit3':
        this.selectSlot(3);
        break;
      case 'Digit4':
        this.selectSlot(4);
        break;
      case 'KeyZ':
        this.triggerAbility('Z');
        break;
      case 'KeyX':
        this.triggerAbility('X');
        break;
      case 'KeyC':
        this.triggerAbility('C');
        break;
      case 'KeyV':
        this.triggerAbility('V');
        break;
      case 'KeyF':
        this.triggerAbility('F');
        break;
      case 'KeyB':
      case 'Tab':
        e.preventDefault();
        this.callbacks.onToggleInventory?.();
        break;
      case 'KeyL':
        this.toggleShiftLock();
        break;
      case 'KeyR':
        this.triggerInstantFlashTp();
        break;
      case 'Escape':
        if (this.flashTpMode) this.toggleFlashTpMode(false);
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private startLoop() {
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, this.clock.getDelta()));
      this.step(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private step(dt: number) {
    this.elapsed += dt;
    this.fpsSamples += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsSamples / this.fpsTimer);
      this.fpsSamples = 0;
      this.fpsTimer = 0;
    }

    // Cooldowns & regeneration
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      if (this.stunTimer <= 0) this.playerRig.setStunned(false);
    }
    if (this.freezeTimer > 0) {
      this.freezeTimer = Math.max(0, this.freezeTimer - dt);
      if (this.freezeTimer <= 0) this.playerRig.setFrozen(false);
    }
    if (this.m1ResetTimer > 0) {
      this.m1ResetTimer = Math.max(0, this.m1ResetTimer - dt);
      if (this.m1ResetTimer <= 0) this.m1Combo = 0;
    }
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.flashTpCooldown > 0) this.flashTpCooldown = Math.max(0, this.flashTpCooldown - dt);
    if (this.m1Cooldown > 0) this.m1Cooldown = Math.max(0, this.m1Cooldown - dt);
    if (this.flashTpMode && (this.stunTimer > 0 || this.hp <= 0)) {
      this.flashTpMode = false;
      this.flashTpRing.visible = false;
      this.flashTpMarker.visible = false;
      this.renderer.domElement.style.cursor = '';
    }
    if (this.activeSkillFlashTimer > 0) {
      this.activeSkillFlashTimer -= dt;
      if (this.activeSkillFlashTimer <= 0) this.activeSkillFlash = null;
    }
    if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) {
        this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
      }
    }

    const race = getRace(this.loadout.race);
    this.energy = Math.min(this.maxEnergy, this.energy + 340 * race.energyRegenMultiplier * dt);

    if (this.obsDodges < MAX_OBS_DODGES) {
      this.obsRegenTimer += dt;
      if (this.obsRegenTimer >= 5.5) {
        this.obsRegenTimer = 0;
        this.obsDodges += 1;
      }
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        const sp = ISLANDS[0].spawnPoint;
        this.pos.set(sp.x, sp.y, sp.z);
        this.vel.set(0, 0, 0);
        this.hp = this.maxHp;
        this.energy = this.maxEnergy;
        this.jumpsRemaining = MAX_JUMPS;
        this.stunTimer = 0;
        this.freezeTimer = 0;
        this.knockVel.set(0, 0, 0);
        this.playerRig.setStunned(false);
        this.playerRig.setFrozen(false);
        this.callbacks.onRespawnSend(sp.x, sp.y, sp.z);
      }
    }

    // Player horizontal movement (frozen while stunned!)
    this.getMoveDirection(_v1);
    const kitSpeed = this.kitsuneTransformed ? 1.46 : 1.0;
    const baseSpeed = 20 * race.speedMultiplier * kitSpeed;
    let anim: PlayerNetState['anim'] = 'idle';

    if (this.stunTimer > 0) {
      _v1.set(0, 0, 0);
      anim = 'idle';
    } else if (this.flightTimer > 0) {
      this.flightTimer -= dt;
      this.pos.addScaledVector(this.flightDir, dt);
      this.vel.y = 0;
      anim = 'dash';
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.pos.addScaledVector(this.dashDir, dt);
      anim = 'dash';
    } else {
      const moveX = _v1.x * baseSpeed;
      const moveZ = _v1.z * baseSpeed;
      this.pos.x += moveX * dt;
      this.pos.z += moveZ * dt;
      const moving = _v1.lengthSq() > 0.04;
      if (this.shiftLock) {
        const targetYaw = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 18);
      } else if (moving) {
        const targetYaw = Math.atan2(_v1.x, _v1.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 14);
      }
      if (moving) {
        anim = 'run';
        if (this.kitsuneTransformed && Math.random() < 0.25) {
          this.spawnRingVfx(this.pos.x, this.pos.y + 0.35, this.pos.z, '#60a5fa', 2.8, 0.35);
        }
      }
    }

    // Apply smooth Blox Fruits knockback / vortex pull velocity
    if (this.knockVel.lengthSq() > 0.05) {
      this.pos.x += this.knockVel.x * dt;
      this.pos.z += this.knockVel.z * dt;
      this.knockVel.multiplyScalar(Math.max(0, 1 - dt * 8.5));
    } else {
      this.knockVel.set(0, 0, 0);
    }

    // Expanded bounds covering the 3x larger Colosseum + solid structure hitboxes
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -360, 360);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, -280, 620);
    resolveHorizontalCollisions(this.world.colliders, this.pos, 0.9, 3.2);

    // Gravity & ocean / island / walkable structure collision
    const terrainY = getGroundHeightAt(this.pos.x, this.pos.z);
    const isIceWalk = this.loadout.fruit === 'ice' && this.loadout.activeSlot === 2;
    const baseFloorY = terrainY <= 0.15 ? (isIceWalk ? 0.25 : 0.05) : terrainY;
    const floorY = getSupportFloorY(this.world.colliders, this.pos.x, this.pos.z, this.pos.y, 0.85, baseFloorY);

    if (this.flightTimer <= 0) {
      this.vel.y -= 36 * dt;
      this.pos.y += this.vel.y * dt;
    }

    if (this.pos.y <= floorY) {
      this.pos.y = floorY;
      this.vel.y = 0;
      this.grounded = true;
      this.jumpsRemaining = MAX_JUMPS;
      // Leave ice trail on water!
      if (isIceWalk && terrainY <= 0.15 && floorY <= 0.3 && _v1.lengthSq() > 0.2 && Math.random() < 0.28) {
        this.spawnRingVfx(this.pos.x, 0.28, this.pos.z, '#bae6fd', 2.4, 0.6);
      }
    } else {
      this.grounded = false;
      if (anim !== 'dash') anim = 'jump';
    }

    // Update player rig & Flash TP ring preview
    this.playerRig.root.position.copy(this.pos);
    this.playerRig.root.rotation.y = this.playerYaw;
    this.playerRig.animate(dt, this.elapsed, anim, _v1.length() * baseSpeed);
    if (this.flashTpMode) {
      this.flashTpRing.position.set(this.pos.x, this.pos.y + 0.18, this.pos.z);
      const pulse = 0.55 + Math.sin(this.elapsed * 8) * 0.2;
      (this.flashTpRing.material as THREE.MeshBasicMaterial).opacity = pulse;
      this.flashTpMarker.rotation.y += dt * 3.5;
    }

    // Keep sun shadow camera centered near player
    this.sun.position.set(this.pos.x + 55, 95, this.pos.z + 45);
    this.sun.target.position.copy(this.pos);
    this.sun.target.updateMatrixWorld();

    // Update camera smoothly with optional Shift Lock shoulder offset and hit shake
    const shoulderOffset = this.shiftLock ? 1.9 : 0;
    const lookX = this.pos.x + Math.cos(this.camYaw) * shoulderOffset;
    const lookY = this.pos.y + 3.2;
    const lookZ = this.pos.z - Math.sin(this.camYaw) * shoulderOffset;
    const cosP = Math.cos(this.camPitch);
    const desiredX = lookX + Math.sin(this.camYaw) * cosP * this.camDist;
    const desiredY = Math.max(1.4, lookY + Math.sin(this.camPitch) * this.camDist);
    const desiredZ = lookZ + Math.cos(this.camYaw) * cosP * this.camDist;

    const k = 1 - Math.exp(-16 * dt);
    this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, desiredX, k);
    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, desiredY, k);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, desiredZ, k);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * this.shakeAmp;
      sy = (Math.random() - 0.5) * this.shakeAmp;
    }
    if (this.fovPunch > 0.05) {
      this.fovPunch = Math.max(0, this.fovPunch - dt * 22);
      this.camera.fov = 62 + this.fovPunch;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== 62) {
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(lookX + sx, lookY + sy, lookZ);

    // Subtle ocean drift & beacon rotation
    const waterMap = (this.world.ocean.material as THREE.MeshStandardMaterial).map;
    if (waterMap) {
      waterMap.offset.x = (this.elapsed * 0.025) % 1;
      waterMap.offset.y = (this.elapsed * 0.015) % 1;
    }
    for (const b of this.world.beaconMeshes) {
      b.rotation.y += dt * 1.1;
    }

    // Smooth remote players & update remote stun halos / ice crystal freezes
    for (const actor of this.remotePlayers.values()) {
      const remStun = this.remoteStunTimers.get(actor.state.id) || 0;
      if (remStun > 0) {
        const nextStun = Math.max(0, remStun - dt);
        this.remoteStunTimers.set(actor.state.id, nextStun);
        if (nextStun <= 0) actor.rig.setStunned(false);
      }
      const remFrz = this.remoteFreezeTimers.get(actor.state.id) || 0;
      if (remFrz > 0) {
        const nextFrz = Math.max(0, remFrz - dt);
        this.remoteFreezeTimers.set(actor.state.id, nextFrz);
        if (nextFrz <= 0) actor.rig.setFrozen(false);
      }
      actor.rig.root.position.lerp(actor.targetPos, Math.min(1, dt * 12));
      actor.rig.root.rotation.y = THREE.MathUtils.lerp(actor.rig.root.rotation.y, actor.targetYaw, Math.min(1, dt * 12));
      actor.rig.animate(dt, this.elapsed, actor.state.anim, actor.state.anim === 'run' ? 12 : 0);
    }

    // Smooth NPCs with hit recoil wobble
    for (const npc of this.npcs.values()) {
      if (!npc.state.alive) continue;
      npc.group.position.lerp(npc.targetPos, Math.min(1, dt * 9));
      npc.group.rotation.y = npc.state.yaw;
      const hitT = this.npcHitTimers.get(npc.state.id) || 0;
      if (hitT > 0) {
        const nextT = Math.max(0, hitT - dt);
        this.npcHitTimers.set(npc.state.id, nextT);
        const w = nextT / 0.25;
        npc.group.rotation.z = Math.sin(this.elapsed * 48) * w * 0.22;
        npc.group.rotation.x = -w * 0.18;
      } else {
        npc.group.rotation.z = 0;
        npc.group.rotation.x = 0;
      }
    }

    // Update active VFX
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.life += dt;
      const t = v.life / v.maxLife;
      if (t >= 1) {
        this.disposeVfx(v);
        this.vfxList.splice(i, 1);
        continue;
      }
      if (v.kind === 'ring') {
        const ease = 1 - Math.pow(1 - t, 3);
        v.mesh.scale.setScalar(0.5 + ease * v.spin);
        const m = (v.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.opacity = 0.88 * (1 - t * t);
      } else {
        const ease = 1 - Math.pow(1 - t, 3);
        const fade = Math.max(0, 1 - Math.pow(t, 1.55));
        v.mesh.position.x += v.vx * dt;
        v.mesh.position.y += v.vy * dt;
        v.mesh.position.z += v.vz * dt;
        if (v.kind === 'aoe_burst') {
          v.mesh.scale.setScalar(0.5 + ease * 2.15);
          if (v.spin > 0) v.mesh.rotation.y += dt * v.spin;
        } else if (v.kind === 'vortex') {
          v.mesh.rotation.y += dt * (v.spin || 12);
          v.mesh.scale.setScalar(0.76 + ease * 0.78);
        } else if (v.kind === 'pillar') {
          const rise = 1 - Math.pow(1 - Math.min(1, t * 4.5), 3);
          v.mesh.scale.set(0.95 + ease * 0.5, 0.2 + rise * 1.0, 0.95 + ease * 0.5);
          if (v.spin > 0) v.mesh.rotation.y += dt * v.spin;
        } else if (v.kind === 'slash') {
          v.mesh.scale.setScalar(0.78 + ease * 0.88);
          if (v.spin > 0) v.mesh.rotation.z += dt * v.spin;
        } else if (v.kind === 'projectile' && v.spin > 0) {
          v.mesh.rotation.z += dt * v.spin;
        } else if (v.kind === 'dash_attack' && v.spin > 0) {
          v.mesh.rotation.y += dt * v.spin;
        }
        v.mesh.traverse((o) => {
          if (o.userData.burstVel instanceof THREE.Vector3) {
            const bv = o.userData.burstVel;
            o.position.addScaledVector(bv, dt);
            bv.multiplyScalar(Math.max(0, 1 - dt * 2.4));
            o.rotation.x += dt * (o.userData.spinRate || 10);
            o.rotation.y += dt * (o.userData.spinRate || 10);
            o.scale.setScalar(Math.max(0.1, 1 - t * 0.85));
          }
          if (o instanceof THREE.Mesh) {
            const mat = o.material as THREE.MeshBasicMaterial;
            if (mat.transparent) mat.opacity = fade * 0.95;
          } else if (o instanceof THREE.Sprite) {
            const baseOp = typeof o.userData.baseOpacity === 'number' ? o.userData.baseOpacity : 0.85;
            o.material.opacity = fade * baseOp;
          }
        });
      }
    }

    // Network sync ~15Hz
    const now = performance.now();
    if (now - this.lastNetEmit > 66) {
      this.lastNetEmit = now;
      this.callbacks.onLocalStateSend({
        x: this.pos.x,
        y: this.pos.y,
        z: this.pos.z,
        yaw: this.playerYaw,
        vy: this.vel.y,
        anim,
        energy: this.energy,
        obsHaki: this.obsHaki,
        obsDodges: this.obsDodges,
        armHaki: this.armHaki,
        jumpsRemaining: this.jumpsRemaining,
        kitsuneTransformed: this.kitsuneTransformed,
      });
    }

    // Throttled HUD snapshot ~15Hz
    if (now - this.lastHudEmit > 65) {
      this.lastHudEmit = now;
      this.emitHud(now);
    }
  }

  private emitHud(now: number) {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;

    // Nearest island name
    let islandName = 'Alto Mar';
    let bestD = Infinity;
    for (const isl of ISLANDS) {
      const d = Math.hypot(this.pos.x - isl.center.x, this.pos.z - isl.center.z);
      if (d < isl.radius + 14 && d < bestD) {
        bestD = d;
        islandName = isl.name;
      }
    }

    // Cleanup old floating damage numbers
    this.worldDamages = this.worldDamages.filter((d) => now - d.createdAt < 900);
    const floatingDamages: FloatingDamage[] = [];
    for (const d of this.worldDamages) {
      _v2.copy(d.pos).project(this.camera);
      if (_v2.z < 1) {
        floatingDamages.push({
          id: d.id,
          text: d.text,
          color: d.color,
          x: (_v2.x * 0.5 + 0.5) * w,
          y: (-_v2.y * 0.5 + 0.5) * h,
          createdAt: d.createdAt,
        });
      }
    }

    // Overhead tags for NPCs and remote players
    const overheadTags: OverheadTag[] = [];
    let nearbyGuideText: string | null = null;
    const maxTagDist = this.obsHaki ? 160 : 52;

    for (const npc of this.npcs.values()) {
      if (!npc.state.alive) continue;
      const dist = this.pos.distanceTo(npc.group.position);
      if (npc.state.role === 'guide' && dist < 11) {
        nearbyGuideText = NPC_TEMPLATES.find((t) => t.id === npc.state.id)?.dialogue || null;
      }
      if (dist > maxTagDist) continue;
      _v2.set(npc.group.position.x, npc.group.position.y + (npc.state.role === 'boss' ? 6.2 : 4.3), npc.group.position.z);
      _v2.project(this.camera);
      if (_v2.z < 1 && _v2.x > -1.05 && _v2.x < 1.05 && _v2.y > -1.05 && _v2.y < 1.05) {
        overheadTags.push({
          id: npc.state.id,
          name: npc.state.name,
          hp: npc.state.hp,
          maxHp: npc.state.maxHp,
          x: (_v2.x * 0.5 + 0.5) * w,
          y: (-_v2.y * 0.5 + 0.5) * h,
          kind: npc.state.role,
          distance: Math.round(dist),
          highlighted: this.obsHaki && npc.state.role !== 'guide',
        });
      }
    }

    for (const actor of this.remotePlayers.values()) {
      const dist = this.pos.distanceTo(actor.rig.root.position);
      if (dist > maxTagDist) continue;
      _v2.set(actor.rig.root.position.x, actor.rig.root.position.y + 4.4, actor.rig.root.position.z);
      _v2.project(this.camera);
      if (_v2.z < 1 && _v2.x > -1.05 && _v2.x < 1.05 && _v2.y > -1.05 && _v2.y < 1.05) {
        overheadTags.push({
          id: actor.state.id,
          name: actor.state.name,
          hp: actor.state.hp,
          maxHp: actor.state.maxHp,
          x: (_v2.x * 0.5 + 0.5) * w,
          y: (-_v2.y * 0.5 + 0.5) * h,
          kind: 'player',
          distance: Math.round(dist),
          highlighted: this.obsHaki,
        });
      }
    }

    this.callbacks.onHudUpdate({
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      jumpsRemaining: this.jumpsRemaining,
      maxJumps: MAX_JUMPS,
      obsHaki: this.obsHaki,
      obsDodges: this.obsDodges,
      maxObsDodges: MAX_OBS_DODGES,
      armHaki: this.armHaki,
      dashCooldown: this.dashCooldown,
      cooldowns: { ...this.cooldowns },
      islandName,
      pos: { x: Math.round(this.pos.x), y: Math.round(this.pos.y), z: Math.round(this.pos.z) },
      yaw: this.playerYaw,
      pointerLocked: this.pointerLocked,
      shiftLock: this.shiftLock,
      flashTpMode: this.flashTpMode,
      flashTpCooldown: this.flashTpCooldown,
      kitsuneTransformed: this.kitsuneTransformed,
      stunned: this.stunTimer > 0,
      fps: this.currentFps,
      nearbyGuideText,
      activeSkillFlash: this.activeSkillFlash,
      damageFlash: this.damageFlashTimer > 0,
      floatingDamages,
      overheadTags,
      minimapPlayers: [
        { id: this.selfId || 'self', x: this.pos.x, z: this.pos.z, self: true },
        ...Array.from(this.remotePlayers.values()).map((a) => ({
          id: a.state.id,
          x: a.rig.root.position.x,
          z: a.rig.root.position.z,
        })),
      ],
      minimapNpcs: Array.from(this.npcs.values())
        .filter((n) => n.state.alive && (n.state.role === 'boss' || n.state.role === 'guide'))
        .map((n) => ({ id: n.state.id, x: n.group.position.x, z: n.group.position.z, role: n.state.role })),
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    for (const tid of this.multiHitTimers) window.clearTimeout(tid);
    this.multiHitTimers = [];
    for (const v of this.vfxList) this.disposeVfx(v);
    this.vfxList = [];
    for (const a of this.remotePlayers.values()) a.rig.dispose();
    this.remotePlayers.clear();
    this.flashTpRing.geometry.dispose();
    (this.flashTpRing.material as THREE.Material).dispose();
    this.flashTpMarker.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
    this.playerRig.dispose();
    this.world.dispose();
    this.renderer.dispose();
  }
}
