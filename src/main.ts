import * as THREE from 'three';
import './style.css';
import {
  CookingState,
  DishEvaluation,
  GameStage,
  classifyBatter,
  createInitialCookingState,
} from './types';
import { SoundEngine } from './audio/SoundEngine';
import { KitchenEnvironment } from './scene/Environment';
import { AlbumPreviewer } from './scene/AlbumPreviewer';
import { SteamSmokeSystem, createTitleShowcaseStack } from './scene/FoodModels';
import { MixStage } from './stages/MixStage';
import { StoveRig } from './stages/StoveRig';
import { PanStage } from './stages/PanStage';
import { BakeStage } from './stages/BakeStage';
import { PlateStage } from './stages/PlateStage';
import { evaluateDish, loadAlbum, recordAlbumDiscovery } from './game/Evaluator';
import { GameUI } from './ui/GameUI';

class HotcakeGame {
  private env: KitchenEnvironment;
  private albumPreviewer = new AlbumPreviewer();
  private sound = new SoundEngine();
  private state: CookingState = createInitialCookingState();
  private stage: GameStage = 'title';

  private titleShowcase: THREE.Group;
  private sharedStove: StoveRig;
  private sharedStoveParticles = new SteamSmokeSystem();

  private mixStage: MixStage;
  private panStage: PanStage;
  private bakeStage: BakeStage;
  private plateStage: PlateStage;

  private ui: GameUI;
  private evaluation: DishEvaluation | null = null;
  private isNewDiscovery = false;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private canvas: HTMLCanvasElement;

  // Plate camera orbit & pinch-zoom state
  private activePointers = new Map<number, { x: number; y: number }>();
  private isOrbitDragging = false;
  private lastOrbitX = 0;
  private lastOrbitY = 0;
  private lastPinchDist = 0;
  private platePhotoMode = false;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    const uiRoot = document.getElementById('ui-root') as HTMLElement;

    this.env = new KitchenEnvironment(this.canvas);

    // Title showcase stack
    this.titleShowcase = createTitleShowcaseStack();
    this.env.scene.add(this.titleShowcase);

    // Shared stove + particles for stages 2 & 3
    this.sharedStove = new StoveRig();
    this.sharedStove.group.visible = false;
    this.env.scene.add(this.sharedStove.group);
    this.env.scene.add(this.sharedStoveParticles.group);

    // Stage controllers
    const toast = (msg: string) => this.ui.showToast(msg);
    this.mixStage = new MixStage(this.sound, toast);
    this.mixStage.group.visible = false;
    this.env.scene.add(this.mixStage.group);

    this.panStage = new PanStage(this.sharedStove, this.sharedStoveParticles, this.sound, toast);
    this.panStage.group.visible = false;
    this.env.scene.add(this.panStage.group);

    this.bakeStage = new BakeStage(this.sharedStove, this.sharedStoveParticles, this.sound, toast);
    this.bakeStage.group.visible = false;
    this.env.scene.add(this.bakeStage.group);

    this.plateStage = new PlateStage(this.sound, toast);
    this.plateStage.group.visible = false;
    this.env.scene.add(this.plateStage.group);

    this.sound.bindVisibilityResume();

