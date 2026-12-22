import * as THREE from 'three';
import type { GunId, SwordId } from './catalog';

function makeMat(
  color: string,
  opts: {
    metalness?: number;
    roughness?: number;
    emissive?: string;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
  } = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: opts.metalness ?? 0.35,
    roughness: opts.roughness ?? 0.32,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

function addMesh(
  parent: THREE.Group,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** Recursively disposes geometries and materials of a weapon group. */
export function clearWeaponGroup(group: THREE.Group): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    child.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    group.remove(child);
  }
}

/**
 * Builds a sleek segmented curved katana extending forward along +Z.
 * Handle centered around z = -0.2..0.28, guard at z = 0.28, blade to z ~ 3.6.
 */
function buildKatana(opts: {
  handleColor: string;
  wrapColor: string;
  guardColor: string;
  bladeColor: string;
  edgeColor: string;
  edgeIntensity?: number;
  pommelColor?: string;
  length?: number;
  curve?: number;
  bladeWidth?: number;
  spikedGuard?: boolean;
  tasselColor?: string;
  auraColor?: string;
}): THREE.Group {
  const g = new THREE.Group();
  const len = opts.length ?? 3.15;
  const curve = opts.curve ?? 0.28;
  const bw = opts.bladeWidth ?? 0.17;

  const handleMat = makeMat(opts.handleColor, { roughness: 0.72, metalness: 0.15 });
  const wrapMat = makeMat(opts.wrapColor, { roughness: 0.6, metalness: 0.1 });
  const guardMat = makeMat(opts.guardColor, { roughness: 0.24, metalness: 0.82 });
  const bladeMat = makeMat(opts.bladeColor, { roughness: 0.16, metalness: 0.85 });
  const edgeMat = makeMat(opts.edgeColor, {
    roughness: 0.15,
    metalness: 0.4,
    emissive: opts.edgeColor,
    emissiveIntensity: opts.edgeIntensity ?? 0.95,
  });
  const pommelMat = makeMat(opts.pommelColor ?? opts.guardColor, { roughness: 0.22, metalness: 0.85 });

  // Tsuka (wrapped hilt) + diamond wrap bands
  addMesh(g, new THREE.BoxGeometry(0.11, 0.15, 0.92), handleMat, [0, 0, -0.18]);
  for (let i = 0; i < 4; i++) {
    addMesh(g, new THREE.BoxGeometry(0.125, 0.165, 0.08), wrapMat, [0, 0, -0.5 + i * 0.22]);
  }
  // Kashira (pommel cap)
  addMesh(g, new THREE.BoxGeometry(0.14, 0.19, 0.12), pommelMat, [0, 0, -0.68]);

  // Optional dangling tassel from pommel
  if (opts.tasselColor) {
    const tMat = makeMat(opts.tasselColor, {
      roughness: 0.5,
      emissive: opts.tasselColor,
      emissiveIntensity: 0.45,
    });
    addMesh(g, new THREE.CylinderGeometry(0.03, 0.055, 0.34, 6), tMat, [0, -0.18, -0.78], [0.45, 0, 0]);
  }

  // Tsuba (handguard)
  if (opts.spikedGuard) {
    addMesh(g, new THREE.BoxGeometry(0.18, 0.52, 0.1), guardMat, [0, 0, 0.3]);
    addMesh(g, new THREE.BoxGeometry(0.56, 0.18, 0.1), guardMat, [0, 0, 0.3]);
    for (const sy of [-0.28, 0.28]) {
      addMesh(g, new THREE.ConeGeometry(0.075, 0.24, 5), edgeMat, [0, sy, 0.36], [sy > 0 ? 0.5 : Math.PI - 0.5, 0, 0]);
    }
    for (const sx of [-0.3, 0.3]) {
      addMesh(g, new THREE.ConeGeometry(0.065, 0.22, 5), guardMat, [sx, 0, 0.34], [0, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2]);
    }
  } else {
    addMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.08, 8), guardMat, [0, 0, 0.3], [Math.PI / 2, 0, 0]);
    addMesh(g, new THREE.TorusGeometry(0.24, 0.032, 6, 12), pommelMat, [0, 0, 0.3]);
  }

  // Habaki (collar)
  addMesh(g, new THREE.BoxGeometry(0.095, bw + 0.03, 0.2), pommelMat, [0, 0.01, 0.42]);

  // Curved segmented blade + glowing hamon edge
  const segs = 5;
  const segLen = len / segs;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const tm = (t0 + t1) * 0.5;
    const y = curve * tm * tm;
    const slope = (2 * curve * tm) / len;
    const z = 0.48 + tm * len;
    const segH = bw * (1 - tm * 0.22);

    // Spine steel core
    addMesh(
      g,
      new THREE.BoxGeometry(0.058, segH, segLen + 0.04),
      bladeMat,
      [0, y, z],
      [-Math.atan(slope), 0, 0],
    );
    // Glowing cutting edge along lower side
    addMesh(
      g,
      new THREE.BoxGeometry(0.032, segH * 0.42, segLen + 0.04),
      edgeMat,
      [0, y - segH * 0.42, z],
      [-Math.atan(slope), 0, 0],
    );
  }

  // Kissaki (sharp curved tip)
  const tipZ = 0.48 + len + 0.14;
  const tipY = curve + 0.04;
  const tipSlope = (2 * curve) / len;
  addMesh(
    g,
    new THREE.ConeGeometry(bw * 0.46, 0.48, 4),
    edgeMat,
    [0, tipY, tipZ],
    [Math.PI / 2 - Math.atan(tipSlope), Math.PI / 4, 0],
    [0.36, 1, 1],
  );

  // Optional aura streak ribbons along blade
  if (opts.auraColor) {
    const aMat = makeMat(opts.auraColor, {
      emissive: opts.auraColor,
      emissiveIntensity: 1.15,
      transparent: true,
      opacity: 0.55,
      roughness: 0.1,
    });
    addMesh(g, new THREE.BoxGeometry(0.02, 0.04, len * 0.78), aMat, [0.06, curve * 0.35 + 0.12, 0.48 + len * 0.45], [-0.08, 0, 0]);
    addMesh(g, new THREE.BoxGeometry(0.02, 0.035, len * 0.65), aMat, [-0.06, curve * 0.3 - 0.12, 0.48 + len * 0.52], [-0.07, 0, 0]);
  }

  return g;
}

