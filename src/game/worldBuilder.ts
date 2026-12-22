import * as THREE from 'three';
import { ISLANDS, getGroundHeightAt, type IslandDef } from './catalog';

export interface ObbCollider {
  kind: 'obb';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
  minY: number;
  maxY: number;
}

export interface CylCollider {
  kind: 'cyl';
  x: number;
  z: number;
  radius: number;
  topRadius?: number;
  minY: number;
  maxY: number;
}

export type WorldCollider = ObbCollider | CylCollider;

export function addObbCollider(
  list: WorldCollider[],
  x: number,
  z: number,
  width: number,
  depth: number,
  rotY: number,
  minY: number,
  maxY: number,
) {
  list.push({
    kind: 'obb',
    x,
    z,
    halfW: width * 0.5,
    halfD: depth * 0.5,
    cos: Math.cos(rotY),
    sin: Math.sin(rotY),
    minY,
    maxY,
  });
}

export function addCylCollider(
  list: WorldCollider[],
  x: number,
  z: number,
  radius: number,
  minY: number,
  maxY: number,
  topRadius?: number,
) {
  list.push({ kind: 'cyl', x, z, radius, minY, maxY, topRadius });
}

export function getSupportFloorY(
  colliders: WorldCollider[],
  x: number,
  z: number,
  playerY: number,
  radius: number,
  baseFloorY: number,
): number {
  let bestY = baseFloorY;
  const footMargin = 1.05;
  const edgeGrace = radius * 0.65;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.maxY <= bestY || c.maxY > playerY + footMargin) continue;
    if (c.kind === 'cyl') {
      const topR = c.topRadius !== undefined ? c.topRadius : c.radius;
      const dx = x - c.x;
      const dz = z - c.z;
      if (dx * dx + dz * dz <= (topR + edgeGrace) * (topR + edgeGrace)) {
        bestY = c.maxY;
      }
    } else {
      const dx = x - c.x;
      const dz = z - c.z;
      // Rotate world delta into box local frame (-rotY)
      const lx = dx * c.cos - dz * c.sin;
      const lz = dx * c.sin + dz * c.cos;
      if (Math.abs(lx) <= c.halfW + edgeGrace && Math.abs(lz) <= c.halfD + edgeGrace) {
        bestY = c.maxY;
      }
    }
  }
  return bestY;
}

export function resolveHorizontalCollisions(
  colliders: WorldCollider[],
  pos: THREE.Vector3,
  radius: number,
  playerHeight = 3.2,
) {
  const stepAllow = 0.5;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      // Vertical overlap check (skip when standing on top of or safely beneath collider)
      if (pos.y >= c.maxY - stepAllow || pos.y + playerHeight <= c.minY + 0.05) continue;

      if (c.kind === 'cyl') {
        let effR = c.radius;
        if (c.topRadius !== undefined && c.maxY > c.minY) {
          const t = THREE.MathUtils.clamp((pos.y - c.minY) / (c.maxY - c.minY), 0, 1);
          effR = c.radius + (c.topRadius - c.radius) * t;
        }
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const minDist = effR + radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          if (dSq > 1e-6) {
            const d = Math.sqrt(dSq);
            const push = (minDist - d) / d;
            pos.x += dx * push;
            pos.z += dz * push;
          } else {
            pos.x += minDist;
          }
        }
      } else {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        // Three.js rotation.y maps local (x, z) to world (x*cos + z*sin, -x*sin + z*cos)
        // So inverse transform world delta -> local (lx, lz):
        const lx = dx * c.cos - dz * c.sin;
        const lz = dx * c.sin + dz * c.cos;
        const limX = c.halfW + radius;
        const limZ = c.halfD + radius;
        if (Math.abs(lx) < limX && Math.abs(lz) < limZ) {
          const penX = limX - Math.abs(lx);
          const penZ = limZ - Math.abs(lz);
          let nlx = lx;
          let nlz = lz;
          if (penX < penZ) {
            nlx = lx >= 0 ? limX : -limX;
          } else {
            nlz = lz >= 0 ? limZ : -limZ;
          }
          pos.x = c.x + (nlx * c.cos + nlz * c.sin);
          pos.z = c.z + (-nlx * c.sin + nlz * c.cos);
        }
      }
    }
  }
}

