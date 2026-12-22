import * as THREE from 'three';
import { CookingState, HeatLevel } from '../types';
import { createCastIronBumpTexture, createGinghamTexture } from '../scene/ProceduralTextures';
import { SteamSmokeSystem } from '../scene/FoodModels';

export class StoveRig {
  public group = new THREE.Group();
  public skilletGroup = new THREE.Group();
  public panCenter = new THREE.Vector3(0.05, 0.36, 0.0);
  public panRadius = 0.72;
  public towelPos = new THREE.Vector3(-1.32, 0.08, 0.12);

  private knobMesh: THREE.Mesh;
  private flameGroup = new THREE.Group();
  private flameMeshes: THREE.Mesh[] = [];
  private flameLight: THREE.PointLight;

  private panFloorMat: THREE.MeshPhysicalMaterial;
  private oilPoolMesh: THREE.Mesh;
  private oilPoolMat: THREE.MeshPhysicalMaterial;
  private stoveOilSpill: THREE.Mesh;

  private flareGroup = new THREE.Group();
  public stuckResidueGroup = new THREE.Group();
  private stuckResidueMat: THREE.MeshStandardMaterial;
  public isOnTowel = false;

  constructor() {
    // --- Cute Cream Retro Single-Burner Gas Stove ---
    const stoveBodyMat = new THREE.MeshStandardMaterial({
      color: '#fff5e4',
      roughness: 0.25,
      metalness: 0.05,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 1.62), stoveBodyMat);
    body.position.set(0.05, 0.12, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);

    // Cute pastel coral trim stripe on front
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.77, 0.045, 0.04),
      new THREE.MeshStandardMaterial({ color: '#f3a496', roughness: 0.35 })
    );
    trim.position.set(0.05, 0.2, 0.81);
    this.group.add(trim);

    // Recessed burner well
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.42, 0.04, 32),
      new THREE.MeshStandardMaterial({ color: '#3b3736', roughness: 0.5, metalness: 0.5 })
    );
    well.position.set(0.05, 0.24, 0);
    this.group.add(well);

    // Burner head
    const burnerHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.05, 24),
      new THREE.MeshStandardMaterial({ color: '#585352', roughness: 0.4, metalness: 0.7 })
    );
    burnerHead.position.set(0.05, 0.27, 0);
    this.group.add(burnerHead);

    // Cast-iron trivet (五徳)
    const trivetMat = new THREE.MeshStandardMaterial({ color: '#2b2828', roughness: 0.65, metalness: 0.5 });
    const trivetRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 8, 32), trivetMat);
    trivetRing.rotation.x = Math.PI / 2;
    trivetRing.position.set(0.05, 0.32, 0);
    this.group.add(trivetRing);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.032), trivetMat);
      prong.position.set(0.05 + Math.cos(a) * 0.36, 0.32, Math.sin(a) * 0.36);
      prong.rotation.y = -a;
      this.group.add(prong);
    }

    // Front gas knob
    const knobBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.05, 20),
      new THREE.MeshStandardMaterial({ color: '#f3a496', roughness: 0.3 })
    );
    knobBase.rotation.x = Math.PI / 2;
    knobBase.position.set(0.66, 0.11, 0.83);
    this.group.add(knobBase);

    const knobHandle = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.11, 0.045),
      new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.3 })
    );
    knobHandle.position.set(0, 0.015, 0.03);
    this.knobMesh = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.001, 0.001));
    this.knobMesh.position.set(0.66, 0.11, 0.84);
    this.knobMesh.add(knobHandle);
    this.group.add(this.knobMesh);

    // --- Animated Gas Flame Ring ---
    const flameMat = new THREE.MeshBasicMaterial({
      color: '#4db8ff',
      transparent: true,
      opacity: 0.88,
    });
    const tipMat = new THREE.MeshBasicMaterial({
      color: '#ff9442',
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.11, 7), i % 3 === 0 ? tipMat : flameMat);
      cone.position.set(Math.cos(a) * 0.25, 0.04, Math.sin(a) * 0.25);
      cone.rotation.z = -Math.cos(a) * 0.55;
      cone.rotation.x = Math.sin(a) * 0.55;
      this.flameMeshes.push(cone);
      this.flameGroup.add(cone);
    }
    this.flameGroup.position.set(0.05, 0.27, 0);
    this.flameGroup.visible = false;
    this.group.add(this.flameGroup);

    this.flameLight = new THREE.PointLight('#ff8f3a', 0, 2.5);
    this.flameLight.position.set(0.05, 0.34, 0);
    this.group.add(this.flameLight);

    // --- Folded Cute Wet Towel (濡れ布巾) on Small Tray beside Stove ---
    const towelGroup = new THREE.Group();
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.03, 0.95),
      new THREE.MeshStandardMaterial({ color: '#e6f4ee', roughness: 0.3 })
    );
    tray.position.y = 0.015;
    tray.receiveShadow = true;
    towelGroup.add(tray);

    const ginghamTex = createGinghamTexture('#89cde0', '#f7fcff');
    const towel = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.075, 0.76),
      new THREE.MeshStandardMaterial({ map: ginghamTex, roughness: 0.88 })
    );
    towel.position.y = 0.062;
    towel.castShadow = true;
    towel.receiveShadow = true;
    towelGroup.add(towel);

    towelGroup.position.set(this.towelPos.x, 0, this.towelPos.z);
    this.group.add(towelGroup);

    // Oil spill on stove surface (if player misses the pan!)
    this.stoveOilSpill = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.26, 0.005, 20),
      new THREE.MeshPhysicalMaterial({
        color: '#f5d262',
        roughness: 0.05,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.75,
      })
    );
    this.stoveOilSpill.position.set(0.65, 0.245, 0.52);
    this.stoveOilSpill.visible = false;
    this.group.add(this.stoveOilSpill);

    // --- Authentic Heavy Cast-Iron Skillet (鉄フライパン) ---
    const bumpTex = createCastIronBumpTexture();
    const ironWallMat = new THREE.MeshStandardMaterial({
      color: '#252325',
      roughness: 0.56,
      metalness: 0.62,
      bumpMap: bumpTex,
      bumpScale: 0.006,
    });

    // Outer sloped cast-iron rim
    const rimGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.72, 0.0),
        new THREE.Vector2(0.84, 0.16),
        new THREE.Vector2(0.8, 0.17),
        new THREE.Vector2(0.71, 0.03),
        new THREE.Vector2(0.0, 0.03),
      ],
      48
    );
    const panBody = new THREE.Mesh(rimGeo, ironWallMat);
    panBody.castShadow = true;
    panBody.receiveShadow = true;
    this.skilletGroup.add(panBody);

    // Dedicated flat cooking floor that visibly gains glossy oil-film sheen (油膜) and glows if overheated!
    this.panFloorMat = new THREE.MeshPhysicalMaterial({
      color: '#222022',
      emissive: '#7a1900',
      emissiveIntensity: 0,
      roughness: 0.55,
      metalness: 0.6,
      bumpMap: bumpTex,
      bumpScale: 0.005,
      clearcoat: 0.05,
      clearcoatRoughness: 0.25,
    });
    const panFloor = new THREE.Mesh(new THREE.CircleGeometry(0.71, 48), this.panFloorMat);
    panFloor.rotation.x = -Math.PI / 2;
    panFloor.position.y = 0.033;
    panFloor.receiveShadow = true;
    this.skilletGroup.add(panFloor);

    // Visible golden cooking oil pool inside pan
    this.oilPoolMat = new THREE.MeshPhysicalMaterial({
      color: '#f5d469',
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.45,
    });
    this.oilPoolMesh = new THREE.Mesh(new THREE.CircleGeometry(0.68, 36), this.oilPoolMat);
    this.oilPoolMesh.rotation.x = -Math.PI / 2;
    this.oilPoolMesh.position.y = 0.036;
    this.oilPoolMesh.visible = false;
    this.skilletGroup.add(this.oilPoolMesh);

    // Iron handle connector + warm wooden handle
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.11), ironWallMat);
    neck.position.set(0.88, 0.16, 0);
    neck.rotation.z = 0.18;
    const woodHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.68, 16),
      new THREE.MeshStandardMaterial({ color: '#ba8352', roughness: 0.55 })
    );
    woodHandle.rotation.z = Math.PI / 2 - 0.18;
    woodHandle.position.set(1.26, 0.24, 0);
    woodHandle.castShadow = true;
    this.skilletGroup.add(neck, woodHandle);

    // Oil flare-up flames (only if player pours tons of oil AND blasts heat to 245°C+!)
    const flareMat = new THREE.MeshBasicMaterial({
      color: '#ff6e1a',
      transparent: true,
      opacity: 0.78,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 8), flareMat);
      f.position.set(Math.cos(a) * 0.22, 0.26, Math.sin(a) * 0.22);
      this.flareGroup.add(f);
    }
    this.flareGroup.visible = false;
    this.skilletGroup.add(this.flareGroup);

    // Torn crust scraps glued permanently onto the cast-iron floor when cooked without an oil film!
    this.stuckResidueMat = new THREE.MeshStandardMaterial({
      color: '#a85a22',
      roughness: 0.88,
    });
    const scrapSpecs: [number, number, number, number][] = [
      [0.05, 0.04, 0.22, 0.14],
      [-0.2, -0.1, 0.18, 0.11],
      [0.24, -0.14, 0.15, 0.12],
      [-0.12, 0.2, 0.16, 0.1],
      [0.18, 0.18, 0.12, 0.09],
      [-0.28, 0.08, 0.11, 0.08],
    ];
    for (let i = 0; i < scrapSpecs.length; i++) {
      const [sx, sz, rx, rz] = scrapSpecs[i];
      const scrap = new THREE.Mesh(new THREE.CylinderGeometry(rx, rx * 1.08, 0.01, 12), this.stuckResidueMat);
      scrap.scale.set(1, 1, rz / rx);
      scrap.position.set(sx, 0.041, sz);
      scrap.rotation.y = i * 1.1;
      this.stuckResidueGroup.add(scrap);
    }
    this.stuckResidueGroup.visible = false;
    this.skilletGroup.add(this.stuckResidueGroup);

    this.skilletGroup.position.copy(this.panCenter);
    this.group.add(this.skilletGroup);
  }

  public getCookingSurfaceY(): number {
    return this.skilletGroup.position.y + 0.038;
  }

  public updatePhysicsAndVisuals(
    dt: number,
    elapsed: number,
    state: CookingState,
    particles: SteamSmokeSystem
  ): void {
    // --- Temperature Physics ---
    // Target temperatures by flame level: 消火=25, 弱火=155, 中火=215, 強火=320
    const targetTempByHeat: Record<HeatLevel, number> = {
      0: 25,
      1: 155,
      2: 215,
      3: 320,
    };

    if (this.isOnTowel) {
      // Wet towel rapidly cools the cast-iron skillet down toward ~132°C (and emits tons of steam!)
      const coolTarget = 128;
      if (state.panTemp > coolTarget) {
        state.panTemp = Math.max(coolTarget, state.panTemp - dt * 52);
        if (Math.random() < dt * 18) {
          particles.emit(
            new THREE.Vector3(this.skilletGroup.position.x, this.skilletGroup.position.y + 0.05, this.skilletGroup.position.z),
            'towel_burst',
            1
          );
        }
      }
      if (state.heatedToOilPoint && state.panTemp <= 168 && state.panTemp >= 120) {
        state.cooledProperly = true;
      }
    } else {
      const target = targetTempByHeat[state.heatLevel];
      const rate = target > state.panTemp ? 0.28 + state.heatLevel * 0.08 : 0.14;
      state.panTemp += (target - state.panTemp) * Math.min(1, dt * rate);
    }

    state.maxPanTemp = Math.max(state.maxPanTemp, state.panTemp);

    // Oil Film Formation (油膜): requires oil + iron heated to ~160–215°C!
    if (state.oilAmount >= 0.12 && state.panTemp >= 158 && state.panTemp <= 228) {
      state.oilFilmQuality = Math.min(1, state.oilFilmQuality + dt * 0.42);
      if (state.oilFilmQuality >= 0.65) {
        state.heatedToOilPoint = true;
      }
    }
    // Cooling down after heating to oil point (either via towel OR lowering heat)
    if (state.heatedToOilPoint && state.panTemp <= 165 && state.panTemp >= 125) {
      state.cooledProperly = true;
    }

    // Overheating degrades oil film & creates smoke
    if (state.panTemp > 235) {
      state.oilFilmQuality = Math.max(0.1, state.oilFilmQuality - dt * 0.12);
      if (Math.random() < dt * (state.panTemp > 270 ? 12 : 5)) {
        particles.emit(
          new THREE.Vector3(this.skilletGroup.position.x, this.skilletGroup.position.y + 0.08, this.skilletGroup.position.z),
          'smoke',
          1
        );
      }
    }

    // Oil flare-up comedy if tons of oil + super high heat!
    const flaring = state.oilAmount > 0.95 && state.panTemp > 245 && !this.isOnTowel;
    if (flaring) {
      state.oilFlareUp = true;
    }
    this.flareGroup.visible = flaring;
    if (flaring) {
      this.flareGroup.rotation.y = elapsed * 6;
      const sc = 0.85 + Math.sin(elapsed * 28) * 0.22;
      this.flareGroup.scale.set(1, sc, 1);
    }

    // --- Visual Updates ---
    // Skillet position (either over burner or resting on wet towel)
    const desiredPos = this.isOnTowel
      ? new THREE.Vector3(this.towelPos.x, 0.105, this.towelPos.z)
      : this.panCenter;
    const damp = 1 - Math.exp(-dt * 10);
    this.skilletGroup.position.lerp(desiredPos, damp);

    // Knob angle
    const knobAngles: Record<HeatLevel, number> = { 0: 0, 1: -0.75, 2: -1.5, 3: -2.25 };
    this.knobMesh.rotation.z += (knobAngles[state.heatLevel] - this.knobMesh.rotation.z) * damp;

    // Flame visibility & flicker
    this.flameGroup.visible = state.heatLevel > 0;
    if (state.heatLevel > 0) {
      const baseScale = 0.52 + state.heatLevel * 0.34;
      const flicker = 1 + Math.sin(elapsed * 34) * 0.07;
      this.flameGroup.scale.set(baseScale * 0.95, baseScale * flicker, baseScale * 0.95);
      this.flameLight.intensity = state.heatLevel * 0.85 * flicker;
    } else {
      this.flameLight.intensity = 0;
    }

    // Cast-iron glossy oil-film sheen & red overheat glow
    this.panFloorMat.clearcoat = 0.05 + state.oilFilmQuality * 0.92;
    this.panFloorMat.clearcoatRoughness = 0.38 - state.oilFilmQuality * 0.32;
    this.panFloorMat.roughness = 0.58 - state.oilFilmQuality * 0.35;
    const glow = Math.max(0, (state.panTemp - 230) / 90);
    this.panFloorMat.emissiveIntensity = glow * 1.1;

    // Visible golden oil puddle inside pan
    this.oilPoolMesh.visible = state.oilAmount > 0.02;
    if (state.oilAmount > 0.02) {
      const rScale = Math.min(1.0, 0.32 + state.oilAmount * 0.65);
      this.oilPoolMesh.scale.set(rScale, rScale, 1);
      // Thin film becomes subtle clear sheen; excessive oil becomes visibly thick golden pool!
      this.oilPoolMat.opacity = Math.min(0.86, 0.16 + state.oilAmount * 0.42);
    }

    // Oil spill on stove
    this.stoveOilSpill.visible = state.oilSpilledOnStove > 0.05;
    if (this.stoveOilSpill.visible) {
      const s = Math.min(1.7, 0.4 + state.oilSpilledOnStove * 1.2);
      this.stoveOilSpill.scale.set(s, 1, s);
    }

    // Torn stuck batter residue on skillet floor when oil film was missing!
    const showResidue = state.stuckDamage > 0.15;
    this.stuckResidueGroup.visible = showResidue;
    if (showResidue) {
      const maxCook = Math.max(state.sideACook, state.sideBCook);
      const col = new THREE.Color('#c98540').lerp(
        new THREE.Color('#1d1816'),
        Math.max(0, Math.min(1, (maxCook - 0.6) / 1.1))
      );
      this.stuckResidueMat.color.copy(col);
      this.stuckResidueGroup.position.set(state.pourOffsetX, 0, state.pourOffsetZ);
      const rScale = 0.55 + Math.min(1, state.stuckDamage) * 0.55;
      this.stuckResidueGroup.scale.set(rScale, 1, rScale);
    }
  }
}
