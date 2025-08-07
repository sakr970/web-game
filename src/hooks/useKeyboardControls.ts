import { useCallback, useEffect, useRef } from "react";
import type { Player } from "../types";
import { useInputBuffer } from "./useInputBuffer";

interface UseKeyboardControlsProps {
  currentPlayerId: string;
  players: Player[];
  onTogglePause: () => void;
  onInput: (direction: string) => void;
  isMultiplayer: boolean;
}

export function useKeyboardControls({
  currentPlayerId,
  players,
  onTogglePause,
  onInput,
  isMultiplayer,
}: UseKeyboardControlsProps) {
  const playersRef = useRef(players);
  const keyStates = useRef<Set<string>>(new Set());

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  const currentPlayer = playersRef.current.find(
    (p) => p.id === currentPlayerId
  );

  const { bufferInput, clearBuffer } = useInputBuffer(
    onInput,
    currentPlayer?.direction || "up",
    currentPlayer?.isAlive || false,
    isMultiplayer ? 3 : 1 // Buffer size for multiplayer vs singleplayer
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (keyStates.current.has(key)) return; // Ignore repeated key presses

      const currentPlayer = playersRef.current.find(
        (p) => p.id === currentPlayerId
      );

      if (!currentPlayer || !currentPlayer.isAlive) return;

      let direction: string | null = null;

      switch (key) {
        case "arrowleft":
        case "a":
          if (currentPlayer.direction !== "right") direction = "left";
          break;
        case "arrowright":
        case "d":
          if (currentPlayer.direction !== "left") direction = "right";
          break;
        case "arrowup":
        case "w":
          if (currentPlayer.direction !== "down") direction = "up";
          break;
        case "arrowdown":
        case "s":
          if (currentPlayer.direction !== "up") direction = "down";
          break;
        case " ": // Space bar for pause
          event.preventDefault();
          onTogglePause();
          return; // Prevent further processing
      }

      if (direction) {
        event.preventDefault();
        if (isMultiplayer) {
          bufferInput(direction);
        } else {
          onInput(direction);
        }
      }
    },
    [
      currentPlayerId,
      onTogglePause,
      bufferInput,
      onInput,
      isMultiplayer,
      clearBuffer,
    ]
  );

  const handleKeyUp = useCallback((event: KeyboardEvent) => {
    keyStates.current.delete(event.key.toLowerCase());
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  // Clear input buffer on unmount
  useEffect(() => {
    return () => {
      keyStates.current.clear();
      clearBuffer();
    };
  }, [clearBuffer]);
}
