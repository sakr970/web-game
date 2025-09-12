const DIFFICULTY_SETTINGS = {
  easy: { interval: 500, errorRate: 0.3, chaseChance: 0.1 },
  medium: { interval: 300, errorRate: 0.15, chaseChance: 0.3 },
  hard: { interval: 150, errorRate: 0.05, chaseChance: 0.6 },
};

function runNPCLoop(npc, gameState, difficulty) {
  const settings = DIFFICULTY_SETTINGS[difficulty] || DIFFICULTY_SETTINGS.easy;
  // Use a repeating loop (setInterval) for NPC decisions
  npc._npcInterval = setInterval(() => {
    if (!npc.isAlive) return;
    // 1. Target closest fruit
    const targetFruit = findClosestFruit(npc, gameState.fruits);
    // 2. Pathfinding (greedy, with error chance)
    let nextMove = pathfind(npc, targetFruit, gameState);
    // Difficulty: error rate (mistakes)
    if (Math.random() < settings.errorRate) {
      nextMove = randomMove(npc, gameState); // make mistake
    }
    // 3. Avoid obstacles and collisions
    if (willCollide(npc, nextMove, gameState)) {
      nextMove = avoidCollision(npc, gameState);
    }
    // 4. Compete: chase/block human (higher chance in hard)
    if (Math.random() < settings.chaseChance) {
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

function findClosestFruit(npc, fruits) {
  if (!fruits || fruits.length === 0) return npc.position;
  let minDist = Infinity;
  let closest = fruits[0];
  for (const fruit of fruits) {
    const dist =
      Math.abs(fruit.position.x - npc.position.x) +
      Math.abs(fruit.position.y - npc.position.y);
    if (dist < minDist) {
      minDist = dist;
      closest = fruit;
    }
  }
  return closest.position;
}

function pathfind(npc, target, gameState) {
  // Simple greedy pathfinding: move toward target
  const dx = target.x - npc.position.x;
  const dy = target.y - npc.position.y;
  let next = { ...npc.position };
  if (Math.abs(dx) > Math.abs(dy)) {
    next.x += dx > 0 ? 1 : dx < 0 ? -1 : 0;
  } else if (dy !== 0) {
    next.y += dy > 0 ? 1 : -1;
  }
  return next;
}

function randomMove(npc, gameState) {
  // Pick a random valid direction
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[Math.floor(Math.random() * dirs.length)];
    const next = { x: npc.position.x + d.x, y: npc.position.y + d.y };
    if (!willCollide(npc, next, gameState)) return next;
  }
  return npc.position;
}

function willCollide(npc, nextMove, gameState) {
  // Check wall collision
  if (
    nextMove.x < 0 ||
    nextMove.x >= gameState.gridWidth ||
    nextMove.y < 0 ||
    nextMove.y >= gameState.gridHeight
  )
    return true;
  // Check obstacles
  if (
    gameState.obstacles &&
    gameState.obstacles.some((o) => o.x === nextMove.x && o.y === nextMove.y)
  )
    return true;
  // Check other snakes
  for (const player of gameState.players) {
    if (
      player.snakeBody.some(
        (cell) => cell.x === nextMove.x && cell.y === nextMove.y
      )
    )
      return true;
  }
  return false;
}

function avoidCollision(npc, gameState) {
  // Try all directions, pick first non-colliding
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  for (const d of dirs) {
    const next = { x: npc.position.x + d.x, y: npc.position.y + d.y };
    if (!willCollide(npc, next, gameState)) return next;
  }
  return npc.position;
}

function chaseHuman(npc, players) {
  // Find closest human player
  let minDist = Infinity;
  let target = null;
  for (const p of players) {
    if (!p.isNPC && p.isAlive) {
      const dist =
        Math.abs(p.position.x - npc.position.x) +
        Math.abs(p.position.y - npc.position.y);
      if (dist < minDist) {
        minDist = dist;
        target = p;
      }
    }
  }
  if (target) {
    return pathfind(npc, target.position, { ...target, ...npc });
  }
  return npc.position;
}

function getDirection(from, to) {
  if (to.x > from.x) return "right";
  if (to.x < from.x) return "left";
  if (to.y > from.y) return "down";
  if (to.y < from.y) return "up";
  return "right";
}

export { runNPCLoop };
