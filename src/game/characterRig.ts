import * as THREE from 'three';
import { getFruit, getGun, getStyle, getSword } from './catalog';
import { buildGunVisuals, buildSwordVisuals, clearWeaponGroup } from './weaponModels';
import type { PlayerLoadout } from './protocol';

export type AttackAnimKind =
  | 'punch_l'
  | 'punch_r'
  | 'uppercut'
  | 'kick_sweep'
  | 'claw_cross'
  | 'barrage'
  | 'slash_h'
  | 'slash_r'
  | 'slash_l'
  | 'slash_x'
  | 'slash_spin'
  | 'thrust_lunge'
  | 'gun_recoil'
  | 'guitar_strum'
  | 'guitar_shock'
  | 'bow_draw'
  | 'slingshot_snap'
  | 'cast_beam'
  | 'cast_slam'
  | 'cast_sky'
  | 'vortex_spin'
  | 'lunge'
  | 'glide';

export interface CharacterRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  minkGroup: THREE.Group;
  obsAura: THREE.Mesh;
  weaponGroup: THREE.Group;
  fruitOrb: THREE.Mesh;
  armMats: THREE.MeshStandardMaterial[];
  baseArmColor: THREE.Color;
  armBaseRoughness: number;
  armBaseMetalness: number;
  attackSwing: number;
  triggerAttack: (kind: AttackAnimKind, duration?: number) => void;
  triggerJumpFlip: () => void;
  triggerHitRecoil: () => void;
  setStunned: (stunned: boolean) => void;
  setFrozen: (frozen: boolean) => void;
  updateVisuals: (loadout: PlayerLoadout, obsHaki: boolean, armHaki: boolean, kitsuneTransformed?: boolean) => void;
  animate: (dt: number, time: number, anim: 'idle' | 'run' | 'jump' | 'dash' | 'attack', moveSpeed: number) => void;
  dispose: () => void;
}

