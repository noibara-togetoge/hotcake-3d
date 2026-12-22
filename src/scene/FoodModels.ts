import * as THREE from 'three';
import { CookingState, classifyBatter } from '../types';
import { HotcakeSurfacePainter, createSoftParticleTexture } from './ProceduralTextures';

// =========================================================================
// Steam & Smoke Particle System (White appetizing steam / Towel burst / Dark burn smoke)
// =========================================================================

interface Particle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  maxOpacity: number;
}

export class SteamSmokeSystem {
  public group = new THREE.Group();
  private particles: Particle[] = [];
  private tex: THREE.CanvasTexture;

  constructor() {
    this.tex = createSoftParticleTexture();
  }

  public emit(
    pos: THREE.Vector3,
    kind: 'steam' | 'towel_burst' | 'smoke' | 'flour' | 'sparkle',
    count = 1
  ): void {
    for (let i = 0; i < count; i++) {
      const color =
        kind === 'smoke'
          ? '#2a2626'
          : kind === 'flour'
            ? '#fffdf6'
            : kind === 'sparkle'
              ? '#ffe794'
              : '#ffffff';
      const mat = new THREE.SpriteMaterial({
        map: this.tex,
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);

      const vel = new THREE.Vector3();
      let life = 1.6;
      let startScale = 0.16;
      let endScale = 0.55;
      let maxOpacity = 0.32;

      if (kind === 'steam') {
        sprite.position.x += (Math.random() - 0.5) * 0.45;
        sprite.position.z += (Math.random() - 0.5) * 0.45;
        vel.set((Math.random() - 0.5) * 0.12, 0.38 + Math.random() * 0.25, (Math.random() - 0.5) * 0.12);
        life = 1.4 + Math.random() * 0.8;
        startScale = 0.16;
        endScale = 0.62;
        maxOpacity = 0.24;
      } else if (kind === 'towel_burst') {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.35 + Math.random() * 0.55;
        sprite.position.x += Math.cos(ang) * 0.28;
        sprite.position.z += Math.sin(ang) * 0.28;
        vel.set(Math.cos(ang) * spd, 0.65 + Math.random() * 0.5, Math.sin(ang) * spd);
        life = 0.9 + Math.random() * 0.6;
        startScale = 0.22;
        endScale = 0.95;
        maxOpacity = 0.48;
      } else if (kind === 'smoke') {
        sprite.position.x += (Math.random() - 0.5) * 0.4;
        sprite.position.z += (Math.random() - 0.5) * 0.4;
        vel.set((Math.random() - 0.5) * 0.18, 0.52 + Math.random() * 0.35, (Math.random() - 0.5) * 0.18);
        life = 1.5 + Math.random() * 0.8;
        startScale = 0.2;
        endScale = 0.9;
        maxOpacity = 0.55;
      } else if (kind === 'flour') {
        sprite.position.x += (Math.random() - 0.5) * 0.14;
        sprite.position.z += (Math.random() - 0.5) * 0.14;
        vel.set((Math.random() - 0.5) * 0.22, -0.45 - Math.random() * 0.3, (Math.random() - 0.5) * 0.22);
        life = 0.55 + Math.random() * 0.25;
        startScale = 0.08;
        endScale = 0.22;
        maxOpacity = 0.6;
      } else {
        sprite.position.x += (Math.random() - 0.5) * 0.7;
        sprite.position.z += (Math.random() - 0.5) * 0.7;
        vel.set((Math.random() - 0.5) * 0.1, 0.25 + Math.random() * 0.2, (Math.random() - 0.5) * 0.1);
        life = 0.9 + Math.random() * 0.5;
        startScale = 0.06;
        endScale = 0.15;
        maxOpacity = 0.75;
      }

      sprite.scale.setScalar(startScale);
      this.group.add(sprite);
      this.particles.push({ sprite, vel, age: 0, life, startScale, endScale, maxOpacity });
    }
  }

  public update(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.group.remove(p.sprite);
        p.sprite.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.x *= 1 - dt * 0.8;
      p.vel.z *= 1 - dt * 0.8;
      const sc = p.startScale + (p.endScale - p.startScale) * t;
      p.sprite.scale.setScalar(sc);
      const alpha = t < 0.22 ? (t / 0.22) * p.maxOpacity : (1 - (t - 0.22) / 0.78) * p.maxOpacity;
      p.sprite.material.opacity = Math.max(0, alpha);
    }
  }

  public clear(): void {
    for (const p of this.particles) {
      this.group.remove(p.sprite);
      p.sprite.material.dispose();
    }
    this.particles = [];
  }
}

