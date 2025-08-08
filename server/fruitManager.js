class FruitManager {
  constructor(gameState) {
    this.gameState = gameState;
    this.fruits = [];
  }

  fruitGenerator() {
    this.spawnInitialFruits();

    this.spawnTimer = setInterval(() => {
      this.maintainFruits();
    }, 2000);
  }

  spawnInitialFruits() {
    const { enviroment } = this.gameState;
    const targetCount = enviroment.minFruits;

    for (let i = 0; i < targetCount; i++) {
      this.spawnFruit();
    }
  }

  maintainFruits() {
    const { fruits, enviroment } = this.gameState;
    const currentCount = fruits.length;

    if (currentCount < enviroment.minFruits) {
      const fruitToSpawn = enviroment.minFruits - currentCount;
      for (let i = 0; i < fruitToSpawn; i++) {
        setTimeout(() => this.spawnFruit(), i * 100);
      }
    }
  }

  spawnFruit() {
    const { fruits, players, enviroment } = this.gameState;

    if (fruits.length >= enviroment.maxFruits) return;

    const occupiedCells = this.getOccupiedCells();
    const position = this.findEmptyPosition(occupiedCells);

    if (position) {
      const fruit = {
        id: `fruit_${Math.random().toString(36).slice(2)}`,
        position,
        type: Math.random() < 0.1 ? "bonus" : "normal",
        points: Math.random() < 0.1 ? 3 : 1,
        spawnTime: Date.now(),
      };

      this.gameState.fruits.push(fruit);
      this.broadcastFruitSpawn(fruit);
    }
  }

  getOccupiedCells() {
    const occupied = new Set();

    // Add player positions
    this.gameState.players.forEach((player) => {
      player.snakeBody.forEach((segment) => {
        occupied.add(`${segment.x},${segment.y}`);
      });
    });

    // Add existing fruit positions
    this.gameState.fruits.forEach((fruit) => {
      occupied.add(`${fruit.position.x},${fruit.position.y}`);
    });

    // Add obstacle positions
    this.gameState.enviroment.obstacles.forEach((obstacle) => {
      occupied.add(`${obstacle.x},${obstacle.y}`);
    });
    return occupied;
  }

  consumeFruit(playerId, fruitId) {
    const fruitIndex = this.gameState.fruits.findIndex(
      (fruit) => fruit.id === fruitId
    );
    if (fruitIndex === -1) return;

    const fruit = this.gameState.fruits.splice(fruitIndex, 1)[0];

    // Update player score
    const player = this.gameState.players.find((p) => p.id === playerId);
    if (player) {
      player.score += fruit.points;
      player.length += 1;
    }
    this.broadcastFruitConsumption(fruit, playerId);
    setTimeout(() => this.spawnFruit(), 1000);

    return fruit;
  }
}