export interface WorldRefs {
  group: THREE.Group;
  ocean: THREE.Mesh;
  oceanGeo: THREE.PlaneGeometry;
  beaconMeshes: THREE.Mesh[];
  colliders: WorldCollider[];
  dispose: () => void;
}

function makeNoiseTexture(baseHex: string, speckHex: string, size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = speckHex;
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 4;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWaterTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d88a8';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
  ctx.lineWidth = 3;
  for (let y = 0; y < size; y += 24) {
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wave = Math.sin((x / size) * Math.PI * 4 + y * 0.15) * 5;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyDome(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#1d4ed8');
  grad.addColorStop(0.38, '#38bdf8');
  grad.addColorStop(0.62, '#bae6fd');
  grad.addColorStop(0.75, '#e0f2fe');
  grad.addColorStop(1.0, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.SphereGeometry(520, 24, 16);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false });
  return new THREE.Mesh(geo, mat);
}

function buildIslandTerrain(isl: IslandDef, textures: THREE.Texture[]): THREE.Group {
  const g = new THREE.Group();
  const segs = 32;
  const geo = new THREE.CircleGeometry(isl.radius, segs);
  geo.rotateX(-Math.PI / 2);

  // Subdivide via concentric rings for clean sloped terrain
  const ringGeo = new THREE.PlaneGeometry(isl.radius * 2, isl.radius * 2, 22, 22);
  ringGeo.rotateX(-Math.PI / 2);
  const pos = ringGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cBeach = new THREE.Color(isl.beachColor);
  const cGround = new THREE.Color(isl.groundColor);
  const cRock = new THREE.Color(isl.rockColor);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const dist = Math.hypot(lx, lz);
    const worldX = isl.center.x + lx;
    const worldZ = isl.center.z + lz;
    let y = -1.6;
    if (dist < isl.radius) {
      y = getGroundHeightAt(worldX, worldZ);
    } else {
      y = -2.2 - (dist - isl.radius) * 0.1;
    }
    pos.setY(i, y);

    const t = dist / isl.radius;
    if (t > 0.8) {
      tmpColor.copy(cBeach);
    } else if (t > 0.7) {
      tmpColor.copy(cBeach).lerp(cGround, (0.8 - t) / 0.1);
    } else if (t < 0.2 && isl.theme === 'volcano') {
      tmpColor.copy(cRock);
    } else {
      tmpColor.copy(cGround);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  ringGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  ringGeo.computeVertexNormals();

  const terrainTex = makeNoiseTexture('#ffffff', isl.rockColor, 128);
  textures.push(terrainTex);

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainTex,
    roughness: isl.theme === 'ice' ? 0.35 : 0.88,
    metalness: isl.theme === 'ice' ? 0.1 : 0.02,
  });

  const mesh = new THREE.Mesh(ringGeo, terrainMat);
  mesh.position.set(isl.center.x, 0, isl.center.z);
  mesh.receiveShadow = true;
  g.add(mesh);

  // Dispose unused CircleGeometry
  geo.dispose();

  // Underwater/coastal rocky skirt ring for depth
  const skirtGeo = new THREE.CylinderGeometry(isl.radius * 0.94, isl.radius * 1.12, 6, 20);
  const skirtMat = new THREE.MeshStandardMaterial({ color: isl.rockColor, roughness: 0.95 });
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.set(isl.center.x, -3.1, isl.center.z);
  g.add(skirt);

  // Decorative foam ring around shoreline
  const foamGeo = new THREE.RingGeometry(isl.radius * 0.93, isl.radius * 1.02, 32);
  foamGeo.rotateX(-Math.PI / 2);
  const foamMat = new THREE.MeshBasicMaterial({
    color: isl.theme === 'ice' ? '#e0f2fe' : '#f0f9ff',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const foam = new THREE.Mesh(foamGeo, foamMat);
  foam.position.set(isl.center.x, 0.08, isl.center.z);
  g.add(foam);

  return g;
}

function addHarborProps(g: THREE.Group, isl: IslandDef, beaconMeshes: THREE.Mesh[], colliders: WorldCollider[]) {
  const cx = isl.center.x;
  const cz = isl.center.z;
  const baseH = isl.plateauHeight;

  // Central stone plaza ring
  const plazaGeo = new THREE.CylinderGeometry(16, 17.5, 0.35, 24);
  const plazaMat = new THREE.MeshStandardMaterial({ color: '#d8cfb8', roughness: 0.8 });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.position.set(cx, baseH - 0.1, cz);
  plaza.receiveShadow = true;
  g.add(plaza);

  // Central fountain
  const fBase = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.8, 0.9, 12),
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.72 }),
  );
  fBase.position.set(cx, baseH + 0.45, cz);
  fBase.castShadow = true;
  fBase.receiveShadow = true;
  g.add(fBase);
  addCylCollider(colliders, cx, cz, 4.75, baseH, baseH + 0.9);

  const fWater = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 0.96, 12),
    new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.18, metalness: 0.15 }),
  );
  fWater.position.set(cx, baseH + 0.46, cz);
  g.add(fWater);

  const fSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 1.0, 3.6, 8),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.65 }),
  );
  fSpire.position.set(cx, baseH + 1.8, cz);
  fSpire.castShadow = true;
  g.add(fSpire);
  addCylCollider(colliders, cx, cz, 1.05, baseH + 0.9, baseH + 3.6, 0.55);

  const fCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.85, 0),
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 0.8,
      roughness: 0.12,
      metalness: 0.2,
    }),
  );
  fCrystal.position.set(cx, baseH + 4.2, cz);
  beaconMeshes.push(fCrystal);
  g.add(fCrystal);

  // Wooden pier stretching south toward sea
  const pierMat = new THREE.MeshStandardMaterial({ color: '#855834', roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.45, 22), pierMat);
  deck.position.set(cx, 1.3, cz + 56);
  deck.receiveShadow = true;
  g.add(deck);
  addObbCollider(colliders, cx, cz + 56, 7.5, 22, 0, 1.05, 1.53);

  for (let i = 0; i < 4; i++) {
    const z = cz + 48 + i * 5.8;
    for (const sx of [-3.3, 3.3]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 3.8, 6), pierMat);
      post.position.set(cx + sx, 0.8, z);
      g.add(post);
      addCylCollider(colliders, cx + sx, z, 0.36, -1, 2.7);
    }
  }

  // Harbor Lighthouse on east ridge
  const lx = cx + 28;
  const lz = cz + 18;
  const ly = getGroundHeightAt(lx, lz);
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.6, 17, 10),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 }),
  );
  lhTower.position.set(lx, ly + 8.5, lz);
  lhTower.castShadow = true;
  g.add(lhTower);
  addCylCollider(colliders, lx, lz, 3.6, ly, ly + 22.0, 2.2);

  const lhBand = new THREE.Mesh(
    new THREE.CylinderGeometry(2.58, 3.05, 4.2, 10),
    new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 }),
  );
  lhBand.position.set(lx, ly + 9.5, lz);
  g.add(lhBand);

  const lhLantern = new THREE.Mesh(
    new THREE.CylinderGeometry(1.8, 1.8, 2.4, 8),
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );
  lhLantern.position.set(lx, ly + 17.8, lz);
  g.add(lhLantern);

  const lhRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.8, 3.2, 10),
    new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55 }),
  );
  lhRoof.position.set(lx, ly + 20.6, lz);
  g.add(lhRoof);

  // Palm / Coastal trees via InstancedMesh
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 5.2, 6);
  const crownGeo = new THREE.DodecahedronGeometry(2.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#7c5338', roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#2f855a', roughness: 0.78 });

  const treeCoords: [number, number][] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.15;
    const r = 27 + (i % 3) * 7;
    const tx = cx + Math.cos(a) * r;
    const tz = cz + Math.sin(a) * r;
    if (tz > cz + 38 && Math.abs(tx - cx) < 10) continue; // keep pier clear
    treeCoords.push([tx, tz]);
  }
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, treeCoords.length);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  treeCoords.forEach(([tx, tz], idx) => {
    const ty = getGroundHeightAt(tx, tz);
    const sc = 0.85 + (idx % 4) * 0.12;
    dummy.position.set(tx, ty + 2.5 * sc, tz);
    dummy.rotation.set(0, idx * 0.9, (idx % 2 === 0 ? 1 : -1) * 0.08);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);
    addCylCollider(colliders, tx, tz, 0.56 * sc, ty, ty + 5.2 * sc, 0.34 * sc);

    dummy.position.set(tx, ty + 5.6 * sc, tz);
    dummy.scale.set(sc * 1.1, sc * 0.75, sc * 1.1);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx, dummy.matrix);
    cTmp.setHSL(0.35 + (idx % 3) * 0.02, 0.48, 0.36 + (idx % 2) * 0.05);
    crowns.setColorAt(idx, cTmp);
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  trunks.castShadow = true;
  crowns.castShadow = true;
  g.add(trunks, crowns);

  // Two stylized merchant houses
  const housePositions: [number, number, number][] = [
    [cx - 26, cz + 14, 0.5],
    [cx - 10, cz - 28, -0.25],
    [cx + 22, cz - 22, 2.2],
  ];
  housePositions.forEach(([hx, hz, rot]) => {
    const hy = getGroundHeightAt(hx, hz);
    const house = new THREE.Group();
    house.position.set(hx, hy, hz);
    house.rotation.y = rot;
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 4.6, 5.8),
      new THREE.MeshStandardMaterial({ color: '#f1e7d4', roughness: 0.82 }),
    );
    wall.position.y = 2.3;
    wall.castShadow = true;
    wall.receiveShadow = true;
    house.add(wall);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.6, 3.2, 4),
      new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.65 }),
    );
    roof.position.y = 6.1;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    house.add(roof);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.5, 0.3),
      new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 }),
    );
    door.position.set(0, 1.25, 2.95);
    house.add(door);
    g.add(house);
    addObbCollider(colliders, hx, hz, 7.2, 5.8, rot, hy, hy + 4.75);
  });
}

