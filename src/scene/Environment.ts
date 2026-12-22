import * as THREE from 'three';
import { GameStage } from '../types';
import { createTileWallTexture, createWoodCounterTexture } from './ProceduralTextures';

interface CameraPreset {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

const CAMERA_PRESETS: Record<GameStage, CameraPreset> = {
  title: {
    pos: new THREE.Vector3(0.4, 2.35, 3.65),
    look: new THREE.Vector3(0, 0.42, 0),
  },
  mix: {
    pos: new THREE.Vector3(0, 2.85, 2.95),
    look: new THREE.Vector3(0, 0.25, 0.05),
  },
  pan: {
    pos: new THREE.Vector3(0.18, 2.65, 2.85),
    look: new THREE.Vector3(0.05, 0.3, 0.0),
  },
  bake: {
    pos: new THREE.Vector3(0.0, 2.55, 2.68),
    look: new THREE.Vector3(0.0, 0.34, 0.0),
  },
  plate: {
    pos: new THREE.Vector3(0.0, 1.55, 2.35),
    look: new THREE.Vector3(0.0, 0.32, 0.0),
  },
};

export class KitchenEnvironment {
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public renderer: THREE.WebGLRenderer;
  public counterY = 0;

  private currentStage: GameStage = 'title';
  private targetCamPos = CAMERA_PRESETS.title.pos.clone();
  private targetCamLook = CAMERA_PRESETS.title.look.clone();
  private currentLook = CAMERA_PRESETS.title.look.clone();

  // Optional user orbit on plate stage
  public plateOrbitYaw = 0.25;
  public plateOrbitPitch = 0.56;
  public plateOrbitRadius = 2.45;
  public plateHideCard = false;
  public platePauseOrbit = false;

  private isPortrait = false;
  private viewportAspect = 1;

  private dustMotes: THREE.Points;
  private sunLight: THREE.DirectionalLight;

  constructor(canvas: HTMLCanvasElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#fff5e6');
    this.scene.fog = new THREE.Fog('#fff5e6', 9, 20);

    const w = window.innerWidth;
    const h = window.innerHeight;
    this.viewportAspect = w / Math.max(1, h);
    this.isPortrait = this.viewportAspect < 0.95;
    this.camera = new THREE.PerspectiveCamera(this.computeFov(this.viewportAspect), this.viewportAspect, 0.1, 40);
    this.camera.position.copy(this.targetCamPos);
    this.camera.lookAt(this.targetCamLook);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.setupEnvironmentMap();
    this.sunLight = this.setupLights();
    this.buildCozyKitchen();
    this.dustMotes = this.buildSunbeamMotes();

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
  }

  private computeFov(aspect: number): number {
    if (aspect >= 1.05) return 40;
    // Widen FOV gently on narrow portrait phones so the full counter stays visible
    const t = Math.max(0, Math.min(1, (1.05 - aspect) / 0.6));
    return 40 + t * 12;
  }

  private getPortraitScale(): number {
    if (this.viewportAspect >= 1.0) return 1.0;
    // Pull camera back smoothly on narrow portrait screens (up to 1.48x)
    return Math.min(1.48, 1.0 + (1.0 - this.viewportAspect) * 0.88);
  }

