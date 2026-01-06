import * as THREE from 'three';

interface BeamInstance {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export class EnergyBeam {
  private beams: BeamInstance[] = [];

  constructor(private scene: THREE.Scene) {}

  shoot(from: THREE.Vector3, to: THREE.Vector3, color: number = 0x00ffff): void {
    // Create beam line
    const direction = to.clone().sub(from);
    const length = direction.length();
    const midPoint = from.clone().add(direction.clone().multiplyScalar(0.5));

    // Create tube geometry
    const curve = new THREE.LineCurve3(from, to);
    const geometry = new THREE.TubeGeometry(curve, 20, 0.03, 8, false);
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9
    });

    const mesh = new THREE.Mesh(geometry, material);
    this.scene.add(mesh);

    // Add glow effect
    const glowMaterial = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.3
    });
    const glowGeometry = new THREE.TubeGeometry(curve, 20, 0.08, 8, false);
    const glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
    mesh.add(glowMesh);

    this.beams.push({
      mesh,
      life: 0.15,
      maxLife: 0.15
    });
  }

  update(deltaTime: number): void {
    const dt = deltaTime / 1000;

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const beam = this.beams[i];
      beam.life -= dt;

      // Fade out
      const opacity = beam.life / beam.maxLife;
      (beam.mesh.material as THREE.MeshBasicMaterial).opacity = opacity * 0.9;

      if (beam.life <= 0) {
        this.scene.remove(beam.mesh);
        beam.mesh.geometry.dispose();
        (beam.mesh.material as THREE.Material).dispose();
        this.beams.splice(i, 1);
      }
    }
  }

  clear(): void {
    for (const beam of this.beams) {
      this.scene.remove(beam.mesh);
      beam.mesh.geometry.dispose();
      (beam.mesh.material as THREE.Material).dispose();
    }
    this.beams = [];
  }
}
