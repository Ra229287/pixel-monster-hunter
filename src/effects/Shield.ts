import * as THREE from 'three';

export class Shield {
  public mesh: THREE.Mesh;
  public isActive: boolean = false;

  constructor(private scene: THREE.Scene) {
    // Create shield sphere
    const geometry = new THREE.SphereGeometry(0.5, 16, 16);
    const material = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.visible = false;
    this.scene.add(this.mesh);
  }

  activate(position: THREE.Vector3): void {
    this.isActive = true;
    this.mesh.visible = true;
    this.mesh.position.copy(position);
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.6;
    this.mesh.scale.setScalar(1);
  }

  deactivate(): void {
    this.isActive = false;
    this.mesh.visible = false;
  }

  update(deltaTime: number, position?: THREE.Vector3): void {
    if (!this.isActive) return;

    const dt = deltaTime / 1000;

    // Follow hand position
    if (position) {
      this.mesh.position.lerp(position, 0.3);
    }

    // Pulse effect
    const pulse = 1 + Math.sin(Date.now() / 100) * 0.1;
    this.mesh.scale.setScalar(pulse);

    // Rotate
    this.mesh.rotation.y += dt * 2;
    this.mesh.rotation.z += dt;
  }

  // Check if a position is within the shield
  isBlocking(position: THREE.Vector3): boolean {
    if (!this.isActive) return false;
    return this.mesh.position.distanceTo(position) < 0.6;
  }
}
