import * as THREE from 'three';
import { Gesture } from './GestureDetector';
import { EnergyBeam } from '../effects/EnergyBeam';
import { Shield } from '../effects/Shield';
import { ParticleSystem } from '../effects/Particles';

export interface AbilityState {
  chargeLevel: number;
  cooldowns: Record<string, number>;
  energy: number;
  maxEnergy: number;
}

export class PlayerAbilities {
  public state: AbilityState;
  private beam: EnergyBeam;
  private shield: Shield;
  private particles: ParticleSystem;

  private lastShootTime = 0;
  private SHOOT_COOLDOWN = 200; // ms
  private ENERGY_COST = {
    shoot: 5,
    grab: 10,
    shield: 2, // per second
    charge: 0
  };

  constructor(
    scene: THREE.Scene,
    beam: EnergyBeam,
    shield: Shield,
    particles: ParticleSystem
  ) {
    this.beam = beam;
    this.shield = shield;
    this.particles = particles;

    this.state = {
      chargeLevel: 0,
      cooldowns: {},
      energy: 100,
      maxEnergy: 100
    };
  }

  update(deltaTime: number): void {
    const dt = deltaTime / 1000;

    // Regenerate energy
    this.state.energy = Math.min(
      this.state.maxEnergy,
      this.state.energy + 10 * dt
    );

    // Decrease cooldowns
    for (const key in this.state.cooldowns) {
      this.state.cooldowns[key] = Math.max(0, this.state.cooldowns[key] - deltaTime);
    }
  }

  canUse(ability: 'shoot' | 'grab' | 'shield' | 'charge'): boolean {
    const cost = this.ENERGY_COST[ability];
    return this.state.energy >= cost;
  }

  shoot(from: THREE.Vector3, direction: THREE.Vector3): THREE.Vector3 | null {
    const now = Date.now();
    if (now - this.lastShootTime < this.SHOOT_COOLDOWN) {
      return null;
    }

    if (!this.canUse('shoot')) {
      return null;
    }

    this.state.energy -= this.ENERGY_COST.shoot;
    this.lastShootTime = now;

    // Calculate end point
    const to = from.clone().add(direction.clone().multiplyScalar(10));

    // Create beam effect
    this.beam.shoot(from, to, 0x00ffff);

    // Add muzzle sparkle
    this.particles.sparkle(from, 0x00ffff);

    return to;
  }

  activateShield(position: THREE.Vector3): void {
    if (!this.canUse('shield')) {
      this.shield.deactivate();
      return;
    }

    this.shield.activate(position);
  }

  deactivateShield(): void {
    this.shield.deactivate();
  }

  updateShield(deltaTime: number, position?: THREE.Vector3): void {
    if (this.shield.isActive) {
      const dt = deltaTime / 1000;
      this.state.energy -= this.ENERGY_COST.shield * dt;

      if (this.state.energy <= 0) {
        this.deactivateShield();
      }
    }

    this.shield.update(deltaTime, position);
  }

  isShieldBlocking(position: THREE.Vector3): boolean {
    return this.shield.isBlocking(position);
  }

  startCharge(): void {
    this.state.chargeLevel = 0;
  }

  updateCharge(deltaTime: number): void {
    const dt = deltaTime / 1000;
    this.state.chargeLevel = Math.min(1, this.state.chargeLevel + dt * 0.5);
  }

  releaseCharge(from: THREE.Vector3, direction: THREE.Vector3): { power: number; target: THREE.Vector3 } | null {
    const power = this.state.chargeLevel;
    this.state.chargeLevel = 0;

    if (power < 0.3) {
      return null; // Not charged enough
    }

    // Big energy cost for charged attack
    const cost = 20 * power;
    if (this.state.energy < cost) {
      return null;
    }

    this.state.energy -= cost;

    // Create powerful beam
    const to = from.clone().add(direction.clone().multiplyScalar(10));
    const color = power > 0.8 ? 0xff00ff : 0xff4400;

    this.beam.shoot(from, to, color);
    this.particles.explode(from, color, Math.floor(10 * power));

    return { power, target: to };
  }

  getChargeLevel(): number {
    return this.state.chargeLevel;
  }

  getEnergy(): number {
    return this.state.energy;
  }

  getEnergyPercent(): number {
    return (this.state.energy / this.state.maxEnergy) * 100;
  }
}
