import * as THREE from 'three';
import type { AbilityKey, EquipmentSlot, VfxKind } from './catalog';
import type { AttackAnimKind } from './characterRig';
import type { SkillCastEvent } from './protocol';

/**
 * Selects the iconic Blox Fruits character animation for every M1 combo step and Z/X/C/V/F ability.
 */
export function pickBloxAttackAnim(
  equipId: string | undefined,
  vfx: VfxKind,
  slot: EquipmentSlot,
  key: AbilityKey | 'M1',
  comboIndex = 0,
): AttackAnimKind {
  const c = ((comboIndex % 5) + 5) % 5;

  // --- M1 Combo Animations ---
  if (key === 'M1') {
    if (slot === 4) {
      if (equipId === 'skull_guitar') return 'guitar_strum';
      if (equipId === 'venom_bow') return 'bow_draw';
      if (equipId === 'kabucha') return 'slingshot_snap';
      return 'gun_recoil';
    }
    if (slot === 3) {
      if (equipId === 'cursed_dual_katana' || equipId === 'true_triple_katana') {
        return (['slash_r', 'slash_l', 'slash_x', 'slash_spin'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'soul_cane') {
        return (['thrust_lunge', 'slash_r', 'thrust_lunge', 'slash_spin'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'midnight_blade') {
        return (['slash_r', 'thrust_lunge', 'slash_l', 'slash_x'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'buddy_sword') {
        return (['slash_r', 'slash_l', 'slash_r', 'thrust_lunge'] as AttackAnimKind[])[c % 4];
      }
      return c % 2 === 0 ? 'slash_r' : 'slash_l';
    }
    if (slot === 1) {
      if (equipId === 'dark_step_v2') {
        return (['kick_sweep', 'punch_r', 'kick_sweep', 'uppercut'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'electric_claw' || equipId === 'sanguine_art') {
        return (['claw_cross', 'punch_r', 'punch_l', 'uppercut'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'godhuman') {
        return (['punch_r', 'punch_l', 'uppercut', 'barrage'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'superhuman') {
        return (['punch_r', 'punch_l', 'kick_sweep', 'uppercut'] as AttackAnimKind[])[c % 4];
      }
      if (equipId === 'sharkman_karate') {
        return (['punch_r', 'punch_l', 'cast_beam', 'uppercut'] as AttackAnimKind[])[c % 4];
      }
      return c % 2 === 0 ? 'punch_r' : 'punch_l';
    }
    // Fruit M1s
    if (equipId === 'light') return (['slash_r', 'slash_l', 'thrust_lunge', 'slash_spin'] as AttackAnimKind[])[c % 4];
    if (equipId === 'ice') return (['slash_r', 'slash_l', 'thrust_lunge', 'slash_spin'] as AttackAnimKind[])[c % 4];
    if (equipId === 'kitsune') return (['claw_cross', 'punch_r', 'slash_x', 'punch_l', 'slash_spin'] as AttackAnimKind[])[c];
    if (equipId === 'pain') return (['punch_r', 'punch_l', 'cast_beam', 'uppercut'] as AttackAnimKind[])[c % 4];
    if (equipId === 'flame') return (['punch_r', 'punch_l', 'uppercut', 'cast_beam'] as AttackAnimKind[])[c % 4];
    return c % 2 === 0 ? 'punch_r' : 'punch_l';
  }

  // --- Signature Z / X / C / V / F Abilities ---
  switch (equipId) {
    // Swords
    case 'cursed_dual_katana':
      return key === 'Z' ? 'vortex_spin' : 'slash_x';
    case 'true_triple_katana':
      return key === 'Z' ? 'lunge' : 'vortex_spin';
    case 'soul_cane':
      return key === 'Z' ? 'cast_beam' : 'slash_x';
    case 'midnight_blade':
      return key === 'Z' ? 'vortex_spin' : 'thrust_lunge';
    case 'buddy_sword':
      return key === 'Z' ? 'slash_x' : 'cast_beam';

    // Guns
    case 'skull_guitar':
      return key === 'Z' ? 'guitar_strum' : 'guitar_shock';
    case 'kabucha':
      return 'slingshot_snap';
    case 'venom_bow':
      return 'bow_draw';
    case 'acidium_rifle':
      return key === 'Z' ? 'gun_recoil' : 'cast_beam';

    // Fighting Styles
    case 'godhuman':
      return key === 'Z' ? 'lunge' : key === 'X' ? 'cast_slam' : 'cast_beam';
    case 'superhuman':
      return key === 'Z' ? 'barrage' : key === 'X' ? 'cast_slam' : 'cast_beam';
    case 'electric_claw':
      return key === 'Z' ? 'lunge' : key === 'X' ? 'claw_cross' : 'cast_slam';
    case 'sanguine_art':
      return key === 'Z' ? 'cast_beam' : key === 'X' ? 'claw_cross' : 'vortex_spin';
    case 'dark_step_v2':
      return key === 'Z' ? 'kick_sweep' : key === 'X' ? 'vortex_spin' : key === 'C' ? 'cast_slam' : 'cast_sky';
    case 'sharkman_karate':
      return key === 'Z' ? 'barrage' : key === 'X' ? 'cast_beam' : 'vortex_spin';

    // Fruits
    case 'ice':
      return key === 'Z' ? 'cast_beam' : key === 'X' ? 'cast_slam' : key === 'C' ? 'cast_beam' : key === 'V' ? 'cast_slam' : 'glide';
    case 'dark':
      return key === 'Z' ? 'cast_beam' : key === 'X' ? 'vortex_spin' : key === 'C' ? 'cast_sky' : key === 'V' ? 'cast_slam' : 'lunge';
    case 'flame':
      return key === 'Z' ? 'barrage' : key === 'X' ? 'cast_beam' : key === 'C' ? 'cast_slam' : key === 'V' ? 'cast_sky' : 'glide';
    case 'light':
      return key === 'Z' ? 'cast_beam' : key === 'X' ? 'cast_sky' : key === 'C' ? 'kick_sweep' : key === 'V' ? 'cast_slam' : 'glide';
    case 'lightning':
      return key === 'Z' ? 'cast_beam' : key === 'X' ? 'cast_sky' : key === 'C' ? 'cast_slam' : key === 'V' ? 'cast_sky' : 'lunge';
    case 'kitsune':
      return key === 'Z' ? 'claw_cross' : key === 'X' ? 'slash_x' : key === 'C' ? 'cast_slam' : key === 'V' ? 'cast_sky' : 'glide';
    case 'pain':
      return key === 'Z' ? 'punch_r' : key === 'X' ? 'cast_beam' : key === 'C' ? 'cast_slam' : key === 'V' ? 'cast_sky' : 'lunge';
  }

  switch (vfx) {
    case 'beam':
      return 'cast_beam';
    case 'aoe_burst':
      return 'cast_slam';
    case 'pillar':
      return 'cast_sky';
    case 'vortex':
      return 'vortex_spin';
    case 'slash':
      return 'slash_x';
    case 'flight':
      return 'glide';
    case 'dash_attack':
      return 'lunge';
    default:
      return slot === 4 ? 'gun_recoil' : 'punch_r';
  }
}

export interface BuiltSkillVfx {
  group: THREE.Group;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
}

let _glowTex: THREE.CanvasTexture | null = null;
function getGlowTexture(): THREE.CanvasTexture {
  if (_glowTex) return _glowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  _glowTex = new THREE.CanvasTexture(canvas);
  _glowTex.colorSpace = THREE.SRGBColorSpace;
  return _glowTex;
}

function addGlowSprite(group: THREE.Group, color: string, scale: number, x = 0, y = 0, z = 0, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(x, y, z);
  sprite.scale.set(scale, scale, 1);
  sprite.userData.baseOpacity = opacity;
  group.add(sprite);
}

function addSparkBurst(group: THREE.Group, count: number, color: string, speed: number, size = 0.28) {
  const geo = new THREE.OctahedronGeometry(size, 0);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? '#ffffff' : color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const elev = 0.22 + Math.random() * 0.65;
    const spd = speed * (0.65 + Math.random() * 0.7);
    m.userData.burstVel = new THREE.Vector3(Math.cos(ang) * spd, elev * spd * 0.65, Math.sin(ang) * spd);
    m.userData.spinRate = 10 + Math.random() * 12;
    group.add(m);
  }
}

/**
 * Builds signature Blox Fruits multi-layered 3D VFX matching exact M1 and Z/X/C/V/F moves.
 */
export function buildSkillVfxGroup(cast: SkillCastEvent): BuiltSkillVfx {
  const group = new THREE.Group();
  const matMain = new THREE.MeshBasicMaterial({
    color: cast.color,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const matAcc = new THREE.MeshBasicMaterial({
    color: cast.accentColor,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const matCore = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const matDark = new THREE.MeshBasicMaterial({
    color: '#09090b',
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });

  const id = cast.equipId;
  const combo = ((cast.comboIndex ?? 0) % 5 + 5) % 5;
  const isM1Finisher = cast.key === 'M1' && (id === 'kitsune' ? combo === 4 : combo === 3);
  const finisherScale = isM1Finisher ? 1.38 : 1.0;

  let maxLife = 0.5;
  let vx = 0;
  let vy = 0;
  let vz = 0;
  let spin = 0;

  // --- SWORDS ---
  if (id === 'cursed_dual_katana') {
    if (cast.key === 'Z') {
      // Revolving Ravager: crimson & black spinning vortex tornado
      const col = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.52, cast.radius * 0.16, 13, 14, 1, true), matDark);
      col.position.y = 5.5;
      group.add(col);
      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(cast.radius * (0.24 + i * 0.1), 0.24, 6, 20),
          i === 4 ? matCore : i % 2 === 0 ? matMain : matAcc,
        );
        ring.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.2 : -0.2);
        ring.position.y = 1.0 + i * 2.1;
        group.add(ring);
      }
      addGlowSprite(group, '#ef4444', cast.radius * 1.45, 0, 3.6, 0, 0.85);
      addSparkBurst(group, 10, '#f87171', 22, 0.26);
      group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
      return { group, maxLife: 0.78, vx: 0, vy: 0, vz: 0, spin: 18 };
    }
    // Slayer of Goliath (X) & CDK M1 slashes
    const isX = cast.key === 'X' || (cast.key === 'M1' && combo === 2) || isM1Finisher;
    const arc1 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.56 * finisherScale, 0.28, 6, 22, Math.PI * 1.2), matMain);
    const arc2 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.51 * finisherScale, 0.22, 6, 22, Math.PI * 1.16), matAcc);
    const razor = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.55 * finisherScale, 0.09, 5, 20, Math.PI * 1.14), matCore);
    if (isX) {
      arc1.rotation.set(Math.PI * 0.22, 0.42, -Math.PI * 0.55);
      arc2.rotation.set(-Math.PI * 0.22, -0.42, -Math.PI * 0.55);
      razor.rotation.set(Math.PI * 0.22, 0.42, -Math.PI * 0.55);
    } else {
      arc1.rotation.set(Math.PI / 2, combo === 1 ? Math.PI : 0, -Math.PI * 0.55);
      arc2.rotation.set(Math.PI / 2.2, combo === 1 ? 0 : 0.45, -Math.PI * 0.45);
      razor.rotation.set(Math.PI / 2, combo === 1 ? Math.PI : 0, -Math.PI * 0.52);
    }
    group.add(arc1, arc2, razor);
    addGlowSprite(group, cast.color, cast.radius * 1.15 * finisherScale, 0, 0, 0, 0.78);
    addSparkBurst(group, cast.key === 'M1' ? (isM1Finisher ? 9 : 5) : 12, cast.accentColor, 20, 0.24);
    group.position.set(cast.originX + cast.dirX * 3.2, cast.originY, cast.originZ + cast.dirZ * 3.2);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    vx = cast.dirX * (cast.key === 'X' ? 48 : 42);
    vz = cast.dirZ * (cast.key === 'X' ? 48 : 42);
    return { group, maxLife: cast.key === 'M1' ? 0.3 : 0.52, vx, vy: 0, vz, spin: 0 };
  }

  if (id === 'true_triple_katana') {
    if (cast.key === 'X') {
      // Dragon Hurricane: iconic giant emerald tornado
      const col = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.55, cast.radius * 0.16, 16, 14, 1, true), matMain);
      col.position.y = 7.5;
      group.add(col);
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(
          new THREE.TorusGeometry(cast.radius * (0.18 + i * 0.1), 0.26, 6, 22),
          i % 2 === 0 ? matMain : i === 5 ? matCore : matAcc,
        );
        r.rotation.x = Math.PI / 2 + (i % 2 === 0 ? 0.18 : -0.18);
        r.position.y = 1.2 + i * 2.4;
        group.add(r);
      }
      addGlowSprite(group, '#10b981', cast.radius * 1.5, 0, 4.4, 0, 0.78);
      addSparkBurst(group, 12, '#a7f3d0', 22, 0.26);
      group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
      return { group, maxLife: 0.9, vx: 0, vy: 0, vz: 0, spin: 18 };
    }
    // Wolf Fang Rush (Z) & TTK triple stacked slash M1
    for (let i = -1; i <= 1; i++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(cast.radius * (0.45 + (i === 0 ? 0.16 : 0)) * finisherScale, i === 0 ? 0.22 : 0.16, 6, 20, Math.PI * 1.15),
        i === 0 ? matCore : matMain,
      );
      arc.rotation.set(Math.PI / 2, i * 0.35, -Math.PI * 0.52);
      arc.position.y = i * 0.85;
      group.add(arc);
    }
    addGlowSprite(group, '#10b981', cast.radius * 1.2 * finisherScale, 0, 0, 0, 0.75);
    addSparkBurst(group, cast.key === 'Z' ? 10 : 6, '#d1fae5', 18, 0.22);
    group.position.set(cast.originX + cast.dirX * 3.2, cast.originY, cast.originZ + cast.dirZ * 3.2);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    vx = cast.dirX * 48;
    vz = cast.dirZ * 48;
    return { group, maxLife: cast.key === 'M1' ? 0.32 : 0.46, vx, vy: 0, vz, spin: 0 };
  }

  if (id === 'soul_cane') {
    if (cast.key === 'Z') {
      // Soul Beam: thin white-cyan freezing laser beam
      const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
      const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
      const dist = Math.max(6, start.distanceTo(end));
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, dist, 10), matMain);
      outer.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, dist, 8), matCore);
      core.rotation.x = Math.PI / 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 6, 18), matAcc);
      ring.position.z = dist * 0.46;
      group.add(outer, core, ring);
      addGlowSprite(group, '#67e8f9', 6.5, 0, 0, dist * 0.45, 0.9);
      addSparkBurst(group, 8, '#ffffff', 16, 0.2);
      group.position.copy(start).lerp(end, 0.5);
      group.lookAt(end);
      return { group, maxLife: 0.46, vx: 0, vy: 0, vz: 0, spin: 0 };
    }
    if (cast.key === 'X') {
      // Soul Slashes: rapid fan of 4 cyan crescent slashes
      for (let i = 0; i < 4; i++) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.5, 0.16, 5, 20, Math.PI * 1.1), i % 2 === 0 ? matCore : matMain);
        arc.rotation.set(Math.PI / 2 + (i - 1.5) * 0.25, (i - 1.5) * 0.35, -Math.PI * 0.52);
        arc.position.z = i * 1.1;
        group.add(arc);
      }
      addGlowSprite(group, '#22d3ee', cast.radius * 1.25, 0, 0, 0, 0.8);
      addSparkBurst(group, 10, '#e0f2fe', 20, 0.22);
      group.position.set(cast.originX + cast.dirX * 3.5, cast.originY, cast.originZ + cast.dirZ * 3.5);
      group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
      return { group, maxLife: 0.42, vx: cast.dirX * 42, vy: 0, vz: cast.dirZ * 42, spin: 0 };
    }
  }

  if (id === 'midnight_blade' && cast.key === 'Z') {
    // Portal Opening: crescent blue moon rift + vortex pull rings
    const moon = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.65, 0.34, 8, 24, Math.PI * 1.4), matMain);
    const core = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.58, 0.12, 6, 20, Math.PI * 1.3), matCore);
    const hole = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.24, 12, 10), matDark);
    moon.rotation.x = Math.PI / 2;
    core.rotation.x = Math.PI / 2;
    group.add(moon, core, hole);
    addGlowSprite(group, '#2563eb', cast.radius * 1.4, 0, 0, 0, 0.88);
    addSparkBurst(group, 10, '#93c5fd', 20, 0.24);
    group.position.set(cast.targetX, cast.targetY, cast.targetZ);
    return { group, maxLife: 0.62, vx: 0, vy: 0, vz: 0, spin: 16 };
  }

  if (id === 'buddy_sword' && cast.key === 'X') {
    // Lightning Wave: jagged magenta-white electric beam
    const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
    const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
    const dist = Math.max(8, start.distanceTo(end));
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, dist, 8), matCore);
    core.rotation.x = Math.PI / 2;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.88, dist, 10), matMain);
    outer.rotation.x = Math.PI / 2;
    group.add(outer, core);
    for (let i = 0; i < 4; i++) {
      const bolt = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.4, 0.14, 5, 16), i % 2 === 0 ? matAcc : matCore);
      bolt.position.z = -dist * 0.36 + i * (dist * 0.24);
      group.add(bolt);
    }
    addGlowSprite(group, '#ec4899', 8.0, 0, 0, dist * 0.44, 0.92);
    addSparkBurst(group, 10, '#fbcfe8', 22, 0.24);
    group.position.copy(start).lerp(end, 0.5);
    group.lookAt(end);
    return { group, maxLife: 0.46, vx: 0, vy: 0, vz: 0, spin: 0 };
  }

  // --- GUNS ---
  if (id === 'venom_bow' && cast.key === 'Z') {
    // Venomous Spit: triple spread toxic arrows
    for (let i = -1; i <= 1; i++) {
      const arrow = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.0, 6), matCore);
      shaft.rotation.x = Math.PI / 2;
      const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.06, 2.8, 6), matMain);
      trail.rotation.x = Math.PI / 2;
      trail.position.z = -1.6;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.95, 5), matAcc);
      tip.rotation.x = Math.PI / 2;
      tip.position.z = 1.75;
      arrow.add(shaft, trail, tip);
      arrow.position.x = i * 1.55;
      arrow.rotation.y = i * 0.18;
      group.add(arrow);
    }
    addGlowSprite(group, '#a855f7', 5.4, 0, 0, 0, 0.8);
    addSparkBurst(group, 8, '#bef264', 18, 0.2);
    group.position.set(cast.originX, cast.originY, cast.originZ);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    const speed = 68;
    return { group, maxLife: Math.min(0.85, Math.max(0.32, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 0 };
  }

  if ((id === 'venom_bow' && cast.key === 'X') || (id === 'acidium_rifle' && cast.key === 'X')) {
    // Serpent Bite / Acidic Smoke: swirling toxic cloud
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(cast.radius * 0.24, 1), i % 2 === 0 ? matMain : matAcc);
      puff.position.set(Math.cos(a) * cast.radius * 0.34, 0.8 + (i % 3) * 0.9, Math.sin(a) * cast.radius * 0.34);
      group.add(puff);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.62, 0.26, 6, 22), matAcc);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    addGlowSprite(group, cast.color, cast.radius * 1.5, 0, 1.4, 0, 0.82);
    addSparkBurst(group, 10, cast.accentColor, 20, 0.24);
    group.position.set(cast.targetX, cast.targetY, cast.targetZ);
    return { group, maxLife: 0.78, vx: 0, vy: 0, vz: 0, spin: 6 };
  }

  if (id === 'acidium_rifle' && cast.key === 'Z') {
    // Spiky Bomb: lime chemical spiked orb
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), matMain);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), matCore);
    group.add(orb, core);
    addGlowSprite(group, '#84cc16', 5.2, 0, 0, 0, 0.85);
    group.position.set(cast.originX, cast.originY, cast.originZ);
    const speed = 64;
    return { group, maxLife: Math.min(0.85, Math.max(0.3, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 16 };
  }

  if (id === 'kabucha') {
    if (cast.key === 'Z') {
      // Blazing Phoenix: winged fire bird projectile!
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.6, 6), matMain);
      body.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), matCore);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 1.4), matAcc);
        wing.position.set(side * 1.65, 0.2, -0.2);
        wing.rotation.set(0, side * -0.45, side * 0.22);
        group.add(wing);
      }
      group.add(body, core);
      addGlowSprite(group, '#f97316', 6.5, 0, 0, 0, 0.92);
      group.position.set(cast.originX, cast.originY, cast.originZ);
      group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
      const speed = 62;
      return { group, maxLife: Math.min(0.85, Math.max(0.32, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 0 };
    }
    if (cast.key === 'X') {
      // Dragon Tempest: massive swirling wind cylinder blast
      const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
      const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
      const dist = Math.max(8, start.distanceTo(end));
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(2.2 + i * 0.65, 0.24, 6, 20), i % 2 === 0 ? matCore : matMain);
        r.position.z = -dist * 0.42 + i * (dist * 0.17);
        group.add(r);
      }
      addGlowSprite(group, '#fed7aa', 7.5, 0, 0, dist * 0.3, 0.8);
      group.position.copy(start).lerp(end, 0.5);
      group.lookAt(end);
      return { group, maxLife: 0.48, vx: 0, vy: 0, vz: 0, spin: 12 };
    }
  }

  if (id === 'skull_guitar') {
    if (cast.key === 'Z') {
      // Soul Shaker: teal-purple sonic beam blast
      const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
      const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
      const dist = Math.max(8, start.distanceTo(end));
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, dist, 10), matMain);
      beam.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, dist, 8), matCore);
      core.rotation.x = Math.PI / 2;
      group.add(beam, core);
      for (let i = 0; i < 4; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(2.0 + i * 0.35, 0.18, 6, 20), i % 2 === 0 ? matAcc : matCore);
        r.position.z = -dist * 0.35 + i * (dist * 0.22);
        group.add(r);
      }
      addGlowSprite(group, '#2dd4bf', 7.2, 0, 0, dist * 0.42, 0.9);
      addSparkBurst(group, 9, '#c084fc', 20, 0.24);
      group.position.copy(start).lerp(end, 0.5);
      group.lookAt(end);
      return { group, maxLife: 0.48, vx: 0, vy: 0, vz: 0, spin: 0 };
    }
    // El Diablo (X) & Soul Note (M1)
    const count = cast.key === 'X' ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(1.2, cast.radius * (0.26 + i * 0.18)), 0.2, 6, 22),
        i === 0 ? matCore : i % 2 === 0 ? matMain : matAcc,
      );
      if (cast.key === 'X') r.rotation.x = Math.PI / 2;
      r.position.z = cast.key === 'X' ? 0 : i * 0.8;
      r.position.y = cast.key === 'X' ? i * 1.15 : 0;
      group.add(r);
    }
    addGlowSprite(group, '#2dd4bf', Math.max(4.5, cast.radius * 1.35), 0, cast.key === 'X' ? 1.5 : 0, 0, 0.88);
    addSparkBurst(group, cast.key === 'X' ? 12 : 6, '#e879f9', 22, 0.26);
    if (cast.key === 'X') {
      group.position.set(cast.targetX, cast.targetY, cast.targetZ);
      return { group, maxLife: 0.82, vx: 0, vy: 0, vz: 0, spin: 10 };
    }
    group.position.set(cast.originX, cast.originY, cast.originZ);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    const speed = 60;
    return { group, maxLife: Math.min(0.85, Math.max(0.3, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 0 };
  }

  // --- FIGHTING STYLES ---
  if ((id === 'godhuman' || id === 'superhuman') && cast.key === 'C') {
    // Sixth Realm Gun / Conqueror Gun: massive shockwave cannon beam!
    const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
    const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
    const dist = Math.max(8, start.distanceTo(end));
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, dist, 12), matMain);
    outer.rotation.x = Math.PI / 2;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.75, dist, 8), matCore);
    inner.rotation.x = Math.PI / 2;
    group.add(outer, inner);
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8 + i * 0.45, 0.26, 6, 22), i === 0 ? matCore : matAcc);
      ring.position.z = -dist * 0.4 + i * (dist * 0.2);
      group.add(ring);
    }
    addGlowSprite(group, cast.color, 9.5, 0, 0, dist * 0.4, 0.94);
    addSparkBurst(group, 12, cast.accentColor, 26, 0.28);
    group.position.copy(start).lerp(end, 0.5);
    group.lookAt(end);
    return { group, maxLife: 0.5, vx: 0, vy: 0, vz: 0, spin: 0 };
  }

  if (id === 'sanguine_art' && cast.vfx !== 'projectile') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.28, 10, 8), matDark);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * (0.34 + i * 0.12), 0.22, 6, 18), i % 2 === 0 ? matMain : matAcc);
      ring.rotation.set(Math.PI / 2.2, a, 0.35);
      group.add(ring);
    }
    group.add(core);
    addGlowSprite(group, '#e11d48', cast.radius * 1.45, 0, 0.6, 0, 0.9);
    addSparkBurst(group, 10, '#fb7185', 22, 0.26);
    if (cast.vfx === 'beam') {
      const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
      const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
      const dist = Math.max(6, start.distanceTo(end));
      const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, dist, 10), matMain);
      tether.rotation.x = Math.PI / 2;
      group.add(tether);
      group.position.copy(start).lerp(end, 0.5);
      group.lookAt(end);
      return { group, maxLife: 0.52, vx: 0, vy: 0, vz: 0, spin: 0 };
    }
    group.position.set(cast.targetX, cast.targetY, cast.targetZ);
    return { group, maxLife: 0.68, vx: 0, vy: 0, vz: 0, spin: 16 };
  }

  if (id === 'sharkman_karate' && (cast.vfx === 'vortex' || cast.vfx === 'beam' || cast.vfx === 'aoe_burst')) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.5, cast.radius * 0.18, 16, 14, 1, true), matMain);
    col.position.y = 7.5;
    group.add(col);
    for (let i = 0; i < 4; i++) {
      const splash = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * (0.28 + i * 0.13), 0.22, 6, 20), i === 0 ? matCore : matAcc);
      splash.rotation.x = Math.PI / 2;
      splash.position.y = 0.8 + i * 2.4;
      group.add(splash);
    }
    addGlowSprite(group, '#38bdf8', cast.radius * 1.5, 0, 2.8, 0, 0.85);
    addSparkBurst(group, 10, '#e0f2fe', 22, 0.24);
    group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
    return { group, maxLife: 0.72, vx: 0, vy: 0, vz: 0, spin: 16 };
  }

  if (id === 'electric_claw') {
    for (let i = 0; i < 3; i++) {
      const claw = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.48 * finisherScale, 0.14, 5, 18, Math.PI * 0.95), i === 1 ? matCore : matAcc);
      claw.rotation.set(Math.PI / 2, (i - 1) * 0.3, -Math.PI * 0.48);
      claw.position.y = (i - 1) * 0.55;
      group.add(claw);
    }
    for (let i = 0; i < 4; i++) {
      const zSeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), i % 2 === 0 ? matMain : matCore);
      zSeg.position.set((i - 1.5) * 1.1, 0, 0.3);
      zSeg.rotation.z = i % 2 === 0 ? 0.5 : -0.5;
      group.add(zSeg);
    }
    addGlowSprite(group, '#38bdf8', cast.radius * 1.25 * finisherScale, 0, 0, 0, 0.86);
    addSparkBurst(group, 8, '#e0f2fe', 22, 0.22);
    group.position.set(cast.originX + cast.dirX * 3, cast.originY, cast.originZ + cast.dirZ * 3);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    return { group, maxLife: 0.42, vx: cast.dirX * 44, vy: 0, vz: cast.dirZ * 44, spin: 0 };
  }

  if (id === 'dark_step_v2' && cast.key === 'V') {
    // Maximum Overheat: blazing flame burst enveloping caster
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * (0.4 + i * 0.22), 0.32, 6, 24), i === 0 ? matCore : i === 1 ? matMain : matAcc);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = i * 1.2;
      group.add(ring);
    }
    addGlowSprite(group, '#f97316', cast.radius * 1.85, 0, 1.5, 0, 0.94);
    addSparkBurst(group, 14, '#fde047', 28, 0.28);
    group.position.set(cast.originX, cast.originY - 1.2, cast.originZ);
    return { group, maxLife: 0.72, vx: 0, vy: 0, vz: 0, spin: 12 };
  }

  // --- FRUITS ---
  if (id === 'ice' && cast.key === 'C') {
    // Ice Bird: luminous flying frost phoenix!
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 6), matCore);
    body.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 1.8), matMain);
      wing.position.set(side * 2.2, 0.3, -0.3);
      wing.rotation.set(0, side * -0.45, side * 0.26);
      group.add(wing);
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 5), matAcc);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -2.6;
    group.add(body, tail);
    addGlowSprite(group, '#7dd3fc', 8.5, 0, 0, 0, 0.92);
    addSparkBurst(group, 10, '#f0f9ff', 22, 0.24);
    group.position.set(cast.originX, cast.originY, cast.originZ);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    const speed = 64;
    return { group, maxLife: Math.min(0.85, Math.max(0.32, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 0 };
  }

  if (id === 'lightning' && cast.key === 'Z') {
    // Lightning Dragon: coiled electric serpentine dragon projectile!
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.OctahedronGeometry(1.3 - i * 0.14, 0), i % 2 === 0 ? matCore : matMain);
      seg.position.set(Math.sin(i * 1.1) * 1.1, Math.cos(i * 1.1) * 0.65, -i * 1.65);
      group.add(seg);
    }
    addGlowSprite(group, '#22d3ee', 7.5, 0, 0, 0, 0.92);
    addSparkBurst(group, 9, '#ecfeff', 20, 0.22);
    group.position.set(cast.originX, cast.originY, cast.originZ);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    const speed = 68;
    return { group, maxLife: Math.min(0.82, Math.max(0.3, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 12 };
  }

  if (id === 'flame' && (cast.vfx === 'aoe_burst' || cast.vfx === 'pillar' || cast.vfx === 'projectile')) {
    const rBase = cast.vfx === 'projectile' ? Math.max(1.2, cast.radius * 0.36) : cast.radius * 0.46;
    const core = new THREE.Mesh(new THREE.SphereGeometry(rBase * 0.65, 14, 10), matCore);
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(rBase, 1), matMain);
    const corona = new THREE.Mesh(new THREE.TorusGeometry(rBase * 1.4, rBase * 0.18, 6, 20), matAcc);
    corona.rotation.x = Math.PI / 2;
    const corona2 = new THREE.Mesh(new THREE.TorusGeometry(rBase * 1.22, rBase * 0.12, 6, 18), matMain);
    corona2.rotation.set(Math.PI / 3, 0.6, 0);
    group.add(core, body, corona, corona2);
    addGlowSprite(group, '#f97316', rBase * 4.0, 0, 0, 0, 0.94);
    addSparkBurst(group, cast.vfx === 'projectile' ? 6 : 14, '#fde047', cast.vfx === 'projectile' ? 16 : 28, 0.3);
    if (cast.vfx === 'projectile') {
      group.position.set(cast.originX, cast.originY, cast.originZ);
      const speed = 60;
      return { group, maxLife: Math.min(0.85, Math.max(0.32, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 11 };
    }
    group.position.set(cast.targetX, cast.targetY + 0.8, cast.targetZ);
    return { group, maxLife: 0.74, vx: 0, vy: 0, vz: 0, spin: 11 };
  }

  if (id === 'light' && (cast.vfx === 'beam' || cast.vfx === 'pillar' || cast.vfx === 'aoe_burst')) {
    if (cast.vfx === 'beam') {
      const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
      const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
      const dist = Math.max(5, start.distanceTo(end));
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.25, cast.radius * 0.38, dist, 10), matMain);
      outer.rotation.x = Math.PI / 2;
      const whiteCore = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.1, cast.radius * 0.16, dist, 8), matCore);
      whiteCore.rotation.x = Math.PI / 2;
      group.add(outer, whiteCore);
      addGlowSprite(group, '#fef08a', cast.radius * 1.9, 0, 0, -dist * 0.44, 0.95);
      addGlowSprite(group, '#fde047', cast.radius * 2.2, 0, 0, dist * 0.44, 0.95);
      group.position.copy(start).lerp(end, 0.5);
      group.lookAt(end);
      return { group, maxLife: 0.44, vx: 0, vy: 0, vz: 0, spin: 0 };
    }
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.22, cast.radius * 0.48, 28, 12), matMain);
    pillar.position.y = 12;
    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.1, cast.radius * 0.2, 28, 8), matCore);
    beamCore.position.y = 12;
    const starRing = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.72, 0.28, 6, 24), matCore);
    starRing.rotation.x = Math.PI / 2;
    group.add(pillar, beamCore, starRing);
    addGlowSprite(group, '#fef08a', cast.radius * 2.0, 0, 3.0, 0, 0.95);
    addSparkBurst(group, 14, '#fde047', 30, 0.28);
    group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
    return { group, maxLife: 0.66, vx: 0, vy: 0, vz: 0, spin: 0 };
  }

  if (id === 'ice' && (cast.vfx === 'aoe_burst' || cast.vfx === 'pillar')) {
    const spikes = 9;
    for (let i = 0; i < spikes; i++) {
      const ang = (i / spikes) * Math.PI * 2;
      const dist = i === 0 ? 0 : cast.radius * (0.28 + (i % 2) * 0.16);
      const h = i === 0 ? 13 : 6.5 + (i % 3) * 2.2;
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(i === 0 ? 1.6 : 1.05, h, 5),
        i === 0 ? matCore : i % 2 === 0 ? matMain : matAcc,
      );
      spike.position.set(Math.cos(ang) * dist, h * 0.42, Math.sin(ang) * dist);
      spike.rotation.set(Math.sin(ang) * 0.28, ang, Math.cos(ang) * 0.28);
      group.add(spike);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.66, 0.34, 6, 24), matCore);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    addGlowSprite(group, '#bae6fd', cast.radius * 1.65, 0, 2.2, 0, 0.88);
    addSparkBurst(group, 12, '#e0f2fe', 22, 0.26);
    group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
    return { group, maxLife: 0.78, vx: 0, vy: 0, vz: 0, spin: 0 };
  }

  if (id === 'dark' && (cast.vfx === 'aoe_burst' || cast.vfx === 'vortex' || cast.vfx === 'pillar')) {
    const core = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.35, 16, 12), matDark);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.62, 0.36, 6, 24), matMain);
    halo.rotation.x = Math.PI / 2;
    const halo2 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.48, 0.16, 6, 20), matCore);
    halo2.rotation.set(Math.PI / 3, 0.5, 0);
    const halo3 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.74, 0.2, 6, 24), matAcc);
    halo3.rotation.set(-Math.PI / 4, -0.4, 0);
    group.add(core, halo, halo2, halo3);
    addGlowSprite(group, '#9333ea', cast.radius * 1.75, 0, 0, 0, 0.88);
    addSparkBurst(group, 12, '#d8b4fe', 22, 0.28);
    group.position.set(cast.targetX, cast.targetY + 1.2, cast.targetZ);
    return { group, maxLife: 0.84, vx: 0, vy: 0, vz: 0, spin: 14 };
  }

  if (id === 'pain' && (cast.vfx === 'projectile' || cast.vfx === 'beam' || cast.vfx === 'aoe_burst' || cast.vfx === 'pillar')) {
    // Authentic Pain/Paw silhouette (central palm pad + 3 toe pads!) inside pressure rings
    const s = cast.vfx === 'aoe_burst' || cast.vfx === 'pillar' ? cast.radius * 0.32 : Math.max(1.1, cast.radius * 0.28);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(s * 0.62, 10, 8), matCore);
    palm.scale.set(1.1, 0.85, 0.35);
    group.add(palm);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(s * 0.28, 8, 8), matAcc);
      toe.scale.set(0.95, 1.1, 0.4);
      toe.position.set(i * s * 0.62, s * (i === 0 ? 0.88 : 0.68), 0);
      group.add(toe);
    }
    const rings = cast.vfx === 'aoe_burst' || cast.vfx === 'pillar' ? 3 : 2;
    for (let i = 0; i < rings; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(Math.max(1.3, cast.radius * (0.36 + i * 0.2)), 0.22, 6, 22),
        i === 0 ? matCore : matMain,
      );
      if (cast.vfx === 'aoe_burst' || cast.vfx === 'pillar') r.rotation.x = Math.PI / 2;
      else r.position.z = -i * 1.3;
      group.add(r);
    }
    addGlowSprite(group, '#fda4af', Math.max(4.5, cast.radius * 1.4), 0, 0, 0, 0.9);
    addSparkBurst(group, cast.vfx === 'aoe_burst' || cast.vfx === 'pillar' ? 12 : 6, '#ffffff', 24, 0.26);
    if (cast.vfx === 'aoe_burst' || cast.vfx === 'pillar') {
      group.position.set(cast.targetX, cast.targetY + 1.0, cast.targetZ);
      return { group, maxLife: 0.72, vx: 0, vy: 0, vz: 0, spin: 0 };
    }
    group.position.set(cast.originX, cast.originY, cast.originZ);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    const speed = 66;
    return { group, maxLife: Math.min(0.82, Math.max(0.28, cast.range / speed)), vx: cast.dirX * speed, vy: cast.dirY * speed, vz: cast.dirZ * speed, spin: 0 };
  }

  if (id === 'lightning' && (cast.vfx === 'pillar' || cast.vfx === 'aoe_burst')) {
    const boltSegs = 6;
    for (let i = 0; i < boltSegs; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.4, 0.55), i % 2 === 0 ? matCore : matMain);
      seg.position.set((i % 2 === 0 ? 1 : -1) * 1.05, 2.5 + i * 4.5, (i % 3 === 0 ? -0.6 : 0.6));
      seg.rotation.z = i % 2 === 0 ? -0.26 : 0.26;
      group.add(seg);
    }
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), matAcc);
      f.position.set(2.4 + i * 1.1, 14 - i * 3.2, 0.4);
      f.rotation.z = -0.52;
      group.add(f);
    }
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(cast.radius * 0.34, 1), matCore);
    orb.position.y = 2.0;
    const crack = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.66, 0.28, 6, 22), matMain);
    crack.rotation.x = Math.PI / 2;
    group.add(orb, crack);
    addGlowSprite(group, '#38bdf8', cast.radius * 1.95, 0, 3.2, 0, 0.95);
    addSparkBurst(group, 14, '#fef08a', 28, 0.28);
    group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
    return { group, maxLife: 0.62, vx: 0, vy: 0, vz: 0, spin: 18 };
  }

  if (id === 'kitsune' && (cast.vfx === 'aoe_burst' || cast.vfx === 'slash')) {
    const count = cast.vfx === 'aoe_burst' ? 6 : 3;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.7 * finisherScale, 4.2 * finisherScale, 6), i % 2 === 0 ? matMain : matAcc);
      tail.position.set(Math.cos(ang) * cast.radius * 0.34, 1.5, Math.sin(ang) * cast.radius * 0.34);
      tail.rotation.set(Math.PI * 0.35, -ang, 0);
      group.add(tail);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.25 * finisherScale, 10, 8), matCore);
    core.position.y = 1.4;
    group.add(core);
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.52 * finisherScale, 0.24, 6, 20), matAcc);
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.5;
    group.add(haloRing);
    addGlowSprite(group, cast.color, cast.radius * 1.45 * finisherScale, 0, 1.5, 0, 0.88);
    addSparkBurst(group, cast.vfx === 'aoe_burst' ? 12 : (isM1Finisher ? 9 : 6), cast.accentColor, 22, 0.25);
    group.position.set(
      cast.vfx === 'aoe_burst' ? cast.targetX : cast.originX + cast.dirX * 3,
      cast.vfx === 'aoe_burst' ? cast.targetY : cast.originY,
      cast.vfx === 'aoe_burst' ? cast.targetZ : cast.originZ + cast.dirZ * 3,
    );
    if (cast.vfx === 'slash') {
      return { group, maxLife: 0.44, vx: cast.dirX * 42, vy: 0, vz: cast.dirZ * 42, spin: 13 };
    }
    return { group, maxLife: 0.72, vx: 0, vy: 0, vz: 0, spin: 13 };
  }

  // --- Standard Enhanced Multi-Layer VFX ---
  if (cast.vfx === 'beam') {
    const start = new THREE.Vector3(cast.originX, cast.originY, cast.originZ);
    const end = new THREE.Vector3(cast.targetX, cast.targetY, cast.targetZ);
    const dist = Math.max(4, start.distanceTo(end));
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.28, cast.radius * 0.38, dist, 10), matMain);
    cyl.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.11, cast.radius * 0.16, dist, 8), matCore);
    core.rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * (0.42 - i * 0.05), 0.18, 6, 16), i === 0 ? matCore : matAcc);
      r.position.z = -dist * (0.42 - i * 0.24);
      group.add(r);
    }
    addGlowSprite(group, cast.color, cast.radius * 1.4, 0, 0, -dist * 0.45, 0.9);
    addGlowSprite(group, cast.accentColor, cast.radius * 1.6, 0, 0, dist * 0.46, 0.8);
    group.add(cyl, core);
    group.position.copy(start).lerp(end, 0.5);
    group.lookAt(end);
    maxLife = 0.46;
  } else if (cast.vfx === 'projectile') {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(Math.max(0.85, cast.radius * 0.3) * finisherScale, 1), matMain);
    const core = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.45, cast.radius * 0.16) * finisherScale, 8, 8), matCore);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.max(1.15, cast.radius * 0.4) * finisherScale, 0.14, 6, 16), matAcc);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(Math.max(0.55, cast.radius * 0.22), 3.6, 8), matMain);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -1.8;
    group.add(orb, core, ring, tail);
    addGlowSprite(group, cast.accentColor, Math.max(3.6, cast.radius * 1.25) * finisherScale, 0, 0, 0, 0.85);
    group.position.set(cast.originX, cast.originY, cast.originZ);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    const speed = 64;
    vx = cast.dirX * speed;
    vy = cast.dirY * speed;
    vz = cast.dirZ * speed;
    spin = 14;
    maxLife = Math.min(0.9, Math.max(0.28, cast.range / speed));
  } else if (cast.vfx === 'aoe_burst') {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.44, 16, 12), matMain);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.24, 12, 10), matCore);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.7, 0.34, 6, 24), matAcc);
    ring.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.52, 0.22, 6, 20), matCore);
    ring2.rotation.set(Math.PI / 2.6, 0, 0);
    group.add(sphere, inner, ring, ring2);
    addGlowSprite(group, cast.color, cast.radius * 1.8, 0, 0.6, 0, 0.9);
    addSparkBurst(group, 12, cast.accentColor, 26, 0.3);
    group.position.set(cast.targetX, cast.targetY, cast.targetZ);
    spin = 7;
    maxLife = 0.66;
  } else if (cast.vfx === 'pillar') {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.36, cast.radius * 0.58, 24, 12), matMain);
    col.position.y = 10;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(cast.radius * 0.16, cast.radius * 0.26, 24, 10), matCore);
    inner.position.y = 10;
    const base = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.68, 0.36, 6, 22), matAcc);
    base.rotation.x = Math.PI / 2;
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.48, 0.24, 6, 18), matCore);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 5.5;
    group.add(col, inner, base, topRing);
    addGlowSprite(group, cast.accentColor, cast.radius * 1.65, 0, 2.2, 0, 0.9);
    addSparkBurst(group, 10, cast.accentColor, 24, 0.28);
    group.position.set(cast.targetX, cast.targetY - 0.5, cast.targetZ);
    maxLife = 0.68;
  } else if (cast.vfx === 'vortex') {
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.56, 0.28, 6, 22), matMain);
    r1.rotation.x = Math.PI / 2;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.36, 0.22, 6, 18), matAcc);
    r2.rotation.x = Math.PI / 2;
    r2.position.y = 2.0;
    const r3 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.22, 0.14, 6, 16), matCore);
    r3.rotation.x = Math.PI / 2;
    r3.position.y = 3.8;
    const core = new THREE.Mesh(new THREE.SphereGeometry(cast.radius * 0.22, 10, 8), matCore);
    core.position.y = 1.4;
    group.add(r1, r2, r3, core);
    addGlowSprite(group, cast.color, cast.radius * 1.5, 0, 2.0, 0, 0.85);
    addSparkBurst(group, 9, cast.accentColor, 18, 0.24);
    group.position.set(cast.targetX, cast.targetY, cast.targetZ);
    spin = 14;
    maxLife = 0.76;
  } else if (cast.vfx === 'slash') {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.54 * finisherScale, 0.24, 6, 20, Math.PI * 1.15), matMain);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.55;
    const arc2 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.44 * finisherScale, 0.14, 6, 18, Math.PI * 1.05), matAcc);
    arc2.rotation.x = Math.PI / 2.2;
    arc2.rotation.z = -Math.PI * 0.42;
    const razor = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.53 * finisherScale, 0.08, 5, 18, Math.PI * 1.05), matCore);
    razor.rotation.x = Math.PI / 2;
    razor.rotation.z = -Math.PI * 0.5;
    if (combo === 1) group.rotation.z = Math.PI;
    group.add(arc, arc2, razor);
    addGlowSprite(group, cast.color, cast.radius * 1.05 * finisherScale, 0, 0, 0, 0.72);
    addSparkBurst(group, isM1Finisher ? 9 : 5, cast.accentColor, 16, 0.2);
    group.position.set(cast.originX + cast.dirX * 3, cast.originY, cast.originZ + cast.dirZ * 3);
    group.lookAt(cast.targetX, cast.targetY, cast.targetZ);
    vx = cast.dirX * 40;
    vz = cast.dirZ * 40;
    maxLife = 0.38;
  } else {
    const burst = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.48 * finisherScale, 0.26, 6, 18), matMain);
    burst.rotation.x = Math.PI / 2;
    const burst2 = new THREE.Mesh(new THREE.TorusGeometry(cast.radius * 0.34 * finisherScale, 0.14, 6, 16), matCore);
    burst2.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.15 * finisherScale, 0), matAcc);
    group.add(burst, burst2, core);
    addGlowSprite(group, cast.accentColor, cast.radius * 1.25 * finisherScale, 0, 0, 0, 0.8);
    addSparkBurst(group, isM1Finisher ? 10 : 7, cast.accentColor, 18, 0.24);
    group.position.set(cast.originX, cast.originY, cast.originZ);
    vx = cast.dirX * 40;
    vy = cast.dirY * 22;
    vz = cast.dirZ * 40;
    spin = 11;
    maxLife = 0.46;
  }

  return { group, maxLife, vx, vy, vz, spin };
}