// =========================================================================
// Plush 3D Hotcake Mesh (with clean circular UVs for top, bottom, and fluffy side)
// =========================================================================

export class HotcakeMesh {
  public group = new THREE.Group();
  public painter: HotcakeSurfacePainter;

  private bodyMesh: THREE.Mesh;
  private topDisc: THREE.Mesh;
  private botDisc: THREE.Mesh;
  private sideMat: THREE.MeshStandardMaterial;
  private topMat: THREE.MeshStandardMaterial;
  private botMat: THREE.MeshStandardMaterial;

  // Dedicated 3D Dry Flour Heap (for mix_only — unmistakably powdery flour, NOT a hotcake!)
  private flourHeapGroup = new THREE.Group();
  private flourMainMat: THREE.MeshStandardMaterial;
  private flourToastMat: THREE.MeshStandardMaterial;

  // Dedicated 3D Sunny-Side-Up Fried Egg (for unmixed egg_only — wavy white + plump 3D yolk!)
  private friedEggGroup = new THREE.Group();
  private eggWhiteMat: THREE.MeshPhysicalMaterial;
  private eggEdgeMat: THREE.MeshStandardMaterial;
  private eggYolkMesh: THREE.Mesh;
  private eggYolkMesh2: THREE.Mesh;
  private eggYolkMat: THREE.MeshPhysicalMaterial;
  private eggYolkGlaze: THREE.Mesh;
  private eggYolkGlaze2: THREE.Mesh;

  // Dedicated 3D Glossy Liquid Pool (for cold milk, hot milk, raw beaten egg, completely raw runny batter!)
  private liquidPoolGroup = new THREE.Group();
  private liquidPoolMesh: THREE.Mesh;
  private liquidPoolMat: THREE.MeshPhysicalMaterial;
  private liquidSkinMesh: THREE.Mesh;
  private liquidSkinMat: THREE.MeshStandardMaterial;

  private activeForm: 'hotcake' | 'flour_heap' | 'fried_egg' | 'liquid_pool' = 'hotcake';
  private activeRadius = 0.5;
  private activeHeight = 0.16;

  // Optional plating toppings
  private butterGroup = new THREE.Group();
  private butterPat: THREE.Mesh;
  private butterPool: THREE.Mesh;
  private syrupGroup = new THREE.Group();
  private syrupTop: THREE.Mesh;
  private syrupDrips: THREE.Mesh[] = [];
  private syrupPlatePool: THREE.Mesh;

  public butterMelt = 0; // 0..1
  public syrupProgress = 0; // 0..1

  constructor(seed = 2026) {
    this.painter = new HotcakeSurfacePainter(seed);

    // Side ring with rounded pillowy profile (unit radius 1, unit height 1 centered on Y=0)
    const sidePts: THREE.Vector2[] = [];
    const segs = 14;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; // 0 = bottom, 1 = top
      const y = -0.5 + t;
      // Soft pillowy bevel at top and bottom rims
      const bulge = Math.sin(t * Math.PI);
      const r = 0.87 + 0.13 * Math.pow(bulge, 0.42);
      sidePts.push(new THREE.Vector2(r, y));
    }
    const sideGeo = new THREE.LatheGeometry(sidePts, 48);

    this.sideMat = new THREE.MeshStandardMaterial({
      map: this.painter.sideTexture,
      roughness: 0.78,
      metalness: 0.0,
    });
    this.bodyMesh = new THREE.Mesh(sideGeo, this.sideMat);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;

