import { useState, useCallback } from 'react';
import { useGameCanvas } from './hooks/useGameCanvas';
import './index.css';
import { ASSETS } from './game/constants';
import type { GameState } from './game/types';

function App() {
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(3);

  const handleScoreUpdate = useCallback((newScore: number) => setScore(newScore), []);
  const handleHealthUpdate = useCallback((newHealth: number) => setHealth(newHealth), []);
  const handleGameState = useCallback((newState: GameState) => setGameState(newState), []);

  const { canvasRef, resetGame, shake, currentWave } = useGameCanvas(
    gameState,
    handleScoreUpdate,
    handleHealthUpdate,
    handleGameState
  );

  const startGame = () => {
    resetGame();
    setGameState('PLAYING');
  };

  return (
    <div className={`game-container ${shake ? 'shake' : ''}`}>
      {/* HUD overlay only active when playing */}
      {(gameState === 'PLAYING' || gameState === 'WAVE_CLEAR') && (
        <div className="hud">
          <div className="health-display">
            {Array.from({ length: Math.max(0, health) }).map((_, i) => (
              <img key={i} src={ASSETS.HEALTH} alt="HP" className="health-icon" />
            ))}
          </div>
          <div className="hud-center">
            WAVE {currentWave}
          </div>
          <div className="score-display">
            SCORE: {score.toString().padStart(5, '0')}
          </div>
        </div>
      )}

      {/* Main Game Canvas */}
      <canvas
        ref={canvasRef}
        width={1200}
        height={600}
        className="game-canvas"
      />

      {/* Start Menu Overlay */}
      {gameState === 'MENU' && (
        <div className="overlay">
          <h1 className="title">Raiku Space Rush</h1>
          <p className="subtitle">Missions, Bosses, and Upgrades awaited!</p>
          <button className="btn" onClick={startGame}>Start Game</button>
        </div>
      )}

      {/* Wave Clear Overlay */}
      {gameState === 'WAVE_CLEAR' && (
        <div className="overlay wave-clear-overlay">
          <h1 className="wave-text">WAVE {currentWave} CLEARED</h1>
          <p style={{color: '#39ff14', fontSize: '1.2rem', textShadow: '0 0 5px #39ff14'}}>+{(1000 * currentWave)} Score Bonus</p>
        </div>
      )}

      {/* Game Over Overlay */}
      {gameState === 'GAME_OVER' && (
        <div className="overlay" style={{ background: 'rgba(0, 20, 20, 0.85)' }}>
          <h1 className="title" style={{ color: '#39ff14', textShadow: '0 0 20px rgba(57, 255, 20, 0.6)' }}>
            MISSION FAILED
          </h1>
          <p className="subtitle">Final Score: {score} | Reached Wave: {currentWave}</p>
          <button className="btn" onClick={startGame}>Try Again</button>
        </div>
      )}
    </div>
  );
}

export default App;