    this.ui = new GameUI(uiRoot, {
      onStartGame: () => {
        this.sound.unlock();
        this.sound.playPop(640);
        this.startNewCooking();
      },
      onRestart: () => {
        this.sound.unlock();
        this.sound.playPop(520);
        this.startNewCooking();
      },
      onToggleMute: () => this.sound.toggleMute(),
      onSelectMixTool: (tool) => this.mixStage.setTool(tool),
      onGoToPan: () => {
        this.sound.playPop(660);
        this.setStage('pan');
      },
      onSelectPanTool: (tool) => this.panStage.setTool(tool),
      onSetHeat: (lv) => {
        if (this.stage === 'pan') this.panStage.setHeat(lv, this.state);
        if (this.stage === 'bake') this.bakeStage.setHeat(lv, this.state);
      },
      onToggleTowel: () => {
        this.panStage.setCoolOnTowel(!this.sharedStove.isOnTowel, this.state);
      },
      onGoToBake: () => {
        this.sound.playPop(680);
        this.setStage('bake');
      },
      onSelectBakeTool: (tool) => this.bakeStage.setTool(tool),
      onFlipStart: () => this.bakeStage.startFlipCharge(this.state),
      onFlipRelease: () => {
        if (this.stage === 'bake') this.bakeStage.releaseFlipCharge(this.state);
      },
      onGoToPlate: () => {
        // If cooked without forming a cast-iron oil film, scraping it off the skillet onto the plate still tears the bottom!
        const arch = classifyBatter(this.state);
        if (
          this.state.hasPancakeOnPan &&
          !this.state.landedOnDesk &&
          arch !== 'empty' &&
          arch !== 'mix_only' &&
          arch !== 'milk_only' &&
          this.state.oilFilmQuality < 0.45 &&
          Math.max(this.state.sideACook, this.state.sideBCook) >= 0.25
        ) {
          this.state.stuckDamage = Math.max(
            this.state.stuckDamage,
            this.state.oilFilmQuality < 0.2 ? 0.78 : 0.42
          );
        }
        this.setStage('plate');
      },
      onAddButter: () => {
        this.plateStage.addButter(this.state);
        this.refreshEvaluation();
      },
      onAddAutoSyrup: () => {
        this.plateStage.addAutoSyrup(this.state);
        this.refreshEvaluation();
      },
      onToggleSyrupDraw: () => {
        const next = !this.plateStage.syrupDrawMode;
        this.plateStage.setSyrupDrawMode(next);
        this.env.platePauseOrbit = next;
        if (next) {
          // Tilt slightly higher for comfortable drawing & hide card on mobile so the full dish is open!
          this.env.plateOrbitPitch = Math.max(0.84, this.env.plateOrbitPitch);
          if (window.innerWidth <= 720) {
            this.platePhotoMode = true;
            this.env.plateHideCard = true;
          }
          this.ui.showToast('お皿やホットケーキの上をなぞってメープルで絵を描こう♪');
        }
      },
      onClearSyrup: () => {
        this.plateStage.clearSyrupDrawing(this.state);
        this.refreshEvaluation();
      },
      onTogglePhotoMode: () => {
        this.platePhotoMode = !this.platePhotoMode;
        this.env.plateHideCard = this.platePhotoMode;
        this.sound.playPop(560);
      },
      getAlbum: () => loadAlbum(),
      getAlbumThumb: (id) => this.albumPreviewer.getThumbnail(id),
      onAttachAlbumLive: (canvas, recipeId) => this.albumPreviewer.attachLiveCanvas(canvas, recipeId),
      onAlbumLiveDrag: (dx, dy, dragging) => {
        this.albumPreviewer.isDragging = dragging;
        if (dragging) {
          this.albumPreviewer.orbitYaw -= dx * 0.012;
          this.albumPreviewer.orbitPitch = Math.max(
            0.22,
            Math.min(1.18, this.albumPreviewer.orbitPitch + dy * 0.008)
          );
        }
      },
    });