    // Top face (Side B) - slightly domed plush cap
    const topGeo = new THREE.CircleGeometry(0.89, 48);
    topGeo.rotateX(-Math.PI / 2);
    // Subtle fluffy dome lift in the center
    const tPos = topGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const z = tPos.getZ(i);
      const d = Math.sqrt(x * x + z * z) / 0.89;
      tPos.setY(i, 0.5 + (1 - d * d) * 0.08);
    }
    topGeo.computeVertexNormals();

    this.topMat = new THREE.MeshStandardMaterial({
      map: this.painter.topTexture,
      roughness: 0.62,
      metalness: 0.02,
    });
    this.topDisc = new THREE.Mesh(topGeo, this.topMat);
    this.topDisc.castShadow = true;
    this.topDisc.receiveShadow = true;

    // Bottom face (Side A)
    const botGeo = new THREE.CircleGeometry(0.89, 48);
    botGeo.rotateX(Math.PI / 2);
    const bPos = botGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bPos.count; i++) {
      const x = bPos.getX(i);
      const z = bPos.getZ(i);
      const d = Math.sqrt(x * x + z * z) / 0.89;
      bPos.setY(i, -0.5 - (1 - d * d) * 0.06);
    }
    botGeo.computeVertexNormals();

    this.botMat = new THREE.MeshStandardMaterial({
      map: this.painter.bottomTexture,
      roughness: 0.62,
      metalness: 0.02,
    });
    this.botDisc = new THREE.Mesh(botGeo, this.botMat);
    this.botDisc.castShadow = true;
    this.botDisc.receiveShadow = true;

    this.group.add(this.bodyMesh, this.topDisc, this.botDisc);

    // --- Dedicated 3D Dry Flour Heap (mix_only) ---
    this.flourMainMat = new THREE.MeshStandardMaterial({
      color: '#fffcf2',
      roughness: 0.98,
      metalness: 0.0,
    });
    this.flourToastMat = new THREE.MeshStandardMaterial({
      color: '#f7efd8',
      roughness: 0.98,
      metalness: 0.0,
    });

    // Organic bumpy cone mound of dry powder
    const coneGeo = new THREE.ConeGeometry(0.46, 0.24, 24, 5);
    const cPos = coneGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const vx = cPos.getX(i);
      const vy = cPos.getY(i);
      const vz = cPos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const jitter = 1 + Math.sin(ang * 5 + vy * 12) * 0.1 + Math.cos(ang * 3) * 0.07;
      cPos.setX(i, vx * jitter);
      cPos.setZ(i, vz * jitter);
    }
    coneGeo.computeVertexNormals();
    const mainMound = new THREE.Mesh(coneGeo, this.flourMainMat);
    mainMound.position.y = 0.04;
    mainMound.castShadow = true;
    mainMound.receiveShadow = true;
    this.flourHeapGroup.add(mainMound);

    // Base toasted powder halo + scattered loose flour clumps around the pile
    const dustRing = new THREE.Mesh(new THREE.CircleGeometry(0.58, 28), this.flourToastMat);
    dustRing.rotation.x = -Math.PI / 2;
    dustRing.position.y = -0.075;
    this.flourHeapGroup.add(dustRing);

    const clumpOffsets: [number, number, number, number][] = [
      [0.24, -0.04, 0.16, 0.14],
      [-0.26, -0.05, 0.12, 0.13],
      [0.08, -0.05, -0.25, 0.15],
      [-0.18, -0.06, -0.2, 0.11],
      [0.38, -0.068, -0.08, 0.08],
      [-0.36, -0.068, 0.24, 0.075],
      [0.14, -0.068, 0.36, 0.07],
    ];
    for (const [cx, cy, cz, r] of clumpOffsets) {
      const clump = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        Math.abs(cx) > 0.3 ? this.flourToastMat : this.flourMainMat
      );
      clump.scale.set(1.25, 0.48, 1.1);
      clump.position.set(cx, cy, cz);
      clump.castShadow = true;
      clump.receiveShadow = true;
      this.flourHeapGroup.add(clump);
    }
    this.flourHeapGroup.visible = false;
    this.group.add(this.flourHeapGroup);

    // --- Dedicated 3D Sunny-Side-Up Fried Egg (unmixed egg_only) ---
    this.eggWhiteMat = new THREE.MeshPhysicalMaterial({
      color: '#fffef9',
      roughness: 0.18,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: 0.94,
    });
    this.eggEdgeMat = new THREE.MeshStandardMaterial({
      color: '#f2e8d2',
      roughness: 0.55,
    });

    // Organic wavy fried egg white shape!
    const whiteShape = new THREE.Shape();
    const pts = 40;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r = 0.48 + Math.sin(a * 3 + 0.5) * 0.065 + Math.cos(a * 5 - 0.8) * 0.035;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.92;
      if (i === 0) whiteShape.moveTo(x, y);
      else whiteShape.lineTo(x, y);
    }
    const whiteGeo = new THREE.ExtrudeGeometry(whiteShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.016,
      bevelSegments: 3,
    });
    whiteGeo.rotateX(Math.PI / 2);
    const whiteMesh = new THREE.Mesh(whiteGeo, [this.eggWhiteMat, this.eggEdgeMat]);
    whiteMesh.position.y = 0.012;
    whiteMesh.castShadow = true;
    whiteMesh.receiveShadow = true;
    this.friedEggGroup.add(whiteMesh);

    // Inner thicker pillowy white ring around the yolk
    const innerWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.026, 28),
      this.eggWhiteMat
    );
    innerWhite.position.set(0.04, 0.016, -0.02);
    this.friedEggGroup.add(innerWhite);

    // Plump glossy golden-orange 3D egg yolk!
    this.eggYolkMat = new THREE.MeshPhysicalMaterial({
      color: '#ffa512',
      emissive: '#592500',
      emissiveIntensity: 0.1,
      roughness: 0.07,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    });
    this.eggYolkMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.eggYolkMat
    );
    this.eggYolkMesh.scale.set(1.0, 0.72, 1.0);
    this.eggYolkMesh.position.set(0.05, 0.018, -0.02);
    this.eggYolkMesh.castShadow = true;
    this.friedEggGroup.add(this.eggYolkMesh);

    // Subtle thin translucent cooked film over yolk when over-easy / well-done
    this.eggYolkGlaze = new THREE.Mesh(
      new THREE.SphereGeometry(0.148, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({
        color: '#fffcf2',
        roughness: 0.4,
        transparent: true,
        opacity: 0,
      })
    );
    this.eggYolkGlaze.scale.set(1.0, 0.72, 1.0);
    this.eggYolkGlaze.position.copy(this.eggYolkMesh.position);
    this.friedEggGroup.add(this.eggYolkGlaze);

    // Second yolk for rare Twin-Egg Sunny-Side-Up (双子の目玉焼き)!
    this.eggYolkMesh2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.132, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
      this.eggYolkMat
    );
    this.eggYolkMesh2.scale.set(1.0, 0.72, 1.0);
    this.eggYolkMesh2.position.set(-0.15, 0.017, 0.04);
    this.eggYolkMesh2.castShadow = true;
    this.eggYolkMesh2.visible = false;
    this.friedEggGroup.add(this.eggYolkMesh2);

    this.eggYolkGlaze2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
      this.eggYolkGlaze.material
    );
    this.eggYolkGlaze2.scale.set(1.0, 0.72, 1.0);
    this.eggYolkGlaze2.position.copy(this.eggYolkMesh2.position);
    this.eggYolkGlaze2.visible = false;
    this.friedEggGroup.add(this.eggYolkGlaze2);

    this.friedEggGroup.visible = false;
    this.group.add(this.friedEggGroup);

    // --- Dedicated 3D Glossy Liquid Pool (Cold Milk / Hot Milk / Raw Liquid Batter / Raw Beaten Egg) ---
    this.liquidPoolMat = new THREE.MeshPhysicalMaterial({
      color: '#fffef9',
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transmission: 0.12,
      transparent: true,
      opacity: 0.94,
    });
    const poolShape = new THREE.Shape();
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = 0.56 + Math.sin(a * 4 + 0.3) * 0.025 + Math.cos(a * 3 - 0.6) * 0.02;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) poolShape.moveTo(x, y);
      else poolShape.lineTo(x, y);
    }
    const poolGeo = new THREE.ExtrudeGeometry(poolShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    poolGeo.rotateX(Math.PI / 2);
    this.liquidPoolMesh = new THREE.Mesh(poolGeo, this.liquidPoolMat);
    this.liquidPoolMesh.position.y = 0.006;
    this.liquidPoolMesh.receiveShadow = true;
    this.liquidPoolGroup.add(this.liquidPoolMesh);

    // Delicate milk film / scorched skin layer that appears when hot milk is heated or scorched
    this.liquidSkinMat = new THREE.MeshStandardMaterial({
      color: '#f5e2b8',
      roughness: 0.55,
      transparent: true,
      opacity: 0,
    });
    this.liquidSkinMesh = new THREE.Mesh(new THREE.CircleGeometry(0.5, 32), this.liquidSkinMat);
    this.liquidSkinMesh.rotation.x = -Math.PI / 2;
    this.liquidSkinMesh.position.y = 0.016;
    this.liquidPoolGroup.add(this.liquidSkinMesh);

    this.liquidPoolGroup.visible = false;
    this.group.add(this.liquidPoolGroup);

    // --- Mouth-watering Butter Pat ---
    const butterGeo = new THREE.BoxGeometry(0.24, 0.075, 0.24);
    const butterMat = new THREE.MeshPhysicalMaterial({
      color: '#ffef9f',
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
    });
    this.butterPat = new THREE.Mesh(butterGeo, butterMat);
    this.butterPat.castShadow = true;
    this.butterPat.rotation.y = 0.28;

    const butterPoolMat = new THREE.MeshPhysicalMaterial({
      color: '#ffd966',
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    });
    this.butterPool = new THREE.Mesh(new THREE.CircleGeometry(0.32, 32), butterPoolMat);
    this.butterPool.rotation.x = -Math.PI / 2;
    this.butterPool.position.y = -0.028;

    this.butterGroup.add(this.butterPool, this.butterPat);
    this.butterGroup.visible = false;
    this.group.add(this.butterGroup);

    // --- Luscious Glossy Amber Maple Syrup ---
    const syrupMat = new THREE.MeshPhysicalMaterial({
      color: '#b84a06',
      emissive: '#3d1200',
      emissiveIntensity: 0.22,
      roughness: 0.05,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transmission: 0.38,
      thickness: 0.3,
      ior: 1.48,
      transparent: true,
      opacity: 0.9,
    });

    this.syrupTop = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.49, 0.014, 36), syrupMat);
    this.syrupGroup.add(this.syrupTop);

    // Organic glistening syrup drips cascading down the fluffy edge
    const dripAngles = [0.25, 1.05, 1.95, 2.75, 3.65, 4.55, 5.45];
    for (let i = 0; i < dripAngles.length; i++) {
      const a = dripAngles[i];
      const drip = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022 + (i % 3) * 0.008, 0.14, 6, 12),
        syrupMat
      );
      drip.userData = { angle: a, speed: 0.75 + (i % 3) * 0.22, maxDrop: 0.18 + (i % 2) * 0.08 };
      this.syrupDrips.push(drip);
      this.syrupGroup.add(drip);
    }

    this.syrupPlatePool = new THREE.Mesh(new THREE.CircleGeometry(0.68, 36), syrupMat);
    this.syrupPlatePool.rotation.x = -Math.PI / 2;
    this.syrupGroup.add(this.syrupPlatePool);

    this.syrupGroup.visible = false;
    this.group.add(this.syrupGroup);
  }

  public applyCookingState(state: CookingState, showBubblesOnSideB: boolean): void {
    const archetype = classifyBatter(state);
    const maxCook = Math.max(state.sideACook, state.sideBCook);
    const isMixOnly = archetype === 'mix_only';
    const isMilkOnly = archetype === 'milk_only';
    const isSunnyEgg =
      archetype === 'egg_only' && state.milkAmount < 0.04 && state.mixProgress < 0.15;
    const isRawLiquidBatter =
      !isMixOnly &&
      !isMilkOnly &&
      !isSunnyEgg &&
      archetype !== 'thick' &&
      maxCook < 0.12;
    const isLiquidPool = isMilkOnly || isRawLiquidBatter;

    const pourScale = Math.max(0.28, Math.min(1.18, 0.35 + state.pouredAmount * 0.62));

    // Switch cleanly between the 4 distinct 3D physical forms!
    this.bodyMesh.visible = !isMixOnly && !isSunnyEgg && !isLiquidPool;
    this.topDisc.visible = !isMixOnly && !isSunnyEgg && !isLiquidPool;
    this.botDisc.visible = !isMixOnly && !isSunnyEgg && !isLiquidPool;
    this.flourHeapGroup.visible = isMixOnly;
    this.friedEggGroup.visible = isSunnyEgg;
    this.liquidPoolGroup.visible = isLiquidPool;

    if (isLiquidPool) {
      this.activeForm = 'liquid_pool';
      const s = 0.72 + pourScale * 0.42;
      this.liquidPoolGroup.scale.set(s, 1, s);
      this.liquidPoolGroup.position.y = -0.008;
      this.activeRadius = 0.56 * s;
      this.activeHeight = 0.024;

      if (isMilkOnly) {
        // Glossy snowy white cold/hot milk -> warm ivory -> scorched milk skin -> charcoal!
        const cMilk = new THREE.Color('#fffef9');
        const cWarm = new THREE.Color('#fdf6e6');
        const cScorch = new THREE.Color('#8a5220');
        const cCharcoal = new THREE.Color('#1e1a18');
        if (maxCook < 1.15) {
          this.liquidPoolMat.color.copy(cMilk).lerp(cWarm, maxCook / 1.15);
          this.liquidPoolMat.roughness = 0.04;
          // Subtle creamy hot-milk film appears gently as it warms!
          this.liquidSkinMat.color.set('#f7ebd0');
          this.liquidSkinMat.opacity = Math.max(0, Math.min(0.45, (maxCook - 0.35) * 0.55));
        } else if (maxCook < 1.85) {
          const t = (maxCook - 1.15) / 0.7;
          this.liquidPoolMat.color.copy(cWarm).lerp(cScorch, t);
          this.liquidPoolMat.roughness = 0.08 + t * 0.48;
          this.liquidSkinMat.color.set('#c47d35').lerp(cScorch, t);
          this.liquidSkinMat.opacity = 0.45 + t * 0.48;
        } else {
          const t = Math.min(1, (maxCook - 1.85) / 0.4);
          this.liquidPoolMat.color.copy(cScorch).lerp(cCharcoal, t);
          this.liquidPoolMat.roughness = 0.9;
          this.liquidSkinMat.color.copy(cCharcoal);
          this.liquidSkinMat.opacity = 0.95;
        }
      } else {
        // Completely raw runny batter or raw beaten egg puddle!
        const col =
          archetype === 'egg_only'
            ? state.isTwinEgg
              ? '#ffbe2b'
              : '#ffd24c'
            : archetype === 'no_egg'
              ? '#f7eed6'
              : state.isTwinEgg && state.eggInBowl > 0
                ? '#fce086'
                : '#fae4a8';
        this.liquidPoolMat.color.set(col);
        this.liquidPoolMat.roughness = 0.08;
        this.liquidSkinMat.opacity = 0;
      }

      this.updateToppingsLayout(this.activeRadius, this.activeHeight, 0.018);
      return;
    }

    if (isMixOnly) {
      this.activeForm = 'flour_heap';
      const s = 0.72 + pourScale * 0.42;
      this.flourHeapGroup.scale.set(s, s * 0.92, s);
      this.flourHeapGroup.position.y = -0.02 * s;
      this.activeRadius = 0.48 * s;
      this.activeHeight = 0.18 * s;

      // Powdery flour color transitions: white flour -> toasted beige -> scorched -> black ash
      const cWhite = new THREE.Color('#fffcf2');
      const cToast = new THREE.Color('#d9bc8c');
      const cScorch = new THREE.Color('#664123');
      const cAsh = new THREE.Color('#1d1a1a');
      const mainCol =
        maxCook < 0.9
          ? cWhite.clone().lerp(cToast, maxCook / 0.9)
          : maxCook < 1.6
            ? cToast.clone().lerp(cScorch, (maxCook - 0.9) / 0.7)
            : cScorch.clone().lerp(cAsh, Math.min(1, (maxCook - 1.6) / 0.55));
      const baseCol =
        maxCook < 0.6
          ? cWhite.clone().lerp(cToast, maxCook / 0.6)
          : maxCook < 1.4
            ? cToast.clone().lerp(cScorch, (maxCook - 0.6) / 0.8)
            : cScorch.clone().lerp(cAsh, Math.min(1, (maxCook - 1.4) / 0.55));
      this.flourMainMat.color.copy(mainCol);
      this.flourToastMat.color.copy(baseCol);

      this.updateToppingsLayout(this.activeRadius, this.activeHeight, this.activeHeight * 0.62);
      return;
    }

    if (isSunnyEgg) {
      this.activeForm = 'fried_egg';
      const s = 0.78 + pourScale * 0.34;
      this.friedEggGroup.scale.set(s, s, s);
      this.friedEggGroup.position.y = -0.026 * s;
      this.activeRadius = 0.5 * s;
      this.activeHeight = 0.08 * s;

      // Raw egg white is translucent & glossy -> turns crisp snowy white with lacy golden-brown crispy rim!
      const cookedWhite = Math.min(1, maxCook / 0.55);
      this.eggWhiteMat.opacity = 0.52 + cookedWhite * 0.48;
      this.eggWhiteMat.transmission = Math.max(0, 0.45 * (1 - cookedWhite));
      this.eggWhiteMat.roughness = 0.05 + cookedWhite * 0.25;

      const cRawWhite = new THREE.Color('#fffef7');
      const cCrispyRim = new THREE.Color('#c8762c');
      const cBurnt = new THREE.Color('#221d1b');
      if (maxCook > 1.75) {
        const bt = Math.min(1, (maxCook - 1.75) / 0.45);
        this.eggWhiteMat.color.copy(cRawWhite).lerp(cBurnt, bt);
        this.eggEdgeMat.color.copy(cCrispyRim).lerp(cBurnt, bt);
        this.eggYolkMat.color.set('#ffa512').lerp(new THREE.Color('#3b2c1a'), bt);
      } else {
        this.eggWhiteMat.color.copy(cRawWhite);
        const rimT = Math.max(0, Math.min(1, (maxCook - 0.5) / 0.85));
        this.eggEdgeMat.color.set('#f4eee0').lerp(cCrispyRim, rimT);
        this.eggYolkMat.color.set('#ffa512');
      }

      // Over-easy glaze appears if flipped or cooked very long
      const twinEgg = state.isTwinEgg && state.eggInBowl > 0;
      this.eggYolkMesh.position.set(twinEgg ? 0.12 : 0.05, 0.018, twinEgg ? -0.04 : -0.02);
      this.eggYolkGlaze.position.copy(this.eggYolkMesh.position);
      this.eggYolkMesh2.visible = twinEgg;
      this.eggYolkGlaze2.visible = twinEgg;

      const glazeOp =
        state.flipCount > 0 ? Math.min(0.62, 0.25 + state.sideBCook * 0.35) : Math.max(0, (maxCook - 1.15) * 0.4);
      (this.eggYolkGlaze.material as THREE.MeshStandardMaterial).opacity = Math.min(0.65, glazeOp);

      this.updateToppingsLayout(this.activeRadius, this.activeHeight, this.activeHeight * 1.15);
      return;
    }

    this.activeForm = 'hotcake';
    this.painter.update(state, showBubblesOnSideB);

    // Compute appetizing dimensions from actual recipe & rise!
    let radius = 0.56 * pourScale;
    let height = 0.06;

    const twinBonus = state.isTwinEgg && state.eggInBowl > 0 ? 1.24 : 1.0;

    if (archetype === 'egg_only') {
      // Whisked tamagoyaki / thin golden omelet
      radius = 0.48 * pourScale;
      height = (0.038 + state.mixProgress * 0.025) * twinBonus;
    } else if (archetype === 'watery') {
      radius = 0.66 * pourScale;
      height = (0.028 + state.riseAmount * 0.025) * twinBonus;
    } else if (archetype === 'no_egg') {
      radius = 0.54 * pourScale;
      height = 0.055 + state.riseAmount * 0.075;
    } else if (archetype === 'thick') {
      radius = 0.44 * pourScale;
      height = (0.095 + state.riseAmount * 0.13) * twinBonus;
    } else {
      // Classic café hotcake — thick, pillowy, mouth-watering! Twin Egg puffs up extra tall & plush!
      const mixBonus = 0.55 + state.mixProgress * 0.45;
      height = (0.068 + state.riseAmount * 0.165 * mixBonus) * twinBonus;
    }

    // Charcoal shrinks slightly as moisture burns off
    if (maxCook > 1.75) {
      const shrink = Math.max(0.76, 1 - (maxCook - 1.75) * 0.24);
      radius *= shrink;
      height *= shrink;
    }

    this.activeRadius = radius;
    this.activeHeight = height;

    this.bodyMesh.scale.set(radius, height, radius);
    this.topDisc.scale.set(radius, height, radius);
    this.botDisc.scale.set(radius, height, radius);

    // Glossiness reflects raw batter vs velvety cooked crust vs matte charcoal vs oily deep-fry
    const oilGloss = Math.min(0.28, Math.max(0, (state.oilAmount - 0.6) * 0.25));
    this.topMat.roughness =
      state.sideBCook < 0.2
        ? 0.24
        : state.sideBCook > 1.75
          ? 0.94
          : Math.max(0.28, 0.58 - oilGloss);
    this.botMat.roughness =
      state.sideACook < 0.2
        ? 0.24
        : state.sideACook > 1.75
          ? 0.94
          : Math.max(0.28, 0.58 - oilGloss);
    this.sideMat.roughness = maxCook > 1.75 ? 0.95 : 0.76;

    // Position toppings cleanly on top of current pancake height
    const topY = height * 0.54;
    this.updateToppingsLayout(radius, height, topY);
  }

  private updateToppingsLayout(radius: number, height: number, topY: number): void {
    // Butter pat sits on top and softens/melts over time
    if (this.butterGroup.visible) {
      const m = this.butterMelt;
      this.butterGroup.position.set(0.02, topY + 0.036 * (1 - m * 0.45), 0.01);
      this.butterPat.scale.set(1 + m * 0.16, 1 - m * 0.42, 1 + m * 0.16);
      this.butterPool.scale.setScalar(0.35 + m * 1.15);
      (this.butterPool.material as THREE.MeshPhysicalMaterial).opacity = 0.25 + m * 0.55;
    }

    // Maple syrup spreads across top and cascades down sides onto the plate!
    if (this.syrupGroup.visible) {
      const s = this.syrupProgress;
      const topR = Math.min(1, s * 1.35) * radius * 0.96;
      this.syrupTop.position.set(0, topY + 0.008, 0);
      this.syrupTop.scale.set(topR / 0.46, 1, topR / 0.46);

      const dripPhase = Math.max(0, (s - 0.25) / 0.75);
      for (const drip of this.syrupDrips) {
        const { angle, speed } = drip.userData as { angle: number; speed: number };
        const p = Math.min(1, dripPhase * speed);
        drip.visible = p > 0.02;
        const dropLen = height * p * 0.95;
        drip.position.set(
          Math.cos(angle) * (radius * 0.97),
          topY - dropLen * 0.5,
          Math.sin(angle) * (radius * 0.97)
        );
        drip.scale.set(1, Math.max(0.15, (dropLen + 0.03) / 0.18), 1);
      }

      const poolPhase = Math.max(0, (s - 0.45) / 0.55);
      this.syrupPlatePool.visible = poolPhase > 0.01;
      this.syrupPlatePool.position.set(0, -height * 0.5 + 0.004, 0);
      const poolScale = (radius * 1.18 * (0.4 + 0.6 * poolPhase)) / 0.68;
      this.syrupPlatePool.scale.setScalar(poolScale);
    }
  }

  public setToppings(butter: boolean, syrup: boolean, butterMelt: number, syrupProgress: number, state: CookingState): void {
    this.butterGroup.visible = butter;
    this.syrupGroup.visible = syrup;
    this.butterMelt = butterMelt;
    this.syrupProgress = syrupProgress;
    const topY =
      this.activeForm === 'flour_heap'
        ? this.activeHeight * 0.62
        : this.activeForm === 'fried_egg'
          ? this.activeHeight * 1.15
          : this.activeForm === 'liquid_pool'
            ? 0.018
            : this.activeHeight * 0.54;
    this.updateToppingsLayout(this.activeRadius, this.activeHeight, topY);
    void state;
  }

  public getCurrentHeight(): number {
    return this.activeHeight;
  }

  public getCurrentRadius(): number {
    return this.activeRadius;
  }
}

