import * as THREE from 'three';
import { BakeTool, CookingState, HeatLevel, classifyBatter } from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { HotcakeMesh, SteamSmokeSystem } from '../scene/FoodModels';
import { StoveRig } from './StoveRig';
import { StageToastCallback } from './MixStage';

export class BakeStage {
  public group = new THREE.Group();
  public activeTool: BakeTool = 'ladle';
  public hotcake: HotcakeMesh;

  // Interactive flip power (0..1) while charging spatula flip
  public isChargingFlip = false;
  public flipCharge = 0;

  private stove: StoveRig;
  private particles: SteamSmokeSystem;
  private sound: SoundEngine;
  private onToast: StageToastCallback;

  // Ladle (おたま) & batter visual inside ladle
  private ladleGroup = new THREE.Group();
  private ladleBatter: THREE.Mesh;
  private ladleBatterMat: THREE.MeshPhysicalMaterial;
  private pourStream: THREE.Mesh;
  private pourStreamMat: THREE.MeshPhysicalMaterial;

  // Spatula (フライ返し)
  private spatulaGroup = new THREE.Group();

  // Spilled batter on stove (if poured outside skillet!)
  private spilledBatter: THREE.Mesh;

  // Aiming ring
  private aimRing: THREE.Mesh;

  // Flip physics animation
  private isFlipping = false;
  private flipTime = 0;
  private flipDuration = 0.72;
  private flipStartPos = new THREE.Vector3();
  private flipEndPos = new THREE.Vector3();
  private flipApexY = 1.25;
  private flipStartRotX = 0;
  private flipTargetRotX = 0;
  private flipWillLandOnDesk = false;

