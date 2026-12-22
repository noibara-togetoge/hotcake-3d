import * as THREE from 'three';
import { classifyBatter } from '../types';
import { HotcakeMesh } from './FoodModels';
import { createSampleStateForRecipe } from '../game/Evaluator';

// Single shared lightweight WebGL preview studio for the Recipe Album:
// 1) Renders crisp 3D snapshot thumbnails for all unlocked album cards (cached by ID)
// 2) Runs a live interactive 360° rotating 3D preview canvas for the currently selected unlocked dish!

export class AlbumPreviewer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private dishHolder: THREE.Group | null = null;
  private sampleMesh: HotcakeMesh | null = null;

  private thumbCache = new Map<string, string>();
  private liveCanvas: HTMLCanvasElement | null = null;
  private liveCtx2d: CanvasRenderingContext2D | null = null;
  private activeRecipeId: string | null = null;

  public orbitYaw = 0.45;
  public orbitPitch = 0.54;
  public isDragging = false;

  private ensureStudio(): void {
    if (this.renderer && this.scene && this.camera && this.dishHolder && this.sampleMesh) {
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(320, 240, false);
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#fff5e6');

    // Studio environment reflection for glossy butter, maple syrup, egg yolk & milk
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#fff4e2');
    const softbox = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 5),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    softbox.position.set(3, 5, 4);
    softbox.lookAt(0, 0, 0);
    envScene.add(softbox);
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#fffbf2', '#e8bfa0', 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff2db', 2.0);
    sun.position.set(2.5, 4.6, 3.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight('#ffe4cc', 0.65);
    fill.position.set(-3.2, 2.5, 1.5);
    this.scene.add(fill);

    this.camera = new THREE.PerspectiveCamera(36, 320 / 240, 0.1, 20);

    this.dishHolder = new THREE.Group();

    // Cute ceramic café plate inside studio
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 0.66, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.15, metalness: 0.02 })
    );
    plate.position.y = 0.04;
    plate.receiveShadow = true;
    this.dishHolder.add(plate);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.016, 10, 48),
      new THREE.MeshStandardMaterial({ color: '#f2a194', roughness: 0.24 })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.082;
    this.dishHolder.add(rim);

    this.sampleMesh = new HotcakeMesh(3030);
    this.dishHolder.add(this.sampleMesh.group);

    this.scene.add(this.dishHolder);
  }

  private loadRecipeIntoStudio(recipeId: string): void {
    this.ensureStudio();
    if (!this.sampleMesh) return;

    const state = createSampleStateForRecipe(recipeId);
    const hasDish = state.hasPancakeOnPan && state.pouredAmount > 0.04 && classifyBatter(state) !== 'empty';
    this.sampleMesh.group.visible = hasDish;

    if (hasDish) {
      this.sampleMesh.applyCookingState(state, false);
      const h = this.sampleMesh.getCurrentHeight();
      this.sampleMesh.group.position.set(0, 0.082 + h * 0.5, 0);
      this.sampleMesh.group.rotation.set(0, 0, state.landedOnDesk ? 0.14 : 0);
      this.sampleMesh.setToppings(
        state.butterAdded,
        state.syrupAdded,
        state.butterAdded ? 0.65 : 0,
        state.syrupAdded ? 1.0 : 0,
        state
      );
    }
  }

  public getThumbnail(recipeId: string): string {
    const cached = this.thumbCache.get(recipeId);
    if (cached) return cached;

    this.ensureStudio();
    this.loadRecipeIntoStudio(recipeId);

    if (!this.renderer || !this.scene || !this.camera) return '';
    this.camera.position.set(0.65, 1.48, 1.88);
    this.camera.lookAt(0, 0.16, 0);
    this.renderer.render(this.scene, this.camera);

    const url = this.renderer.domElement.toDataURL('image/png');
    this.thumbCache.set(recipeId, url);

    // Restore currently viewed live recipe if one is active
    if (this.activeRecipeId && this.activeRecipeId !== recipeId) {
      this.loadRecipeIntoStudio(this.activeRecipeId);
    }
    return url;
  }

  public attachLiveCanvas(canvas: HTMLCanvasElement | null, recipeId: string | null): void {
    this.liveCanvas = canvas;
    this.liveCtx2d = canvas ? canvas.getContext('2d') : null;
    if (recipeId && recipeId !== this.activeRecipeId) {
      this.activeRecipeId = recipeId;
      this.orbitYaw = 0.45;
      this.orbitPitch = 0.52;
      this.loadRecipeIntoStudio(recipeId);
    } else if (!recipeId) {
      this.activeRecipeId = null;
    }
  }

  public updateLive(dt: number): void {
    if (!this.liveCanvas || !this.liveCtx2d || !this.activeRecipeId) return;
    this.ensureStudio();
    if (!this.renderer || !this.scene || !this.camera) return;

    if (!this.isDragging) {
      this.orbitYaw += dt * 0.55;
    }

    const r = 2.22;
    this.camera.position.set(
      Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * r,
      0.16 + Math.sin(this.orbitPitch) * r,
      Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * r
    );
    this.camera.lookAt(0, 0.16, 0);
    this.renderer.render(this.scene, this.camera);

    this.liveCtx2d.clearRect(0, 0, this.liveCanvas.width, this.liveCanvas.height);
    this.liveCtx2d.drawImage(
      this.renderer.domElement,
      0,
      0,
      this.liveCanvas.width,
      this.liveCanvas.height
    );
  }
}
