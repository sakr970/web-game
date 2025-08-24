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
            // Skip the last segment as it will move away
            const wouldCollideWithSelf = player.snakeBody.slice(0, -1).some(
                (segment) => segment.x === nextX && segment.y === nextY
            );
            if (wouldCollideWithSelf) {
                return false;
            }

            // Check collision with other players
            for (const otherPlayer of playersRef.current) {
                if (otherPlayer.id !== player.id && otherPlayer.isAlive) {
                    const collisionWithOther = otherPlayer.snakeBody.some(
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
            checkFruitCollision: ((x: number, y: number) => Fruit | null) | null,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            tracker: any,
            addCellAt: (
                x: number,
                y: number,
                type: "head" | "body" | "nothing",
                player: Player
            ) => void
        ) => {
            // Store old head position
            const oldHeadX = player.posX;
            const oldHeadY = player.posY;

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
            let shouldGrow = false;
            if (checkFruitCollision) {
                const eatenFruit = checkFruitCollision(player.posX, player.posY);
                if (eatenFruit) {
                    player.score += eatenFruit.points;
                    player.length += 1;
                    shouldGrow = true;

                    // SPEED INCREASE LOGIC USING CONFIG
                    // Check if it's time for a speed increase based on score
                    const fruitsPerSpeedIncrease = parseInt(import.meta.env.VITE_FRUITS_PER_SPEED_INCREASE) || 1;
                    const totalFruitValue = Math.floor(player.score / fruitsPerSpeedIncrease);
                    const previousFruitValue = Math.floor((player.score - eatenFruit.points) / fruitsPerSpeedIncrease);

                    if (totalFruitValue > previousFruitValue) {
                        // Increase speed (decrease the move interval)
                        const minimumMoveInterval = parseInt(import.meta.env.VITE_MINIMUM_MOVE_INTERVAL) || 3;
                        const intervalDecreaseAmount = parseInt(import.meta.env.VITE_INTERVAL_DECREASE_AMOUNT) || 1;
                        player.moveInterval = Math.max(
                            minimumMoveInterval,
                            player.moveInterval - intervalDecreaseAmount
                        );
                    }
                }
            }

            // Update snake body array: add new head position
            player.snakeBody.unshift({ x: player.posX, y: player.posY });

            // Remove tail if snake didn't grow
            let removedTail = null;
            if (!shouldGrow && player.snakeBody.length > player.length) {
                removedTail = player.snakeBody.pop();
            }

            // Clear the old tail position from the grid if it was removed
            if (removedTail) {
                const tailIndex = coordinateToIndex(removedTail.x, removedTail.y);
                tracker.setCell(tailIndex, null);
            }

            // Update the old head position to body type
            if (player.snakeBody.length > 1) {
                addCellAt(oldHeadX, oldHeadY, "body", player);
            }

            // Add new head
            addCellAt(player.posX, player.posY, "head", player);
        },
        [coordinateToIndex]
    );

    return {
        coordinateToIndex,
        canMove,
        movePlayer,
    };
}