import * as THREE from 'three';
import { CookingState, MixTool } from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { createCuteLabelTexture } from '../scene/ProceduralTextures';
import { SteamSmokeSystem } from '../scene/FoodModels';

export interface StageToastCallback {
  (message: string): void;
}

export class MixStage {
  public group = new THREE.Group();
  public activeTool: MixTool = 'mix';

  private sound: SoundEngine;
  private onToast: StageToastCallback;
  private particles = new SteamSmokeSystem();

  // Bowl geometry & dynamic contents
  private bowlCenter = new THREE.Vector3(0, 0, 0.05);
  private bowlRadius = 0.62;
  private flourMound: THREE.Mesh;
  private batterLiquid: THREE.Mesh;
  private batterMat: THREE.MeshPhysicalMaterial;
  private bowlYolkGroup = new THREE.Group();
  private bowlEggWhite: THREE.Mesh;
  private bowlEggYolk: THREE.Mesh;
  private bowlEggYolk2: THREE.Mesh;
  private bowlEggShellShard: THREE.Mesh;
  private lumpMeshes: THREE.Mesh[] = [];

  // Countertop spills (persistent comedy!)
  private spillsGroup = new THREE.Group();
  private deskFlourPile: THREE.Mesh;
  private deskMilkPuddle: THREE.Mesh;
  private deskEggGroup = new THREE.Group();
  private deskEggYolk2: THREE.Mesh;

  // Interactive 3D tools
  private mixBag = new THREE.Group();
  private milkCarton = new THREE.Group();
  private eggHolder = new THREE.Group();
  private eggMesh = new THREE.Group();
  private whisk = new THREE.Group();

  // Pouring visual stream
  private milkStream: THREE.Mesh;

  // Aiming cursor ring on counter/bowl plane
  private aimRing: THREE.Mesh;