  // Pointer & cooldowns
  private pointerWorld = new THREE.Vector3(0.05, 0.45, 0);
  private isPointerDown = false;
  private textureTimer = 0;
  private soundCooldown = 0;
  private stuckStruggleCount = 0;
  private announcedBubbles = false;
  private announcedBurn = false;
  private announcedCharcoal = false;
  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.42);

  constructor(
    stove: StoveRig,
    particles: SteamSmokeSystem,
    sound: SoundEngine,
    onToast: StageToastCallback
  ) {
    this.stove = stove;
    this.particles = particles;
    this.sound = sound;
    this.onToast = onToast;

    this.hotcake = new HotcakeMesh(2026);
    this.hotcake.group.visible = false;
    this.group.add(this.hotcake.group);

    this.buildLadle();
    this.buildSpatula();

    this.ladleBatterMat = new THREE.MeshPhysicalMaterial({
      color: '#fae4a8',
      roughness: 0.14,
      clearcoat: 0.85,
    });
    this.ladleBatter = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 20, 12, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      this.ladleBatterMat
    );
    this.ladleBatter.rotation.x = Math.PI;
    this.ladleBatter.position.set(0, 0.01, 0);
    this.ladleGroup.add(this.ladleBatter);

    this.pourStreamMat = new THREE.MeshPhysicalMaterial({
      color: '#fae4a8',
      roughness: 0.14,
      clearcoat: 0.9,
    });
    this.pourStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.048, 0.55, 14),
      this.pourStreamMat
    );
    this.pourStream.visible = false;
    this.group.add(this.pourStream);

    this.spilledBatter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.014, 24),
      this.pourStreamMat
    );
    this.spilledBatter.position.set(-0.75, 0.25, 0.58);
    this.spilledBatter.visible = false;
    this.group.add(this.spilledBatter);

    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.085, 0.12, 24),
      new THREE.MeshBasicMaterial({
        color: '#f2b857',
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
      })
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 0.42;
    this.group.add(this.aimRing);
  }

  private buildLadle(): void {
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#dde2e8',
      roughness: 0.22,
      metalness: 0.82,
    });
    const cup = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 24, 14, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      metalMat
    );
    cup.castShadow = true;

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.65, 12), metalMat);
    handle.position.set(0.3, 0.14, 0);
    handle.rotation.z = -1.15;

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: '#f3a496', roughness: 0.35 })
    );
    grip.position.set(0.56, 0.26, 0);
    grip.rotation.z = -1.15;

    this.ladleGroup.add(cup, handle, grip);
    this.ladleGroup.position.set(1.25, 0.95, 0.2);
    this.group.add(this.ladleGroup);
  }

  private buildSpatula(): void {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.016, 0.36),
      new THREE.MeshStandardMaterial({ color: '#42464d', roughness: 0.38, metalness: 0.35 })
    );
    blade.castShadow = true;

    // Cute vent slots on spatula blade
    const slotMat = new THREE.MeshBasicMaterial({ color: '#202226' });
    for (let i = -1; i <= 1; i++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.2), slotMat);
      slot.position.set(i * 0.075, 0, -0.02);
      blade.add(slot);
    }

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.36, 12),
      new THREE.MeshStandardMaterial({ color: '#d8dee6', roughness: 0.2, metalness: 0.85 })
    );
    stem.rotation.x = Math.PI * 0.36;
    stem.position.set(0, 0.11, 0.3);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.03, 0.28, 14),
      new THREE.MeshStandardMaterial({ color: '#9cd8c0', roughness: 0.32 })
    );
    grip.rotation.x = Math.PI * 0.36;
    grip.position.set(0, 0.24, 0.56);

    this.spatulaGroup.add(blade, stem, grip);
    this.spatulaGroup.position.set(1.38, 0.12, 0.65);
    this.group.add(this.spatulaGroup);
  }

  public enterStage(state: CookingState): void {
    this.stove.isOnTowel = false;
    this.activeTool = state.hasPancakeOnPan ? 'spatula' : 'ladle';
    this.isPointerDown = false;
    this.isChargingFlip = false;
    this.flipCharge = 0;
    this.isFlipping = false;
    this.pourStream.visible = false;
    this.syncLadleColor(state);

    if (state.hasPancakeOnPan) {
      this.hotcake.group.visible = true;
      this.hotcake.applyCookingState(state, !state.isFlipped);
    } else {
      this.hotcake.group.visible = false;
    }
  }

  public reset(): void {
    this.activeTool = 'ladle';
    this.isPointerDown = false;
    this.isChargingFlip = false;
    this.flipCharge = 0;
    this.isFlipping = false;
    this.stuckStruggleCount = 0;
    this.hotcake.group.visible = false;
    this.hotcake.group.rotation.set(0, 0, 0);
    this.spilledBatter.visible = false;
    this.pourStream.visible = false;
    this.announcedBubbles = false;
    this.announcedBurn = false;
    this.announcedCharcoal = false;
  }

  private syncLadleColor(state: CookingState): void {
    const archetype = classifyBatter(state);
    this.ladleBatter.visible = archetype !== 'empty';
    const col =
      archetype === 'egg_only'
        ? state.isTwinEgg
          ? '#ffbe2b'
          : '#ffcf48'
        : archetype === 'milk_only'
          ? '#ffffff'
          : archetype === 'mix_only'
            ? '#f8f3e4'
            : archetype === 'no_egg'
              ? '#f7edd3'
              : state.isTwinEgg && state.eggInBowl > 0
                ? '#fce086'
                : '#fae4a8';
    this.ladleBatterMat.color.set(col);
    this.pourStreamMat.color.set(col);
  }

  public setTool(tool: BakeTool): void {
    this.activeTool = tool;
    this.isPointerDown = false;
    this.isChargingFlip = false;
    this.flipCharge = 0;
    this.pourStream.visible = false;
    this.sound.playPop(560);
  }

  public setHeat(level: HeatLevel, state: CookingState): void {
    const wasOff = state.heatLevel === 0;
    state.heatLevel = level;
    this.sound.playGasClick(wasOff && level > 0);
  }

  public startFlipCharge(state: CookingState): void {
    if (this.isFlipping) return;
    if (!state.hasPancakeOnPan || state.landedOnDesk) {
      this.onToast(
        state.landedOnDesk
          ? '机の上に落ちちゃってるので返せません…！（そのままお皿に盛れますよ）'
          : 'まずはおたまで生地を流しましょう♪'
      );
      return;
    }
    this.activeTool = 'spatula';
    this.isChargingFlip = true;
    this.flipCharge = 0;
  }

  public releaseFlipCharge(state: CookingState): void {
    if (!this.isChargingFlip) return;
    this.isChargingFlip = false;
    const power = this.flipCharge;
    this.flipCharge = 0;
    this.executeFlip(power, state);
  }

  private executeFlip(power: number, state: CookingState): void {
    if (this.isFlipping || !state.hasPancakeOnPan || state.landedOnDesk) return;

    const currentBottomCook = state.isFlipped ? state.sideBCook : state.sideACook;
    const archetype = classifyBatter(state);

    // Liquid milk puddle cannot be flipped solidly!
    if (archetype === 'milk_only' && currentBottomCook < 1.35) {
      this.sound.playLiquidPour();
      this.onToast('パシャッ！ 液体のミルクなのでフライ返しでひっくり返せません…！');
      return;
    }

    // Cast-iron sticking physics when cooked without forming an oil film (油膜)!
    const noOilFilm = state.oilFilmQuality < 0.45 && archetype !== 'mix_only' && archetype !== 'milk_only';
    if (noOilFilm && currentBottomCook >= 0.22) {
      const severeStick = state.oilFilmQuality < 0.2;
      if (severeStick && this.stuckStruggleCount === 0) {
        // First pull fails — glued firmly to the bare cast-iron skillet!
        this.stuckStruggleCount += 1;
        state.stuckDamage = Math.min(1, state.stuckDamage + 0.55);
        this.hotcake.applyCookingState(state, !state.isFlipped);
        this.sound.playLand(false);
        this.isFlipping = true;
        this.flipTime = 0;
        this.flipDuration = 0.28;
        this.flipStartPos.copy(this.hotcake.group.position);
        this.flipEndPos.copy(this.hotcake.group.position);
        this.flipApexY = this.flipStartPos.y + 0.06;
        this.flipStartRotX = this.hotcake.group.rotation.x;
        this.flipTargetRotX = this.flipStartRotX;
        this.flipWillLandOnDesk = false;
        this.onToast('ガガッ！！ 油膜がなくて鉄フライパンにガッチリこべりついて剥がれません！（もう一回でムリヤリ剥がせます）');
        return;
      }

      // Second pull (or moderate sticking) rips it off the pan, leaving torn crust scraps glued to the iron!
      state.stuckDamage = Math.min(1, state.stuckDamage + (severeStick ? 0.55 : 0.42));
      this.stuckStruggleCount = 0;
      this.onToast(
        severeStick
          ? 'ビリビリッ！！ 生地の底がフライパンにこべりついてボロボロに剥がれました…！'
          : 'ベリッ…油膜が足りなくて少しこべりついちゃいました！'
      );
    }

    // Dry flour heap puffs dust everywhere when flipped!
    if (archetype === 'mix_only') {
      this.particles.emit(
        new THREE.Vector3(this.hotcake.group.position.x, this.hotcake.group.position.y + 0.14, this.hotcake.group.position.z),
        'flour',
        12
      );
      this.onToast('バッサァ！！ 粉が舞い上がりました…！（水分がないので固まりません）');
    }

    // Super forgiving flip: quick tap or gentle hold (0.0..0.86) ALWAYS flips smoothly!
    // Only deliberately holding all the way into the red zone (> 0.86) launches it off the pan!
    const launchOut = power > 0.86;
    this.sound.playFlip(launchOut);

    if (currentBottomCook < 0.2 && archetype !== 'mix_only') {
      state.earlyFlipSplat = true;
      this.onToast(
        launchOut
          ? 'うわぁぁぁ！！ 勢いよく机の彼方へ飛んでいきました！！'
          : 'あっ、まだ生焼けのうちに返しちゃった…！'
      );
    } else if (launchOut) {
      this.onToast('全力フリップ！！ フライパンを飛び出して机に着地しました！！');
    }

    state.isFlipped = !state.isFlipped;
    state.flipCount += 1;

    this.isFlipping = true;
    this.flipTime = 0;
    this.flipDuration = launchOut ? 0.92 : 0.64;
    this.flipStartPos.copy(this.hotcake.group.position);
    this.flipWillLandOnDesk = launchOut;

    if (launchOut) {
      this.flipEndPos.set(-1.38, 0.06, 0.68);
      this.flipApexY = 1.85;
      this.flipStartRotX = this.hotcake.group.rotation.x;
      this.flipTargetRotX = this.flipStartRotX + Math.PI * 3;
    } else {
      const baseH = this.hotcake.getCurrentHeight();
      this.flipEndPos.set(
        this.stove.panCenter.x + state.pourOffsetX * 0.75,
        this.stove.getCookingSurfaceY() + baseH * 0.5,
        this.stove.panCenter.z + state.pourOffsetZ * 0.75
      );
      this.flipApexY = 1.05 + Math.min(0.4, power * 0.45);
      this.flipStartRotX = this.hotcake.group.rotation.x;
      // Dry flour heap stays upright like a loose powder pile instead of flipping cleanly like a solid cake
      this.flipTargetRotX = archetype === 'mix_only' ? 0 : state.isFlipped ? Math.PI : Math.PI * 2;
    }
  }

  private updatePointer(ndc: THREE.Vector2, camera: THREE.Camera): void {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.aimPlane, hit)) {
      hit.x = Math.max(-1.55, Math.min(1.55, hit.x));
      hit.z = Math.max(-0.85, Math.min(0.95, hit.z));
      this.pointerWorld.copy(hit);
    }
  }

  private isOverPan(pt: THREE.Vector3): boolean {
    const p = this.stove.panCenter;
    return Math.hypot(pt.x - p.x, pt.z - p.z) <= this.stove.panRadius * 0.85;
  }

  public onPointerMove(ndc: THREE.Vector2, camera: THREE.Camera): void {
    this.updatePointer(ndc, camera);
  }

  public onPointerDown(ndc: THREE.Vector2, camera: THREE.Camera, state: CookingState): void {
    this.updatePointer(ndc, camera);
    this.isPointerDown = true;

    if (this.activeTool === 'ladle') {
      if (classifyBatter(state) === 'empty') {
        this.onToast('あれっ…ボウルが空っぽです！エア焼きになっちゃいますよ！？');
      }
    } else if (this.activeTool === 'spatula') {
      this.startFlipCharge(state);
    }
  }

  public onPointerUp(state: CookingState): void {
    this.isPointerDown = false;
    this.pourStream.visible = false;
    if (this.isChargingFlip) {
      this.releaseFlipCharge(state);
    }
  }

  public update(dt: number, elapsed: number, state: CookingState): void {
    this.soundCooldown = Math.max(0, this.soundCooldown - dt);
    const overPan = this.isOverPan(this.pointerWorld);
    const archetype = classifyBatter(state);

    // Aim ring shown only when holding ladle
    this.aimRing.visible = this.activeTool === 'ladle' && !state.landedOnDesk;
    this.aimRing.position.set(this.pointerWorld.x, overPan ? 0.41 : 0.25, this.pointerWorld.z);
    (this.aimRing.material as THREE.MeshBasicMaterial).color.set(overPan ? '#78c9a3' : '#f28b79');

    // --- Pouring Batter with Ladle ---
    if (this.isPointerDown && this.activeTool === 'ladle' && archetype !== 'empty') {
      const rate = dt * 0.62;
      if (archetype === 'mix_only') {
        // Dry flour pours as dusty white powder particles, NOT a liquid stream!
        this.pourStream.visible = false;
        this.particles.emit(
          new THREE.Vector3(this.pointerWorld.x, 0.78, this.pointerWorld.z),
          'flour',
          3
        );
      } else {
        this.pourStream.visible = true;
        this.pourStream.position.set(this.pointerWorld.x, 0.66, this.pointerWorld.z);
      }

      if (overPan) {
        if (!state.hasPancakeOnPan) {
          state.hasPancakeOnPan = true;
          state.pourOffsetX = Math.max(-0.24, Math.min(0.24, this.pointerWorld.x - this.stove.panCenter.x));
          state.pourOffsetZ = Math.max(-0.24, Math.min(0.24, this.pointerWorld.z - this.stove.panCenter.z));
          this.hotcake.group.visible = true;
          this.hotcake.group.rotation.set(0, 0, 0);
          if (archetype === 'mix_only') {
            this.onToast('サラサラ…粉だけをフライパンに盛っています！（これ大丈夫かな…？）');
          } else if (archetype === 'milk_only') {
            this.onToast('トポトポ…牛乳だけをフライパンに注ぎました！ホットミルク作りかな？');
          } else if (archetype === 'egg_only' && state.milkAmount < 0.04 && state.mixProgress < 0.15) {
            this.onToast('ジュッ！…あれ？これホットケーキじゃなくて目玉焼きでは！？');
          }
        }
        state.pouredAmount = Math.min(1.5, state.pouredAmount + rate);
        this.hotcake.applyCookingState(state, !state.isFlipped);
      } else {
        state.pouredOutsidePan += rate;
        this.spilledBatter.position.set(this.pointerWorld.x, 0.248, this.pointerWorld.z);
        this.spilledBatter.visible = true;
        const s = Math.min(1.8, 0.35 + state.pouredOutsidePan * 1.1);
        this.spilledBatter.scale.set(s, 1, s * 0.9);
        if (state.pouredOutsidePan > 0.16 && state.pouredOutsidePan - rate <= 0.16) {
          this.onToast('あわわ！ 生地がフライパンの外に垂れちゃってます！');
        }
      }

      if (this.soundCooldown <= 0) {
        if (archetype === 'mix_only') {
          this.sound.playPowderPour();
        } else {
          this.sound.playLiquidPour();
        }
        this.soundCooldown = 0.095;
      }
    } else {
      this.pourStream.visible = false;
    }

    // --- Flip Charge Bar (slow, relaxed charge so normal flips are super easy!) ---
    if (this.isChargingFlip) {
      this.flipCharge = Math.min(1, this.flipCharge + dt * 0.45);
    }

    // --- Flip Physics Animation ---
    if (this.isFlipping) {
      this.flipTime += dt;
      const t = Math.min(1, this.flipTime / this.flipDuration);
      const pos = new THREE.Vector3().lerpVectors(this.flipStartPos, this.flipEndPos, t);
      // Parabolic arc height
      const arc = 4 * t * (1 - t);
      const linearY = this.flipStartPos.y + (this.flipEndPos.y - this.flipStartPos.y) * t;
      pos.y = linearY + arc * (this.flipApexY - linearY);
      this.hotcake.group.position.copy(pos);
      this.hotcake.group.rotation.x =
        this.flipStartRotX + (this.flipTargetRotX - this.flipStartRotX) * t;

      if (t >= 1) {
        this.isFlipping = false;
        this.sound.playLand(this.flipWillLandOnDesk);
        if (this.flipWillLandOnDesk) {
          state.landedOnDesk = true;
          this.hotcake.group.rotation.z = 0.08;
        } else {
          const arch = classifyBatter(state);
          this.hotcake.group.rotation.x =
            arch === 'mix_only' || arch === 'milk_only' ? 0 : state.isFlipped ? Math.PI : 0;
        }
        this.hotcake.applyCookingState(state, !state.isFlipped && state.flipCount === 0);
      }
    }

    // --- Cooking Physics (when pancake is resting on the cast-iron skillet!) ---
    let sizzle = 0;
    if (state.hasPancakeOnPan && !this.isFlipping && !state.landedOnDesk) {
      const baseH = this.hotcake.getCurrentHeight();
      this.hotcake.group.position.set(
        this.stove.panCenter.x + state.pourOffsetX,
        this.stove.getCookingSurfaceY() + baseH * 0.5,
        this.stove.panCenter.z + state.pourOffsetZ
      );

      if (state.panTemp > 82) {
        state.cookTime += dt;
        // Relaxed cooking pace: ~15s at ideal 150°C to hit golden perfection; high heat still chars!
        const tempFactor = Math.max(0, (state.panTemp - 82) / 72);
        const cookRate = 0.062 * Math.pow(tempFactor, 1.34);

        if (!state.isFlipped) {
          state.sideACook = Math.min(2.6, state.sideACook + cookRate * dt);
          // Bubbles appear on the raw top side as side A cooks!
          state.bubbleProgress = Math.min(1, state.bubbleProgress + cookRate * dt * 1.12);
        } else {
          state.sideBCook = Math.min(2.6, state.sideBCook + cookRate * dt);
        }
        state.internalCook = Math.min(1.6, state.internalCook + cookRate * dt * 0.62);

        // Fluffy rise (膨らみ)! Twin Egg puffs up extra tall & airy!
        const twinRiseBoost = state.isTwinEgg && state.eggInBowl > 0 ? 1.25 : 1.0;
        const maxRise =
          archetype === 'normal'
            ? 1.0 * twinRiseBoost
            : archetype === 'thick'
              ? 0.9 * twinRiseBoost
              : archetype === 'no_egg'
                ? 0.58
                : archetype === 'mix_only' || archetype === 'egg_only' || archetype === 'milk_only'
                  ? 0
                  : 0.25 * twinRiseBoost;
        state.riseAmount = Math.min(
          maxRise,
          state.riseAmount + dt * 0.08 * twinRiseBoost * Math.min(1.5, tempFactor)
        );

        // Sizzle intensity
        sizzle = Math.min(1, 0.15 + tempFactor * 0.42);

        // Emit delicious white steam or ominous black smoke!
        const activeSideCook = state.isFlipped ? state.sideBCook : state.sideACook;
        if (activeSideCook > 1.55) {
          if (Math.random() < dt * (activeSideCook > 1.9 ? 14 : 6)) {
            this.particles.emit(
              new THREE.Vector3(this.hotcake.group.position.x, this.hotcake.group.position.y + 0.1, this.hotcake.group.position.z),
              'smoke',
              1
            );
          }
        } else if (state.panTemp > (archetype === 'milk_only' ? 88 : 115) && Math.random() < dt * 4.5) {
          this.particles.emit(
            new THREE.Vector3(this.hotcake.group.position.x, this.hotcake.group.position.y + 0.08, this.hotcake.group.position.z),
            'steam',
            1
          );
        }

        // Cozy helpful cues
        if (
          !this.announcedBubbles &&
          !state.isFlipped &&
          state.bubbleProgress > 0.72 &&
          archetype !== 'mix_only' &&
          archetype !== 'milk_only'
        ) {
          this.announcedBubbles = true;
          this.onToast('表面にプツプツ気泡が出てきました！そろそろ返しどきですよ♪');
        }
        if (!this.announcedBurn && activeSideCook > 1.48) {
          this.announcedBurn = true;
          this.onToast('ちょ、ちょっと香ばしすぎる匂いが…！焦げ始めてます！');
        }
        if (!this.announcedCharcoal && activeSideCook > 1.98) {
          this.announcedCharcoal = true;
          this.onToast('真っ黒な炭になってしまいました…！（でも盛り付けはできます）');
        }

        // Refresh high-res canvas texture ~10 times/sec for buttery smooth cooking visuals
        this.textureTimer += dt;
        if (this.textureTimer >= 0.09) {
          this.textureTimer = 0;
          this.hotcake.applyCookingState(state, !state.isFlipped && state.flipCount === 0);
        }
      }
    }

    this.sound.setContinuousAudio(sizzle, state.heatLevel);

    // --- Smoothly Animate Ladle & Spatula ---
    const damp = 1 - Math.exp(-dt * 12);
    if (this.activeTool === 'ladle') {
      this.ladleGroup.position.lerp(
        new THREE.Vector3(this.pointerWorld.x, 0.96, this.pointerWorld.z),
        damp
      );
      const tilt = this.isPointerDown ? 1.15 : 0.08;
      this.ladleGroup.rotation.x += (tilt - this.ladleGroup.rotation.x) * damp;
    } else {
      this.ladleGroup.position.lerp(new THREE.Vector3(1.52, 0.72, -0.45), damp);
      this.ladleGroup.rotation.x += (0 - this.ladleGroup.rotation.x) * damp;
    }

    if (this.activeTool === 'spatula') {
      const targetPos = this.isChargingFlip
        ? new THREE.Vector3(
            this.stove.panCenter.x + state.pourOffsetX,
            this.stove.getCookingSurfaceY() + 0.02 - this.flipCharge * 0.02,
            this.stove.panCenter.z + state.pourOffsetZ + 0.25
          )
        : new THREE.Vector3(this.pointerWorld.x, 0.56, this.pointerWorld.z + 0.28);
      this.spatulaGroup.position.lerp(targetPos, damp);
      const shake = this.isChargingFlip ? Math.sin(elapsed * 45) * 0.03 * this.flipCharge : 0;
      this.spatulaGroup.rotation.z = shake;
      this.spatulaGroup.rotation.x += ((this.isChargingFlip ? -0.18 : 0.12) - this.spatulaGroup.rotation.x) * damp;
    } else {
      this.spatulaGroup.position.lerp(new THREE.Vector3(1.42, 0.12, 0.65), damp);
      this.spatulaGroup.rotation.x += (0 - this.spatulaGroup.rotation.x) * damp;
      this.spatulaGroup.rotation.z += (0 - this.spatulaGroup.rotation.z) * damp;
    }
  }
}