/**
 * Soul Cane — Brook's iconic curved gentleman's cane sword with gold J-hook hilt & icy soul edge.
 */
function buildSoulCane(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = makeMat(armHaki ? '#09090b' : '#1e293b', { metalness: 0.68, roughness: 0.28 });
  const goldMat = makeMat('#fbbf24', { metalness: 0.88, roughness: 0.2 });
  const soulMat = makeMat('#67e8f9', {
    emissive: '#22d3ee',
    emissiveIntensity: 1.15,
    metalness: 0.2,
    roughness: 0.15,
  });

  // Curved golden J-handle behind grip
  addMesh(g, new THREE.TorusGeometry(0.24, 0.065, 8, 14, Math.PI * 1.15), goldMat, [0, 0.24, -0.45], [0, Math.PI / 2, Math.PI * 0.5]);
  addMesh(g, new THREE.SphereGeometry(0.08, 8, 8), goldMat, [0, 0.48, -0.48]);

  // Grip shaft
  addMesh(g, new THREE.CylinderGeometry(0.068, 0.068, 0.88, 10), shaftMat, [0, 0, -0.05], [Math.PI / 2, 0, 0]);
  // Gold collars & glowing soul ring
  addMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 10), goldMat, [0, 0, 0.38], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.TorusGeometry(0.15, 0.028, 6, 14), soulMat, [0, 0, 0.42]);

  // Long slender icy cane-blade
  addMesh(g, new THREE.CylinderGeometry(0.042, 0.068, 2.75, 10), armHaki ? shaftMat : soulMat, [0, 0, 1.82], [Math.PI / 2, 0, 0]);
  // Outer icy steel strips
  addMesh(g, new THREE.CylinderGeometry(0.02, 0.045, 0.55, 8), soulMat, [0, 0, 3.45], [Math.PI / 2, 0, 0]);
  // Floating soul crystal accents along the shaft
  for (const z of [1.1, 2.0, 2.8]) {
    addMesh(g, new THREE.TorusGeometry(0.085, 0.015, 6, 10), goldMat, [0, 0, z]);
  }
  return g;
}

