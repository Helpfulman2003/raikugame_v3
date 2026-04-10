import { GAME_WIDTH, GAME_HEIGHT, PLAYER_SPEED, BULLET_SPEED, ENEMY_SPEED, ENEMY_BULLET_SPEED } from './constants';
import type { Player, Projectile, Enemy, Explosion, Item, Rect, EnemyVariant, GameState } from './types';

export class GameEngine {
  player: Player;
  projectiles: Projectile[] = [];
  enemies: Enemy[] = [];
  explosions: Explosion[] = [];
  items: Item[] = [];
  
  keys: { [key: string]: boolean } = {};
  
  onScoreUpdate: (score: number) => void;
  onHealthUpdate: (health: number) => void;
  onGameStateChange: (state: GameState, delayMs?: number) => void;
  playSound: (soundId: string) => void;
  requestShake: () => void;

  lastEnemySpawnTime = 0;
  wave = 1;
  enemiesKilledInWave = 0;
  waveTarget = 10;
  bossActive = false;
  waveTransitioning = false;
  state: GameState = 'PLAYING';

  constructor(
    onScoreUpdate: (score: number) => void,
    onHealthUpdate: (health: number) => void,
    onGameStateChange: (state: GameState, delayMs?: number) => void,
    playSound: (soundId: string) => void,
    requestShake: () => void
  ) {
    this.onScoreUpdate = onScoreUpdate;
    this.onHealthUpdate = onHealthUpdate;
    this.onGameStateChange = onGameStateChange;
    this.playSound = playSound;
    this.requestShake = requestShake;

    this.player = {
      id: 'player',
      type: 'player',
      x: GAME_WIDTH / 2 - 42 / 2,
      y: GAME_HEIGHT - 80,
      w: 42,
      h: 60,
      vx: 0,
      vy: 0,
      active: true,
      health: 3,
      score: 0,
      weaponLevel: 0, 
    };
  }

  handleKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (e.code === 'Space') {
      this.firePlayerWeapon();
    }
  };

  handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  firePlayerWeapon() {
    if (!this.player.active || this.state !== 'PLAYING') return;
    this.playSound('LASER');
    
    if (this.player.weaponLevel === 0) {
      // Single laser
      this.projectiles.push({
        id: Math.random().toString(), type: 'player_bullet',
        x: this.player.x + this.player.w / 2 - 4, y: this.player.y,
        w: 8, h: 20, vx: 0, vy: -BULLET_SPEED, active: true, isEnemy: false, damage: 1
      });
    } else if (this.player.weaponLevel === 1) {
      // Double laser
      this.projectiles.push({
        id: Math.random().toString(), type: 'player_bullet',
        x: this.player.x + 5, y: this.player.y,
        w: 8, h: 20, vx: 0, vy: -BULLET_SPEED, active: true, isEnemy: false, damage: 1
      });
      this.projectiles.push({
        id: Math.random().toString(), type: 'player_bullet',
        x: this.player.x + this.player.w - 13, y: this.player.y,
        w: 8, h: 20, vx: 0, vy: -BULLET_SPEED, active: true, isEnemy: false, damage: 1
      });
    } else {
      // Spread sphere
      [-1, 0, 1].forEach(dir => {
        this.projectiles.push({
          id: Math.random().toString(), type: 'player_sphere',
          x: this.player.x + this.player.w / 2 - 10, y: this.player.y - 10,
          w: 20, h: 20, vx: dir * 4, vy: -BULLET_SPEED, active: true, isEnemy: false, damage: 2
        });
      });
    }
  }

  startNextWave() {
    this.wave++;
    this.enemiesKilledInWave = 0;
    this.bossActive = false;
    this.waveTransitioning = false;
    this.waveTarget = this.wave * 10;
    this.state = 'PLAYING';
    this.onGameStateChange('PLAYING');
  }

  spawnEnemy(timestamp: number) {
    if (this.waveTransitioning || this.state !== 'PLAYING') return;

    if (this.enemiesKilledInWave >= this.waveTarget && !this.bossActive) {
      // Spawn Boss
      this.bossActive = true;
      const isBoss2 = this.wave % 2 === 0;
      this.enemies.push({
        id: 'boss_' + this.wave,
        type: 'boss',
        variant: isBoss2 ? 'boss2' : 'boss1',
        x: GAME_WIDTH / 2 - 100, y: -150,
        w: 150, h: 120, vx: 2, vy: 0.5,
        active: true, health: 30 + this.wave * 20, maxHealth: 30 + this.wave * 20,
        aiTimer: 0
      });
      return;
    }

    if (this.bossActive) return; // Stop smaller minions during boss? Yes.

    let spawnRate = 1500 - (this.wave * 150);
    if (spawnRate < 400) spawnRate = 400;

    if (timestamp - this.lastEnemySpawnTime > spawnRate) {
      const rand = Math.random();
      let variant: EnemyVariant = 'normal';
      let w = 60, h = 60, hp = 1, vy = ENEMY_SPEED + Math.random() * 2, vx = (Math.random() - 0.5) * 2;
      
      if (this.wave >= 2 && rand < 0.2) {
        variant = 'fast'; w = 35; h = 35; vy = ENEMY_SPEED * 2.5; vx = 0; hp = 1;
      } else if (this.wave >= 2 && rand > 0.85) {
        variant = 'tank'; w = 80; h = 80; vy = ENEMY_SPEED - 1; hp = 5;
      }

      this.enemies.push({
        id: Math.random().toString(),
        type: 'enemy', variant,
        x: Math.random() * (GAME_WIDTH - w), y: -100,
        w, h, vx, vy,
        active: true, health: hp, maxHealth: hp, aiTimer: 0
      });
      this.lastEnemySpawnTime = timestamp;
    }
  }

  checkCollision(rect1: Rect, rect2: Rect) {
    return (
      rect1.x < rect2.x + rect2.w &&
      rect1.x + rect1.w > rect2.x &&
      rect1.y < rect2.y + rect2.h &&
      rect1.h + rect1.y > rect2.y
    );
  }

  update(timestamp: number) {
    if (!this.player.active && this.state !== 'PLAYING') return;

    if (this.state === 'PLAYING') {
      // Player movement
      if (this.keys['ArrowLeft']) this.player.x -= PLAYER_SPEED;
      if (this.keys['ArrowRight']) this.player.x += PLAYER_SPEED;
      if (this.keys['ArrowUp']) this.player.y -= PLAYER_SPEED;
      if (this.keys['ArrowDown']) this.player.y += PLAYER_SPEED;

      this.player.x = Math.max(0, Math.min(GAME_WIDTH - this.player.w, this.player.x));
      this.player.y = Math.max(0, Math.min(GAME_HEIGHT - this.player.h, this.player.y));
    }

    // Update projectiles
    for (const p of this.projectiles) {
      p.x += p.vx; p.y += p.vy;
      if (p.y < -50 || p.y > GAME_HEIGHT + 50 || p.x < -50 || p.x > GAME_WIDTH + 50) {
        p.active = false;
      }
    }

    // Update Items
    for (const it of this.items) {
      it.y += it.vy;
      it.x += it.vx;
      if (it.y > GAME_HEIGHT) it.active = false;

      if (it.active && this.checkCollision(this.player, it)) {
         it.active = false;
         this.playSound('BEEP');
         if (this.player.weaponLevel < 2) {
            this.player.weaponLevel++;
         } else {
            this.player.score += 500;
            this.onScoreUpdate(this.player.score);
         }
      }
    }

    // Spawn & Update Enemies
    this.spawnEnemy(timestamp);

    for (const e of this.enemies) {
      e.aiTimer++;
      
      if (e.variant === 'boss1') {
        e.x += e.vx; e.y += e.vy;
        if (e.x <= 0 || e.x + e.w >= GAME_WIDTH) e.vx *= -1;
        if (e.y > 50) e.vy = 0; 
        if (e.aiTimer % 60 === 0) { // Shoot scatter
           [-2, 0, 2].forEach(dir => {
             this.projectiles.push({
               id: Math.random().toString(), type: 'egg', isEnemy: true, damage: 1,
               x: e.x + e.w/2, y: e.y + e.h, w: 16, h: 16, vx: dir, vy: ENEMY_BULLET_SPEED + 1, active: true
             });
           });
        }
      } else if (e.variant === 'boss2') {
         // Fast ZicZac boss
         e.x += Math.sin(e.aiTimer / 20) * 8;
         e.y += e.vy;
         if (e.y > 100) e.vy = 0;
         if (e.aiTimer % 30 === 0) { 
           this.projectiles.push({
             id: Math.random().toString(), type: 'egg', isEnemy: true, damage: 1,
             x: e.x + e.w/2, y: e.y + e.h, w: 20, h: 20, vx: (Math.random()-0.5)*5, vy: ENEMY_BULLET_SPEED + 3, active: true
           });
         }
      } else {
         e.x += e.vx; e.y += e.vy;
         if (Math.random() < 0.003 * this.wave) {
           this.projectiles.push({
              id: Math.random().toString(), type: 'egg', isEnemy: true, damage: 1,
              x: e.x + e.w/2, y: e.y + e.h, w: 12, h: 12, vx: 0, vy: ENEMY_BULLET_SPEED, active: true
           });
         }
      }

      if (e.y > GAME_HEIGHT + 100) e.active = false;
    }

    // Collision Player vs Enemies / Enemy Bullets
    for (const e of this.enemies) {
      if (e.active && this.checkCollision(this.player, e)) {
        e.active = false;
        this.damagePlayer();
      }
    }

    for (const p of this.projectiles) {
      if (p.active && p.isEnemy && this.checkCollision(this.player, p)) {
        p.active = false;
        this.damagePlayer();
      }
    }

    // Collision Player Bullets vs Enemies
    for (const p of this.projectiles) {
      if (p.active && !p.isEnemy) {
        for (const e of this.enemies) {
          if (e.active && this.checkCollision(p, e)) {
            p.active = false;
            e.health -= p.damage;
            
            // Add small hit effect
            this.playSound('BEEP'); // small hit sound

            if (e.health <= 0) {
              e.active = false;
              this.explosions.push({
                id: Math.random().toString(),
                x: e.x, y: e.y, w: Math.max(e.w, 60), h: Math.max(e.h, 60),
                lifetime: 0, maxLifetime: e.variant.includes('boss') ? 80 : 30,
                isMain: e.variant.includes('boss'),
              });
              
              this.playSound('EXPLOSION');
              
              if (e.variant.includes('boss')) {
                 this.player.score += 1000 * this.wave;
                 this.requestShake(); // BIG Shake
                 // Drop Item
                 this.items.push({
                    id: Math.random().toString(), type: 'item', itemType: 'weapon_upgrade',
                    x: e.x + e.w/2, y: e.y + e.h/2, w: 30, h: 30, vx: 0, vy: 2, active: true
                 });

                 this.waveTransitioning = true;
                 this.state = 'WAVE_CLEAR';
                 this.onGameStateChange('WAVE_CLEAR', 3000); // Wait 3 seconds then start next
                 setTimeout(() => this.startNextWave(), 3000);
              } else {
                 this.player.score += (e.variant === 'tank' ? 30 : 10);
                 this.enemiesKilledInWave++;
                 
                 // Chance to drop item
                 if (e.variant === 'tank' && Math.random() < 0.5) {
                    this.items.push({
                       id: Math.random().toString(), type: 'item', itemType: 'weapon_upgrade',
                       x: e.x + e.w/2, y: e.y + e.h/2, w: 25, h: 25, vx: 0, vy: 2, active: true
                    });
                 }
              }
              this.onScoreUpdate(this.player.score);
            }
          }
        }
      }
    }

    // Update Explosions
    for (const exp of this.explosions) {
      exp.lifetime++;
    }

    // Cleanup active arrays
    this.projectiles = this.projectiles.filter(p => p.active);
    this.enemies = this.enemies.filter(e => e.active);
    this.explosions = this.explosions.filter(e => e.lifetime < e.maxLifetime);
    this.items = this.items.filter(i => i.active);
  }

  damagePlayer() {
    this.player.health -= 1;
    this.player.weaponLevel = Math.max(0, this.player.weaponLevel - 1); // Lose weapon power
    
    this.playSound('EXPLOSION');
    this.requestShake();
    this.onHealthUpdate(this.player.health);
    
    this.explosions.push({
       id: Math.random().toString(), x: this.player.x, y: this.player.y, w: this.player.w, h: this.player.h,
       lifetime: 0, maxLifetime: 40, isMain: true,
    });

    if (this.player.health <= 0) {
      this.player.active = false;
      this.state = 'GAME_OVER';
      this.onGameStateChange('GAME_OVER');
    } else {
      this.player.x = GAME_WIDTH / 2 - 42 / 2;
      this.player.y = GAME_HEIGHT - 80;
    }
  }
}
