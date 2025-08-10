import { useCallback, useEffect, useRef } from "react";
import type { Player } from "../types";

interface UseGameLoopProps {
  players: Player[];
  move: (player: Player) => void;
  currentPlayerId?: string;    // Added this
  isMultiplayer?: boolean;     // Added this
}

export function useGameLoop({
                              players,
                              move,
                              currentPlayerId,
                              isMultiplayer = false
                            }: UseGameLoopProps) {
  const isGameActiveRef = useRef(true);
  const playersRef = useRef(players);
  const frameRef = useRef<number>(0);
  const playerLastMoveTime = useRef<Map<string, number>>(new Map());
  const deadPlayersRef = useRef<Set<string>>(new Set());

  // Update players ref when props change
  useEffect(() => {
    playersRef.current = players;

    // Track dead players
    players.forEach(player => {
      if (!player.isAlive) {
        deadPlayersRef.current.add(player.id);
      }
    });
  }, [players]);

  // Optimized game loop with per-player timing
  const gameLoop = useCallback(
      () => {
        if (!isGameActiveRef.current) return;

        // CRITICAL FIX: In multiplayer, ONLY move the current player
        const playersToMove = isMultiplayer
            ? playersRef.current.filter(p =>
                p.id === currentPlayerId &&
                p.isAlive &&
                !deadPlayersRef.current.has(p.id)
            )
            : playersRef.current.filter(p =>
                p.isAlive &&
                !deadPlayersRef.current.has(p.id)
            );

        // Move each eligible player based on their individual move interval (tick-based)
        playersToMove.forEach((player) => {
          // Initialize tick counter if needed
          if (player.ticksSinceLastMove === undefined) {
            player.ticksSinceLastMove = 0;
          }
          
          // Increment tick counter
          player.ticksSinceLastMove++;
          
          // Check if it's time to move this player
          const moveInterval = player.moveInterval || 9; // Default to easy mode
          
          if (player.ticksSinceLastMove >= moveInterval) {
            move(player);
            player.ticksSinceLastMove = 0;
          }
        });

        frameRef.current = requestAnimationFrame(gameLoop);
      },
      [move, isMultiplayer, currentPlayerId]
  );
  // Start game loop
  useEffect(() => {
    // Initialize all player timings
    const now = performance.now();

    // In multiplayer, only initialize timing for current player
    if (isMultiplayer && currentPlayerId) {
      playerLastMoveTime.current.set(currentPlayerId, now);
    } else {
      // In single player, initialize all players
      playersRef.current.forEach(player => {
        playerLastMoveTime.current.set(player.id, now);
      });
    }

    frameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [gameLoop, isMultiplayer, currentPlayerId]);

  // Expose methods to control game loop
  const pauseGame = useCallback(() => {
    isGameActiveRef.current = false;
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
    }
  }, []);

  const resumeGame = useCallback(() => {
    isGameActiveRef.current = true;
    // Reset timing when resuming
    const now = performance.now();

    if (isMultiplayer && currentPlayerId) {
      playerLastMoveTime.current.set(currentPlayerId, now);
    } else {
      playersRef.current.forEach(player => {
        playerLastMoveTime.current.set(player.id, now);
      });
    }

    frameRef.current = requestAnimationFrame(gameLoop);
  }, [gameLoop, isMultiplayer, currentPlayerId]);

  const togglePause = useCallback(() => {
    if (isGameActiveRef.current) {
      pauseGame();
    } else {
      resumeGame();
    }
  }, [pauseGame, resumeGame]);

  // Cleanup dead players from timing map (only in single player)
  useEffect(() => {
    if (!isMultiplayer) {
      const playerIds = new Set(players.map(p => p.id));
      playerLastMoveTime.current.forEach((_, playerId) => {
        if (!playerIds.has(playerId)) {
          playerLastMoveTime.current.delete(playerId);
        }
      });
    }
  }, [players, isMultiplayer]);

  return {
    isGameActive: isGameActiveRef.current,
    pauseGame,
    resumeGame,
    togglePause,
  };
}