/**
 * Midnight Blade — Royal dark-blue saber with iconic glowing crescent-moon winged guard.
 */
function buildMidnightBlade(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const hiltMat = makeMat('#0f172a', { roughness: 0.65, metalness: 0.2 });
  const silverMat = makeMat('#e2e8f0', { roughness: 0.2, metalness: 0.88 });
  const goldMat = makeMat('#fbbf24', { roughness: 0.24, metalness: 0.85 });
  const bladeCoreMat = makeMat(armHaki ? '#09090b' : '#1e3a8a', {
    metalness: 0.82,
    roughness: 0.16,
    emissive: '#1d4ed8',
    emissiveIntensity: 0.45,
  });
  const edgeMat = makeMat('#38bdf8', {
    emissive: '#38bdf8',
    emissiveIntensity: 1.25,
    roughness: 0.12,
  });

  // Hilt + glowing royal gem pommel
  addMesh(g, new THREE.BoxGeometry(0.11, 0.15, 0.9), hiltMat, [0, 0, -0.18]);
  for (let i = 0; i < 4; i++) {
    addMesh(g, new THREE.BoxGeometry(0.125, 0.165, 0.06), silverMat, [0, 0, -0.46 + i * 0.2]);
  }
  addMesh(g, new THREE.OctahedronGeometry(0.12, 0), edgeMat, [0, 0, -0.72]);

  // Iconic winged crescent guard
  addMesh(g, new THREE.TorusGeometry(0.32, 0.055, 8, 16, Math.PI * 1.1), goldMat, [0, 0, 0.26], [0, Math.PI / 2, -Math.PI * 0.05]);
  addMesh(g, new THREE.BoxGeometry(0.14, 0.62, 0.12), silverMat, [0, 0, 0.3]);
  addMesh(g, new THREE.ConeGeometry(0.08, 0.38, 5), edgeMat, [0, 0.42, 0.38], [0.45, 0, 0]);
  addMesh(g, new THREE.ConeGeometry(0.08, 0.38, 5), edgeMat, [0, -0.42, 0.38], [Math.PI - 0.45, 0, 0]);

  // Long sweeping sapphire saber blade
  const segs = 5;
  const len = 3.25;
  const curve = 0.22;
  for (let i = 0; i < segs; i++) {
    const tm = (i + 0.5) / segs;
    const y = curve * tm * tm;
    const z = 0.45 + tm * len;
    const h = 0.24 * (1 - tm * 0.26);
    addMesh(g, new THREE.BoxGeometry(0.06, h, len / segs + 0.05), bladeCoreMat, [0, y, z], [-0.07 * tm, 0, 0]);
    addMesh(g, new THREE.BoxGeometry(0.032, h * 0.38, len / segs + 0.05), edgeMat, [0, y - h * 0.44, z], [-0.07 * tm, 0, 0]);
    addMesh(g, new THREE.BoxGeometry(0.04, 0.032, len / segs + 0.04), silverMat, [0, y + h * 0.48, z], [-0.07 * tm, 0, 0]);
  }
  addMesh(g, new THREE.ConeGeometry(0.11, 0.58, 4), edgeMat, [0, curve + 0.02, 0.45 + len + 0.24], [Math.PI / 2 - 0.08, Math.PI / 4, 0], [0.32, 1, 1]);
  return g;
}

/**
 * Buddy Sword — Big Mom's iconic ornate hot-pink royal greatsword with golden winged crossguard & jewel.
 */