export function createCharacterRig(primaryHex = '#0f172a', accentHex = '#38bdf8'): CharacterRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Soft contact shadow disc grounded under feet
  const shadowGeo = new THREE.CircleGeometry(1.1, 16);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#020617',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.05;
  root.add(contactShadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#f3c6a5', roughness: 0.68 });
  const coatMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.55, metalness: 0.12 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.42, metalness: 0.25 });
  const pantMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5, metalness: 0.2 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.65 });
  const armMat = new THREE.MeshStandardMaterial({ color: '#f3c6a5', roughness: 0.65 });

  // Torso (primary silhouette)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.28, 0.64), coatMat);
  torso.position.y = 1.95;
  torso.castShadow = true;
  body.add(torso);

  // Sash / belt detail
  const belt = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.7), accentMat);
  belt.position.y = 1.42;
  body.add(belt);

  // Adventurer cape / coat tail
  const cape = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.25, 0.14), accentMat);
  cape.position.set(0, 1.72, -0.38);
  cape.rotation.x = 0.16;
  cape.castShadow = true;
  body.add(cape);

  // Head
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.84, 0.82), skinMat);
  head.position.y = 3.02;
  head.castShadow = true;
  body.add(head);

  // Hair cap
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.36, 0.9), hairMat);
  hair.position.set(0, 3.36, -0.04);
  body.add(hair);

  // Eyes facing +Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), eyeMat);
  leftEye.position.set(-0.2, 3.05, 0.42);
  const rightEye = leftEye.clone();
  rightEye.position.x = 0.2;
  body.add(leftEye, rightEye);

  // Mink race ears & fluffy tail
  const minkGroup = new THREE.Group();
  const earMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
  for (const sx of [-0.28, 0.28]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 6), earMat);
    ear.position.set(sx, 3.74, -0.02);
    ear.rotation.z = sx < 0 ? 0.15 : -0.15;
    minkGroup.add(ear);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), earMat);
  tail.position.set(0, 1.48, -0.58);
  tail.scale.set(0.85, 1.1, 1.25);
  minkGroup.add(tail);
  body.add(minkGroup);

  // Observation Haki ring aura around player
  const obsAura = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.055, 6, 24),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.8 }),
  );
  obsAura.rotation.x = Math.PI / 2;
  obsAura.position.y = 1.65;
  obsAura.visible = false;
  root.add(obsAura);

  // Kitsune Transformation 3D form (glowing azure ears, spirit mask, 3 fanned tails & mystic aura)
  const kitsuneFormGroup = new THREE.Group();
  kitsuneFormGroup.visible = false;
  const kitBlueMat = new THREE.MeshStandardMaterial({
    color: '#3b82f6',
    emissive: '#2563eb',
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const kitTipMat = new THREE.MeshStandardMaterial({
    color: '#f0abfc',
    emissive: '#c084fc',
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });
  const kitMaskMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    emissive: '#93c5fd',
    emissiveIntensity: 0.5,
    roughness: 0.35,
  });
  // Glowing fox ears
  for (const sx of [-0.3, 0.3]) {
    const fEar = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 5), kitBlueMat);
    fEar.position.set(sx, 3.85, 0.05);
    fEar.rotation.set(0.18, 0, sx < 0 ? 0.26 : -0.26);
    kitsuneFormGroup.add(fEar);
    const fTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 5), kitTipMat);
    fTip.position.set(sx + (sx < 0 ? -0.06 : 0.06), 4.2, 0.12);
    fTip.rotation.set(0.18, 0, sx < 0 ? 0.26 : -0.26);
    kitsuneFormGroup.add(fTip);
  }
  // Mystic fox muzzle mask facing +Z
  const mask = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 5), kitMaskMat);
  mask.position.set(0, 2.98, 0.56);
  mask.rotation.x = Math.PI / 2;
  kitsuneFormGroup.add(mask);
  // 3 fanned glowing fox tails behind torso
  const kitsuneTailsGroup = new THREE.Group();
  kitsuneTailsGroup.position.set(0, 1.48, -0.42);
  kitsuneFormGroup.add(kitsuneTailsGroup);
  for (let i = -1; i <= 1; i++) {
    const tailPivot = new THREE.Group();
    tailPivot.rotation.set(0.55, i * 0.48, i * 0.28);
    const tBase = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.1, 6), kitBlueMat);
    tBase.position.set(0, 0.9, -0.95);
    tBase.rotation.x = -Math.PI * 0.32;
    const tTip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 6), kitTipMat);
    tTip.position.set(0, 1.42, -1.78);
    tTip.rotation.x = -Math.PI * 0.42;
    tailPivot.add(tBase, tTip);
    kitsuneTailsGroup.add(tailPivot);
  }
  // Ground spiritual fire ring
  const kitAura = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.08, 6, 24),
    new THREE.MeshBasicMaterial({ color: '#60a5fa', transparent: true, opacity: 0.78 }),
  );
  kitAura.rotation.x = Math.PI / 2;
  kitAura.position.y = 0.22;
  kitsuneFormGroup.add(kitAura);
  body.add(kitsuneFormGroup);

  // Spinning Stun Halo above head
  const stunHalo = new THREE.Group();
  stunHalo.position.set(0, 4.15, 0);
  stunHalo.visible = false;
  const stunRingMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.06, 6, 18),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.92 }),
  );
  stunRingMesh.rotation.x = Math.PI / 2;
  stunHalo.add(stunRingMesh);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
    );
    star.position.set(Math.cos(a) * 0.68, 0, Math.sin(a) * 0.68);
    stunHalo.add(star);
  }
  body.add(stunHalo);

  // Translucent ice crystal block encasing character when frozen by Ice / Soul Cane
  const iceBlock = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 3.85, 2.05),
    new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0284c7',
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.56,
      roughness: 0.12,
      metalness: 0.15,
      depthWrite: false,
    }),
  );
  iceBlock.position.set(0, 1.98, 0);
  iceBlock.visible = false;
  root.add(iceBlock);

  const baseCoatColor = new THREE.Color(primaryHex);

  // Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.78, 2.42, 0);
  const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.42), coatMat);
  lUpper.position.y = -0.35;
  const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.38), armMat);
  lHand.position.y = -0.96;
  leftArm.add(lUpper, lHand);

  const leftWeaponGroup = new THREE.Group();
  leftWeaponGroup.position.set(0, -1.0, 0.25);
  leftArm.add(leftWeaponGroup);

  const mouthWeaponGroup = new THREE.Group();
  mouthWeaponGroup.position.set(0, 2.76, 0.5);
  body.add(mouthWeaponGroup);

  leftArm.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = true;
  });
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.78, 2.42, 0);
  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 0.42), coatMat);
  rUpper.position.y = -0.35;
  const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.38), armMat);
  rHand.position.y = -0.96;
  rightArm.add(rUpper, rHand);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -1.0, 0.25);
  rightArm.add(weaponGroup);

  const fruitOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 8),
    new THREE.MeshStandardMaterial({
      color: '#3b82f6',
      emissive: '#3b82f6',
      emissiveIntensity: 1.0,
      roughness: 0.15,
    }),
  );
  fruitOrb.position.set(0, -1.02, 0.36);
  rightArm.add(fruitOrb);

  const swingFlareMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const swingFlareCoreMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const swingFlare = new THREE.Group();
  swingFlare.position.set(0, 1.95, 0.35);
  swingFlare.visible = false;
  const sfOuter = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.18, 6, 24, Math.PI * 1.0), swingFlareMat);
  sfOuter.rotation.x = Math.PI / 2;
  const sfInner = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.065, 5, 22, Math.PI * 0.92), swingFlareCoreMat);
  sfInner.rotation.x = Math.PI / 2;
  swingFlare.add(sfOuter, sfInner);
  body.add(swingFlare);

  rightArm.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = true;
  });
  body.add(rightArm);

  // Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.3, 1.28, 0);
  const lPant = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.46), pantMat);
  lPant.position.y = -0.45;
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.56), bootMat);
  lBoot.position.set(0, -1.08, 0.05);
  leftLeg.add(lPant, lBoot);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.3, 1.28, 0);
  const rPant = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.46), pantMat);
  rPant.position.y = -0.45;
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.56), bootMat);
  rBoot.position.set(0, -1.08, 0.05);
  rightLeg.add(rPant, rBoot);
  body.add(rightLeg);

  // Held weapon meshes rebuilt on loadout switch
  let activeWeaponKey = '';
  let activeSlotForPose = 2;
  let activeEquipId = 'kitsune';
  let attackKind: AttackAnimKind = 'punch_r';
  let attackTime = 0;
  let attackDuration = 0.28;
  let jumpFlipTime = 0;
  let hitRecoil = 0;

  const clearWeapon = () => {
    clearWeaponGroup(weaponGroup);
    clearWeaponGroup(leftWeaponGroup);
    clearWeaponGroup(mouthWeaponGroup);
  };

  const rig: CharacterRig = {
    root,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    minkGroup,
    obsAura,
    weaponGroup,
    fruitOrb,
    armMats: [armMat],
    baseArmColor: new THREE.Color('#f3c6a5'),
    armBaseRoughness: 0.65,
    armBaseMetalness: 0.0,
    attackSwing: 0,

    triggerAttack(kind, duration = 0.34) {
      attackKind = kind;
      attackDuration = Math.max(0.18, duration);
      attackTime = attackDuration;
      rig.attackSwing = 1.0;
    },

    triggerJumpFlip() {
      jumpFlipTime = 0.36;
    },

    triggerHitRecoil() {
      hitRecoil = 0.24;
    },

    setStunned(stunned) {
      stunHalo.visible = stunned;
    },

    setFrozen(frozen) {
      iceBlock.visible = frozen;
    },

    updateVisuals(loadout, obsHaki, armHaki, kitsuneTransformed = false) {
      minkGroup.visible = loadout.race === 'mink' && !kitsuneTransformed;
      obsAura.visible = obsHaki;
      kitsuneFormGroup.visible = kitsuneTransformed;
      body.scale.setScalar(kitsuneTransformed ? 1.24 : 1.0);
      if (kitsuneTransformed) {
        coatMat.color.set('#1e3a8a');
      } else {
        coatMat.color.copy(baseCoatColor);
      }

      if (armHaki) {
        armMat.color.set('#0f172a');
        armMat.roughness = 0.22;
        armMat.metalness = 0.85;
        armMat.emissive.set('#1e1b4b');
        armMat.emissiveIntensity = 0.35;
      } else {
        armMat.color.copy(rig.baseArmColor);
        armMat.roughness = rig.armBaseRoughness;
        armMat.metalness = rig.armBaseMetalness;
        armMat.emissive.set('#000000');
        armMat.emissiveIntensity = 0;
      }

      const fruit = getFruit(loadout.fruit);
      const style = getStyle(loadout.style);
      const sword = getSword(loadout.sword);
      const gun = getGun(loadout.gun);

      // Update accent trim based on active fruit
      const activeColor = loadout.activeSlot === 1 ? style.color : loadout.activeSlot === 3 ? sword.color : loadout.activeSlot === 4 ? gun.color : fruit.color;
      accentMat.color.set(activeColor);
      swingFlareMat.color.set(activeColor);

      // Fruit orb visibility
      if (loadout.activeSlot === 2) {
        fruitOrb.visible = true;
        const fm = fruitOrb.material as THREE.MeshStandardMaterial;
        fm.color.set(fruit.color);
        fm.emissive.set(fruit.color);
      } else if (loadout.activeSlot === 1) {
        fruitOrb.visible = true;
        const fm = fruitOrb.material as THREE.MeshStandardMaterial;
        fm.color.set(style.color);
        fm.emissive.set(style.color);
      } else {
        fruitOrb.visible = false;
      }

      activeSlotForPose = loadout.activeSlot;
      activeEquipId =
        loadout.activeSlot === 1
          ? loadout.style
          : loadout.activeSlot === 3
          ? loadout.sword
          : loadout.activeSlot === 4
          ? loadout.gun
          : loadout.fruit;
      const key = `${loadout.activeSlot}:${loadout.sword}:${loadout.gun}:${armHaki}`;
      if (key === activeWeaponKey) return;
      activeWeaponKey = key;
      clearWeapon();

      if (loadout.activeSlot === 3) {
        buildSwordVisuals(loadout.sword, armHaki, weaponGroup, leftWeaponGroup, mouthWeaponGroup);
      } else if (loadout.activeSlot === 4) {
        buildGunVisuals(loadout.gun, armHaki, weaponGroup);
      }
    },

    animate(dt, time, anim, moveSpeed) {
      if (rig.attackSwing > 0) {
        rig.attackSwing = Math.max(0, rig.attackSwing - dt * 5.2);
      }
      if (attackTime > 0) {
        attackTime = Math.max(0, attackTime - dt);
      }
      if (jumpFlipTime > 0) {
        jumpFlipTime = Math.max(0, jumpFlipTime - dt);
      }
      if (hitRecoil > 0) {
        hitRecoil = Math.max(0, hitRecoil - dt);
      }

      if (obsAura.visible) {
        obsAura.rotation.z += dt * 1.8;
        const s = 1 + Math.sin(time * 5) * 0.08;
        obsAura.scale.set(s, s, 1);
      }
      if (kitsuneFormGroup.visible) {
        kitsuneTailsGroup.rotation.y = Math.sin(time * 5.6) * 0.28;
        kitAura.rotation.z -= dt * 3.2;
      }
      if (stunHalo.visible) {
        stunHalo.rotation.y += dt * 6.5;
      }

      // Dynamic Blox Fruits cape flutter reacting to movement speed & dash
      if (anim === 'dash') {
        cape.rotation.x = 0.92 + Math.sin(time * 28) * 0.14;
      } else if (anim === 'run' && moveSpeed > 0.3) {
        cape.rotation.x = 0.56 + Math.sin(time * 16) * 0.16;
      } else if (anim === 'jump') {
        cape.rotation.x = 0.45 + Math.sin(time * 11) * 0.12;
      } else {
        cape.rotation.x = 0.16 + Math.sin(time * 3.2) * 0.06;
      }

      // Base locomotion pose
      body.rotation.y = 0;
      body.rotation.z = 0;
      leftArm.rotation.z = 0;
      rightArm.rotation.z = 0;

      if (anim === 'run' && moveSpeed > 0.3) {
        const freq = 10.5;
        const swing = Math.sin(time * freq) * 0.78;
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.9;
        rightArm.rotation.x = swing * 0.9;
        body.position.y = Math.abs(Math.sin(time * freq * 2)) * 0.16;
        body.rotation.x = 0.22;
      } else if (anim === 'jump') {
        if (jumpFlipTime > 0) {
          const fp = 1 - jumpFlipTime / 0.36;
          body.rotation.x = fp * Math.PI * 2;
          leftLeg.rotation.x = 0.9;
          rightLeg.rotation.x = 0.9;
          leftArm.rotation.x = -0.7;
          rightArm.rotation.x = -0.7;
          body.position.y = 0.25;
        } else {
          leftLeg.rotation.x = 0.42;
          rightLeg.rotation.x = -0.35;
          leftArm.rotation.x = -0.5;
          rightArm.rotation.x = -0.5;
          body.rotation.x = 0.12;
          body.position.y = 0;
        }
      } else if (anim === 'dash') {
        leftLeg.rotation.x = 0.72;
        rightLeg.rotation.x = -0.55;
        leftArm.rotation.x = 0.95;
        rightArm.rotation.x = 0.95;
        body.rotation.x = 0.48;
        body.position.y = 0.12;
      } else {
        const bob = Math.sin(time * 2.8) * 0.045;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        leftArm.rotation.x = bob;
        rightArm.rotation.x = -bob;
        body.position.y = bob * 0.65;
        body.rotation.x = 0;
      }

      // Authentic Blox Fruits weapon/style idle & carry stances
      if (attackTime <= 0 && anim !== 'dash' && jumpFlipTime <= 0) {
        if (activeSlotForPose === 3) {
          if (activeEquipId === 'cursed_dual_katana' || activeEquipId === 'true_triple_katana') {
            rightArm.rotation.x = -0.62;
            rightArm.rotation.z = -0.32;
            leftArm.rotation.x = -0.62;
            leftArm.rotation.z = 0.32;
            if (anim === 'idle') body.rotation.y = -0.18;
          } else {
            rightArm.rotation.x = Math.min(rightArm.rotation.x, -0.58);
            rightArm.rotation.z = -0.22;
          }
        } else if (activeSlotForPose === 4) {
          if (activeEquipId === 'skull_guitar') {
            rightArm.rotation.x = -1.15;
            rightArm.rotation.z = -0.28;
            leftArm.rotation.x = -1.05;
            leftArm.rotation.z = 0.36;
          } else if (activeEquipId === 'venom_bow') {
            rightArm.rotation.x = -1.42;
            leftArm.rotation.x = -1.32;
            leftArm.rotation.z = 0.25;
            if (anim === 'idle') body.rotation.y = -0.28;
          } else {
            rightArm.rotation.x = -1.28;
          }
        } else if (activeSlotForPose === 1 && anim === 'idle') {
          // Boxer/martial arts ready guard for fighting styles
          rightArm.rotation.x = -1.05 + Math.sin(time * 3.4) * 0.08;
          leftArm.rotation.x = -1.18 - Math.sin(time * 3.4) * 0.08;
          rightArm.rotation.z = -0.2;
          leftArm.rotation.z = 0.2;
          body.rotation.y = -0.22;
        } else if (activeSlotForPose === 2 && anim === 'idle') {
          // Fruit palm slightly raised glowing with energy
          rightArm.rotation.x = -0.72 + Math.sin(time * 3.2) * 0.06;
          fruitOrb.scale.setScalar(1 + Math.sin(time * 6) * 0.14);
        }
      }

      // Expressive layered Blox Fruits attack animations with snappy ease curves & luminous twin-edge swing trail
      if (attackTime > 0) {
        const p = 1 - attackTime / attackDuration; // 0 -> 1
        // Snappy wind-up + explosive strike + smooth settle
        const snap = p < 0.2 ? -(p / 0.2) * 0.22 : 1 - Math.pow(1 - (p - 0.2) / 0.8, 3);
        const env = Math.sin(p * Math.PI); // smooth peak in middle
        const slashTrail =
          attackKind === 'slash_r' ||
          attackKind === 'slash_l' ||
          attackKind === 'slash_h' ||
          attackKind === 'slash_x' ||
          attackKind === 'slash_spin' ||
          attackKind === 'claw_cross' ||
          attackKind === 'vortex_spin' ||
          attackKind === 'punch_r' ||
          attackKind === 'punch_l' ||
          attackKind === 'uppercut';
        swingFlare.visible = slashTrail && env > 0.1;
        if (swingFlare.visible) {
          swingFlareMat.opacity = Math.min(0.95, env * 1.15);
          swingFlareCoreMat.opacity = Math.min(0.98, env * 1.25);
          swingFlare.scale.setScalar(0.84 + env * 0.52);
          swingFlare.rotation.y =
            attackKind === 'slash_l'
              ? 1.4 - snap * 2.8
              : attackKind === 'slash_spin' || attackKind === 'vortex_spin'
              ? p * Math.PI * 3
              : -1.4 + snap * 2.8;
          swingFlare.rotation.z =
            attackKind === 'uppercut'
              ? Math.PI * 0.45
              : attackKind === 'slash_x' || attackKind === 'claw_cross'
              ? 0.55
              : attackKind === 'slash_l'
              ? -0.35
              : 0.25;
        }

        switch (attackKind) {
          case 'punch_r':
            rightArm.rotation.x = -2.05 * snap - 0.25;
            leftArm.rotation.x = 0.78 * env;
            body.rotation.y = -0.78 * snap;
            body.rotation.x += 0.34 * env;
            leftLeg.rotation.x = 0.32 * env;
            rightLeg.rotation.x = -0.36 * env;
            break;
          case 'punch_l':
            leftArm.rotation.x = -2.05 * snap - 0.25;
            rightArm.rotation.x = 0.78 * env;
            body.rotation.y = 0.78 * snap;
            body.rotation.x += 0.34 * env;
            rightLeg.rotation.x = 0.32 * env;
            leftLeg.rotation.x = -0.36 * env;
            break;
          case 'uppercut':
            rightArm.rotation.x = -0.3 - snap * 2.65;
            leftArm.rotation.x = 0.65 * env;
            body.rotation.y = -0.62 + snap * 1.25;
            body.rotation.x -= 0.28 * env;
            body.position.y += env * 0.92;
            leftLeg.rotation.x = 0.58 * env;
            rightLeg.rotation.x = -0.4 * env;
            break;
          case 'kick_sweep':
            rightLeg.rotation.x = -2.15 * Math.max(0, snap);
            leftLeg.rotation.x = 0.52 * env;
            body.rotation.x = -0.42 * env;
            body.rotation.y = -0.95 + snap * 1.9;
            rightArm.rotation.x = 0.62 * env;
            leftArm.rotation.x = -0.82 * env;
            body.position.y += env * 0.45;
            break;
          case 'claw_cross':
            rightArm.rotation.x = -1.62;
            leftArm.rotation.x = -1.62;
            rightArm.rotation.z = -1.45 + snap * 2.45;
            leftArm.rotation.z = 1.45 - snap * 2.45;
            body.rotation.x += 0.38 * env;
            body.position.y += env * 0.32;
            break;
          case 'barrage': {
            const flurry = Math.sin(p * Math.PI * 14);
            rightArm.rotation.x = -1.6 + flurry * 0.68;
            leftArm.rotation.x = -1.6 - flurry * 0.68;
            body.rotation.y = flurry * 0.36;
            body.rotation.x += 0.28;
            break;
          }
          case 'slash_h':
          case 'slash_r':
            rightArm.rotation.x = -1.48;
            rightArm.rotation.z = -1.55 + snap * 3.1;
            leftArm.rotation.x = -0.85;
            leftArm.rotation.z = 0.65 - snap * 1.3;
            body.rotation.y = -1.08 + snap * 2.15;
            body.rotation.x += 0.26 * env;
            leftLeg.rotation.x = 0.3 * env;
            rightLeg.rotation.x = -0.3 * env;
            break;
          case 'slash_l':
            rightArm.rotation.x = -1.35;
            rightArm.rotation.z = 1.55 - snap * 3.1;
            leftArm.rotation.x = -1.48;
            leftArm.rotation.z = -1.4 + snap * 2.8;
            body.rotation.y = 1.08 - snap * 2.15;
            body.rotation.x += 0.26 * env;
            rightLeg.rotation.x = 0.3 * env;
            leftLeg.rotation.x = -0.3 * env;
            break;
          case 'slash_x':
            rightArm.rotation.x = -1.58;
            leftArm.rotation.x = -1.58;
            rightArm.rotation.z = -1.6 + snap * 3.2;
            leftArm.rotation.z = 1.6 - snap * 3.2;
            body.rotation.x += 0.44 * env;
            body.position.y += env * 0.52;
            break;
          case 'slash_spin':
            body.rotation.y = snap * Math.PI * 2;
            rightArm.rotation.x = -1.5;
            rightArm.rotation.z = -1.18;
            leftArm.rotation.x = -1.5;
            leftArm.rotation.z = 1.18;
            body.position.y += env * 0.72;
            break;
          case 'thrust_lunge':
            rightArm.rotation.x = -1.62;
            rightArm.rotation.z = 0;
            leftArm.rotation.x = 0.85 * env;
            body.rotation.x = 0.56 * env;
            body.rotation.y = -0.62 * env;
            leftLeg.rotation.x = 0.68 * env;
            rightLeg.rotation.x = -0.58 * env;
            body.position.y += env * 0.22;
            break;
          case 'gun_recoil':
            rightArm.rotation.x = -1.55 + Math.sin(Math.min(1, p * 2.5) * Math.PI) * 0.55;
            leftArm.rotation.x = -1.25;
            body.rotation.x -= env * 0.22;
            break;
          case 'guitar_strum':
            rightArm.rotation.x = -1.3 + env * 0.3;
            rightArm.rotation.z = -0.25;
            leftArm.rotation.x = -1.15 - Math.sin(p * Math.PI * 2) * 0.55;
            leftArm.rotation.z = 0.45 + p * 0.55;
            body.rotation.y = -0.28 + Math.sin(p * Math.PI * 2) * 0.22;
            body.rotation.x -= 0.14 * env;
            break;
          case 'guitar_shock':
            if (p < 0.45) {
              const t = p / 0.45;
              rightArm.rotation.x = -2.4 * t;
              leftArm.rotation.x = -1.8 * t;
              body.position.y += t * 0.7;
            } else {
              const t = (p - 0.45) / 0.55;
              rightArm.rotation.x = -2.4 + t * 1.9;
              leftArm.rotation.x = -1.8 + t * 1.2;
              body.rotation.x += Math.sin(t * Math.PI) * 0.45;
            }
            break;
          case 'bow_draw':
            rightArm.rotation.x = -1.48;
            leftArm.rotation.x = -1.52 + (p < 0.55 ? 0 : (p - 0.55) * 0.7);
            leftArm.rotation.z = p < 0.55 ? 0.32 * (p / 0.55) : 0.32 - ((p - 0.55) / 0.45) * 0.5;
            body.rotation.y = -0.38 * (p < 0.55 ? p / 0.55 : 1 - (p - 0.55) / 0.45);
            break;
          case 'slingshot_snap':
            rightArm.rotation.x = -1.46;
            leftArm.rotation.x = -1.42 + (p > 0.5 ? (p - 0.5) * 0.9 : 0);
            body.rotation.x = p < 0.5 ? -0.18 * (p * 2) : 0.2 * ((p - 0.5) * 2);
            break;
          case 'cast_beam':
            rightArm.rotation.x = -1.68;
            leftArm.rotation.x = -1.68;
            rightArm.rotation.z = -0.14;
            leftArm.rotation.z = 0.14;
            body.rotation.x += 0.32 * env;
            break;
          case 'cast_slam':
            if (p < 0.42) {
              const t = p / 0.42;
              rightArm.rotation.x = -2.9 * t;
              leftArm.rotation.x = -2.9 * t;
              body.position.y += t * 0.85;
              body.rotation.x -= t * 0.22;
            } else {
              const t = (p - 0.42) / 0.58;
              rightArm.rotation.x = -2.9 + t * 2.35;
              leftArm.rotation.x = -2.9 + t * 2.35;
              body.rotation.x += Math.sin(t * Math.PI) * 0.55;
            }
            break;
          case 'cast_sky':
            rightArm.rotation.x = -2.85 * env;
            leftArm.rotation.x = -2.2 * env;
            body.rotation.x -= 0.2 * env;
            body.position.y += env * 0.35;
            break;
          case 'vortex_spin':
            body.rotation.y = p * Math.PI * 3.5;
            rightArm.rotation.x = -1.55;
            leftArm.rotation.x = -1.55;
            rightArm.rotation.z = -0.85;
            leftArm.rotation.z = 0.85;
            body.position.y += env * 0.35;
            break;
          case 'lunge':
            body.rotation.x = 0.62 * env;
            rightArm.rotation.x = -1.8 * env;
            leftArm.rotation.x = 0.88 * env;
            leftLeg.rotation.x = 0.62 * env;
            rightLeg.rotation.x = -0.58 * env;
            break;
          case 'glide':
            body.rotation.x = 0.78;
            rightArm.rotation.x = 0.7;
            leftArm.rotation.x = 0.7;
            leftLeg.rotation.x = 0.42;
            rightLeg.rotation.x = 0.42;
            break;
        }
      } else {
        swingFlare.visible = false;
      }

      // Keep guns aimed forward while allowing subtle upward muzzle kick during recoil
      if (activeSlotForPose === 4) {
        weaponGroup.rotation.x = -rightArm.rotation.x * (attackTime > 0 && attackKind === 'gun_recoil' ? 0.84 : 1);
      } else {
        weaponGroup.rotation.x = 0;
      }

      // Hit recoil tilt feedback
      if (hitRecoil > 0) {
        const r = hitRecoil / 0.24;
        body.rotation.x -= r * 0.35;
        body.rotation.z += Math.sin(time * 40) * r * 0.18;
      }
    },

    dispose() {
      clearWeapon();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };

  return rig;
}

export function createNpcRig(role: 'enemy' | 'boss' | 'guide' | 'dummy', color: string, accent: string, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: role === 'boss' ? 0.35 : 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.45, metalness: 0.25 });

  if (role === 'dummy') {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.0, 8), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 }));
    post.position.y = 1.5;
    g.add(post);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.55, 10), baseMat);
    body.position.y = 1.95;
    body.castShadow = true;
    g.add(body);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.28), accentMat);
    bar.position.y = 2.15;
    g.add(bar);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), accentMat);
    head.position.y = 3.15;
    g.add(head);
  } else {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.35, 0.68), baseMat);
    torso.position.y = 1.95;
    torso.castShadow = true;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.8), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 }));
    head.position.y = 3.02;
    head.castShadow = true;
    g.add(head);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.16), accentMat);
    cape.position.set(0, 1.75, -0.4);
    g.add(cape);
    for (const sx of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.25, 0.42), accentMat);
      leg.position.set(sx, 0.62, 0);
      g.add(leg);
    }
    if (role === 'boss') {
      const crown = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.72, 5),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 0.55, metalness: 0.8, roughness: 0.2 }),
      );
      crown.position.y = 3.75;
      g.add(crown);
    }
  }

  g.scale.setScalar(scale);
  return g;
}
