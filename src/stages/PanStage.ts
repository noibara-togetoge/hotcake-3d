import * as THREE from 'three';
import { CookingState, HeatLevel, PanTool } from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { createCuteLabelTexture } from '../scene/ProceduralTextures';
import { SteamSmokeSystem } from '../scene/FoodModels';
import { StoveRig } from './StoveRig';
import { StageToastCallback } from './MixStage';

export class PanStage {
  public group = new THREE.Group();
  public activeTool: PanTool = 'oil';

  private stove: StoveRig;
  private sound: SoundEngine;
  private onToast: StageToastCallback;
  private particles: SteamSmokeSystem;

  // Cute Salad Oil Bottle
  private oilBottle = new THREE.Group();
  private oilStream: THREE.Mesh;
  private aimRing: THREE.Mesh;

  private oilRestPos = new THREE.Vector3(1.42, 0.32, 0.32);
  private pointerWorld = new THREE.Vector3(0.05, 0.5, 0);
  private isPointerDown = false;
  private soundCooldown = 0;
  private announcedOilFilm = false;
  private announcedCooled = false;
  private announcedFlare = false;
  private raycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45);

  constructor(stove: StoveRig, particles: SteamSmokeSystem, sound: SoundEngine, onToast: StageToastCallback) {
    this.stove = stove;
    this.particles = particles;
    this.sound = sound;
    this.onToast = onToast;

    this.buildOilBottle();

    this.oilStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.022, 0.58, 10),
      new THREE.MeshPhysicalMaterial({
        color: '#f7d560',
        roughness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.oilStream.visible = false;
    this.group.add(this.oilStream);

    this.aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.075, 0.11, 24),
      new THREE.MeshBasicMaterial({
        color: '#f2b857',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimRing.position.y = 0.41;
    this.group.add(this.aimRing);
  }

  private buildOilBottle(): void {
    const bottleMat = new THREE.MeshPhysicalMaterial({
      color: '#fae084',
      roughness: 0.1,
      transmission: 0.5,
      thickness: 0.25,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.44, 24), bottleMat);
    body.castShadow = true;

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 0.16, 20), bottleMat);
    neck.position.y = 0.29;

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: '#f2a444', roughness: 0.35 })
    );
    cap.position.y = 0.4;

    const labelTex = createCuteLabelTexture('#fff9e2', '#f2b84b', 'サラダ油', 'COOKING OIL', '🫒');
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.146, 0.148, 0.22, 24, 1, true),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45 })
    );
    label.rotation.y = -Math.PI * 0.5;

    this.oilBottle.add(body, neck, cap, label);
    this.oilBottle.position.copy(this.oilRestPos);
    this.group.add(this.oilBottle);
  }

  public reset(): void {
    this.activeTool = 'oil';
    this.isPointerDown = false;
    this.stove.isOnTowel = false;
    this.oilStream.visible = false;
    this.announcedOilFilm = false;
    this.announcedCooled = false;
    this.announcedFlare = false;
  }

  public setTool(tool: PanTool): void {
    this.activeTool = tool;
    this.isPointerDown = false;
    this.oilStream.visible = false;
    if (tool !== 'towel') {
      this.stove.isOnTowel = false;
    }
    this.sound.playPop(540);
  }

  public setHeat(level: HeatLevel, state: CookingState): void {
    const wasOff = state.heatLevel === 0;
    state.heatLevel = level;
    this.sound.playGasClick(wasOff && level > 0);
  }

  public setCoolOnTowel(cooling: boolean, state: CookingState): void {
    const started = cooling && !this.stove.isOnTowel;
    this.stove.isOnTowel = cooling;
    if (started) {
      state.cooledOnTowel = true;
      if (state.panTemp > 110) {
        this.sound.playTowelSizzle();
        this.particles.emit(
          new THREE.Vector3(this.stove.towelPos.x, 0.2, this.stove.towelPos.z),
          'towel_burst',
          10
        );
      } else {
        this.sound.playPop(340);
        this.onToast('まだ冷たいフライパンを濡れ布巾にのせてます…（しん…）');
      }
    }
  }

  private updatePointer(ndc: THREE.Vector2, camera: THREE.Camera): void {
    this.raycaster.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.aimPlane, hit)) {
      hit.x = Math.max(-1.6, Math.min(1.6, hit.x));
      hit.z = Math.max(-0.9, Math.min(1.0, hit.z));
      this.pointerWorld.copy(hit);
    }
  }

  private isOverPan(pt: THREE.Vector3): boolean {
    const p = this.stove.skilletGroup.position;
    return Math.hypot(pt.x - p.x, pt.z - p.z) <= this.stove.panRadius * 0.92;
  }

  public onPointerMove(ndc: THREE.Vector2, camera: THREE.Camera): void {
    this.updatePointer(ndc, camera);
  }

  public onPointerDown(ndc: THREE.Vector2, camera: THREE.Camera, state: CookingState): void {
    this.updatePointer(ndc, camera);
    this.isPointerDown = true;

    // Clicking on the wet towel directly also toggles cooling!
    const distTowel = Math.hypot(
      this.pointerWorld.x - this.stove.towelPos.x,
      this.pointerWorld.z - this.stove.towelPos.z
    );
    if (distTowel < 0.55) {
      this.setCoolOnTowel(!this.stove.isOnTowel, state);
      this.isPointerDown = false;
    }
  }

  public onPointerUp(): void {
    this.isPointerDown = false;
    this.oilStream.visible = false;
  }

  public update(dt: number, elapsed: number, state: CookingState): void {
    this.soundCooldown = Math.max(0, this.soundCooldown - dt);
    const overPan = this.isOverPan(this.pointerWorld);

    this.aimRing.visible = this.activeTool === 'oil';
    this.aimRing.position.set(this.pointerWorld.x, overPan ? 0.41 : 0.25, this.pointerWorld.z);
    (this.aimRing.material as THREE.MeshBasicMaterial).color.set(overPan ? '#f5c04e' : '#f28b79');

    // Pouring oil
    if (this.isPointerDown && this.activeTool === 'oil') {
      const rate = dt * 0.48;
      this.oilStream.visible = true;
      this.oilStream.position.set(this.pointerWorld.x, 0.66, this.pointerWorld.z);

      if (overPan) {
        state.oilAmount = Math.min(1.8, state.oilAmount + rate);
        if (state.oilAmount > 1.15 && state.oilAmount - rate <= 1.15) {
          this.onToast('あ、油たっぷりすぎかも…！揚げ物になりそう！');
        }
      } else {
        state.oilSpilledOnStove += rate;
        if (state.oilSpilledOnStove > 0.18 && state.oilSpilledOnStove - rate <= 0.18) {
          this.onToast('あっ、コンロに油がこぼれてますよ〜！');
        }
      }
      if (this.soundCooldown <= 0) {
        this.sound.playLiquidPour();
        this.soundCooldown = 0.09;
      }
    } else {
      this.oilStream.visible = false;
    }

    // Animate oil bottle smoothly
    const damp = 1 - Math.exp(-dt * 12);
    if (this.activeTool === 'oil') {
      this.oilBottle.position.lerp(
        new THREE.Vector3(this.pointerWorld.x, 1.02, this.pointerWorld.z),
        damp
      );
      const tilt = this.isPointerDown ? -1.45 : 0.1;
      this.oilBottle.rotation.z += (tilt - this.oilBottle.rotation.z) * damp;
    } else {
      this.oilBottle.position.lerp(this.oilRestPos, damp);
      this.oilBottle.rotation.z += (0 - this.oilBottle.rotation.z) * damp;
    }

    // Milestones & helpful cozy notifications
    if (!this.announcedOilFilm && state.oilFilmQuality >= 0.72) {
      this.announcedOilFilm = true;
      this.onToast('つやつやの油膜ができました！濡れ布巾で少し冷ますと完璧ですよ♪');
      this.sound.playPop(740);
    }
    if (!this.announcedCooled && state.cooledProperly) {
      this.announcedCooled = true;
      this.onToast('ちょうどいい温度に冷めました！今が焼きごろです♪');
      this.sound.playPop(880);
    }
    if (!this.announcedFlare && state.oilFlareUp) {
      this.announcedFlare = true;
      this.onToast('わわっ！！油が多すぎてフランベ状態に！！火を弱めて〜！');
    }

    // Continuous audio
    const sizzle =
      state.oilAmount > 0.05 && state.panTemp > 140
        ? Math.min(0.45, ((state.panTemp - 140) / 140) * 0.4)
        : 0;
    this.sound.setContinuousAudio(sizzle, state.heatLevel);
    void elapsed;
  }
}
