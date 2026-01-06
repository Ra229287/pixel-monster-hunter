import * as THREE from 'three';
import { VoxelBuilder } from '../utils/VoxelBuilder';

export type MonsterType = 'slime' | 'bat' | 'ghost' | 'dragon' | 'boss';

export interface MonsterConfig {
  type: MonsterType;
  name: string;
  health: number;
  speed: number;
  points: number;
  color: number;
  size: number;
  behavior: 'bounce' | 'fly' | 'phase' | 'attack' | 'boss';
  weakness?: 'point' | 'pinch' | 'fist' | 'palm';
}

export const MONSTER_CONFIGS: Record<MonsterType, MonsterConfig> = {
  slime: {
    type: 'slime',
    name: 'Slime',
    health: 1,
    speed: 0.5,
    points: 10,
    color: 0x44ff44,
    size: 3,
    behavior: 'bounce'
  },
  bat: {
    type: 'bat',
    name: 'Bat',
    health: 1,
    speed: 1.5,
    points: 25,
    color: 0x8844aa,
    size: 2,
    behavior: 'fly',
    weakness: 'point'
  },
  ghost: {
    type: 'ghost',
    name: 'Ghost',
    health: 2,
    speed: 0.8,
    points: 50,
    color: 0xccccff,
    size: 3,
    behavior: 'phase',
    weakness: 'pinch'
  },
  dragon: {
    type: 'dragon',
    name: 'Dragon',
    health: 3,
    speed: 1.0,
    points: 100,
    color: 0xff4400,
    size: 4,
    behavior: 'attack'
  },
  boss: {
    type: 'boss',
    name: 'Boss Cube',
    health: 10,
    speed: 0.3,
    points: 500,
    color: 0xffcc00,
    size: 6,
    behavior: 'boss',
    weakness: 'fist'
  }
};

export function createMonsterMesh(type: MonsterType): THREE.Group {
  const config = MONSTER_CONFIGS[type];
  return VoxelBuilder.createSimpleShape(
    config.size,
    config.color,
    type === 'ghost' ? 'sphere' : type === 'boss' ? 'cube' : 'random'
  );
}

export function getMonstersByLevel(level: number): MonsterType[] {
  if (level <= 2) return ['slime'];
  if (level <= 4) return ['slime', 'bat'];
  if (level <= 6) return ['slime', 'bat', 'ghost'];
  if (level <= 8) return ['bat', 'ghost', 'dragon'];
  return ['ghost', 'dragon', 'boss'];
}

export function getSpawnDelay(level: number): number {
  // Faster spawns at higher levels
  return Math.max(1000, 4000 - level * 300);
}
