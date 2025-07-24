import { useEffect, type MutableRefObject } from "react";
import type { Player } from "../types";

interface UseKeyboardControlsProps {
  currentPlayerId: string;
  playersRef: MutableRefObject<Player[]>;
  isGameActiveRef: MutableRefObject<boolean>;
}

export function useKeyboardControls({
  currentPlayerId,
  playersRef,
  isGameActiveRef,
}: UseKeyboardControlsProps) {
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (!isGameActiveRef.current) return;

      const currentPlayer = playersRef.current.find(
        (p) => p.id === currentPlayerId
      );
      if (!currentPlayer || !currentPlayer.isAlive) return;

      // Prevent opposite direction movement (snake can't reverse into itself)
      const currentDirection = currentPlayer.direction;

      switch (event.key.toLowerCase()) {
        case "arrowleft":
        case "a":
          if (currentDirection !== "right") {
            currentPlayer.direction = "left";
          }
          break;
        case "arrowright":
        case "d":
          if (currentDirection !== "left") {
            currentPlayer.direction = "right";
          }
          break;
        case "arrowup":
        case "w":
          if (currentDirection !== "down") {
            currentPlayer.direction = "up";
          }
          break;
        case "arrowdown":
        case "s":
          if (currentDirection !== "up") {
            currentPlayer.direction = "down";
          }
          break;
        case " ": // Space bar for pause
          event.preventDefault();
          isGameActiveRef.current = !isGameActiveRef.current;
          break;
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [currentPlayerId, playersRef, isGameActiveRef]);
}