// =========================================================================
// Title Showcase Hero Hotcake Stack (makes the game look irresistibly cozy & delicious!)
// =========================================================================

export function createTitleShowcaseStack(): THREE.Group {
  const group = new THREE.Group();

  // Cute pastel ceramic plate
  const plateMat = new THREE.MeshStandardMaterial({
    color: '#fffcf6',
    roughness: 0.16,
    metalness: 0.02,
  });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.78, 0.09, 48), plateMat);
  plate.position.y = 0.045;
  plate.receiveShadow = true;
  plate.castShadow = true;
  group.add(plate);

  // Delicate pastel strawberry-cream plate rim
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.98, 0.018, 12, 48),
    new THREE.MeshStandardMaterial({ color: '#f3a69b', roughness: 0.25 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.092;
  group.add(rim);

  // Two stacked golden perfect kissaten hotcakes!
  const fakePerfectState: CookingState = {
    mixAmount: 1.0,
    milkAmount: 1.0,
    eggInBowl: 1,
    eggRemaining: 0,
    isTwinEgg: false,
    eggDroppedOnDesk: false,
    eggShellInBowl: false,
    mixSpilledOnDesk: 0,
    milkSpilledOnDesk: 0,
    mixProgress: 1.0,
    whiskStrokes: 30,
    heatLevel: 1,
    panTemp: 150,
    maxPanTemp: 185,
    oilAmount: 0.35,
    oilSpilledOnStove: 0,
    oilFilmQuality: 1.0,
    heatedToOilPoint: true,
    cooledOnTowel: true,
    cooledProperly: true,
    oilFlareUp: false,
    pouredAmount: 1.0,
    pouredOutsidePan: 0,
    pourOffsetX: 0,
    pourOffsetZ: 0,
    hasPancakeOnPan: true,
    isFlipped: true,
    sideACook: 0.98,
    sideBCook: 0.96,
    internalCook: 1.0,
    riseAmount: 1.0,
    bubbleProgress: 0,
    flipCount: 1,
    earlyFlipSplat: false,
    stuckDamage: 0,
    landedOnDesk: false,
    cookTime: 30,
    butterAdded: true,
    butterCount: 1,
    syrupAdded: true,
    syrupDrawPoints: 0,
  };

  const botCake = new HotcakeMesh(101);
  botCake.applyCookingState(fakePerfectState, false);
  const h = botCake.getCurrentHeight();
  botCake.group.position.set(0, 0.09 + h * 0.5, 0);
  group.add(botCake.group);

  const topCake = new HotcakeMesh(202);
  topCake.applyCookingState(fakePerfectState, false);
  topCake.setToppings(true, true, 0.72, 1.0, fakePerfectState);
  topCake.group.position.set(0.02, 0.09 + h * 1.48, -0.01);
  group.add(topCake.group);

  // Cute mint sprig on the side of the butter
  const mintMat = new THREE.MeshStandardMaterial({ color: '#69b86c', roughness: 0.45 });
  for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mintMat);
    leaf.scale.set(1.2, 0.35, 0.75);
    const a = i * 2.1 + 0.5;
    leaf.position.set(0.18 + Math.cos(a) * 0.05, 0.09 + h * 2.08, -0.05 + Math.sin(a) * 0.05);
    leaf.rotation.set(0.25, a, 0.3);
    group.add(leaf);
  }

  return group;
}
