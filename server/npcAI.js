const DIFFICULTY_SETTINGS = {
  easy: { interval: 500, errorRate: 0.3, chaseChance: 0.1 },
  medium: { interval: 300, errorRate: 0.15, chaseChance: 0.3 },
  hard: { interval: 150, errorRate: 0.05, chaseChance: 0.6 },
};

function runNPCLoop(npc, gameState, difficulty) {
  const settings = DIFFICULTY_SETTINGS[difficulty];
  setInterval(() => {
    if (!npc.isAlive) return;

    // 1. Target closest fruit
    const targetFruit = findClosestFruit(npc, gameState.fruits);

    // 2. Pathfinding (greedy, with error chance)
    let nextMove = pathfind(npc, targetFruit, gameState);
    if (Math.random() < settings.errorRate) {
      nextMove = randomMove(npc, gameState); // make mistake
    }

    // 3. Avoid obstacles
    if (willCollide(npc, nextMove, gameState)) {
      nextMove = avoidCollision(npc, gameState);
    }

    // 4. Compete: chase or block human
    if (Math.random() < settings.chaseChance) {
      nextMove = chaseHuman(npc, gameState.players);
    }

    // 5. Randomness
    if (Math.random() < 0.1) {
      nextMove = randomMove(npc, gameState);
    }

    // 6. Update position
    npc.position = nextMove;
  }, settings.interval);
}
