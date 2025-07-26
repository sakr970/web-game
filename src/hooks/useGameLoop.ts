import { useCallback, useEffect, useRef } from "react";
import type { Player } from "../types";

interface UseGameLoopProps {
  players: Player[];
  move: (player: Player) => void;
}

export function useGameLoop({ players, move }: UseGameLoopProps) {
  const isGameActiveRef = useRef(true);
  const playersRef = useRef(players);
  const lastTimeRef = useRef(0);
  const moveCounterRef = useRef(0);
  const frameRef = useRef<number>(0);

  // Update players ref when props change
  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  // Optimized game loop
  const gameLoop = useCallback(
    (timestamp: number) => {
      if (!isGameActiveRef.current) return;

      const deltaTime = timestamp - lastTimeRef.current;
      moveCounterRef.current += deltaTime;

      // Move all players based on their individual speeds
      playersRef.current.forEach((player) => {
        if (player.isAlive) {
          const playerSpeed = player.snake.speed || 150; // Default speed
          if (moveCounterRef.current >= playerSpeed) {
            move(player);
          }
        }
      });

      // Reset move counter after processing
      if (moveCounterRef.current >= 150) {
        moveCounterRef.current = 0;
      }

      lastTimeRef.current = timestamp;
      frameRef.current = requestAnimationFrame(gameLoop);
    },
    [move]
  );

  // Start game loop
  useEffect(() => {
    lastTimeRef.current = performance.now();
    frameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [gameLoop]);

  // Expose methods to control game loop
  const pauseGame = useCallback(() => {
    isGameActiveRef.current = false;
  }, []);

  const resumeGame = useCallback(() => {
    isGameActiveRef.current = true;
    lastTimeRef.current = performance.now();
    frameRef.current = requestAnimationFrame(gameLoop);
  }, [gameLoop]);

  const togglePause = useCallback(() => {
    if (isGameActiveRef.current) {
      pauseGame();
    } else {
      resumeGame();
    }
  }, [pauseGame, resumeGame]);

  return {
    isGameActive: isGameActiveRef.current,
    pauseGame,
    resumeGame,
    togglePause,
  };
}
