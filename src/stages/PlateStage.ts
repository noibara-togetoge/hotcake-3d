import * as THREE from 'three';
import { CookingState, classifyBatter } from '../types';
import { SoundEngine } from '../audio/SoundEngine';
import { HotcakeMesh, SteamSmokeSystem } from '../scene/FoodModels';
import { createGinghamTexture } from '../scene/ProceduralTextures';

const MAX_BUTTER_PATS = 100;
const MAX_SYRUP_BEADS = 2400;

interface ButterPatBody {
  mesh: THREE.Mesh;
  targetX: number;
  targetY: number;
  targetZ: number;
  y: number;
  vy: number;
  landed: boolean;
  melt: number;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
}

export class PlateStage {
  public group = new THREE.Group();
  public platedDish: HotcakeMesh;
  public syrupDrawMode = false;
  public syrupOverflowed = false;

  private sound: SoundEngine;
  private onToast: (msg: string) => void;
  private particles = new SteamSmokeSystem();

  // Plate mesh kept for accurate 3D syrup raycasting
  private plateMesh: THREE.Mesh;

  // Dynamic stackable butter pats (up to 100 — zero visible cap!)
  private butterContainer = new THREE.Group();
  private butterGeo: THREE.BoxGeometry;
  private butterMat: THREE.MeshPhysicalMaterial;
  private butterPoolMesh: THREE.Mesh;
  private butterPoolMat: THREE.MeshPhysicalMaterial;
  private butterPile: ButterPatBody[] = [];

  // Growing maple lake inside the ceramic plate + spillover puddle on the placemat!
  private plateSyrupLake: THREE.Mesh;
  private tableOverflowGroup = new THREE.Group();
  private tableOverflowPool: THREE.Mesh;

  // Freehand 3D Maple Syrup Drawing (single-draw-call InstancedMesh!)
  private syrupInstanced: THREE.InstancedMesh;
  private syrupBeadCount = 0;
  private syrupDummy = new THREE.Object3D();
  private isDrawingSyrup = false;
  private lastDrawPos: THREE.Vector3 | null = null;
  private drawTargetPos = new THREE.Vector3(0, 0.25, 0);
  private drawSoundCooldown = 0;
  private raycaster = new THREE.Raycaster();

  // Animated maple pitcher & stream (countdown-driven so it can NEVER get stuck!)
  private pitcherGroup = new THREE.Group();
  private syrupStream: THREE.Mesh;

  private autoSyrupLevel = 0; // 0..1 classic drizzle, 1..2.15 fills plate, >2.15 overflows onto placemat!
  private autoSyrupTarget = 0;
  private autoPourTimer = 0;
  private sparkleTimer = 0;
  private steamTimer = 0;

