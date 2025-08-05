import { useCallback, useRef, useEffect } from "react";
import type { Player, Fruit } from "../types";

interface ResponsiveSize {
  cellSize: number;
  actualGridWidth: number;
  actualGridHeight: number;
}

export function useSnakeMovement(
  responsiveSize: ResponsiveSize,
  players: Player[]
) {
  const playersRef = useRef(players);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  const coordinateToIndex = useCallback(
    (x: number, y: number): number => {
      return y * responsiveSize.actualGridWidth + x;
    },
    [responsiveSize.actualGridWidth]
  );

  const canMove = useCallback(
    (player: Player, isMultiplayer: boolean = false): boolean => {
      if (isMultiplayer) return true;

      const nextX =
        player.posX +
        (player.direction === "left"
          ? -1
          : player.direction === "right"
          ? 1
          : 0);
      const nextY =
        player.posY +
        (player.direction === "up" ? -1 : player.direction === "down" ? 1 : 0);

      // Check boundaries
      if (
        nextX < 0 ||
        nextX >= responsiveSize.actualGridWidth ||
        nextY < 0 ||
        nextY >= responsiveSize.actualGridHeight
      ) {
        return false;
      }

      // Check self-collision by checking against actual snake body
      const wouldCollideWithSelf = player.snakeBody.some(
        (segment) => segment.x === nextX && segment.y === nextY
      );
      if (wouldCollideWithSelf) {
        return false;
      }

      // // Check collision with other players
      // for (const otherPlayer of playersRef.current) {
      //   if (otherPlayer.id !== player.id && otherPlayer.isAlive) {
      //     const collisionWithOther = otherPlayer.snakeBody.some(
      //       (segment) => segment.x === nextX && segment.y === nextY
      //     );
      //     if (collisionWithOther) {
      //       return false;
      //     }
      //   }
      // }

      return true;
    },
    [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]
  );

  const movePlayer = useCallback(
    (
      player: Player,
      checkFruitCollision: (x: number, y: number) => Fruit | null,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tracker: any,
      addCellAt: (
        x: number,
        y: number,
        type: "head" | "body" | "nothing",
        player: Player
      ) => void
    ) => {
      // Move player head to new position
      switch (player.direction) {
        case "left":
          player.posX -= 1;
          break;
        case "right":
          player.posX += 1;
          break;
        case "up":
          player.posY -= 1;
          break;
        case "down":
          player.posY += 1;
          break;
      }

      // Check fruit collision and grow snake if fruit eaten
      const eatenFruit = checkFruitCollision(player.posX, player.posY);
      if (eatenFruit) {
        player.score += eatenFruit.points;
        player.length += 1;
      }

      // Update snake body array: add new head position
      player.snakeBody.unshift({ x: player.posX, y: player.posY });

      // Remove tail if snake didn't grow (no fruit eaten)
      let removedTail = null;
      if (!eatenFruit && player.snakeBody.length > player.length) {
        removedTail = player.snakeBody.pop();
      }

      // Clear the old tail position from the grid if it was removed
      if (removedTail) {
        const tailIndex = coordinateToIndex(removedTail.x, removedTail.y);
        tracker.setCell(tailIndex, null);
      }

      // Re-render the entire snake body to ensure no loose parts
      player.snakeBody.forEach((segment, index) => {
        const type = index === 0 ? "head" : "body";
        addCellAt(segment.x, segment.y, type, player);
      });
    },
    [coordinateToIndex]
  );

  return {
    coordinateToIndex,
    canMove,
    movePlayer,
  };
}
