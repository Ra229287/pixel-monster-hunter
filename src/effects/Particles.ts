``` 
import * as THREE from 'three';

interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private geometry = new THREE.BoxGeometry(0.05, 0.05, 0.05);

  constructor(private scene: THREE.Scene) {}

  explode(position: THREE.Vector3, color: number, count: number = 20): void {
    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: this.varyColor(color),
        transparent: true
      });

      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.position.copy(position);

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 4
      );

      const particle: Particle = {
        mesh,
        velocity,
        life: 1,
        maxLife: 1
      };

      this.particles.push(particle);
      this.scene.add(mesh);
    }
  }

  sparkle(position: THREE.Vector3, color: number = 0xffff00): void {
    // Quick sparkle effect
    for (let i = 0; i < 5; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: this.varyColor(color),
        transparent: true
      });

      const mesh = new THREE.Mesh(this.geometry, material);
      mesh.position.copy(position);
      mesh.position.add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.3
      ));

      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 1,
        Math.random() * 2,
        (Math.random() - 0.5) * 1
      );

      const particle: Particle = {
        mesh,
        velocity,
        life: 0.5,
        maxLife: 0.5
      };

      this.particles.push(particle);
      this.scene.add(mesh);
    }
  }

  update(deltaTime: number): void {
    const dt = deltaTime / 1000;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      // Update position
      p.mesh.position.add(p.velocity.clone().multiplyScalar(dt));

      // Apply gravity
      p.velocity.y -= 5 * dt;

      // Fade out
      p.life -= dt;
      const opacity = p.life / p.maxLife;
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = opacity;

      // Shrink
      const scale = opacity;
      p.mesh.scale.setScalar(scale);

      // Remove dead particles
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private varyColor(baseColor: number): number {
    const r = (baseColor >> 16) & 255;
    const g = (baseColor >> 8) & 255;
    const b = baseColor & 255;

    const vary = (c: number) => {
      const delta = (Math.random() - 0.5) * 50;
      return Math.max(0, Math.min(255, Math.round(c + delta)));
    };

    return (vary(r) << 16) | (vary(g) << 8) | vary(b);
  }

  clear(): void {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
  }
}
```