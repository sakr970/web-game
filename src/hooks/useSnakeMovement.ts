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
    (player: Player): boolean => {
      const nextX =
        player.snake.position.x +
        (player.snake.direction === "left"
          ? -1
          : player.snake.direction === "right"
          ? 1
          : 0);
      const nextY =
        player.snake.position.y +
        (player.snake.direction === "up"
          ? -1
          : player.snake.direction === "down"
          ? 1
          : 0);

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
      const wouldCollideWithSelf = player.snake.body.some(
        (segment) => segment.x === nextX && segment.y === nextY
      );
      if (wouldCollideWithSelf) {
        return false;
      }

      // Check collision with other players
      for (const otherPlayer of playersRef.current) {
        if (otherPlayer.id !== player.id && otherPlayer.isAlive) {
          const collisionWithOther = otherPlayer.snake.body.some(
            (segment) => segment.x === nextX && segment.y === nextY
          );
          if (collisionWithOther) {
            return false;
          }
        }
      }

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
      const oldHeadX = player.snake.position.x;
      const oldHeadY = player.snake.position.y;
      // Move player head to new position
      switch (player.snake.direction) {
        case "left":
          player.snake.position.x -= 1;
          break;
        case "right":
          player.snake.position.x += 1;
          break;
        case "up":
          player.snake.position.y -= 1;
          break;
        case "down":
          player.snake.position.y += 1;
          break;
      }

      // Check fruit collision and grow snake if fruit eaten
      const eatenFruit = checkFruitCollision(
        player.snake.position.x,
        player.snake.position.y
      );
      if (eatenFruit) {
        player.score += eatenFruit.points;
        player.snake.length += 1;
      }

      // Update snake body array: add new head position
      player.snake.body.unshift({
        x: player.snake.position.x,
        y: player.snake.position.y,
      });

      // Remove tail if snake didn't grow (no fruit eaten)
      let removedTail = null;
      if (!eatenFruit && player.snake.body.length > player.snake.length) {
        removedTail = player.snake.body.pop();
      }

      // Clear all old snake positions from grid first
      const playerCells = tracker.getPlayerCells
        ? tracker.getPlayerCells(player.id)
        : [];
      playerCells.forEach(({ index }: { index: number }) => {
        tracker.setCell(index, null);
      });

      // If no getPlayerCells method, clear manually
      if (!tracker.getPlayerCells) {
        // Clear old head position (it becomes body or gets removed)
        const oldHeadIndex = coordinateToIndex(oldHeadX, oldHeadY);
        tracker.setCell(oldHeadIndex, null);

        // Clear the old tail position from the grid if it was removed
        if (removedTail) {
          const tailIndex = coordinateToIndex(removedTail.x, removedTail.y);
          tracker.setCell(tailIndex, null);
        }
      }

      // Re-render the entire snake body to ensure no loose parts
      player.snake.body.forEach((segment, index) => {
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