  // Interaction state
  private pointerWorld = new THREE.Vector3(0, 0.65, 0.05);
  private lastPointerWorld = new THREE.Vector3(0, 0.65, 0.05);
  private isPointerDown = false;
  private eggDragPendingCrack = false;
  private eggTapCount = 0;
  private soundCooldown = 0;
  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);

  // Tool rest positions on the cozy counter
  private restPos = {
    mix: new THREE.Vector3(-1.32, 0.36, -0.32),
    milk: new THREE.Vector3(-1.3, 0.34, 0.42),
    egg: new THREE.Vector3(1.25, 0.17, -0.25),
    whisk: new THREE.Vector3(1.32, 0.08, 0.45),
  };

  constructor(sound: SoundEngine, onToast: StageToastCallback) {
    this.sound = sound;
    this.onToast = onToast;

    this.group.add(this.particles.group);
    this.group.add(this.spillsGroup);

    // --- Cute Pastel Cream & Mint Ceramic Mixing Bowl ---
    const bowlOuter = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.38, 0.0),
          new THREE.Vector2(0.56, 0.14),
          new THREE.Vector2(0.65, 0.38),
          new THREE.Vector2(0.66, 0.48),
          new THREE.Vector2(0.61, 0.48),
          new THREE.Vector2(0.59, 0.36),
          new THREE.Vector2(0.49, 0.15),
          new THREE.Vector2(0.34, 0.05),
          new THREE.Vector2(0.0, 0.05),
        ],
        48
      ),
      new THREE.MeshStandardMaterial({
        color: '#fff9ef',
        roughness: 0.18,
        metalness: 0.02,
      })
    );
    bowlOuter.position.copy(this.bowlCenter);
    bowlOuter.castShadow = true;
    bowlOuter.receiveShadow = true;
    this.group.add(bowlOuter);

    // Cute pastel stripe around the bowl
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.625, 0.022, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#f4a89d', roughness: 0.25 })
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(this.bowlCenter.x, 0.38, this.bowlCenter.z);
    this.group.add(stripe);

    // --- Bowl Contents ---
    // 1) Fluffy flour mound
    this.flourMound = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: '#fffcf2', roughness: 0.94 })
    );
    this.flourMound.position.set(this.bowlCenter.x, 0.05, this.bowlCenter.z);
    this.flourMound.scale.set(0.01, 0.01, 0.01);
    this.flourMound.visible = false;
    this.group.add(this.flourMound);

    // 2) Rising creamy liquid / batter surface
    this.batterMat = new THREE.MeshPhysicalMaterial({
      color: '#fffdf7',
      roughness: 0.14,
      metalness: 0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
    this.batterLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.42, 0.04, 36), this.batterMat);
    this.batterLiquid.position.set(this.bowlCenter.x, 0.08, this.bowlCenter.z);
    this.batterLiquid.visible = false;
    this.group.add(this.batterLiquid);

    // 3) Unmixed egg white & bright plump orange-gold yolk inside bowl
    this.bowlEggWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.018, 24),
      new THREE.MeshPhysicalMaterial({
        color: '#fffef8',
        roughness: 0.08,
        transmission: 0.65,
        transparent: true,
        opacity: 0.72,
      })
    );
    this.bowlEggYolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 24, 18),
      new THREE.MeshPhysicalMaterial({
        color: '#ffaa1d',
        roughness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    this.bowlEggYolk.scale.set(1, 0.62, 1);
    this.bowlEggYolk.position.y = 0.035;

    // Rare second yolk for Twin Egg (双子卵)!
    this.bowlEggYolk2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 24, 18),
      this.bowlEggYolk.material
    );
    this.bowlEggYolk2.scale.set(1, 0.62, 1);
    this.bowlEggYolk2.position.set(-0.15, 0.034, -0.05);
    this.bowlEggYolk2.visible = false;

    // Optional accidental eggshell shard!
    this.bowlEggShellShard = new THREE.Mesh(
      new THREE.TetrahedronGeometry(0.045),
      new THREE.MeshStandardMaterial({ color: '#e9c4a0', roughness: 0.55 })
    );
    this.bowlEggShellShard.position.set(0.14, 0.04, -0.06);
    this.bowlEggShellShard.visible = false;

    this.bowlYolkGroup.add(this.bowlEggWhite, this.bowlEggYolk, this.bowlEggYolk2, this.bowlEggShellShard);
    this.bowlYolkGroup.position.set(this.bowlCenter.x + 0.06, 0.12, this.bowlCenter.z + 0.04);
    this.bowlYolkGroup.visible = false;
    this.group.add(this.bowlYolkGroup);

    // 4) Floating flour lumps before fully whisked
    const lumpMat = new THREE.MeshStandardMaterial({ color: '#fffcf2', roughness: 0.9 });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.04 + (i % 3) * 0.015, 10, 8), lumpMat);
      m.scale.y = 0.45;
      const a = (i / 8) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24 + 0.05);
      m.visible = false;
      this.lumpMeshes.push(m);
      this.group.add(m);
    }

    // --- Countertop Spills (Flour pile, Milk puddle, Splattered Raw Egg!) ---
    this.deskFlourPile = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.11, 20),
      new THREE.MeshStandardMaterial({ color: '#fffdf5', roughness: 0.96 })
    );
    this.deskFlourPile.position.set(-0.92, 0.055, 0.35);
    this.deskFlourPile.visible = false;
    this.spillsGroup.add(this.deskFlourPile);

    this.deskMilkPuddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.008, 24),
      new THREE.MeshPhysicalMaterial({
        color: '#ffffff',
        roughness: 0.06,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.deskMilkPuddle.position.set(-0.85, 0.005, 0.55);
    this.deskMilkPuddle.visible = false;
    this.spillsGroup.add(this.deskMilkPuddle);

    // Splattered raw egg on the wooden counter!
    const splatWhite = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.27, 0.009, 20),
      new THREE.MeshPhysicalMaterial({
        color: '#fffef4',
        roughness: 0.06,
        transmission: 0.55,
        transparent: true,
        opacity: 0.78,
      })
    );
    splatWhite.scale.set(1.25, 1, 0.86);
    const splatYolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 20, 14),
      new THREE.MeshPhysicalMaterial({
        color: '#ff9d12',
        roughness: 0.08,
        clearcoat: 1.0,
      })
    );
    splatYolk.scale.set(1.12, 0.48, 1.05);
    splatYolk.position.set(0.02, 0.032, 0);
    this.deskEggYolk2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 20, 14),
      splatYolk.material
    );
    this.deskEggYolk2.scale.set(1.08, 0.48, 1.04);
    this.deskEggYolk2.position.set(-0.14, 0.03, 0.05);
    this.deskEggYolk2.visible = false;
    // Cute cracked shell halves next to the tragic splat
    const shellHalf = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: '#e6be98', roughness: 0.5, side: THREE.DoubleSide })
    );
    shellHalf.position.set(0.24, 0.035, -0.09);
    shellHalf.rotation.set(0.8, 0.4, 1.1);
    this.deskEggGroup.add(splatWhite, splatYolk, this.deskEggYolk2, shellHalf);
    this.deskEggGroup.position.set(0.95, 0.005, 0.15);
    this.deskEggGroup.visible = false;
    this.spillsGroup.add(this.deskEggGroup);

    // --- Build Cute 3D Tools ---
    this.buildMixBag();
    this.buildMilkCarton();
    this.buildEggAndStand();
    this.buildWhisk();

    // Pouring milk stream
    this.milkStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.032, 0.62, 12),
      new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, clearcoat: 1.0 })
    );
    this.milkStream.visible = false;
    this.group.add(this.milkStream);

    // Subtle soft aiming ring so players clearly know whether they're aiming INSIDE the bowl or ON THE DESK!
    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.115, 24),
      new THREE.MeshBasicMaterial({
        color: '#f2957b',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 0.02;
    this.group.add(this.aimRing);
  }

  private buildMixBag(): void {
    const labelTex = createCuteLabelTexture('#fff3df', '#f08b72', 'ホットケーキ', 'HOTCAKE MIX', '🥞');
    const bagMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.55 });
    const sideMat = new THREE.MeshStandardMaterial({ color: '#f7d8b5', roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.2), [
      sideMat,
      sideMat,
      sideMat,
      sideMat,
      bagMat,
      bagMat,
    ]);
    body.castShadow = true;

    const topCrimp = new THREE.Mesh(
      new THREE.BoxGeometry(0.43, 0.07, 0.05),
      new THREE.MeshStandardMaterial({ color: '#f08b72', roughness: 0.5 })
    );
    topCrimp.position.y = 0.32;
    this.mixBag.add(body, topCrimp);
    this.mixBag.position.copy(this.restPos.mix);
    this.mixBag.userData = { tool: 'mix' };
    this.group.add(this.mixBag);
  }

  private buildMilkCarton(): void {
    const labelTex = createCuteLabelTexture('#eef8ff', '#6fb6e8', 'まきば牛乳', 'FRESH MILK', '🥛');
    const faceMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.52, 0.3), faceMat);
    body.castShadow = true;

    // Gable roof top
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(0.215, 0.16, 4),
      new THREE.MeshStandardMaterial({ color: '#6fb6e8', roughness: 0.35 })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.34;
    roof.castShadow = true;

    this.milkCarton.add(body, roof);
    this.milkCarton.position.copy(this.restPos.milk);
    this.milkCarton.userData = { tool: 'milk' };
    this.group.add(this.milkCarton);
  }

  private buildEggAndStand(): void {
    // Cute ceramic egg cup
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.14, 24),
      new THREE.MeshStandardMaterial({ color: '#fde396', roughness: 0.22 })
    );
    cup.position.set(this.restPos.egg.x, 0.07, this.restPos.egg.z);
    cup.castShadow = true;
    this.eggHolder.add(cup);
    this.group.add(this.eggHolder);

    // Smooth adorable warm-brown egg
    const eggGeo = new THREE.SphereGeometry(0.115, 24, 20);
    const pos = eggGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const scaleXZ = y > 0 ? 1 - y * 1.45 : 1 + y * 0.35;
      pos.setX(i, pos.getX(i) * scaleXZ);
      pos.setZ(i, pos.getZ(i) * scaleXZ);
      pos.setY(i, y * 1.32);
    }
    eggGeo.computeVertexNormals();
    const eggBody = new THREE.Mesh(
      eggGeo,
      new THREE.MeshStandardMaterial({ color: '#ecc7a1', roughness: 0.36 })
    );
    eggBody.castShadow = true;
    this.eggMesh.add(eggBody);
    this.eggMesh.position.copy(this.restPos.egg);
    this.eggMesh.userData = { tool: 'egg' };
    this.group.add(this.eggMesh);
  }

  private buildWhisk(): void {
    // Pastel mint handle
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.048, 0.38, 16),
      new THREE.MeshStandardMaterial({ color: '#9cd8c0', roughness: 0.32 })
    );
    handle.position.y = 0.38;
    handle.castShadow = true;
    this.whisk.add(handle);

    // Stainless steel wire loops
    const wireMat = new THREE.MeshStandardMaterial({
      color: '#dce2e8',
      roughness: 0.2,
      metalness: 0.85,
    });
    for (let i = 0; i < 4; i++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 8, 24), wireMat);
      loop.scale.set(0.65, 1.45, 1);
      loop.rotation.y = (i / 4) * Math.PI;
      loop.position.y = 0.07;
      this.whisk.add(loop);
    }

    this.whisk.position.copy(this.restPos.whisk);
    this.whisk.rotation.set(Math.PI * 0.48, 0.4, 0.2);
    this.whisk.userData = { tool: 'whisk' };
    this.group.add(this.whisk);
  }

  public reset(): void {
    this.activeTool = 'mix';
    this.isPointerDown = false;
    this.eggDragPendingCrack = false;
    this.eggTapCount = 0;
    this.particles.clear();
    this.deskFlourPile.visible = false;
    this.deskMilkPuddle.visible = false;
    this.deskEggGroup.visible = false;
    this.deskEggYolk2.visible = false;
    this.bowlEggYolk2.visible = false;
    this.bowlEggYolk.position.set(0, 0.035, 0);
    this.bowlEggShellShard.visible = false;
    this.eggMesh.visible = true;
    this.milkStream.visible = false;
  }

  public setTool(tool: MixTool): void {
    this.activeTool = tool;
    this.isPointerDown = false;
    this.eggDragPendingCrack = false;
    this.milkStream.visible = false;
    this.sound.playPop(580);
  }

  private updatePointerWorld(ndc: THREE.Vector2, camera: THREE.Camera): void {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.aimPlane, hit)) {
      hit.x = Math.max(-1.65, Math.min(1.65, hit.x));
      hit.z = Math.max(-0.95, Math.min(1.15, hit.z));
      this.pointerWorld.copy(hit);
    }
  }

  private isOverBowl(pt: THREE.Vector3): boolean {
    const dx = pt.x - this.bowlCenter.x;
    const dz = pt.z - this.bowlCenter.z;
    return Math.sqrt(dx * dx + dz * dz) <= this.bowlRadius * 0.88;
  }

  public onPointerMove(ndc: THREE.Vector2, camera: THREE.Camera, state: CookingState): void {
    this.lastPointerWorld.copy(this.pointerWorld);
    this.updatePointerWorld(ndc, camera);

    // Whisking motion when holding whisk and swirling inside the bowl!
    if (this.activeTool === 'whisk' && this.isPointerDown && this.isOverBowl(this.pointerWorld)) {
      const dist = this.pointerWorld.distanceTo(this.lastPointerWorld);
      const hasAnything = state.mixAmount > 0.05 || state.milkAmount > 0.05 || state.eggInBowl > 0;
      if (dist > 0.015 && hasAnything) {
        const gain = dist * 0.22;
        state.mixProgress = Math.min(1, state.mixProgress + gain);
        state.whiskStrokes += 1;
        if (this.soundCooldown <= 0) {
          this.sound.playWhisk();
          this.soundCooldown = 0.14;
        }
      }
    }
  }

  public onPointerDown(
    ndc: THREE.Vector2,
    camera: THREE.Camera,
    state: CookingState,
    isTouch = false
  ): void {
    this.updatePointerWorld(ndc, camera);

    // Allow clicking directly on any resting 3D tool on the counter to pick it up!
    this.raycaster.setFromCamera(ndc, camera);
    const restingTools: { obj: THREE.Object3D; tool: MixTool }[] = [
      { obj: this.mixBag, tool: 'mix' },
      { obj: this.milkCarton, tool: 'milk' },
      { obj: this.eggMesh, tool: 'egg' },
      { obj: this.whisk, tool: 'whisk' },
    ];
    for (const item of restingTools) {
      if (item.tool === this.activeTool) continue;
      if (item.tool === 'egg' && state.eggRemaining <= 0) continue;
      if (this.raycaster.intersectObject(item.obj, true).length > 0) {
        this.setTool(item.tool);
        return;
      }
    }

    this.isPointerDown = true;

    if (this.activeTool === 'egg') {
      if (state.eggRemaining <= 0) {
        this.onToast('たまごは もうありません…！');
        return;
      }
      if (isTouch) {
        // On touchscreens, let the player drag the egg to aim first, then lift finger to crack!
        this.eggDragPendingCrack = true;
      } else {
        this.crackEgg(state);
      }
    }
  }

  public onPointerUp(state: CookingState): void {
    if (this.eggDragPendingCrack && this.activeTool === 'egg' && state.eggRemaining > 0) {
      this.eggDragPendingCrack = false;
      this.crackEgg(state);
    }
    this.isPointerDown = false;
    this.milkStream.visible = false;
  }

  private crackEgg(state: CookingState): void {
    const overBowl = this.isOverBowl(this.pointerWorld);
    state.eggRemaining = 0;
    this.eggMesh.visible = false;
    this.eggTapCount++;

    // Very rare 5% chance of cracking a lucky Twin Egg (双子卵 / 二黄卵)!
    const twin = Math.random() < 0.05;
    state.isTwinEgg = twin;

    if (overBowl) {
      state.eggInBowl = 1;
      this.sound.playEggCrack(false);
      this.bowlEggYolk2.visible = twin;
      this.bowlEggYolk.position.set(twin ? 0.08 : 0, 0.035, twin ? 0.04 : 0);

      if (twin) {
        this.particles.emit(
          new THREE.Vector3(this.bowlCenter.x, 0.42, this.bowlCenter.z),
          'sparkle',
          8
        );
        this.sound.playPop(780);
      }

      // Small playful chance (if near the very rim of the bowl) to drop a tiny shell shard!
      const dist = Math.hypot(
        this.pointerWorld.x - this.bowlCenter.x,
        this.pointerWorld.z - this.bowlCenter.z
      );
      if (dist > this.bowlRadius * 0.62) {
        state.eggShellInBowl = true;
        this.bowlEggShellShard.visible = true;
        this.onToast(
          twin
            ? 'わっ！レアな双子卵！！…あっ、カラも少し入っちゃった（まあいっか♪）'
            : 'あっ、たまごのカラが少し入っちゃった…！（まあいっか）'
        );
      } else {
        this.onToast(
          twin
            ? 'わっ！！ めずらしい双子卵（二黄卵）です！！ ふわふわ濃厚になりそう♪'
            : 'たまごが ポトン♪ きれいに割れました！'
        );
      }
      // Switch gently to whisk if they have mix & milk
      if (state.mixAmount > 0.2 && state.milkAmount > 0.2) {
        this.activeTool = 'whisk';
      }
    } else {
      // Hilarious freedom: egg splatters directly onto the wooden countertop where they aimed!
      state.eggDroppedOnDesk = true;
      this.sound.playEggCrack(true);
      this.deskEggYolk2.visible = twin;
      this.deskEggGroup.position.set(this.pointerWorld.x, 0.008, this.pointerWorld.z);
      this.deskEggGroup.visible = true;
      this.onToast(
        twin
          ? 'ああっ！！ せっかくの超レアな双子卵が机に落ちちゃった…！！（ショック2倍）'
          : 'あっ！！ たまごが机に落ちちゃった…！（もう1個はないみたい）'
      );
    }
  }

  public update(dt: number, elapsed: number, state: CookingState): void {
    this.soundCooldown = Math.max(0, this.soundCooldown - dt);
    this.particles.update(dt);

    const overBowl = this.isOverBowl(this.pointerWorld);

    // Update aiming ring color (warm mint inside bowl, soft coral outside on desk)
    this.aimRing.visible = this.activeTool !== 'none';
    this.aimRing.position.set(
      this.pointerWorld.x,
      overBowl ? 0.49 : 0.015,
      this.pointerWorld.z
    );
    (this.aimRing.material as THREE.MeshBasicMaterial).color.set(overBowl ? '#78c9a3' : '#f28b79');

    // Handle active pouring while pointer is held down
    if (this.isPointerDown) {
      if (this.activeTool === 'mix') {
        const rate = dt * 0.58;
        if (overBowl) {
          state.mixAmount = Math.min(2.2, state.mixAmount + rate);
          // Adding fresh unmixed ingredients lowers mixProgress slightly
          state.mixProgress = Math.max(0, state.mixProgress - dt * 0.25);
        } else {
          state.mixSpilledOnDesk += rate;
          this.deskFlourPile.position.set(this.pointerWorld.x, 0.01, this.pointerWorld.z);
          this.deskFlourPile.visible = true;
          const s = Math.min(1.8, 0.35 + state.mixSpilledOnDesk * 0.9);
          this.deskFlourPile.scale.set(s, s * 0.85, s);
          if (state.mixSpilledOnDesk > 0.2 && state.mixSpilledOnDesk - rate <= 0.2) {
            this.onToast('あわわ…！ 粉が机にこぼれてますよ！');
          }
        }
        this.particles.emit(
          new THREE.Vector3(this.pointerWorld.x, 0.78, this.pointerWorld.z),
          'flour',
          2
        );
        if (this.soundCooldown <= 0) {
          this.sound.playPowderPour();
          this.soundCooldown = 0.09;
        }
      } else if (this.activeTool === 'milk') {
        const rate = dt * 0.58;
        this.milkStream.visible = true;
        this.milkStream.position.set(this.pointerWorld.x, 0.46, this.pointerWorld.z);

        if (overBowl) {
          state.milkAmount = Math.min(2.2, state.milkAmount + rate);
          state.mixProgress = Math.max(0, state.mixProgress - dt * 0.22);
        } else {
          state.milkSpilledOnDesk += rate;
          this.deskMilkPuddle.position.set(this.pointerWorld.x, 0.005, this.pointerWorld.z);
          this.deskMilkPuddle.visible = true;
          const s = Math.min(2.1, 0.35 + state.milkSpilledOnDesk * 1.1);
          this.deskMilkPuddle.scale.set(s, 1, s * 0.88);
          if (state.milkSpilledOnDesk > 0.2 && state.milkSpilledOnDesk - rate <= 0.2) {
            this.onToast('わわっ！ 牛乳が机にびしゃびしゃに…！');
          }
        }
        if (this.soundCooldown <= 0) {
          this.sound.playLiquidPour();
          this.soundCooldown = 0.08;
        }
      } else {
        this.milkStream.visible = false;
      }
    } else {
      this.milkStream.visible = false;
    }

    // Smoothly animate 3D tool positions (active tool floats over pointer, others sit neatly on counter)
    const damp = 1 - Math.exp(-dt * 12);
    const animateTool = (
      obj: THREE.Object3D,
      tool: MixTool,
      rest: THREE.Vector3,
      restRot: THREE.Euler,
      activeHeight: number,
      pourTiltZ: number
    ) => {
      if (this.activeTool === tool) {
        const targetY = this.isPointerDown && tool === 'whisk' ? 0.24 : activeHeight;
        obj.position.lerp(
          new THREE.Vector3(this.pointerWorld.x, targetY, this.pointerWorld.z),
          damp
        );
        const tilt = this.isPointerDown ? pourTiltZ : 0.12;
        obj.rotation.x += (0 - obj.rotation.x) * damp;
        obj.rotation.z += (tilt - obj.rotation.z) * damp;
        if (tool === 'whisk' && this.isPointerDown) {
          obj.rotation.y += dt * 14;
        }
      } else {
        obj.position.lerp(rest, damp);
        obj.rotation.x += (restRot.x - obj.rotation.x) * damp;
        obj.rotation.y += (restRot.y - obj.rotation.y) * damp;
        obj.rotation.z += (restRot.z - obj.rotation.z) * damp;
      }
    };

    animateTool(this.mixBag, 'mix', this.restPos.mix, new THREE.Euler(0, 0.25, 0), 1.02, -1.25);
    animateTool(this.milkCarton, 'milk', this.restPos.milk, new THREE.Euler(0, 0.35, 0), 0.96, -1.35);
    if (state.eggRemaining > 0) {
      animateTool(this.eggMesh, 'egg', this.restPos.egg, new THREE.Euler(0, 0, 0), 0.85, 0.2);
    }
    animateTool(
      this.whisk,
      'whisk',
      this.restPos.whisk,
      new THREE.Euler(Math.PI * 0.48, 0.4, 0.2),
      0.56,
      0.08
    );

    // --- Update Bowl Visual Contents ---
    this.syncBowlVisuals(state, elapsed);
  }

  private syncBowlVisuals(state: CookingState, elapsed: number): void {
    const totalVol = state.mixAmount * 0.48 + state.milkAmount * 0.52 + state.eggInBowl * 0.25;
    const liquidLevel = Math.min(0.42, 0.08 + totalVol * 0.17);

    // Flour mound shrinks away into smooth creamy batter as mixProgress approaches 1
    const showFlour = state.mixAmount > 0.02 && (state.milkAmount < 0.08 || state.mixProgress < 0.88);
    this.flourMound.visible = showFlour;
    if (showFlour) {
      const dissolve = state.milkAmount > 0.08 ? 1 - state.mixProgress * 0.95 : 1;
      const sx = Math.min(1.18, 0.35 + state.mixAmount * 0.52) * dissolve;
      const sy = Math.min(0.95, 0.22 + state.mixAmount * 0.42) * dissolve;
      this.flourMound.scale.set(Math.max(0.01, sx), Math.max(0.01, sy), Math.max(0.01, sx));
    }

    // Liquid / batter surface
    const hasLiquid = state.milkAmount > 0.02 || (state.eggInBowl > 0 && state.mixProgress > 0.15);
    this.batterLiquid.visible = hasLiquid;
    if (hasLiquid) {
      this.batterLiquid.position.y = liquidLevel;
      const radScale = Math.min(1.15, 0.72 + liquidLevel * 1.15);
      this.batterLiquid.scale.set(radScale, 1, radScale);

      // Blend batter color smoothly: pure milk white -> creamy golden pancake batter as yolk & mix blend!
      const cWhite = new THREE.Color('#ffffff');
      const cNoEgg = new THREE.Color('#f8efd7');
      const cEggOnly = new THREE.Color(state.isTwinEgg ? '#ffbe2e' : '#ffd04d');
      const cPerfect = new THREE.Color(state.isTwinEgg ? '#fce086' : '#fae4a8');

      let targetCol = cWhite;
      if (state.mixAmount < 0.08 && state.milkAmount < 0.08 && state.eggInBowl > 0) {
        targetCol = cEggOnly;
      } else if (state.eggInBowl > 0) {
        targetCol = cWhite.clone().lerp(cPerfect, Math.min(1, state.mixProgress * 1.15));
      } else if (state.mixAmount > 0.08) {
        targetCol = cWhite.clone().lerp(cNoEgg, Math.min(1, state.mixProgress * 1.1));
      }
      this.batterMat.color.copy(targetCol);
      this.batterMat.roughness = 0.1 + state.mixProgress * 0.12;
    }

    // Intact yolk floats visibly until whisked past 0.45
    const showYolk = state.eggInBowl > 0 && state.mixProgress < 0.55;
    this.bowlYolkGroup.visible = showYolk;
    if (showYolk) {
      const fade = 1 - state.mixProgress / 0.55;
      this.bowlYolkGroup.position.y = Math.max(0.07, liquidLevel + 0.012);
      this.bowlEggYolk.scale.set(fade, 0.62 * fade, fade);
      if (this.bowlEggYolk2.visible) {
        this.bowlEggYolk2.scale.set(fade, 0.62 * fade, fade);
      }
      this.bowlEggWhite.scale.setScalar(fade);
      this.bowlYolkGroup.rotation.y = elapsed * (this.isPointerDown && this.activeTool === 'whisk' ? 5 : 0.2);
    }

    // Floating flour lumps visible while batter is only half-mixed
    const showLumps = state.mixAmount > 0.12 && state.milkAmount > 0.12 && state.mixProgress < 0.78;
    for (let i = 0; i < this.lumpMeshes.length; i++) {
      const m = this.lumpMeshes[i];
      m.visible = showLumps;
      if (showLumps) {
        const s = Math.max(0.1, 1 - state.mixProgress / 0.78);
        m.scale.set(s, s * 0.45, s);
        const a = (i / this.lumpMeshes.length) * Math.PI * 2 + elapsed * (state.mixProgress * 1.5);
        const r = 0.14 + (i % 3) * 0.08;
        m.position.set(
          this.bowlCenter.x + Math.cos(a) * r,
          liquidLevel + 0.02,
          this.bowlCenter.z + Math.sin(a) * r
        );
      }
    }
  }
}
