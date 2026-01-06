import * as THREE from 'three';
import { MonsterConfig, MONSTER_CONFIGS, createMonsterMesh } from './MonsterTypes';

export class Monster {
  public mesh: THREE.Group;
  public config: MonsterConfig;
  public health: number;
  public isAlive: boolean = true;
  public isVisible: boolean = true;

  private velocity: THREE.Vector3;
  private phaseTimer: number = 0;
  private bouncePhase: number = 0;
  private targetPosition: THREE.Vector3 | null = null;

  constructor(config: MonsterConfig, position: THREE.Vector3) {
    this.config = config;
    this.health = config.health;
    this.mesh = createMonsterMesh(config.type);
    this.mesh.position.copy(position);

    // Random initial velocity
    this.velocity = new THREE.Vector3(
      (Math.random() - 0.5) * config.speed,
      (Math.random() - 0.5) * config.speed,
      0
    );

    // Store reference to monster on mesh for raycasting
    this.mesh.userData.monster = this;
  }

  update(deltaTime: number, playerPosition?: THREE.Vector3): void {
    if (!this.isAlive) return;

    const dt = deltaTime / 1000; // Convert to seconds

    switch (this.config.behavior) {
      case 'bounce':
        this.updateBounce(dt);
        break;
      case 'fly':
        this.updateFly(dt);
        break;
      case 'phase':
        this.updatePhase(dt);
        break;
      case 'attack':
        this.updateAttack(dt, playerPosition);
        break;
      case 'boss':
        this.updateBoss(dt, playerPosition);
        break;
    }

    // Keep within bounds
    this.constrainToBounds();

    // Rotate slowly for visual interest
    this.mesh.rotation.y += dt * 0.5;
  }

  private updateBounce(dt: number): void {
    // Bouncy movement
    this.bouncePhase += dt * 3;
    const bounce = Math.sin(this.bouncePhase) * 0.3;

    this.mesh.position.x += this.velocity.x * dt;
    this.mesh.position.y += bounce * dt + this.velocity.y * dt * 0.3;

    // Reverse on edges
    if (Math.abs(this.mesh.position.x) > 3.5) {
      this.velocity.x *= -1;
    }
  }

  private updateFly(dt: number): void {
    // Erratic flying movement
    this.velocity.x += (Math.random() - 0.5) * dt * 2;
    this.velocity.y += (Math.random() - 0.5) * dt * 2;

    // Clamp velocity
    this.velocity.clampLength(0, this.config.speed);

    this.mesh.position.add(this.velocity.clone().multiplyScalar(dt));
  }

  private updatePhase(dt: number): void {
    // Ghost phases in and out of visibility
    this.phaseTimer += dt;

    // Phase every 2 seconds
    if (Math.floor(this.phaseTimer) % 4 < 2) {
      this.isVisible = true;
      this.mesh.visible = true;
      this.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          (child.material as THREE.MeshLambertMaterial).opacity = 1;
          (child.material as THREE.MeshLambertMaterial).transparent = false;
        }
      });
    } else {
      this.isVisible = false;
      this.mesh.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          (child.material as THREE.MeshLambertMaterial).opacity = 0.3;
          (child.material as THREE.MeshLambertMaterial).transparent = true;
        }
      });
    }

    // Slow drift
    this.mesh.position.x += Math.sin(this.phaseTimer) * dt * 0.5;
    this.mesh.position.y += Math.cos(this.phaseTimer * 0.7) * dt * 0.3;
  }

  private updateAttack(dt: number, playerPosition?: THREE.Vector3): void {
    if (playerPosition) {
      // Move toward player
      const direction = playerPosition.clone().sub(this.mesh.position).normalize();
      this.mesh.position.add(direction.multiplyScalar(this.config.speed * dt * 0.5));
    } else {
      // Patrol
      this.mesh.position.x += Math.sin(Date.now() / 1000) * dt;
    }
  }

  private updateBoss(dt: number, playerPosition?: THREE.Vector3): void {
    // Boss moves slowly and menacingly
    this.mesh.rotation.y += dt;
    this.mesh.rotation.x = Math.sin(Date.now() / 2000) * 0.2;

    // Pulse scale
    const scale = 1 + Math.sin(Date.now() / 500) * 0.1;
    this.mesh.scale.setScalar(scale);

    if (playerPosition) {
      // Slowly approach player
      const direction = playerPosition.clone().sub(this.mesh.position).normalize();
      this.mesh.position.add(direction.multiplyScalar(this.config.speed * dt * 0.3));
    }
  }

  private constrainToBounds(): void {
    const bounds = { x: 4, y: 3, z: 2 };
    this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x, -bounds.x, bounds.x);
    this.mesh.position.y = THREE.MathUtils.clamp(this.mesh.position.y, -bounds.y, bounds.y);
    this.mesh.position.z = THREE.MathUtils.clamp(this.mesh.position.z, -bounds.z - 3, -1);
  }

  takeDamage(amount: number = 1): boolean {
    if (!this.isAlive) return false;

    this.health -= amount;

    // Flash red
    this.mesh.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        const mat = child.material as THREE.MeshLambertMaterial;
        const originalColor = mat.color.getHex();
        mat.color.setHex(0xff0000);
        setTimeout(() => mat.color.setHex(originalColor), 100);
      }
    });

    if (this.health <= 0) {
      this.die();
      return true; // Monster died
    }

    return false;
  }

  private die(): void {
    this.isAlive = false;
    this.mesh.visible = false;
  }

  canBeHitBy(gesture: 'point' | 'pinch' | 'fist' | 'palm'): boolean {
    // Ghost can only be grabbed when visible
    if (this.config.type === 'ghost' && !this.isVisible) {
      return false;
    }

    // Check weakness
    if (this.config.weakness && this.config.weakness !== gesture) {
      // Dragon needs shield first, but can be grabbed
      if (this.config.type === 'dragon' && gesture === 'pinch') {
        return true;
      }
      // Boss needs charged fist
      if (this.config.type === 'boss' && gesture !== 'fist') {
        return false;
      }
    }

    return true;
  }

  getHitbox(): THREE.Box3 {
    return new THREE.Box3().setFromObject(this.mesh);
  }
}