  private setupEnvironmentMap(): void {
    // Procedural warm sunlit studio reflection map so syrup, melted butter, oil & ceramic gleam deliciously!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#fff2de');

    const skyMat = new THREE.MeshBasicMaterial({ color: '#fff8ec', side: THREE.BackSide });
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), skyMat));

    // Warm sunlit window softbox
    const winMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 5),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    winMesh.position.set(4, 5, 4);
    winMesh.lookAt(0, 0, 0);
    envScene.add(winMesh);

    // Warm honey bounce panel
    const bounceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8, 4),
      new THREE.MeshBasicMaterial({ color: '#ffd9a8' })
    );
    bounceMesh.position.set(-5, 2, 2);
    bounceMesh.lookAt(0, 0, 0);
    envScene.add(bounceMesh);

    // Soft pastel mint accent bounce
    const mintMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 4),
      new THREE.MeshBasicMaterial({ color: '#e4f5ec' })
    );
    mintMesh.position.set(0, 3, -6);
    mintMesh.lookAt(0, 0, 0);
    envScene.add(mintMesh);

    const envRT = pmrem.fromScene(envScene, 0.04);
    this.scene.environment = envRT.texture;
    pmrem.dispose();
  }

  private setupLights(): THREE.DirectionalLight {
    const hemi = new THREE.HemisphereLight('#fffbf2', '#e8bfa0', 0.85);
    this.scene.add(hemi);

    // Main warm golden morning sunbeam
    const sun = new THREE.DirectionalLight('#fff2db', 2.0);
    sun.position.set(3.4, 6.2, 3.8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 16;
    const d = 3.6;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.radius = 3.5;
    this.scene.add(sun);

    // Soft cozy fill light from opposite side
    const fill = new THREE.DirectionalLight('#ffe4cc', 0.65);
    fill.position.set(-4.2, 3.2, 2.0);
    this.scene.add(fill);

    // Gentle back rim light to make steam, pancake edges, and maple syrup glow!
    const rim = new THREE.DirectionalLight('#fff7e6', 0.72);
    rim.position.set(-1.0, 3.8, -4.5);
    this.scene.add(rim);

    return sun;
  }

  private buildCozyKitchen(): void {
    const woodTex = createWoodCounterTexture();
    const tileTex = createTileWallTexture();

    // Wooden kitchen countertop
    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.3, 5.2),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.52,
        metalness: 0.02,
      })
    );
    counter.position.set(0, -0.15, 0.2);
    counter.receiveShadow = true;
    this.scene.add(counter);

    // Soft cream backsplash wall
    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 7),
      new THREE.MeshStandardMaterial({
        map: tileTex,
        roughness: 0.35,
        metalness: 0.02,
      })
    );
    wall.position.set(0, 2.8, -2.35);
    wall.receiveShadow = true;
    this.scene.add(wall);

    // Cute wooden wall shelf in background
    const shelfMat = new THREE.MeshStandardMaterial({
      color: '#e5bc90',
      roughness: 0.55,
    });
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 0.55), shelfMat);
    shelf.position.set(-0.3, 1.85, -2.05);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    this.scene.add(shelf);

    // Cute ceramic jars & tiny potted herb on the shelf
    const jarColors = ['#ffd8cc', '#d4efe4', '#fff0b8'];
    jarColors.forEach((hex, idx) => {
      const jar = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.15, 0.32, 20),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.22 })
      );
      body.position.y = 0.16;
      body.castShadow = true;
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20),
        new THREE.MeshStandardMaterial({ color: '#c89b6d', roughness: 0.6 })
      );
      lid.position.y = 0.34;
      jar.add(body, lid);
      jar.position.set(-1.7 + idx * 0.42, 1.9, -2.02);
      this.scene.add(jar);
    });

    // Cute potted rosemary/mint plant on the right side of shelf
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.12, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: '#e69b78', roughness: 0.68 })
    );
    pot.position.set(1.25, 2.02, -2.02);
    pot.castShadow = true;
    this.scene.add(pot);

    const leafMat = new THREE.MeshStandardMaterial({ color: '#7cc47f', roughness: 0.6 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), leafMat);
      leaf.scale.set(1, 1.35, 0.7);
      leaf.position.set(
        1.25 + Math.cos(a) * 0.11,
        2.2 + (i % 2) * 0.07,
        -2.02 + Math.sin(a) * 0.11
      );
      leaf.castShadow = true;
      this.scene.add(leaf);
    }

    // Pastel butter-yellow sunlit window frame on right wall
    const windowGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.5),
      new THREE.MeshBasicMaterial({ color: '#fffbe6' })
    );
    windowGlow.position.set(3.2, 2.1, -2.32);
    this.scene.add(windowGlow);

    const frameMat = new THREE.MeshStandardMaterial({ color: '#fff7ea', roughness: 0.5 });
    const bars: [number, number, number, number][] = [
      [3.2, 3.35, 2.35, 0.12],
      [3.2, 0.85, 2.35, 0.12],
      [2.1, 2.1, 0.12, 2.5],
      [4.3, 2.1, 0.12, 2.5],
      [3.2, 2.1, 0.08, 2.5],
      [3.2, 2.1, 2.2, 0.08],
    ];
    for (const [x, y, bw, bh] of bars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.08), frameMat);
      bar.position.set(x, y, -2.28);
      this.scene.add(bar);
    }
  }

  private buildSunbeamMotes(): THREE.Points {
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 1] = 0.4 + Math.random() * 2.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#fff4cf',
      size: 0.055,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    return pts;
  }

  public setStage(stage: GameStage): void {
    this.currentStage = stage;
    this.applyStageCameraPreset();
    if (stage === 'plate') {
      this.plateOrbitYaw = 0.35;
      this.plateOrbitPitch = 0.52;
      this.plateOrbitRadius = this.isPortrait ? 2.65 : 2.25;
      this.plateHideCard = false;
    }
  }

  private applyStageCameraPreset(): void {
    const preset = CAMERA_PRESETS[this.currentStage];
    const scale = this.getPortraitScale();
    const dir = preset.pos.clone().sub(preset.look).multiplyScalar(scale);
    this.targetCamLook.copy(preset.look);
    if (this.isPortrait && (this.currentStage === 'mix' || this.currentStage === 'pan' || this.currentStage === 'bake')) {
      // Shift look slightly downward on portrait so 3D workspace sits cleanly between top bar and bottom dock
      this.targetCamLook.z += 0.12;
    }
    this.targetCamPos.copy(this.targetCamLook).add(dir);
  }

  public update(dt: number, elapsed: number): void {
    // Gentle camera interpolation
    if (this.currentStage === 'plate') {
      if (!this.platePauseOrbit) {
        this.plateOrbitYaw += dt * 0.14;
      }
      const r = this.plateOrbitRadius * (this.isPortrait ? (this.plateHideCard ? 1.08 : 1.38) : 1.0);
      // On mobile portrait with result card open, nudge look lower so the whole plate & hotcake shine clearly above the card!
      const lookY = this.isPortrait && !this.plateHideCard ? -0.82 : 0.28;
      const lookX = !this.isPortrait && !this.plateHideCard ? 0.36 : 0;
      const targetX = lookX + Math.sin(this.plateOrbitYaw) * Math.cos(this.plateOrbitPitch) * r;
      const targetY = 0.3 + Math.sin(this.plateOrbitPitch) * r;
      const targetZ = Math.cos(this.plateOrbitYaw) * Math.cos(this.plateOrbitPitch) * r;
      this.targetCamPos.set(targetX, targetY, targetZ);
      this.targetCamLook.set(lookX, lookY, 0);
    } else if (this.currentStage === 'title') {
      const preset = CAMERA_PRESETS.title;
      const scale = this.getPortraitScale();
      const basePos = preset.look
        .clone()
        .add(preset.pos.clone().sub(preset.look).multiplyScalar(scale));
      this.targetCamPos.set(
        basePos.x + Math.sin(elapsed * 0.45) * 0.38,
        basePos.y + Math.sin(elapsed * 0.7) * 0.06,
        basePos.z + Math.cos(elapsed * 0.45) * 0.18
      );
      this.targetCamLook.copy(preset.look);
    } else {
      this.applyStageCameraPreset();
    }

    const damp = 1 - Math.exp(-dt * 4.5);
    this.camera.position.lerp(this.targetCamPos, damp);
    this.currentLook.lerp(this.targetCamLook, damp);
    this.camera.lookAt(this.currentLook);

    // Gently drift dust motes in the sunlight
    const attr = this.dustMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let y = attr.getY(i) + dt * 0.045;
      if (y > 3.2) y = 0.35;
      attr.setY(i, y);
      attr.setX(i, attr.getX(i) + Math.sin(elapsed * 0.6 + i) * dt * 0.02);
    }
    attr.needsUpdate = true;

    // Slight warm shimmer on sunlight
    this.sunLight.intensity = 1.98 + Math.sin(elapsed * 1.1) * 0.04;
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.viewportAspect = w / Math.max(1, h);
    this.isPortrait = this.viewportAspect < 0.95;
    this.camera.aspect = this.viewportAspect;
    this.camera.fov = this.computeFov(this.viewportAspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyStageCameraPreset();
  };
}
