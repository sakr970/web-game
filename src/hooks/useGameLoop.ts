/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useRef, useState } from "react";
import type { Player } from "../types";

interface UseGameLoopProps {
  players: Player[];
  isMultiplayer: boolean;
  gameState: any;
  onMove?: (player: Player) => void;
  targetFPS?: number;
}

export function useGameLoop({
  players,
  isMultiplayer,
  gameState,
  onMove,
  targetFPS = 10, // Snake game typically runs at lower FPS
}: UseGameLoopProps) {
  const [isPaused, setIsPaused] = useState(false);
  const [gameTime, setGameTime] = useState(0);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const lastFrameTime = useRef(0);
  const frameInterval = 1000 / targetFPS;
  const gameStartTime = useRef(Date.now());

  // Smooth interpolation for player movement
  const interpolateState = useCallback(
    (currentState: any, targetState: any, alpha: number) => {
      if (!isMultiplayer) return targetState;

      // For multiplayer, interpolate positions
      return {
        ...targetState,
        players: targetState.players.map(
          (targetPlayer: Player, index: number) => {
            const currentPlayer = currentState.players[index];
            if (!currentPlayer) return targetPlayer;

            return {
              ...targetPlayer,
              renderPosX:
                currentPlayer.posX +
                (targetPlayer.posX - currentPlayer.posX) * alpha,
              renderPosY:
                currentPlayer.posY +
                (targetPlayer.posY - currentPlayer.posY) * alpha,
            };
          }
        ),
      };
    },
    [isMultiplayer]
  );

  // Optimized game loop
  const gameLoop = useCallback(
    (currentTime: number) => {
      if (isPaused) {
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      // Update game time
      setGameTime(Date.now() - gameStartTime.current);

      // Control frame rate
      if (currentTime - lastFrameTime.current < frameInterval) {
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      lastFrameTime.current = currentTime;

      // For singleplayer, handle movement directly
      if (!isMultiplayer && onMove) {
        players.forEach((player) => {
          if (player.isAlive) {
            onMove(player);
          }
        });
      }

      // Continue loop
      animationFrameRef.current = requestAnimationFrame(gameLoop);
    },
    [isPaused, isMultiplayer, onMove, players, frameInterval]
  );

  const startLoop = useCallback(() => {
    if (!animationFrameRef.current) {
      gameStartTime.current = Date.now();
      animationFrameRef.current = requestAnimationFrame(gameLoop);
    }
  }, [gameLoop]);

  const stopLoop = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = undefined;
    }
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  const resetGame = useCallback(() => {
    stopLoop();
    setGameTime(0);
    setIsPaused(false);
    gameStartTime.current = Date.now();
    startLoop();
  }, [startLoop, stopLoop]);

  // Auto-start the game loop
  useEffect(() => {
    startLoop();
    return stopLoop;
  }, [startLoop, stopLoop]);

  // Sync pause state
  useEffect(() => {
    if (isMultiplayer && gameState?.isPaused !== undefined) {
      setIsPaused(gameState.isPaused);
    }
  }, [isMultiplayer, gameState?.isPaused]);

  return {
    isPaused,
    gameTime,
    startLoop,
    stopLoop,
    togglePause,
    resetGame,
    interpolateState,
  };
}