function addIceProps(g: THREE.Group, isl: IslandDef, beaconMeshes: THREE.Mesh[], colliders: WorldCollider[]) {
  const cx = isl.center.x;
  const cz = isl.center.z;
  const spireGeo = new THREE.ConeGeometry(3.2, 16, 6);
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#0c4a6e',
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const count = 14;
  const spires = new THREE.InstancedMesh(spireGeo, iceMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const r = 18 + (i % 3) * 8;
    const sx = cx + Math.cos(a) * r;
    const sz = cz + Math.sin(a) * r;
    const sy = getGroundHeightAt(sx, sz);
    const hScale = 0.65 + (i % 4) * 0.32;
    dummy.position.set(sx, sy + 6.5 * hScale, sz);
    dummy.rotation.set((i % 2 - 0.5) * 0.18, a, (i % 3 - 1) * 0.16);
    dummy.scale.set(0.8 + (i % 2) * 0.4, hScale, 0.8 + (i % 2) * 0.4);
    dummy.updateMatrix();
    spires.setMatrixAt(i, dummy.matrix);
    const baseR = 2.6 * (0.8 + (i % 2) * 0.4);
    addCylCollider(colliders, sx, sz, baseR, sy, sy + 14.5 * hScale, 0.4);
  }
  spires.computeBoundingSphere();
  g.add(spires);

  // Floating glacial beacon crystal
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.4, 0),
    new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#38bdf8',
      emissiveIntensity: 1.0,
      roughness: 0.1,
      metalness: 0.3,
    }),
  );
  crystal.position.set(cx, isl.plateauHeight + 13, cz);
  beaconMeshes.push(crystal);
  g.add(crystal);
}

