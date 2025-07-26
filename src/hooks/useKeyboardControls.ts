import { useEffect, useRef } from "react";
import type { Player } from "../types";

interface UseKeyboardControlsProps {
  currentPlayerId: string;
  players: Player[];
  onTogglePause: () => void;
}

export function useKeyboardControls({
  currentPlayerId,
  players,
  onTogglePause,
}: UseKeyboardControlsProps) {
  const playersRef = useRef(players);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      const currentPlayer = playersRef.current.find(
        (p) => p.id === currentPlayerId
      );

      if (!currentPlayer || !currentPlayer.isAlive) return;

      // Prevent opposite direction movement (snake can't reverse into itself)
      const currentDirection = currentPlayer.snake.direction;

      switch (event.key.toLowerCase()) {
        case "arrowleft":
        case "a":
          if (currentDirection !== "right") {
            currentPlayer.snake.direction = "left";
          }
          break;
        case "arrowright":
        case "d":
          if (currentDirection !== "left") {
            currentPlayer.snake.direction = "right";
          }
          break;
        case "arrowup":
        case "w":
          if (currentDirection !== "down") {
            currentPlayer.snake.direction = "up";
          }
          break;
        case "arrowdown":
        case "s":
          if (currentDirection !== "up") {
            currentPlayer.snake.direction = "down";
          }
          break;
        case " ": // Space bar for pause
          event.preventDefault();
          onTogglePause();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyPress);
    return () => window.removeEventListener("keydown", handleKeyPress);
  }, [currentPlayerId, onTogglePause]);
}
