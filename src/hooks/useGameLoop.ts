import { useCallback, useEffect, type MutableRefObject } from "react";
import type { Player } from "../types";

interface UseGameLoopProps {
  isGameActiveRef: MutableRefObject<boolean>;
  playersRef: MutableRefObject<Player[]>;
  lastTimeRef: MutableRefObject<number>;
  moveCounterRef: MutableRefObject<number>;
  frameRef: MutableRefObject<number>;
  move: (player: Player) => void;
}

export function useGameLoop({
  isGameActiveRef,
  playersRef,
  lastTimeRef,
  moveCounterRef,
  frameRef,
  move,
}: UseGameLoopProps) {
  // Optimized game loop
  const gameLoop = useCallback(
    (timestamp: number) => {
      if (!isGameActiveRef.current) return;

      const deltaTime = timestamp - lastTimeRef.current;
      moveCounterRef.current += deltaTime;

      // Move all players based on their individual speeds
      playersRef.current.forEach((player) => {
        if (player.isAlive) {
          const playerSpeed = player.speed || 150; // Default speed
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
    [isGameActiveRef, playersRef, lastTimeRef, moveCounterRef, frameRef, move]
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
  }, [gameLoop, lastTimeRef, frameRef]);

  return gameLoop;
}