function buildBuddySword(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const goldMat = makeMat('#fbbf24', { metalness: 0.88, roughness: 0.2 });
  const gripMat = makeMat('#9f1239', { roughness: 0.58, metalness: 0.15 });
  const pinkBladeMat = makeMat(armHaki ? '#111827' : '#ec4899', {
    metalness: 0.55,
    roughness: 0.16,
    emissive: '#db2777',
    emissiveIntensity: armHaki ? 0.55 : 0.72,
  });
  const coreLightMat = makeMat('#fce7f3', {
    emissive: '#f472b6',
    emissiveIntensity: 1.2,
    roughness: 0.1,
  });

  // Ornate royal grip & golden sphere pommel
  addMesh(g, new THREE.CylinderGeometry(0.078, 0.07, 0.96, 8), gripMat, [0, 0, -0.22], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.SphereGeometry(0.145, 10, 8), goldMat, [0, 0, -0.74]);
  addMesh(g, new THREE.TorusGeometry(0.11, 0.025, 6, 12), coreLightMat, [0, 0, -0.74]);

  // Oversized golden royal crossguard + central magenta jewel
  addMesh(g, new THREE.BoxGeometry(0.24, 0.92, 0.18), goldMat, [0, 0, 0.28]);
  for (const sy of [-0.52, 0.52]) {
    addMesh(g, new THREE.ConeGeometry(0.14, 0.42, 6), goldMat, [0, sy, 0.36], [sy > 0 ? 0.48 : Math.PI - 0.48, 0, 0]);
  }
  addMesh(g, new THREE.OctahedronGeometry(0.15, 0), coreLightMat, [0, 0, 0.34]);
  addMesh(g, new THREE.TorusGeometry(0.18, 0.032, 6, 12), goldMat, [0, 0, 0.34], [0, Math.PI / 2, 0]);

  // Wide double-edged royal pink blade with glowing white-pink spine
  addMesh(g, new THREE.BoxGeometry(0.075, 0.36, 3.05), pinkBladeMat, [0, 0, 1.9]);
  addMesh(g, new THREE.BoxGeometry(0.095, 0.12, 2.72), coreLightMat, [0, 0, 1.78]);
  // Decorative side notches near guard
  addMesh(g, new THREE.BoxGeometry(0.08, 0.46, 0.42), goldMat, [0, 0, 0.58]);
  // Pointed double-edge tip
  addMesh(g, new THREE.ConeGeometry(0.22, 0.72, 4), pinkBladeMat, [0, 0, 3.78], [Math.PI / 2, Math.PI / 4, 0], [0.28, 1, 1]);
  return g;
}

/**
 * Populates rightArm, leftArm, and optional mouthWeaponGroup with iconic Blox Fruits sword designs.
 */