  constructor(sound: SoundEngine, onToast: (msg: string) => void) {
    this.sound = sound;
    this.onToast = onToast;
    this.group.add(this.particles.group);

    // --- Cozy Pastel Gingham Placemat ---
    const matTex = createGinghamTexture('#f5b4aa', '#fff8f2');
    const placemat = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.014, 1.95),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85 })
    );
    placemat.position.set(0, 0.007, 0);
    placemat.receiveShadow = true;
    this.group.add(placemat);

    // --- Glossy Café Ceramic Plate ---
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#fffdf8',
      roughness: 0.14,
      metalness: 0.02,
    });
    this.plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.68, 0.085, 56), plateMat);
    this.plateMesh.position.set(0, 0.056, 0);
    this.plateMesh.castShadow = true;
    this.plateMesh.receiveShadow = true;
    this.group.add(this.plateMesh);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.89, 0.016, 12, 56),
      new THREE.MeshStandardMaterial({ color: '#f2a194', roughness: 0.22 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.102, 0);
    this.group.add(rim);

    // --- Silver Fork & Knife ---
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#e6eaef',
      roughness: 0.16,
      metalness: 0.9,
    });
    const fork = new THREE.Group();
    const fHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.56), silverMat);
    fHandle.position.z = 0.14;
    fork.add(fHandle);
    for (let i = -1; i <= 1; i++) {
      const tine = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.18), silverMat);
      tine.position.set(i * 0.022, 0, -0.22);
      fork.add(tine);
    }
    fork.position.set(-1.12, 0.026, 0.08);
    fork.rotation.y = 0.05;
    this.group.add(fork);

    const knife = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.014, 0.72), silverMat);
    knife.position.set(1.12, 0.026, 0.06);
    knife.rotation.y = -0.04;
    this.group.add(knife);

    // --- Cute Background Café Latte Cup ---
    const mugGroup = new THREE.Group();
    const mugBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.17, 0.3, 28),
      new THREE.MeshStandardMaterial({ color: '#d7efe4', roughness: 0.22 })
    );
    mugBody.position.y = 0.15;
    mugBody.castShadow = true;
    const latte = new THREE.Mesh(
      new THREE.CircleGeometry(0.18, 24),
      new THREE.MeshStandardMaterial({ color: '#c49263', roughness: 0.25 })
    );
    latte.rotation.x = -Math.PI / 2;
    latte.position.y = 0.285;
    const foamHeart = new THREE.Mesh(
      new THREE.CircleGeometry(0.075, 16),
      new THREE.MeshStandardMaterial({ color: '#fff8ec', roughness: 0.4 })
    );
    foamHeart.rotation.x = -Math.PI / 2;
    foamHeart.position.y = 0.288;
    mugGroup.add(mugBody, latte, foamHeart);
    mugGroup.position.set(1.02, 0.014, -0.78);
    this.group.add(mugGroup);

    // --- The Player's Actual Cooked Dish! ---
    this.platedDish = new HotcakeMesh(2026);
    this.group.add(this.platedDish.group);

    // --- Shared Geometry & Material for up to 100 Stackable Butter Pats ---
    this.butterGeo = new THREE.BoxGeometry(0.22, 0.068, 0.22);
    this.butterMat = new THREE.MeshPhysicalMaterial({
      color: '#ffef9f',
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.58,
      clearcoatRoughness: 0.16,
    });
    this.butterPoolMat = new THREE.MeshPhysicalMaterial({
      color: '#ffd966',
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0,
    });
    this.butterPoolMesh = new THREE.Mesh(new THREE.CircleGeometry(0.36, 36), this.butterPoolMat);
    this.butterPoolMesh.rotation.x = -Math.PI / 2;
    this.butterPoolMesh.visible = false;
    this.group.add(this.butterPoolMesh);
    this.group.add(this.butterContainer);

    // --- Standalone Auto-Syrup Puddle for Empty Plate ---
    const syrupMat = new THREE.MeshPhysicalMaterial({
      color: '#b84a06',
      emissive: '#3d1200',
      emissiveIntensity: 0.22,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transmission: 0.34,
      thickness: 0.25,
      ior: 1.48,
      transparent: true,
      opacity: 0.92,
    });

    this.plateSyrupLake = new THREE.Mesh(new THREE.CircleGeometry(0.87, 48), syrupMat);
    this.plateSyrupLake.rotation.x = -Math.PI / 2;
    this.plateSyrupLake.position.set(0, 0.101, 0);
    this.plateSyrupLake.visible = false;
    this.group.add(this.plateSyrupLake);

    // Spillover puddle onto the gingham placemat + rim drips when poured past plate capacity!
    const spillShape = new THREE.Shape();
    for (let i = 0; i <= 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = 1.06 + Math.sin(a * 3 + 0.6) * 0.14 + Math.cos(a * 5 - 0.3) * 0.08;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) spillShape.moveTo(x, y);
      else spillShape.lineTo(x, y);
    }
    const spillGeo = new THREE.ShapeGeometry(spillShape);
    spillGeo.rotateX(-Math.PI / 2);
    this.tableOverflowPool = new THREE.Mesh(spillGeo, syrupMat);
    this.tableOverflowPool.position.set(0, 0.017, 0);
    this.tableOverflowGroup.add(this.tableOverflowPool);

    const overflowAngles = [0.6, 2.2, 3.8, 5.1];
    for (const a of overflowAngles) {
      const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.075, 6, 10), syrupMat);
      drip.position.set(Math.cos(a) * 0.89, 0.06, Math.sin(a) * 0.89);
      this.tableOverflowGroup.add(drip);
    }
    this.tableOverflowGroup.visible = false;
    this.group.add(this.tableOverflowGroup);

    // --- Freehand 3D Maple Syrup Instanced Drawing Canvas ---
    const beadGeo = new THREE.SphereGeometry(0.028, 10, 8);
    this.syrupInstanced = new THREE.InstancedMesh(beadGeo, syrupMat, MAX_SYRUP_BEADS);
    this.syrupInstanced.count = 0;
    this.syrupInstanced.frustumCulled = false;
    this.syrupInstanced.castShadow = false;
    this.syrupInstanced.receiveShadow = true;
    this.group.add(this.syrupInstanced);

    // --- Cute Glass Maple Syrup Pitcher ---
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#c95c0c',
      roughness: 0.06,
      transmission: 0.55,
      thickness: 0.2,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.34, 24), glassMat);
    const spout = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 12), glassMat);
    spout.position.set(-0.1, 0.15, 0);
    spout.rotation.z = 0.7;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20),
      new THREE.MeshStandardMaterial({ color: '#d9a46c', roughness: 0.4 })
    );
    lid.position.y = 0.18;
    this.pitcherGroup.add(jug, spout, lid);
    this.pitcherGroup.position.set(0.62, 0.92, 0);
    this.pitcherGroup.visible = false;
    this.group.add(this.pitcherGroup);

    this.syrupStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.019, 0.52, 12),
      new THREE.MeshPhysicalMaterial({
        color: '#c45308',
        roughness: 0.04,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.syrupStream.position.set(0.02, 0.55, 0);
    this.syrupStream.visible = false;
    this.group.add(this.syrupStream);
  }

  private clearButterPile(): void {
    for (const pat of this.butterPile) {
      this.butterContainer.remove(pat.mesh);
    }
    this.butterPile = [];
    this.butterPoolMesh.visible = false;
  }

  public clearSyrupDrawing(state: CookingState): void {
    this.syrupBeadCount = 0;
    this.syrupInstanced.count = 0;
    this.syrupInstanced.instanceMatrix.needsUpdate = true;
    this.lastDrawPos = null;
    this.autoSyrupLevel = 0;
    this.autoSyrupTarget = 0;
    this.autoPourTimer = 0;
    this.syrupOverflowed = false;
    this.plateSyrupLake.visible = false;
    this.tableOverflowGroup.visible = false;
    this.pitcherGroup.visible = false;
    this.syrupStream.visible = false;
    state.syrupAdded = false;
    state.syrupDrawPoints = 0;
    if (this.platedDish.group.visible) {
      this.platedDish.setToppings(false, false, 0, 0, state);
    }
    this.sound.playPop(440);
  }

  public enterStage(state: CookingState): void {
    this.particles.clear();
    this.clearButterPile();
    this.syrupBeadCount = 0;
    this.syrupInstanced.count = 0;
    this.syrupInstanced.instanceMatrix.needsUpdate = true;
    this.syrupDrawMode = false;
    this.syrupOverflowed = false;
    this.isDrawingSyrup = false;
    this.lastDrawPos = null;
    this.autoSyrupLevel = 0;
    this.autoSyrupTarget = 0;
    this.autoPourTimer = 0;
    this.pitcherGroup.visible = false;
    this.syrupStream.visible = false;
    this.plateSyrupLake.visible = false;
    this.tableOverflowGroup.visible = false;

    const hasDish = state.hasPancakeOnPan && state.pouredAmount > 0.04 && classifyBatter(state) !== 'empty';
    this.platedDish.group.visible = hasDish;

    if (hasDish) {
      this.platedDish.applyCookingState(state, false);
      const h = this.platedDish.getCurrentHeight();
      this.platedDish.group.position.set(0, 0.1 + h * 0.5, 0);
      const showSideAUp = state.sideACook >= state.sideBCook;
      this.platedDish.group.rotation.set(0, 0, 0);
      const displayState: CookingState = showSideAUp
        ? { ...state, sideBCook: state.sideACook, sideACook: state.sideBCook }
        : state;
      this.platedDish.applyCookingState(displayState, false);
      this.platedDish.setToppings(false, false, 0, 0, displayState);
    }

    this.sound.setContinuousAudio(0, 0);
    this.sound.playCompleteChime();
  }

  private getSurfaceHeightAt(x: number, z: number): number {
    const hasDish = this.platedDish.group.visible;
    const dist = Math.hypot(x, z);
    if (hasDish) {
      const r = this.platedDish.getCurrentRadius();
      if (dist <= r * 0.94) {
        return 0.1 + this.platedDish.getCurrentHeight() * 1.02;
      }
    }
    return 0.102;
  }

  public addButter(state: CookingState): void {
    if (this.butterPile.length >= MAX_BUTTER_PATS) {
      // Silently respect the 100-pat cap without ever exposing the number to the player
      this.sound.playPop(520);
      return;
    }

    const idx = this.butterPile.length;
    state.butterAdded = true;
    state.butterCount = idx + 1;

    // Pat #1 lands classically right on the center; subsequent pats stack & cascade organically!
    let tx = 0.02;
    let tz = 0.01;
    if (idx > 0) {
      const goldenAngle = idx * 2.3999632;
      const spread = Math.min(0.74, 0.09 + Math.sqrt(idx) * 0.072);
      const jitter = 0.72 + Math.random() * 0.42;
      tx = Math.cos(goldenAngle) * spread * jitter;
      tz = Math.sin(goldenAngle) * spread * jitter;
      // Keep within ceramic plate radius
      const d = Math.hypot(tx, tz);
      if (d > 0.78) {
        tx = (tx / d) * 0.78;
        tz = (tz / d) * 0.78;
      }
    }

    // Find resting height atop the dish/plate OR atop any existing butter pat below!
    let restY = this.getSurfaceHeightAt(tx, tz) + 0.034;
    for (const existing of this.butterPile) {
      const hd = Math.hypot(tx - existing.targetX, tz - existing.targetZ);
      if (hd < 0.21) {
        restY = Math.max(restY, existing.targetY + 0.064);
      }
    }

    const mesh = new THREE.Mesh(this.butterGeo, this.butterMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const baseRotY = idx === 0 ? 0.28 : Math.random() * Math.PI * 2;
    const baseRotX = idx === 0 ? 0 : (Math.random() - 0.5) * 0.28;
    const baseRotZ = idx === 0 ? 0 : (Math.random() - 0.5) * 0.28;
    mesh.rotation.set(baseRotX, baseRotY, baseRotZ);

    const startY = restY + 0.58 + Math.random() * 0.16;
    mesh.position.set(tx, startY, tz);
    this.butterContainer.add(mesh);

    this.butterPile.push({
      mesh,
      targetX: tx,
      targetY: restY,
      targetZ: tz,
      y: startY,
      vy: 0,
      landed: false,
      melt: 0,
      baseRotX,
      baseRotY,
      baseRotZ,
    });

    // Show melted golden butter pool on top of dish once warm butter starts landing
    if (this.platedDish.group.visible) {
      this.butterPoolMesh.visible = true;
      this.butterPoolMesh.position.set(0, 0.1 + this.platedDish.getCurrentHeight() * 1.035, 0);
    }

    // Play cute pitched pop rising subtly in delight
    this.sound.playPop(540 + (idx % 8) * 35);
  }

  public addAutoSyrup(state: CookingState): void {
    if (this.syrupOverflowed) {
      this.onToast('お皿からメープルがこぼれちゃったので、これ以上は掛けられません！');
      return;
    }

    state.syrupAdded = true;
    // Each press adds a generous pour; around 3 presses fills the ceramic plate and spills over!
    this.autoSyrupTarget = Math.min(2.65, this.autoSyrupTarget + 0.85);
    this.autoPourTimer = Math.min(1.15, Math.max(this.autoPourTimer, 0) + 0.72);
    this.pitcherGroup.visible = true;
    this.syrupStream.visible = true;
    this.sound.playLiquidPour();
  }

  public setSyrupDrawMode(enabled: boolean): void {
    this.syrupDrawMode = enabled;
    this.isDrawingSyrup = false;
    this.lastDrawPos = null;
    if (!enabled && this.autoPourTimer <= 0) {
      this.pitcherGroup.visible = false;
      this.syrupStream.visible = false;
    }
    this.sound.playPop(enabled ? 680 : 500);
  }

  private raycastDrawSurface(ndc: THREE.Vector2, camera: THREE.Camera): THREE.Vector3 | null {
    this.raycaster.setFromCamera(ndc, camera);
    const targets: THREE.Object3D[] = [this.plateMesh];
    if (this.platedDish.group.visible) {
      targets.unshift(this.platedDish.group);
    }
    if (this.butterPile.length > 0) {
      targets.unshift(this.butterContainer);
    }
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
      const pt = hits[0].point.clone();
      // Keep drawing cleanly inside the ceramic plate rim
      if (Math.hypot(pt.x, pt.z) <= 0.88) {
        pt.y += 0.008;
        return pt;
      }
    }
    return null;
  }

  private stampSyrupBead(pos: THREE.Vector3, state: CookingState): void {
    if (this.syrupBeadCount >= MAX_SYRUP_BEADS) return;
    this.syrupDummy.position.copy(pos);
    // Slightly flattened glossy amber syrup bead
    const r = 0.88 + Math.random() * 0.24;
    this.syrupDummy.scale.set(r, 0.42 * r, r);
    this.syrupDummy.rotation.set(0, Math.random() * Math.PI, 0);
    this.syrupDummy.updateMatrix();
    this.syrupInstanced.setMatrixAt(this.syrupBeadCount, this.syrupDummy.matrix);
    this.syrupBeadCount++;
    this.syrupInstanced.count = this.syrupBeadCount;
    this.syrupInstanced.instanceMatrix.needsUpdate = true;

    state.syrupAdded = true;
    state.syrupDrawPoints = this.syrupBeadCount;
  }

  private drawStrokeTo(hit: THREE.Vector3, state: CookingState): void {
    this.drawTargetPos.copy(hit);
    if (!this.lastDrawPos) {
      this.stampSyrupBead(hit, state);
      this.lastDrawPos = hit.clone();
      return;
    }

    const dist = this.lastDrawPos.distanceTo(hit);
    const spacing = 0.017;
    if (dist < spacing) return;

    const steps = Math.min(28, Math.ceil(dist / spacing));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const p = new THREE.Vector3().lerpVectors(this.lastDrawPos, hit, t);
      this.stampSyrupBead(p, state);
    }
    this.lastDrawPos.copy(hit);

    if (this.drawSoundCooldown <= 0) {
      this.sound.playLiquidPour();
      this.drawSoundCooldown = 0.11;
    }
  }

  public onPointerDown(ndc: THREE.Vector2, camera: THREE.Camera, state: CookingState): boolean {
    if (!this.syrupDrawMode) return false;
    const hit = this.raycastDrawSurface(ndc, camera);
    if (!hit) return false;
    this.isDrawingSyrup = true;
    this.lastDrawPos = null;
    this.drawStrokeTo(hit, state);
    this.pitcherGroup.visible = true;
    this.syrupStream.visible = true;
    return true;
  }

  public onPointerMove(ndc: THREE.Vector2, camera: THREE.Camera, state: CookingState): void {
    if (!this.syrupDrawMode || !this.isDrawingSyrup) return;
    const hit = this.raycastDrawSurface(ndc, camera);
    if (hit) {
      this.drawStrokeTo(hit, state);
    } else {
      this.lastDrawPos = null;
    }
  }

  public onPointerUp(): void {
    this.isDrawingSyrup = false;
    this.lastDrawPos = null;
    if (this.autoPourTimer <= 0) {
      this.syrupStream.visible = false;
      this.pitcherGroup.visible = false;
    }
  }

  public update(dt: number, state: CookingState, isSuccess: boolean): void {
    this.particles.update(dt);
    this.drawSoundCooldown = Math.max(0, this.drawSoundCooldown - dt);
    const hasDish = this.platedDish.group.visible;
    const warm = state.panTemp > 85 && hasDish && Math.max(state.sideACook, state.sideBCook) >= 0.14;

    // --- Animate Falling & Softly Melting Butter Pats (up to 100!) ---
    for (const pat of this.butterPile) {
      if (!pat.landed) {
        pat.vy -= 11.5 * dt;
        pat.y += pat.vy * dt;
        if (pat.y <= pat.targetY) {
          pat.y = pat.targetY;
          if (Math.abs(pat.vy) > 1.2) {
            pat.vy = -pat.vy * 0.24; // Soft butter bounce!
          } else {
            pat.vy = 0;
            pat.landed = true;
          }
        }
        pat.mesh.position.y = pat.y;
      } else if (warm && pat.melt < 0.72) {
        pat.melt = Math.min(0.72, pat.melt + dt * 0.22);
        pat.mesh.scale.set(1 + pat.melt * 0.14, 1 - pat.melt * 0.34, 1 + pat.melt * 0.14);
        pat.mesh.position.y = pat.targetY - pat.melt * 0.012;
      }
    }

    if (this.butterPoolMesh.visible && this.butterPile.length > 0) {
      const targetScale = Math.min(2.1, 0.55 + Math.sqrt(this.butterPile.length) * 0.22);
      const cur = this.butterPoolMesh.scale.x;
      this.butterPoolMesh.scale.setScalar(cur + (targetScale - cur) * Math.min(1, dt * 3));
      const targetOp = warm ? Math.min(0.78, 0.25 + this.butterPile.length * 0.06) : 0.12;
      this.butterPoolMat.opacity += (targetOp - this.butterPoolMat.opacity) * Math.min(1, dt * 2.5);
    }

    // --- Animate Freehand Maple Pitcher Following Pen Tip ---
    if (this.isDrawingSyrup) {
      const damp = 1 - Math.exp(-dt * 18);
      const targetPitcher = new THREE.Vector3(
        this.drawTargetPos.x + 0.24,
        this.drawTargetPos.y + 0.52,
        this.drawTargetPos.z
      );
      this.pitcherGroup.position.lerp(targetPitcher, damp);
      this.pitcherGroup.rotation.z += (0.85 - this.pitcherGroup.rotation.z) * damp;

      const streamH = Math.max(0.18, this.pitcherGroup.position.y - this.drawTargetPos.y - 0.05);
      this.syrupStream.position.set(
        this.drawTargetPos.x,
        this.drawTargetPos.y + streamH * 0.5,
        this.drawTargetPos.z
      );
      this.syrupStream.scale.set(1, streamH / 0.52, 1);
    }

    // --- Animate Auto-Drizzle Maple Syrup & Plate Overflow Physics ---
    if (this.autoPourTimer > 0) {
      this.autoPourTimer = Math.max(0, this.autoPourTimer - dt);
      this.autoSyrupLevel = Math.min(this.autoSyrupTarget, this.autoSyrupLevel + dt * 0.95);

      const topDrizzle = Math.min(1, this.autoSyrupLevel);
      if (hasDish) {
        this.platedDish.setToppings(false, true, 0, topDrizzle, state);
      }

      // Plate lake grows from center right out to the ceramic rim (0.87 radius)!
      const lakeProgress = Math.min(1, this.autoSyrupLevel / 2.1);
      if (lakeProgress > 0.08) {
        this.plateSyrupLake.visible = true;
        const lakeScale = 0.28 + lakeProgress * 0.72;
        this.plateSyrupLake.scale.setScalar(lakeScale);
      }

      // Once syrup passes 2.1, it spills over the rim onto the gingham placemat and locks further pours!
      if (this.autoSyrupLevel >= 2.1) {
        const overflowT = Math.min(1, (this.autoSyrupLevel - 2.1) / 0.55);
        this.tableOverflowGroup.visible = true;
        this.tableOverflowPool.scale.setScalar(0.82 + overflowT * 0.24);

        if (!this.syrupOverflowed) {
          this.syrupOverflowed = true;
          this.onToast('わわっ！！ お皿からメープルがこぼれだしちゃいました！もう掛けられません！');
        }
      }

      if (!this.isDrawingSyrup) {
        this.pitcherGroup.visible = true;
        this.syrupStream.visible = true;
        this.pitcherGroup.rotation.z = 0.88;
        this.pitcherGroup.position.set(0.26, 0.84, 0);
        this.syrupStream.position.set(0.02, 0.52, 0);
        this.syrupStream.scale.set(1, 1.15, 1);
      }

      // Always cleanly hide pitcher once pour finishes or once plate overflows!
      if (this.autoPourTimer <= 0 || this.autoSyrupLevel >= 2.65) {
        this.autoPourTimer = 0;
        if (!this.isDrawingSyrup) {
          this.syrupStream.visible = false;
          this.pitcherGroup.visible = false;
        }
      }
    }

    // Appetizing warm steam or comical charcoal smoke rising from the plated creation
    const maxCook = Math.max(state.sideACook, state.sideBCook);
    this.steamTimer += dt;
    if (hasDish && this.steamTimer > 0.34) {
      this.steamTimer = 0;
      if (maxCook > 1.75) {
        this.particles.emit(new THREE.Vector3(0, 0.25, 0), 'smoke', 1);
      } else if (maxCook >= 0.14 && state.cookTime > 1.5 && state.panTemp > 75) {
        this.particles.emit(new THREE.Vector3(0, 0.28, 0), 'steam', 1);
      }
    }

    // Golden café sparkles if you nailed a delicious hotcake!
    this.sparkleTimer += dt;
    if (isSuccess && this.sparkleTimer > 0.42) {
      this.sparkleTimer = 0;
      this.particles.emit(new THREE.Vector3(0, 0.36, 0), 'sparkle', 1);
    }
  }
}