function addVolcanoProps(g: THREE.Group, isl: IslandDef, beaconMeshes: THREE.Mesh[], colliders: WorldCollider[]) {
  const cx = isl.center.x;
  const cz = isl.center.z;
  const y = isl.plateauHeight;

  // Caldera peak cone at rear
  const peak = new THREE.Mesh(
    new THREE.CylinderGeometry(7.5, 19, 20, 12),
    new THREE.MeshStandardMaterial({ color: '#292226', roughness: 0.94 }),
  );
  peak.position.set(cx, y + 8, cz - 14);
  peak.castShadow = true;
  g.add(peak);
  addCylCollider(colliders, cx, cz - 14, 18.6, y - 1, y + 18.0, 7.5);

  const lava = new THREE.Mesh(
    new THREE.CylinderGeometry(7.1, 7.1, 0.6, 12),
    new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#ea580c',
      emissiveIntensity: 1.6,
      roughness: 0.3,
    }),
  );
  lava.position.set(cx, y + 17.8, cz - 14);
  beaconMeshes.push(lava);
  g.add(lava);

  // Basalt pillars
  const pillarGeo = new THREE.CylinderGeometry(1.6, 2.2, 9, 6);
  const basaltMat = new THREE.MeshStandardMaterial({ color: '#3b3337', roughness: 0.9 });
  const pillars = new THREE.InstancedMesh(pillarGeo, basaltMat, 12);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 20 + (i % 3) * 6;
    const px = cx + Math.cos(a) * r;
    const pz = cz + Math.sin(a) * r;
    const py = getGroundHeightAt(px, pz);
    const sc = 0.7 + (i % 3) * 0.35;
    dummy.position.set(px, py + 4 * sc, pz);
    dummy.scale.set(1, sc, 1);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    pillars.setMatrixAt(i, dummy.matrix);
    addCylCollider(colliders, px, pz, 2.15, py, py + 8.5 * sc, 1.6);
  }
  pillars.computeBoundingSphere();
  g.add(pillars);
}

