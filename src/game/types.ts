export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Velocity {
  vx: number;
  vy: number;
}

export interface Entity extends Rect, Velocity {
  id: string;
  type: string;
  imageUrl?: string;
  active: boolean;
}

export interface Player extends Entity {
  health: number;
  score: number;
  weaponLevel: number; // 0: single, 1: double, 2: spread
}

export interface Projectile extends Entity {
  isEnemy: boolean;
  damage: number;
}

export type EnemyVariant = 'normal' | 'fast' | 'tank' | 'boss1' | 'boss2';

export interface Enemy extends Entity {
  health: number;
  maxHealth: number;
  variant: EnemyVariant;
  aiTimer: number; // For custom boss/enemy movement patterns
}

export interface Item extends Entity {
  itemType: 'weapon_upgrade' | 'health';
}

export interface Explosion extends Rect {
  id: string;
  lifetime: number;
  maxLifetime: number;
  isMain: boolean;
}

export type GameState = 'MENU' | 'PLAYING' | 'WAVE_CLEAR' | 'GAME_OVER' | 'VICTORY';