export function buildSwordVisuals(
  swordId: SwordId,
  armHaki: boolean,
  rightGroup: THREE.Group,
  leftGroup: THREE.Group,
  mouthGroup: THREE.Group,
): void {
  clearWeaponGroup(rightGroup);
  clearWeaponGroup(leftGroup);
  clearWeaponGroup(mouthGroup);

  if (swordId === 'cursed_dual_katana') {
    // Yama (Right hand): obsidian cursed blade with blazing crimson red edge
    const yama = buildKatana({
      handleColor: '#18181b',
      wrapColor: '#dc2626',
      guardColor: '#f59e0b',
      bladeColor: armHaki ? '#09090b' : '#1f2937',
      edgeColor: '#ef4444',
      edgeIntensity: 1.25,
      spikedGuard: true,
      auraColor: '#ef4444',
      length: 3.15,
      curve: 0.32,
      bladeWidth: 0.19,
    });
    rightGroup.add(yama);

    // Tushita (Left hand): gleaming silver-white katana with royal purple/gold edge & tassel
    const tushita = buildKatana({
      handleColor: '#f8fafc',
      wrapColor: '#9333ea',
      guardColor: '#fbbf24',
      bladeColor: armHaki ? '#0f172a' : '#e2e8f0',
      edgeColor: '#d946ef',
      edgeIntensity: 1.15,
      spikedGuard: false,
      tasselColor: '#a855f7',
      auraColor: '#c084fc',
      length: 3.1,
      curve: 0.28,
      bladeWidth: 0.18,
    });
    leftGroup.add(tushita);
  } else if (swordId === 'true_triple_katana') {
    // Shisui (Right hand): pitch black with crimson-magenta hamon & gold/green guard
    rightGroup.add(
      buildKatana({
        handleColor: '#0f172a',
        wrapColor: '#991b1b',
        guardColor: '#fbbf24',
        bladeColor: '#111827',
        edgeColor: '#10b981',
        edgeIntensity: 1.15,
        spikedGuard: true,
        auraColor: '#34d399',
        length: 3.15,
        curve: 0.28,
      }),
    );
    // Saddi (Left hand): dark steel with bright emerald energy edge
    leftGroup.add(
      buildKatana({
        handleColor: '#1e293b',
        wrapColor: '#10b981',
        guardColor: '#ef4444',
        bladeColor: armHaki ? '#09090b' : '#334155',
        edgeColor: '#34d399',
        edgeIntensity: 1.1,
        spikedGuard: false,
        length: 3.1,
        curve: 0.28,
      }),
    );
    // Wando (Mouth sword held horizontally across jaw, Zoro style)
    const wando = buildKatana({
      handleColor: '#f8fafc',
      wrapColor: '#f1f5f9',
      guardColor: '#fbbf24',
      bladeColor: armHaki ? '#0f172a' : '#f1f5f9',
      edgeColor: '#6ee7b7',
      edgeIntensity: 0.95,
      spikedGuard: false,
      length: 3.05,
      curve: 0.24,
      bladeWidth: 0.16,
    });
    wando.rotation.set(0, Math.PI / 2, 0);
    wando.position.set(0.15, 0, 0);
    mouthGroup.add(wando);
  } else if (swordId === 'soul_cane') {
    rightGroup.add(buildSoulCane(armHaki));
  } else if (swordId === 'midnight_blade') {
    rightGroup.add(buildMidnightBlade(armHaki));
  } else if (swordId === 'buddy_sword') {
    rightGroup.add(buildBuddySword(armHaki));
  }
}

/**
 * Builds Skull Guitar (Soul Guitar): spiked spectral teal-and-purple electric guitar with bone skull & glowing neck.
 */
