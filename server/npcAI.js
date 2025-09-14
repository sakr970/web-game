const DIFFICULTY_SETTINGS = {
  Novice: { interval: 500, errorRate: 0.3, chaseChance: 0.1 },
  Skilled: { interval: 300, errorRate: 0.15, chaseChance: 0.3 },
  Expert: { interval: 150, errorRate: 0.05, chaseChance: 0.6 },
};

function runNPCLoop(npc, gameState) {
  const { difficulty, personality } = npc.npcConfig || {
    difficulty: "Novice",
    personality: "Balanced",
  };
  const settings =
    DIFFICULTY_SETTINGS[difficulty] || DIFFICULTY_SETTINGS.Novice;
  // Personality can affect chaseChance, errorRate, etc.
  let chaseChance = settings.chaseChance;
  let errorRate = settings.errorRate;
  if (personality === "Aggressive") chaseChance += 0.2;
  if (personality === "Collector") errorRate -= 0.05;

  // Use a repeating loop for NPC decisions
  npc._npcInterval = setInterval(() => {
    if (!npc.isAlive) return;
    // 1. Target closest fruit
    const targetFruit = findClosestFruit(npc, gameState.fruits);
    // 2. Pathfinding (greedy, with error chance)
    let nextMove = pathfind(npc, targetFruit, gameState);
    // Difficulty: error rate (mistakes)
    if (Math.random() < errorRate) {
      nextMove = randomMove(npc, gameState); // make mistake
    }
    // 3. Avoid obstacles and collisions
    if (willCollide(npc, nextMove, gameState)) {
      nextMove = avoidCollision(npc, gameState);
    }
    // 4. Compete: chase/block human (higher chance in hard/aggressive)
    if (Math.random() < chaseChance) {
      nextMove = chaseHuman(npc, gameState.players);
    }
    // 5. Human-like randomness
    if (Math.random() < 0.1) {
      nextMove = randomMove(npc, gameState);
    }
    // 6. Update NPC position and direction
    npc.position = nextMove;
    npc.snakeBody.unshift(nextMove);
    npc.direction = getDirection(npc.position, nextMove);
    // Trim snake body to length
    while (npc.snakeBody.length > npc.length) {
      npc.snakeBody.pop();
    }
    // TODO: Integrate with gameRoom.movePlayer if needed
  }, settings.interval);
}

function stopNPCLoop(npc) {}

function findClosestFruit(npc, fruits) {}

function pathfind(npc, targetFruit, gameState) {}

function randomMove(npc, gameState) {}

function willCollide(npc, nextMove, gameState) {}

function avoidCollision(npc, gameState) {}

function chaseHuman(npc, players) {}

function getDirection(currentPos, nextPos) {}