function addKitsuneProps(g: THREE.Group, isl: IslandDef, beaconMeshes: THREE.Mesh[], colliders: WorldCollider[]) {
  const cx = isl.center.x;
  const cz = isl.center.z;
  const y = isl.plateauHeight;

  // Crimson Torii gate at entrance
  const toriiMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.55 });
  const torii = new THREE.Group();
  const toriiY = getGroundHeightAt(cx, cz + 22);
  torii.position.set(cx, toriiY, cz + 22);
  for (const sx of [-4.2, 4.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 8.5, 8), toriiMat);
    col.position.set(sx, 4.25, 0);
    col.castShadow = true;
    torii.add(col);
    addCylCollider(colliders, cx + sx, cz + 22, 0.55, toriiY, toriiY + 8.5);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.9, 1.1), toriiMat);
  topBeam.position.set(0, 8.6, 0);
  torii.add(topBeam);
  const midBeam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.6, 0.7), toriiMat);
  midBeam.position.set(0, 6.8, 0);
  torii.add(midBeam);
  g.add(torii);

  // Stylized two-tier shrine pagoda
  const pagoda = new THREE.Group();
  pagoda.position.set(cx, y, cz - 14);
  const pWall = new THREE.Mesh(
    new THREE.BoxGeometry(12, 6, 10),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 }),
  );
  pWall.position.y = 3;
  pWall.castShadow = true;
  pagoda.add(pWall);
  addObbCollider(colliders, cx, cz - 14, 12.2, 10.2, 0, y, y + 6.2);
  addObbCollider(colliders, cx, cz - 14, 7.2, 6.5, 0, y + 6.2, y + 12.4);
  const pRoof1 = new THREE.Mesh(
    new THREE.ConeGeometry(10.5, 3.5, 4),
    new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.5, metalness: 0.2 }),
  );
  pRoof1.position.y = 7.4;
  pRoof1.rotation.y = Math.PI / 4;
  pagoda.add(pRoof1);
  const pWall2 = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.2, 6.5),
    new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 }),
  );
  pWall2.position.y = 10.2;
  pagoda.add(pWall2);
  const pRoof2 = new THREE.Mesh(
    new THREE.ConeGeometry(7.4, 3.2, 4),
    new THREE.MeshStandardMaterial({ color: '#312e81', roughness: 0.45, metalness: 0.25 }),
  );
  pRoof2.position.y = 13.6;
  pRoof2.rotation.y = Math.PI / 4;
  pagoda.add(pRoof2);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 12, 10),
    new THREE.MeshStandardMaterial({
      color: '#f0abfc',
      emissive: '#3b82f6',
      emissiveIntensity: 1.4,
      roughness: 0.15,
    }),
  );
  orb.position.y = 16.5;
  beaconMeshes.push(orb);
  pagoda.add(orb);
  g.add(pagoda);

  // Cherry blossom trees via InstancedMesh
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.52, 4.6, 6);
  const petalGeo = new THREE.IcosahedronGeometry(2.8, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.92 });
  const petalMat = new THREE.MeshStandardMaterial({ color: '#f9a8d4', roughness: 0.72 });
  const count = 14;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.2;
    const r = 21 + (i % 3) * 6.5;
    const tx = cx + Math.cos(a) * r;
    const tz = cz + Math.sin(a) * r;
    if (tz > cz + 14 && Math.abs(tx - cx) < 9) continue;
    const ty = getGroundHeightAt(tx, tz);
    dummy.position.set(tx, ty + 2.2, tz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    addCylCollider(colliders, tx, tz, 0.52, ty, ty + 4.8);

    dummy.position.set(tx, ty + 5.2, tz);
    dummy.scale.set(1.2, 0.78, 1.2);
    dummy.updateMatrix();
    petals.setMatrixAt(i, dummy.matrix);
  }
  trunks.computeBoundingSphere();
  petals.computeBoundingSphere();
  g.add(trunks, petals);
}