function buildSkullGuitar(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyDark = makeMat(armHaki ? '#09090b' : '#1e1b4b', { roughness: 0.35, metalness: 0.45 });
  const tealGlow = makeMat('#2dd4bf', {
    emissive: '#14b8a6',
    emissiveIntensity: 1.15,
    roughness: 0.18,
  });
  const purpleMat = makeMat('#a855f7', {
    emissive: '#9333ea',
    emissiveIntensity: 0.85,
    roughness: 0.22,
  });
  const boneMat = makeMat('#f1f5f9', { roughness: 0.48, metalness: 0.08 });
  const darkEye = makeMat('#020617', { roughness: 0.9 });

  // Slightly angled upright like a slung battle guitar-cannon
  const pivot = new THREE.Group();
  pivot.rotation.set(0, 0, -0.35);
  g.add(pivot);

  // Spiked asymmetric guitar body
  addMesh(pivot, new THREE.BoxGeometry(0.24, 0.92, 1.15), bodyDark, [0, 0, 0.18]);
  // Upper & lower spiked horns pointing forward
  addMesh(pivot, new THREE.ConeGeometry(0.18, 0.72, 4), tealGlow, [0, 0.52, 0.65], [Math.PI * 0.42, 0, 0], [0.55, 1, 1]);
  addMesh(pivot, new THREE.ConeGeometry(0.16, 0.62, 4), purpleMat, [0, -0.5, 0.62], [Math.PI * 0.58, 0, 0], [0.55, 1, 1]);
  // Rear spikes
  addMesh(pivot, new THREE.ConeGeometry(0.22, 0.65, 4), tealGlow, [0, 0.32, -0.52], [-Math.PI * 0.58, 0, 0], [0.5, 1, 1]);
  addMesh(pivot, new THREE.ConeGeometry(0.2, 0.6, 4), purpleMat, [0, -0.32, -0.48], [-Math.PI * 0.42, 0, 0], [0.5, 1, 1]);

  // Glowing outer rim strip
  addMesh(pivot, new THREE.BoxGeometry(0.27, 0.98, 0.08), tealGlow, [0, 0, -0.36]);
  addMesh(pivot, new THREE.BoxGeometry(0.27, 0.1, 1.12), tealGlow, [0, 0.44, 0.18]);

  // Iconic Bone Skull centerpiece on BOTH sides of the guitar body
  for (const sx of [-0.15, 0.15]) {
    addMesh(pivot, new THREE.SphereGeometry(0.24, 8, 8), boneMat, [sx, 0.08, 0.24], [0, 0, 0], [0.55, 1, 0.95]);
    addMesh(pivot, new THREE.BoxGeometry(0.14, 0.2, 0.24), boneMat, [sx, -0.14, 0.24]);
    // Glowing teal eyes
    addMesh(pivot, new THREE.SphereGeometry(0.055, 6, 6), darkEye, [sx + (sx > 0 ? 0.08 : -0.08), 0.1, 0.17]);
    addMesh(pivot, new THREE.SphereGeometry(0.055, 6, 6), darkEye, [sx + (sx > 0 ? 0.08 : -0.08), 0.1, 0.32]);
  }

  // Long guitar neck + glowing strings
  addMesh(pivot, new THREE.BoxGeometry(0.12, 0.22, 1.9), bodyDark, [0, 0.05, 1.65]);
  addMesh(pivot, new THREE.BoxGeometry(0.15, 0.04, 1.85), tealGlow, [0, 0.16, 1.65]);
  addMesh(pivot, new THREE.BoxGeometry(0.15, 0.035, 1.85), purpleMat, [0, -0.06, 1.65]);
  // Frets
  for (let i = 0; i < 4; i++) {
    addMesh(pivot, new THREE.BoxGeometry(0.16, 0.24, 0.035), boneMat, [0, 0.05, 1.05 + i * 0.38]);
  }

  // Spiked rockstar headstock + tuning pegs
  addMesh(pivot, new THREE.BoxGeometry(0.14, 0.38, 0.48), purpleMat, [0, 0.08, 2.75], [-0.15, 0, 0]);
  addMesh(pivot, new THREE.ConeGeometry(0.11, 0.45, 4), tealGlow, [0, 0.24, 3.05], [Math.PI * 0.45, 0, 0], [0.55, 1, 1]);
  return g;
}

/**
 * Builds Kabucha: giant Usopp-style green slingshot with wide Y-fork, taut gold bands & fiery ammo orb.
 */
