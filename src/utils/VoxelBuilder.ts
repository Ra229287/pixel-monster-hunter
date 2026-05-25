``` 
import * as THREE from 'three';

export type VoxelShape = (number | null)[][][];

export interface VoxelConfig {
  shape: VoxelShape;
  colors: { [key: number]: number };
  scale: number;
}

export class VoxelBuilder {
  private static voxelGeometry = new THREE.BoxGeometry(1, 1, 1);

  static createFromShape(config: VoxelConfig): THREE.Group {
    const group = new THREE.Group();
    const { shape, colors, scale } = config;

    for (let x = 0; x < shape.length; x++) {
      for (let y = 0; y < shape[x].length; y++) {
        for (let z = 0; z < shape[x][y].length; z++) {
          const colorKey = shape[x][y][z];
          if (colorKey !== null && colorKey !== 0) {
            const color = colors[colorKey] || 0xffffff;
            const material = new THREE.MeshLambertMaterial({ color });
            const voxel = new THREE.Mesh(this.voxelGeometry, material);

            // Center the shape
            const offsetX = shape.length / 2;
            const offsetY = shape[x].length / 2;
            const offsetZ = shape[x][y].length / 2;

            voxel.position.set(
              (x - offsetX) * scale,
              (y - offsetY) * scale,
              (z - offsetZ) * scale
            );
            voxel.scale.setScalar(scale * 0.95);

            group.add(voxel);
          }
        }
      }
    }

    return group;
  }

  static createSimpleShape(
    size: number,
    color: number,
    pattern: 'cube' | 'sphere' | 'random' = 'cube'
  ): THREE.Group {
    const group = new THREE.Group();
    const voxelSize = 0.15;
    const half = Math.floor(size / 2);

    for (let x = -half; x <= half; x++) {
      for (let y = -half; y <= half; y++) {
        for (let z = -half; z <= half; z++) {
          let include = false;

          switch (pattern) {
            case 'cube':
              include = true;
              break;
            case 'sphere':
              include = x * x + y * y + z * z <= half * half;
              break;
            case 'random':
              include = Math.random() > 0.3;
              break;
          }

          if (include) {
            const material = new THREE.MeshLambertMaterial({
              color: this.varyColor(color, 0.1)
            });
            const voxel = new THREE.Mesh(this.voxelGeometry, material);
            voxel.position.set(x * voxelSize, y * voxelSize, z * voxelSize);
            voxel.scale.setScalar(voxelSize * 0.9);
            group.add(voxel);
          }
        }
      }
    }

    return group;
  }

  private static varyColor(baseColor: number, variance: number): number {
    const r = (baseColor >> 16) & 255;
    const g = (baseColor >> 8) & 255;
    const b = baseColor & 255;

    const vary = (c: number) => {
      const delta = (Math.random() - 0.5) * 2 * variance * 255;
      return Math.max(0, Math.min(255, Math.round(c + delta)));
    };

    return (vary(r) << 16) | (vary(g) << 8) | vary(b);
  }

  static createDebris(color: number, count: number = 20): THREE.Group {
    const group = new THREE.Group();
    const voxelSize = 0.08;

    for (let i = 0; i < count; i++) {
      const material = new THREE.MeshLambertMaterial({
        color: this.varyColor(color, 0.2)
      });
      const voxel = new THREE.Mesh(this.voxelGeometry, material);
      voxel.scale.setScalar(voxelSize * (0.5 + Math.random() * 0.5));

      voxel.userData.velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.2,
        (Math.random() - 0.5) * 0.2,
        (Math.random() - 0.5) * 0.2
      );

      group.add(voxel);
    }

    return group;
  }
}
```