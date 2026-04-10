import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from '../game/engine';
import { ASSETS, SOUNDS, GAME_WIDTH, GAME_HEIGHT } from '../game/constants';
import type { GameState } from '../game/types';

export const useGameCanvas = (
  gameState: GameState,
  onScoreUpdate: (score: number) => void,
  onHealthUpdate: (health: number) => void,
  onGameStateChange: (state: GameState) => void
) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const assetsRef = useRef<{ [key: string]: HTMLImageElement | HTMLAudioElement }>({});
  const [shake, setShake] = useState(false);

  const requestShake = useCallback(() => {
    setShake(true);
    setTimeout(() => setShake(false), 300);
  }, []);

  const handleStateChange = useCallback((newState: GameState, delayMs?: number) => {
     if (delayMs) {
        setTimeout(() => onGameStateChange(newState), delayMs);
     } else {
        onGameStateChange(newState);
     }
  }, [onGameStateChange]);

  useEffect(() => {
    // Load images
    const imagesToLoad = Object.entries(ASSETS);
    let loaded = 0;
    
    imagesToLoad.forEach(([key, src]) => {
      const img = new Image();
      img.src = src;
      img.onload = () => {
        loaded++;
        if (loaded === imagesToLoad.length) {
          console.log('All assets loaded');
        }
      };
      assetsRef.current[key] = img;
    });

    const playSound = (soundId: string) => {
       const src = (SOUNDS as Record<string, string>)[soundId];
       if (src) {
          const audio = new Audio(src);
          audio.volume = 0.5;
          audio.play().catch(() => {}); 
       }
    };

    engineRef.current = new GameEngine(onScoreUpdate, onHealthUpdate, handleStateChange, playSound, requestShake);

    const handleKeyDown = (e: KeyboardEvent) => engineRef.current?.handleKeyDown(e);
    const handleKeyUp = (e: KeyboardEvent) => engineRef.current?.handleKeyUp(e);

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let animationId: number;
    let lastTime = 0;

    const render = (timestamp: number) => {
      animationId = requestAnimationFrame(render);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx || !canvas || !engineRef.current) return;

      const state = engineRef.current.state;
      if (state === 'MENU' || state === 'GAME_OVER') return;

      if (timestamp - lastTime < 16) return; 
      lastTime = timestamp;

      engineRef.current.update(timestamp); 
      
      const engine = engineRef.current;
      const assets = assetsRef.current as Record<string, HTMLImageElement>;

      // Draw Background
      ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      if (assets.BACKGROUND) {
         // Tint background slightly by wave
         ctx.filter = `hue-rotate(${engine.wave * 20}deg)`;
         ctx.drawImage(assets.BACKGROUND, 0, 0, GAME_WIDTH, GAME_HEIGHT);
         ctx.filter = 'none'; // reset
      } else {
         ctx.fillStyle = '#111';
         ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
      }

      // Draw Player
      if (engine.player.active && assets.PLAYER) {
         ctx.drawImage(assets.PLAYER, engine.player.x, engine.player.y, engine.player.w, engine.player.h);
      }

      // Draw Items
      for (const it of engine.items) {
         if (assets.ITEM_UPGRADE) {
            ctx.filter = `drop-shadow(0 0 10px yellow) hue-rotate(${timestamp / 10}deg)`;
            ctx.drawImage(assets.ITEM_UPGRADE, it.x, it.y, it.w, it.h);
            ctx.filter = 'none';
         }
      }

      // Draw Projectiles
      for (const p of engine.projectiles) {
         const sprite = p.type === 'egg' ? assets.EGG : (p.type === 'player_sphere' ? assets.PLAYER_SPHERE : assets.PLAYER_LASER);
         if (sprite) {
           ctx.drawImage(sprite, p.x, p.y, p.w, p.h);
         } else {
           ctx.fillStyle = p.isEnemy ? 'yellow' : 'cyan';
           ctx.fillRect(p.x, p.y, p.w, p.h);
         }
      }

      // Draw Enemies
      for (const e of engine.enemies) {
         const sprite = e.variant === 'boss2' ? assets.BOSS2 : (e.variant === 'boss1' ? assets.BOSS : assets.CHICKEN);
         
         if (sprite) {
            if (e.variant === 'tank') ctx.filter = 'hue-rotate(90deg) saturate(2)'; // red-ish
            ctx.drawImage(sprite, e.x, e.y, e.w, e.h);
            ctx.filter = 'none';
            
            // Draw HP bar for Boss
            if (e.variant.includes('boss')) {
               ctx.fillStyle = 'red';
               ctx.fillRect(e.x, e.y - 10, e.w * (e.health / e.maxHealth), 5);
            }
         } else {
            ctx.fillStyle = e.variant.includes('boss') ? 'red' : 'orange';
            ctx.fillRect(e.x, e.y, e.w, e.h);
         }
      }

      // Draw Explosions
      for (const exp of engine.explosions) {
         const sprite = exp.isMain ? assets.EXP_MAIN : assets.EXP_ENEMY;
         if (sprite) {
             ctx.globalAlpha = 1 - (exp.lifetime / exp.maxLifetime);
             const sizeObj = exp.isMain ? 2 : 1.5;
             
             const imgAspect = sprite.width / sprite.height || 1;
             const targetW = exp.w * sizeObj;
             const targetH = targetW / imgAspect;
             
             const drawX = exp.x - (targetW - exp.w) / 2;
             const drawY = exp.y - (targetH - exp.h) / 2;

             ctx.drawImage(sprite, drawX, drawY, targetW, targetH);
             ctx.globalAlpha = 1.0;
         }
      }
    };

    animationId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      cancelAnimationFrame(animationId);
    };
  }, [gameState, onScoreUpdate, onHealthUpdate, handleStateChange, requestShake]);

  const resetGame = () => {
     if (engineRef.current) {
        engineRef.current.player.active = true;
        engineRef.current.player.health = 3;
        engineRef.current.player.score = 0;
        engineRef.current.player.weaponLevel = 0;
        engineRef.current.player.x = GAME_WIDTH / 2 - 42 / 2;
        engineRef.current.player.y = GAME_HEIGHT - 80;
        engineRef.current.enemies = [];
        engineRef.current.projectiles = [];
        engineRef.current.explosions = [];
        engineRef.current.items = [];
        engineRef.current.wave = 1;
        engineRef.current.enemiesKilledInWave = 0;
        engineRef.current.bossActive = false;
        engineRef.current.state = 'PLAYING';
        onScoreUpdate(0);
        onHealthUpdate(3);
     }
  };

  return { canvasRef, resetGame, shake, currentWave: engineRef.current?.wave || 1 };
};
