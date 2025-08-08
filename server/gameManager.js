class GameManager {
  generateObstacles(gameMode, gridWidth, gridHeight, players) {
    const obstacles = [];
    const occupiedCells = new Set();

    // Add player positions to occupied cells
    players.forEach((player) => {
      player.snakeBody.forEach((segment) => {
        occupiedCells.add(`${segment.x},${segment.y}`);
      });
    });

    // Generate obstacles based on game mode
    const obstacleConfig = {
      easy: { count: 0 },
      hard: { count: Math.floor(gridWidth * gridHeight * 0.05) }, // 5% of the grid
    };

    const config = obstacleConfig[gameMode];
    for (let i = 0; i < config.count; i++) {
      const position = this.getRandomPosition(
        gridWidth,
        gridHeight,
        occupiedCells
      );
      if (position) {
        obstacles.push(position);
        occupiedCells.add(`${position.x},${position.y}`);
      }
    }
    return obstacles;
  }
  findEmptyPosition(gridWidth, gridHeight, occupiedCells) {
    const position = {
      x: Math.floor(Math.random() * gridWidth),
      y: Math.floor(Math.random() * gridHeight),
    };
    if (!occupiedCells.has(`${position.x},${position.y}`)) {
      return position;
    }
    return null;
  }
}
