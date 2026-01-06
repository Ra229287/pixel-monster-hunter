import * as THREE from 'three';
import { GameScene } from './Scene';
import { GameState } from './GameState';
import { HandTracker } from '../player/HandTracker';
import { GestureDetector, Gesture } from '../player/GestureDetector';
import { PlayerAbilities } from '../player/PlayerAbilities';
import { Monster } from '../entities/Monster';
import { MONSTER_CONFIGS, getMonstersByLevel, getSpawnDelay, MonsterType } from '../entities/MonsterTypes';
import { ParticleSystem } from '../effects/Particles';
import { EnergyBeam } from '../effects/EnergyBeam';
import { Shield } from '../effects/Shield';

export class Game {
  private scene: GameScene;
  private state: GameState;
  private handTracker: HandTracker;
  private gestureDetector: GestureDetector;
  private abilities: PlayerAbilities;
  private particles: ParticleSystem;
  private beam: EnergyBeam;
  private shield: Shield;

  private monsters: Monster[] = [];
  private lastSpawnTime: number = 0;
  private lastFrameTime: number = 0;
  private isRunning: boolean = false;
  private currentGesture: Gesture = 'none';
  private handPosition: THREE.Vector3 = new THREE.Vector3();

  // UI elements
  private scoreEl: HTMLElement | null;
  private comboEl: HTMLElement | null;
  private levelEl: HTMLElement | null;
  private healthFill: HTMLElement | null;
  private energyFill: HTMLElement | null;
  private messageEl: HTMLElement | null;
  private hudEl: HTMLElement | null;
  private gestureHintEl: HTMLElement | null;

  // Hand visualization
  private handMarker: THREE.Mesh;