    this.bindPointerEvents();
    this.setStage('title');
    this.animate();
  }

  private startNewCooking(): void {
    this.state = createInitialCookingState();
    this.evaluation = null;
    this.isNewDiscovery = false;
    this.sharedStoveParticles.clear();
    this.mixStage.reset();
    this.panStage.reset();
    this.bakeStage.reset();
    this.setStage('mix');
  }

  private setStage(next: GameStage): void {
    this.stage = next;
    this.env.setStage(next);

    this.titleShowcase.visible = next === 'title';
    this.mixStage.group.visible = next === 'mix';
    this.sharedStove.group.visible = next === 'pan' || next === 'bake';
    this.sharedStoveParticles.group.visible = next === 'pan' || next === 'bake';
    this.panStage.group.visible = next === 'pan';
    this.bakeStage.group.visible = next === 'bake';
    this.plateStage.group.visible = next === 'plate';

    if (next === 'mix') {
      this.sound.setContinuousAudio(0, 0);
      this.ui.showToast('① 材料をボウルに入れて、泡立て器でまぜまぜしよう♪');
    } else if (next === 'pan') {
      this.ui.showToast('② 油を敷いて熱して油膜を作り、濡れ布巾で冷ますと極上に♪');
    } else if (next === 'bake') {
      this.bakeStage.enterStage(this.state);
      this.ui.showToast('③ おたまで生地を流して、きつね色に焼き上げよう♪');
    } else if (next === 'plate') {
      this.platePhotoMode = false;
      this.env.plateHideCard = false;
      this.env.platePauseOrbit = false;
      this.plateStage.enterStage(this.state);
      this.evaluation = evaluateDish(this.state);
      const rec = recordAlbumDiscovery(this.evaluation.id);
      this.isNewDiscovery = rec.isNew;
      this.ui.showToast('できあがり♪ バターやメープルをかけて楽しんでね！');
    }
  }

  private refreshEvaluation(): void {
    if (this.stage === 'plate') {
      this.evaluation = evaluateDish(this.state);
    }
  }

  private toNdc(e: PointerEvent, applyTouchOffset = false): THREE.Vector2 {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    let y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    // Slight upward offset on touchscreens so fingertip never obscures the aim ring or pouring spout!
    if (applyTouchOffset && e.pointerType === 'touch') {
      y = Math.min(0.95, y + 0.11);
    }
    return new THREE.Vector2(x, y);
  }

  private bindPointerEvents(): void {
    // Ensure iOS Safari unlocks WebAudio on first touch anywhere
    window.addEventListener(
      'touchstart',
      () => {
        this.sound.unlock();
      },
      { passive: true, once: true }
    );

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.unlock();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const isTouch = e.pointerType === 'touch';
      const ndc = this.toNdc(e, true);

      if (this.stage === 'mix') {
        this.mixStage.onPointerDown(ndc, this.env.camera, this.state, isTouch);
      } else if (this.stage === 'pan') {
        this.panStage.onPointerDown(ndc, this.env.camera, this.state);
      } else if (this.stage === 'bake') {
        this.bakeStage.onPointerDown(ndc, this.env.camera, this.state);
      } else if (this.stage === 'plate') {
        if (this.plateStage.syrupDrawMode && this.activePointers.size === 1) {
          // Draw directly on the 3D surface (exact touch position without offset so lines match fingertip/cursor!)
          const exactNdc = this.toNdc(e, false);
          if (this.plateStage.onPointerDown(exactNdc, this.env.camera, this.state)) {
            this.refreshEvaluation();
            return;
          }
        }
        if (this.activePointers.size === 2) {
          const pts = Array.from(this.activePointers.values());
          this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          this.isOrbitDragging = false;
        } else {
          this.isOrbitDragging = true;
          this.lastOrbitX = e.clientX;
          this.lastOrbitY = e.clientY;
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.activePointers.has(e.pointerId)) {
        this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      const ndc = this.toNdc(e, true);
      if (this.stage === 'mix') {
        this.mixStage.onPointerMove(ndc, this.env.camera, this.state);
      } else if (this.stage === 'pan') {
        this.panStage.onPointerMove(ndc, this.env.camera);
      } else if (this.stage === 'bake') {
        this.bakeStage.onPointerMove(ndc, this.env.camera);
      } else if (this.stage === 'plate') {
        if (this.plateStage.syrupDrawMode && this.activePointers.size === 1 && !this.isOrbitDragging) {
          const exactNdc = this.toNdc(e, false);
          this.plateStage.onPointerMove(exactNdc, this.env.camera, this.state);
          return;
        }
        if (this.activePointers.size === 2) {
          const pts = Array.from(this.activePointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (this.lastPinchDist > 0) {
            const delta = (this.lastPinchDist - dist) * 0.008;
            this.env.plateOrbitRadius = Math.max(1.55, Math.min(3.6, this.env.plateOrbitRadius + delta));
          }
          this.lastPinchDist = dist;
        } else if (this.isOrbitDragging) {
          const dx = e.clientX - this.lastOrbitX;
          const dy = e.clientY - this.lastOrbitY;
          this.lastOrbitX = e.clientX;
          this.lastOrbitY = e.clientY;
          this.env.plateOrbitYaw -= dx * 0.0085;
          this.env.plateOrbitPitch = Math.max(0.22, Math.min(1.15, this.env.plateOrbitPitch + dy * 0.0065));
        }
      }
    });

    const handleRelease = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = 0;
      }
      if (this.activePointers.size === 0) {
        this.isOrbitDragging = false;
      }
      if (this.stage === 'mix') {
        this.mixStage.onPointerUp(this.state);
      } else if (this.stage === 'pan') {
        this.panStage.onPointerUp();
      } else if (this.stage === 'bake') {
        this.bakeStage.onPointerUp(this.state);
      } else if (this.stage === 'plate') {
        this.plateStage.onPointerUp();
        this.refreshEvaluation();
      }
    };

    window.addEventListener('pointerup', handleRelease);
    window.addEventListener('pointercancel', handleRelease);

    // PC mouse wheel zoom on plate stage
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.stage !== 'plate') return;
        e.preventDefault();
        this.env.plateOrbitRadius = Math.max(
          1.55,
          Math.min(3.6, this.env.plateOrbitRadius + e.deltaY * 0.0018)
        );
      },
      { passive: false }
    );
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    if (this.stage === 'title') {
      this.titleShowcase.rotation.y = this.elapsed * 0.35;
    } else if (this.stage === 'mix') {
      this.mixStage.update(dt, this.elapsed, this.state);
    } else if (this.stage === 'pan') {
      this.sharedStove.updatePhysicsAndVisuals(dt, this.elapsed, this.state, this.sharedStoveParticles);
      this.sharedStoveParticles.update(dt);
      this.panStage.update(dt, this.elapsed, this.state);
    } else if (this.stage === 'bake') {
      this.sharedStove.updatePhysicsAndVisuals(dt, this.elapsed, this.state, this.sharedStoveParticles);
      this.sharedStoveParticles.update(dt);
      this.bakeStage.update(dt, this.elapsed, this.state);
    } else if (this.stage === 'plate') {
      this.plateStage.update(dt, this.state, Boolean(this.evaluation?.isSuccess));
    }

    this.env.update(dt, this.elapsed);
    this.env.render();
    this.albumPreviewer.updateLive(dt);

    this.ui.render(this.stage, this.state, {
      mixTool: this.mixStage.activeTool,
      panTool: this.panStage.activeTool,
      bakeTool: this.bakeStage.activeTool,
      isOnTowel: this.sharedStove.isOnTowel,
      isChargingFlip: this.bakeStage.isChargingFlip,
      flipCharge: this.bakeStage.flipCharge,
      evaluation: this.evaluation,
      isNewDiscovery: this.isNewDiscovery,
      platePhotoMode: this.platePhotoMode,
      syrupDrawMode: this.plateStage.syrupDrawMode,
      syrupOverflowed: this.plateStage.syrupOverflowed,
    });
  };
}

new HotcakeGame();