function addColosseumProps(g: THREE.Group, isl: IslandDef, beaconMeshes: THREE.Mesh[], colliders: WorldCollider[]) {
  const cx = isl.center.x;
  const cz = isl.center.z;
  const y = isl.plateauHeight;

  const stoneLight = new THREE.MeshStandardMaterial({ color: '#e5dac3', roughness: 0.78 });
  const stoneMid = new THREE.MeshStandardMaterial({ color: '#cbb997', roughness: 0.84 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: '#8f806b', roughness: 0.9 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.72, roughness: 0.25 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.65 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f97316',
    emissiveIntensity: 1.5,
    roughness: 0.25,
  });

  // Colossal flat combat floor (~3x wider sand/travertine disc + inlaid PvP rings)
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(156, 159, 0.45, 56),
    new THREE.MeshStandardMaterial({ color: '#d6c3a0', roughness: 0.88 }),
  );
  floor.position.set(cx, y + 0.05, cz);
  floor.receiveShadow = true;
  g.add(floor);
  addCylCollider(colliders, cx, cz, 156, y - 0.5, y + 0.28);

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(108, 113.5, 64), goldMat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.set(cx, y + 0.29, cz);
  g.add(outerRing);

  const midRing = new THREE.Mesh(new THREE.RingGeometry(56, 60.5, 56), crimsonMat);
  midRing.rotation.x = -Math.PI / 2;
  midRing.position.set(cx, y + 0.29, cz);
  g.add(midRing);

  const centerEmblem = new THREE.Mesh(new THREE.CircleGeometry(18, 32), goldMat);
  centerEmblem.rotation.x = -Math.PI / 2;
  centerEmblem.position.set(cx, y + 0.3, cz);
  g.add(centerEmblem);

  // Cardinal cross battle lines
  const crossGeo = new THREE.BoxGeometry(224, 0.08, 3.2);
  const cross1 = new THREE.Mesh(crossGeo, stoneDark);
  cross1.position.set(cx, y + 0.27, cz);
  const cross2 = new THREE.Mesh(crossGeo, stoneDark);
  cross2.position.set(cx, y + 0.27, cz);
  cross2.rotation.y = Math.PI / 2;
  g.add(cross1, cross2);

  // Tiered monumental amphitheater seating rings (48 segments, 4 huge open gates)
  const segments = 48;
  const gateIndices = new Set([0, 12, 24, 36]); // E, S, W, N
  const dummy = new THREE.Object3D();

  const wallBlocks: Array<{ x: number; y: number; z: number; ry: number; sy: number; sx: number; sz: number }> = [];
  const colPositions: Array<{ x: number; z: number }> = [];
  const bannerPositions: Array<{ x: number; z: number; ry: number }> = [];

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const isGate = gateIndices.has(i);
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const ry = -a + Math.PI / 2;

    if (!isGate) {
      // Inner arena parapet barrier
      wallBlocks.push({ x: cx + cos * 156, y: y + 3.2, z: cz + sin * 156, ry, sx: 21.8, sy: 6.4, sz: 3.4 });
      // Tier 1 seating step
      wallBlocks.push({ x: cx + cos * 168, y: y + 7.5, z: cz + sin * 168, ry, sx: 23.4, sy: 9.0, sz: 12 });
      // Tier 2 seating step
      wallBlocks.push({ x: cx + cos * 182, y: y + 14.5, z: cz + sin * 182, ry, sx: 25.6, sy: 12.0, sz: 13 });
      // Outer towering imperial colosseum wall
      wallBlocks.push({ x: cx + cos * 198, y: y + 26.0, z: cz + sin * 198, ry, sx: 28.0, sy: 51.0, sz: 9.0 });
    } else {
      // Colossal tall lintel above open gate so players run cleanly into the arena
      wallBlocks.push({ x: cx + cos * 198, y: y + 41.5, z: cz + sin * 198, ry, sx: 30.0, sy: 19.0, sz: 11.0 });
    }

    colPositions.push({ x: cx + cos * 206.0, z: cz + sin * 206.0 });

    if (i % 2 === 1) {
      bannerPositions.push({ x: cx + cos * 153.5, z: cz + sin * 153.5, ry });
    }
  }

  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const blockMesh = new THREE.InstancedMesh(blockGeo, stoneMid, wallBlocks.length);
  wallBlocks.forEach((b, idx) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(0, b.ry, 0);
    dummy.scale.set(b.sx, b.sy, b.sz);
    dummy.updateMatrix();
    blockMesh.setMatrixAt(idx, dummy.matrix);
    addObbCollider(colliders, b.x, b.z, b.sx, b.sz, b.ry, b.y - b.sy * 0.5, b.y + b.sy * 0.5);
  });
  blockMesh.computeBoundingSphere();
  blockMesh.receiveShadow = true;
  g.add(blockMesh);

  // Towering fluted outer columns + golden capitals
  const colGeo = new THREE.CylinderGeometry(3.2, 3.8, 54, 8);
  const colMesh = new THREE.InstancedMesh(colGeo, stoneLight, colPositions.length);
  const capGeo = new THREE.BoxGeometry(8.0, 3.2, 8.0);
  const capMesh = new THREE.InstancedMesh(capGeo, goldMat, colPositions.length);
  colPositions.forEach((p, idx) => {
    dummy.position.set(p.x, y + 27.0, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    colMesh.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, y + 54.4, p.z);
    dummy.updateMatrix();
    capMesh.setMatrixAt(idx, dummy.matrix);
    addCylCollider(colliders, p.x, p.z, 3.8, y, y + 56.0);
  });
  colMesh.computeBoundingSphere();
  capMesh.computeBoundingSphere();
  g.add(colMesh, capMesh);

  // Imperial crown ring crowning the giant amphitheater rim
  const crownRing = new THREE.Mesh(
    new THREE.TorusGeometry(199, 2.8, 8, 64),
    stoneLight,
  );
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.set(cx, y + 54.5, cz);
  g.add(crownRing);

  // Giant crimson war banners around the inner arena
  const bannerGeo = new THREE.BoxGeometry(6.2, 13.5, 0.4);
  const bannerMesh = new THREE.InstancedMesh(bannerGeo, crimsonMat, bannerPositions.length);
  bannerPositions.forEach((b, idx) => {
    dummy.position.set(b.x, y + 16.5, b.z);
    dummy.rotation.set(0, b.ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bannerMesh.setMatrixAt(idx, dummy.matrix);
  });
  bannerMesh.computeBoundingSphere();
  g.add(bannerMesh);

  // 12 flaming braziers lining the inner combat ring
  const brazierStandGeo = new THREE.CylinderGeometry(2.4, 3.0, 6.2, 8);
  const brazierFlameGeo = new THREE.OctahedronGeometry(2.6, 0);
  const standMesh = new THREE.InstancedMesh(brazierStandGeo, stoneDark, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const bx = cx + Math.cos(a) * 128;
    const bz = cz + Math.sin(a) * 128;
    dummy.position.set(bx, y + 3.1, bz);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    standMesh.setMatrixAt(i, dummy.matrix);
    addCylCollider(colliders, bx, bz, 3.0, y, y + 6.3, 2.4);

    const flame = new THREE.Mesh(brazierFlameGeo, flameMat);
    flame.position.set(bx, y + 7.6, bz);
    beaconMeshes.push(flame);
    g.add(flame);
  }
  standMesh.computeBoundingSphere();
  g.add(standMesh);

  // Grand north stone bridge leading from Porto Alvorada straight to the giant Colosseum gate
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.9, 64), stoneLight);
  bridge.position.set(cx, 1.8, cz - 236);
  bridge.receiveShadow = true;
  g.add(bridge);
  addObbCollider(colliders, cx, cz - 236, 16, 64, 0, 1.35, 2.25);
  for (let i = 0; i < 6; i++) {
    const bz = cz - 210 - i * 10;
    for (const sx of [-7.4, 7.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 5.2, 6), stoneDark);
      post.position.set(cx + sx, 2.1, bz);
      g.add(post);
      addCylCollider(colliders, cx + sx, bz, 0.78, 0, 4.7);
    }
  }
}

