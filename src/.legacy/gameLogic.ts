import type { Player } from "../types";

export const gameLogic = {
  /**
   * Calculate the next position based on current position and direction
   */
  calculateNextPosition(player: Player): { x: number; y: number } {
    const nextX =
      player.posX +
      (player.direction === "left" ? -1 : player.direction === "right" ? 1 : 0);
    const nextY =
      player.posY +
      (player.direction === "up" ? -1 : player.direction === "down" ? 1 : 0);

    return { x: nextX, y: nextY };
  },

  /**
   * Check if position is within grid boundaries
   */
  isWithinBounds(
    x: number,
    y: number,
    gridWidth: number,
    gridHeight: number
  ): boolean {
    return x >= 0 && x < gridWidth && y >= 0 && y < gridHeight;
  },

  /**
   * Check if position collides with snake body
   */
  checkSnakeCollision(
    x: number,
    y: number,
    snakeBody: { x: number; y: number }[]
  ): boolean {
    return snakeBody.some((segment) => segment.x === x && segment.y === y);
  },

  /**
   * Update snake body after movement
   */
  updateSnakeBody(
    player: Player,
    newHeadPosition: { x: number; y: number },
    hasEatenFruit: boolean
  ): { x: number; y: number } | null {
    // Add new head position
    player.snakeBody.unshift(newHeadPosition);

    // Remove tail if snake didn't grow
    if (!hasEatenFruit && player.snakeBody.length > player.length) {
      return player.snakeBody.pop() || null;
    }

    return null;
  },

  /**
   * Check if game should end due to collision
   */
  shouldEndGame(
    nextX: number,
    nextY: number,
    gridWidth: number,
    gridHeight: number,
    currentPlayer: Player,
    allPlayers: Player[]
  ): boolean {
    // Check boundaries
    if (!this.isWithinBounds(nextX, nextY, gridWidth, gridHeight)) {
      return true;
    }

    // Check self-collision
    if (this.checkSnakeCollision(nextX, nextY, currentPlayer.snakeBody)) {
      return true;
    }

    // Check collision with other players
    for (const otherPlayer of allPlayers) {
      if (otherPlayer.id !== currentPlayer.id && otherPlayer.isAlive) {
        if (this.checkSnakeCollision(nextX, nextY, otherPlayer.snakeBody)) {
          return true;
        }
      }
    }

    return false;
  },
};