function buildKabucha(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const woodMat = makeMat(armHaki ? '#09090b' : '#78350f', { roughness: 0.72, metalness: 0.1 });
  const greenMat = makeMat(armHaki ? '#14532d' : '#16a34a', {
    roughness: 0.32,
    metalness: 0.25,
    emissive: '#15803d',
    emissiveIntensity: 0.25,
  });
  const bandMat = makeMat('#f59e0b', { roughness: 0.35, metalness: 0.2, emissive: '#d97706', emissiveIntensity: 0.45 });
  const ammoMat = makeMat('#fde047', { emissive: '#fb923c', emissiveIntensity: 1.25, roughness: 0.18 });

  // Long handle pole extending forward along +Z
  addMesh(g, new THREE.CylinderGeometry(0.085, 0.095, 1.45, 8), woodMat, [0, 0, 0.25], [Math.PI / 2, 0, 0]);
  // Gold grip rings
  addMesh(g, new THREE.CylinderGeometry(0.115, 0.115, 0.14, 8), bandMat, [0, 0, -0.35], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.13, 0.13, 0.18, 8), bandMat, [0, 0, 0.92], [Math.PI / 2, 0, 0]);

  // Iconic wide emerald-green Y-fork arms
  for (const sx of [-1, 1]) {
    addMesh(g, new THREE.CylinderGeometry(0.085, 0.11, 0.85, 8), greenMat, [sx * 0.32, 0, 1.28], [Math.PI / 2, sx * 0.65, 0]);
    addMesh(g, new THREE.CylinderGeometry(0.075, 0.085, 0.72, 8), greenMat, [sx * 0.65, 0, 1.8], [Math.PI / 2, sx * 0.12, 0]);
    // Orange/gold reinforcement bands near tips
    addMesh(g, new THREE.TorusGeometry(0.11, 0.032, 6, 10), bandMat, [sx * 0.7, 0, 2.02]);
    addMesh(g, new THREE.SphereGeometry(0.12, 8, 8), greenMat, [sx * 0.71, 0, 2.18]);
    // Taut elastic slingshot band pulled back to loaded ammo pouch
    addMesh(g, new THREE.CylinderGeometry(0.025, 0.025, 1.25, 6), bandMat, [sx * 0.35, 0, 1.56], [Math.PI / 2, -sx * 0.56, 0]);
  }

  // Loaded glowing explosive fire-orb pouch!
  addMesh(g, new THREE.SphereGeometry(0.22, 10, 8), ammoMat, [0, 0, 1.05]);
  addMesh(g, new THREE.TorusGeometry(0.26, 0.032, 6, 14), bandMat, [0, 0, 1.05], [Math.PI / 2, 0, 0]);
  return g;
}

/**
 * Builds Venom Bow: twin purple viper-fang recurve limbs with toxic neon-lime venom veins & arrow.
 */
function buildVenomBow(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const purpleMat = makeMat(armHaki ? '#09090b' : '#7e22ce', {
    roughness: 0.28,
    metalness: 0.42,
    emissive: '#6b21a8',
    emissiveIntensity: 0.42,
  });
  const venomMat = makeMat('#bef264', {
    emissive: '#84cc16',
    emissiveIntensity: 1.25,
    roughness: 0.16,
  });
  const darkGrip = makeMat('#1e1b4b', { roughness: 0.55, metalness: 0.35 });

  // Central sculpted hydra/viper riser
  addMesh(g, new THREE.BoxGeometry(0.18, 0.62, 0.34), darkGrip, [0, 0, 0.42]);
  addMesh(g, new THREE.OctahedronGeometry(0.15, 0), venomMat, [0, 0, 0.58]);

  // Curved upper & lower viper-fang limbs
  for (const sy of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.12, 0.82, 0.22), purpleMat, [0, sy * 0.62, 0.36], [sy * -0.28, 0, 0]);
    addMesh(g, new THREE.BoxGeometry(0.09, 0.78, 0.16), purpleMat, [0, sy * 1.28, 0.08], [sy * -0.58, 0, 0]);
    // Glowing toxic-lime venom spine accents
    addMesh(g, new THREE.BoxGeometry(0.145, 0.55, 0.06), venomMat, [0, sy * 0.68, 0.48], [sy * -0.28, 0, 0]);
    // Fang-like recurve tip
    addMesh(g, new THREE.ConeGeometry(0.08, 0.48, 5), venomMat, [0, sy * 1.66, -0.05], [sy > 0 ? Math.PI * 0.75 : Math.PI * 0.25, 0, 0]);
    // Taut glowing toxic bowstring back to arrow nock
    addMesh(g, new THREE.CylinderGeometry(0.018, 0.018, 1.68, 6), venomMat, [0, sy * 0.78, -0.18], [sy * 0.15, 0, 0]);
  }

  // Nocked glowing venom arrow aiming straight along +Z
  addMesh(g, new THREE.CylinderGeometry(0.032, 0.032, 1.95, 6), darkGrip, [0, 0, 0.65], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.ConeGeometry(0.095, 0.44, 4), venomMat, [0, 0, 1.78], [Math.PI / 2, Math.PI / 4, 0], [0.5, 1, 1]);
  // Arrow fletching
  addMesh(g, new THREE.BoxGeometry(0.03, 0.22, 0.28), purpleMat, [0, 0, -0.22]);
  return g;
}