export function buildWorld(): WorldRefs {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const colliders: WorldCollider[] = [];

  // Procedural sky dome
  const sky = makeSkyDome();
  group.add(sky);

  // Stylized Ocean plane sized for the 3x colossal Colosseum horizon
  const waterTex = makeWaterTexture(256);
  textures.push(waterTex);
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400, 28, 28);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0ea5e9',
    map: waterTex,
    roughness: 0.24,
    metalness: 0.12,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, 0, 120);
  ocean.receiveShadow = true;
  group.add(ocean);

  // Build all 5 islands including the giant Colosseum island
  for (const isl of ISLANDS) {
    const terrain = buildIslandTerrain(isl, textures);
    group.add(terrain);
    if (isl.theme === 'harbor') addHarborProps(group, isl, beaconMeshes, colliders);
    if (isl.theme === 'ice') addIceProps(group, isl, beaconMeshes, colliders);
    if (isl.theme === 'volcano') addVolcanoProps(group, isl, beaconMeshes, colliders);
    if (isl.theme === 'kitsune') addKitsuneProps(group, isl, beaconMeshes, colliders);
    if (isl.theme === 'colosseum') addColosseumProps(group, isl, beaconMeshes, colliders);
  }

  // Sea rock stacks linking horizon for visual richness
  const rockGeo = new THREE.DodecahedronGeometry(6, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 });
  const seaRocks = new THREE.InstancedMesh(rockGeo, rockMat, 18);
  const dummy = new THREE.Object3D();
  let rockIdx = 0;
  for (let i = 0; i < 24 && rockIdx < 18; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 215 + (i % 4) * 38;
    const rx = Math.cos(a) * r;
    const rz = -95 + Math.sin(a) * r;
    if (Math.hypot(rx, rz - 335) < 260) continue;
    dummy.position.set(rx, 2.5 + (i % 3) * 2.5, rz);
    const sx = 1 + (i % 3) * 0.6;
    const sy = 0.8 + (i % 4) * 0.45;
    dummy.scale.set(sx, sy, 1 + (i % 2) * 0.5);
    dummy.rotation.set(i * 0.4, a, 0.15);
    dummy.updateMatrix();
    seaRocks.setMatrixAt(rockIdx++, dummy.matrix);
    addCylCollider(colliders, rx, rz, 5.4 * sx, -2, 2.5 + (i % 3) * 2.5 + 4.8 * sy);
  }
  seaRocks.count = rockIdx;
  seaRocks.computeBoundingSphere();
  group.add(seaRocks);

  // Stylized floating clouds (low overhead)
  const cloudGeo = new THREE.BoxGeometry(26, 4.5, 14);
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.65 });
  const clouds = new THREE.InstancedMesh(cloudGeo, cloudMat, 14);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 90 + (i % 4) * 55;
    dummy.position.set(Math.cos(a) * r, 72 + (i % 3) * 14, -75 + Math.sin(a) * r);
    dummy.scale.set(0.8 + (i % 3) * 0.5, 1, 0.8 + (i % 2) * 0.45);
    dummy.rotation.set(0, a * 0.3, 0);
    dummy.updateMatrix();
    clouds.setMatrixAt(i, dummy.matrix);
  }
  clouds.computeBoundingSphere();
  group.add(clouds);

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    textures.forEach((t) => t.dispose());
  };

  return { group, ocean, oceanGeo, beaconMeshes, colliders, dispose };
}