  constructor() {
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.scene = new GameScene(canvas);
    this.state = new GameState();
    this.handTracker = new HandTracker();
    this.gestureDetector = new GestureDetector();

    // Initialize effects
    this.particles = new ParticleSystem(this.scene.scene);
    this.beam = new EnergyBeam(this.scene.scene);
    this.shield = new Shield(this.scene.scene);

    this.abilities = new PlayerAbilities(
      this.scene.scene,
      this.beam,
      this.shield,
      this.particles
    );

    // Create hand marker
    const markerGeom = new THREE.SphereGeometry(0.1, 16, 16);
    const markerMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.7
    });
    this.handMarker = new THREE.Mesh(markerGeom, markerMat);
    this.handMarker.visible = false;
    this.scene.scene.add(this.handMarker);

    // Get UI elements
    this.scoreEl = document.getElementById('score');
    this.comboEl = document.getElementById('combo');
    this.levelEl = document.getElementById('level');
    this.healthFill = document.getElementById('health-fill');
    this.energyFill = document.getElementById('energy-fill');
    this.messageEl = document.getElementById('message');
    this.hudEl = document.getElementById('hud');
    this.gestureHintEl = document.getElementById('gesture-hint');
  }

  async start(): Promise<void> {
    // Initialize hand tracking
    const video = document.getElementById('webcam') as HTMLVideoElement;
    await this.handTracker.init(video);

    // Show HUD
    this.hudEl?.classList.remove('hidden');
    this.gestureHintEl?.classList.remove('hidden');

    // Start game loop
    this.isRunning = true;
    this.lastFrameTime = performance.now();
    this.lastSpawnTime = performance.now();

    this.showMessage('HUNT!', 1000);
    this.gameLoop();
  }

  private gameLoop(): void {
    if (!this.isRunning) return;

    const now = performance.now();
    const deltaTime = now - this.lastFrameTime;
    this.lastFrameTime = now;

    this.update(deltaTime);
    this.render();

    requestAnimationFrame(() => this.gameLoop());
  }

  private update(deltaTime: number): void {
    // Update game state
    this.state.update(deltaTime);

    // Process hand input
    this.processHandInput();

    // Update abilities
    this.abilities.update(deltaTime);

    // Handle current gesture
    this.handleGesture(deltaTime);

    // Update monsters
    this.updateMonsters(deltaTime);

    // Spawn new monsters
    this.spawnMonsters();

    // Update effects
    this.particles.update(deltaTime);
    this.beam.update(deltaTime);

    // Update UI
    this.updateUI();

    // Check game over
    if (this.state.isGameOver()) {
      this.gameOver();
    }
  }

  private processHandInput(): void {
    const results = this.handTracker.getResults();
    if (!results || !results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      this.handMarker.visible = false;
      this.currentGesture = 'none';
      return;
    }

    // Get primary hand landmarks
    const landmarks = results.multiHandLandmarks[0];
    this.currentGesture = this.gestureDetector.detect(landmarks);

    // Update hand position (index finger tip for aiming)
    const indexTip = this.handTracker.getIndexFingerTip();
    if (indexTip) {
      // Convert normalized coordinates to world position
      // Mirror X because webcam is mirrored
      const worldPos = this.scene.screenToWorld(
        (1 - indexTip.x) * window.innerWidth,
        indexTip.y * window.innerHeight,
        0
      );
      this.handPosition.copy(worldPos);
      this.handMarker.position.copy(worldPos);
      this.handMarker.visible = true;

      // Color based on gesture
      const color = this.getGestureColor(this.currentGesture);
      (this.handMarker.material as THREE.MeshBasicMaterial).color.setHex(color);
    }
  }

  private getGestureColor(gesture: Gesture): number {
    switch (gesture) {
      case 'point': return 0x00ffff;
      case 'pinch': return 0xff00ff;
      case 'fist': return 0xff4400;
      case 'palm': return 0x00ff88;
      default: return 0xffffff;
    }
  }

  private handleGesture(deltaTime: number): void {
    switch (this.currentGesture) {
      case 'point':
        this.handlePoint();
        break;
      case 'pinch':
        this.handlePinch();
        break;
      case 'fist':
        this.handleFist(deltaTime);
        break;
      case 'palm':
        this.handlePalm();
        break;
      default:
        this.abilities.deactivateShield();
        if (this.abilities.getChargeLevel() > 0) {
          // Release charge if we were charging
          this.releaseCharge();
        }
    }
  }

  private handlePoint(): void {
    // Shoot energy beam
    const direction = new THREE.Vector3(0, 0, -1); // Forward
    const result = this.abilities.shoot(this.handPosition.clone(), direction);

    if (result) {
      // Check for hits
      this.checkBeamHits(this.handPosition, result);
    }
  }

  private handlePinch(): void {
    // Try to grab nearby monster
    const grabRange = 1.0;
    let closestMonster: Monster | null = null;
    let closestDistance = Infinity;

    for (const monster of this.monsters) {
      if (!monster.isAlive) continue;
      if (!monster.canBeHitBy('pinch')) continue;

      const distance = monster.mesh.position.distanceTo(this.handPosition);
      if (distance < grabRange && distance < closestDistance) {
        closestMonster = monster;
        closestDistance = distance;
      }
    }

    if (closestMonster) {
      this.hitMonster(closestMonster, 'pinch');
    }
  }

  private handleFist(deltaTime: number): void {
    // Charge attack
    this.abilities.updateCharge(deltaTime);

    // Visual feedback - pulse hand marker
    const charge = this.abilities.getChargeLevel();
    const scale = 1 + charge * 0.5;
    this.handMarker.scale.setScalar(scale);

    if (charge > 0.3) {
      this.particles.sparkle(this.handPosition, 0xff4400);
    }
  }

  private releaseCharge(): void {
    const direction = new THREE.Vector3(0, 0, -1);
    const result = this.abilities.releaseCharge(this.handPosition.clone(), direction);

    if (result) {
      // Check for hits with bonus damage
      this.checkBeamHits(this.handPosition, result.target, Math.ceil(result.power * 5));
      this.showMessage(`${Math.floor(result.power * 100)}% CHARGE!`, 500);
    }

    this.handMarker.scale.setScalar(1);
  }

  private handlePalm(): void {
    // Activate shield
    this.abilities.activateShield(this.handPosition.clone());
    this.abilities.updateShield(16, this.handPosition);
  }

  private checkBeamHits(from: THREE.Vector3, to: THREE.Vector3, damage: number = 1): void {
    // Create ray for hit detection
    const direction = to.clone().sub(from).normalize();
    const raycaster = new THREE.Raycaster(from, direction, 0, 10);

    for (const monster of this.monsters) {
      if (!monster.isAlive) continue;
      if (!monster.canBeHitBy('point')) continue;

      const intersects = raycaster.intersectObject(monster.mesh, true);
      if (intersects.length > 0) {
        this.hitMonster(monster, 'point', damage);
      }
    }
  }

  private hitMonster(monster: Monster, gesture: Gesture, damage: number = 1): void {
    const killed = monster.takeDamage(damage);

    if (killed) {
      // Monster died
      this.state.addKill();
      const points = this.state.addScore(monster.config.points);

      // Effects
      this.particles.explode(monster.mesh.position.clone(), monster.config.color, 30);
      this.showMessage(`+${points}`, 300);

      // Remove from scene
      this.scene.scene.remove(monster.mesh);
    } else {
      // Monster damaged but alive
      this.particles.sparkle(monster.mesh.position.clone(), 0xffff00);
    }
  }

  private updateMonsters(deltaTime: number): void {
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const monster = this.monsters[i];

      if (!monster.isAlive) {
        this.monsters.splice(i, 1);
        continue;
      }

      monster.update(deltaTime, this.handPosition);

      // Check if monster attacks player (gets too close)
      if (monster.config.behavior === 'attack' || monster.config.behavior === 'boss') {
        const distance = monster.mesh.position.distanceTo(this.handPosition);
        if (distance < 0.5) {
          // Check if shield is blocking
          if (this.abilities.isShieldBlocking(monster.mesh.position)) {
            // Blocked! Push monster back
            const pushDir = monster.mesh.position.clone().sub(this.handPosition).normalize();
            monster.mesh.position.add(pushDir.multiplyScalar(1));
            this.particles.sparkle(monster.mesh.position, 0x00ff88);
          } else {
            // Player takes damage
            const gameOver = this.state.takeDamage(10);
            this.showMessage('OUCH!', 300);
            this.particles.explode(this.handPosition.clone(), 0xff0000, 10);

            // Push monster back
            const pushDir = monster.mesh.position.clone().sub(this.handPosition).normalize();
            monster.mesh.position.add(pushDir.multiplyScalar(2));
          }
        }
      }
    }
  }

  private spawnMonsters(): void {
    const now = performance.now();
    const spawnDelay = getSpawnDelay(this.state.getLevel());

    if (now - this.lastSpawnTime < spawnDelay) return;

    // Max monsters based on level
    const maxMonsters = Math.min(3 + this.state.getLevel(), 10);
    if (this.monsters.length >= maxMonsters) return;

    // Get available monster types for this level
    const availableTypes = getMonstersByLevel(this.state.getLevel());
    const type = availableTypes[Math.floor(Math.random() * availableTypes.length)];

    // Create monster
    const config = MONSTER_CONFIGS[type];
    const position = this.scene.getRandomSpawnPosition();
    const monster = new Monster(config, position);

    this.monsters.push(monster);
    this.scene.scene.add(monster.mesh);

    this.lastSpawnTime = now;
  }

  private updateUI(): void {
    if (this.scoreEl) {
      this.scoreEl.textContent = this.state.getScore().toLocaleString();
    }

    if (this.comboEl) {
      const combo = this.state.getCombo();
      this.comboEl.textContent = combo > 1 ? `x${combo}` : '';
    }

    if (this.levelEl) {
      this.levelEl.textContent = `Level ${this.state.getLevel()}`;
    }

    if (this.healthFill) {
      this.healthFill.style.width = `${this.state.getHealthPercent()}%`;
    }

    if (this.energyFill) {
      this.energyFill.style.width = `${this.abilities.getEnergyPercent()}%`;
    }
  }

  private showMessage(text: string, duration: number): void {
    if (!this.messageEl) return;

    this.messageEl.textContent = text;
    this.messageEl.classList.add('show');

    setTimeout(() => {
      this.messageEl?.classList.remove('show');
    }, duration);
  }

  private render(): void {
    this.scene.render();
  }

  private gameOver(): void {
    this.isRunning = false;
    this.showMessage('GAME OVER', 3000);

    // Show final stats after delay
    setTimeout(() => {
      const shareText = this.state.getShareText();
      alert(shareText + '\n\nRefresh to play again!');
    }, 1500);
  }

  stop(): void {
    this.isRunning = false;
    this.handTracker.stop();
    this.particles.clear();
    this.beam.clear();
  }
}