/**
 * Builds Acidium Rifle: chunky industrial bio-cannon with glowing pressurized lime acid glass tank.
 */
function buildAcidiumRifle(armHaki: boolean): THREE.Group {
  const g = new THREE.Group();
  const steelMat = makeMat(armHaki ? '#09090b' : '#334155', { roughness: 0.36, metalness: 0.72 });
  const oliveMat = makeMat(armHaki ? '#111827' : '#4d7c0f', { roughness: 0.45, metalness: 0.4 });
  const brassMat = makeMat('#a3a3a3', { roughness: 0.25, metalness: 0.85 });
  const acidMat = makeMat('#a3e635', {
    emissive: '#84cc16',
    emissiveIntensity: 1.35,
    roughness: 0.1,
    transparent: true,
    opacity: 0.92,
  });

  // Ergonomic rear stock
  addMesh(g, new THREE.BoxGeometry(0.2, 0.28, 0.72), steelMat, [0, -0.02, -0.45]);
  addMesh(g, new THREE.BoxGeometry(0.22, 0.36, 0.12), oliveMat, [0, -0.04, -0.82]);

  // Heavy rifle receiver body
  addMesh(g, new THREE.BoxGeometry(0.26, 0.34, 1.15), oliveMat, [0, 0.04, 0.38]);
  // Angled pistol grip
  addMesh(g, new THREE.BoxGeometry(0.14, 0.36, 0.16), steelMat, [0, -0.24, 0.02], [0.22, 0, 0]);

  // Prominent glowing pressurized ACID glass tank mounted on top!
  addMesh(g, new THREE.CylinderGeometry(0.145, 0.145, 0.85, 10), acidMat, [0, 0.34, 0.44], [Math.PI / 2, 0, 0]);
  // Metal tank end-caps & clamp rings
  for (const tz of [0.02, 0.44, 0.86]) {
    addMesh(g, new THREE.TorusGeometry(0.155, 0.028, 6, 12), brassMat, [0, 0.34, tz]);
  }

  // Twin-rail heavy industrial barrel extending forward
  addMesh(g, new THREE.CylinderGeometry(0.085, 0.1, 1.05, 10), steelMat, [0, 0.08, 1.42], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.BoxGeometry(0.18, 0.07, 0.95), brassMat, [0, -0.06, 1.38]);
  // Side glowing chemical tube connecting tank to barrel
  for (const sx of [-0.14, 0.14]) {
    addMesh(g, new THREE.CylinderGeometry(0.028, 0.028, 0.65, 6), acidMat, [sx, 0.16, 1.02], [Math.PI / 2 + 0.15, 0, 0]);
  }

  // Wide hazmat muzzle shroud + glowing toxic bore
  addMesh(g, new THREE.CylinderGeometry(0.135, 0.115, 0.28, 8), oliveMat, [0, 0.08, 1.96], [Math.PI / 2, 0, 0]);
  addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.08, 8), acidMat, [0, 0.08, 2.09], [Math.PI / 2, 0, 0]);
  return g;
}

export function buildGunVisuals(gunId: GunId, armHaki: boolean, rightGroup: THREE.Group): void {
  clearWeaponGroup(rightGroup);
  if (gunId === 'skull_guitar') rightGroup.add(buildSkullGuitar(armHaki));
  else if (gunId === 'kabucha') rightGroup.add(buildKabucha(armHaki));
  else if (gunId === 'venom_bow') rightGroup.add(buildVenomBow(armHaki));
  else if (gunId === 'acidium_rifle') rightGroup.add(buildAcidiumRifle(armHaki));
}
