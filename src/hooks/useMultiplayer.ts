import { useEffect, useCallback, useRef, useState } from "react";
import { useSocket } from "./useSocket";
import type { Player, Fruit } from "../types";

interface UseMultiplayerProps {
  roomCode: string;
  currentPlayerId: string;
  onGameStateUpdate: (state: GameStateUpdate) => void;
  onFruitSpawned: (fruit: Fruit) => void;
  onFruitEaten: (data: FruitEatenData) => void;
  onPlayerDied: (data: PlayerDiedData) => void;
  onGameEnded?: (data: GameEndedData) => void;
  onPlayerRespawned: (data: PlayerRespawnedData) => void;
}

interface GameStateUpdate {
  players: Player[];
  fruits: Fruit[];
  timestamp: number;
  sequence: number;
}

interface FruitEatenData {
  fruitId: string;
  playerId: string;
  points: number;
  newScore: number;
}

interface PlayerDiedData {
  playerId: string;
  finalScore: number;
}

interface GameEndedData {
  winner: string | null;
  scores: Array<{
    id: string;
    name: string;
    score: number;
    isAlive: boolean;
    isWinner: boolean;
  }>;
  finalPlayers?: Player[];
}

interface PlayerRespawnedData {
  playerId: string;
  position: { x: number; y: number };
  direction: "up" | "down" | "left" | "right";
  score: number;
  length: number;
}

interface InputData {
  direction: "up" | "down" | "left" | "right";
  timestamp: number;
  sequence: number;
}

export function useMultiplayer({
  roomCode,
  currentPlayerId,
  onGameStateUpdate,
  onFruitSpawned,
  onFruitEaten,
  onPlayerDied,
  onGameEnded,
  onPlayerRespawned,
}: UseMultiplayerProps) {
  const { socket } = useSocket();
  const inputSequence = useRef(0);
  const lastProcessedSequence = useRef(0);
  const inputHistory = useRef<InputData[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  // Prediction and reconciliation state
  const predictedState = useRef<Player | null>(null);
  const serverState = useRef<Player | null>(null);

  // Send input to server
  const sendInput = useCallback(
    (direction: "up" | "down" | "left" | "right") => {
      if (!socket || !roomCode || !currentPlayerId) return;

      const input: InputData = {
        direction,
        timestamp: Date.now(),
        sequence: ++inputSequence.current,
      };

      // Store input in history for reconciliation
      inputHistory.current.push(input);

      // Keep only last 100 inputs (cleanup old ones)
      if (inputHistory.current.length > 100) {
        inputHistory.current = inputHistory.current.slice(-100);
      }

      // Send input to server
      socket.emit("player:input", {
        roomCode,
        playerId: currentPlayerId,
        input,
      });

      return input;
    },
    [socket, roomCode, currentPlayerId]
  );

  // Handle server game state updates
  const handleGameState = useCallback(
    (state: GameStateUpdate) => {
      // Find current player in server state
      const currentPlayerState = state.players.find(
        p => p.id === currentPlayerId
      );

      if (currentPlayerState) {
        serverState.current = currentPlayerState;

        // Reconciliation: Check if server state matches our prediction
        if (currentPlayerState.inputSequence !== undefined) {
          lastProcessedSequence.current = currentPlayerState.inputSequence;

          // Remove processed inputs from history
          inputHistory.current = inputHistory.current.filter(
            input => input.sequence > currentPlayerState.inputSequence!
          );
        }
      }

      // Update game state with server authoritative data
      onGameStateUpdate(state);
    },
    [currentPlayerId, onGameStateUpdate]
  );

  // Client-side prediction
  const predictMovement = useCallback(
    (player: Player, direction: string): Player => {
      // Create predicted state
      const predicted = { ...player };
      const head = { ...player.snakeBody[0] };

      switch (direction) {
        case 'up': head.y--; break;
        case 'down': head.y++; break;
        case 'left': head.x--; break;
        case 'right': head.x++; break;
      }

      // Simple boundary check (server will validate properly)
      if (head.x >= 0 && head.x < 50 && head.y >= 0 && head.y < 30) {
        predicted.snakeBody = [head, ...player.snakeBody.slice(0, -1)];
        predicted.position = head;
        predicted.direction = direction as "up" | "down" | "left" | "right";
      }

      predictedState.current = predicted;
      return predicted;
    },
    []
  );

  // Reconciliation: Apply unprocessed inputs to server state
  const reconcile = useCallback(() => {
    if (!serverState.current || !predictedState.current) return;

    let reconciledState = { ...serverState.current };

    // Re-apply unprocessed inputs
    for (const input of inputHistory.current) {
      if (input.sequence > lastProcessedSequence.current) {
        reconciledState = predictMovement(reconciledState, input.direction);
      }
    }

    return reconciledState;
  }, [predictMovement]);

  // Set up socket event listeners
  useEffect(() => {
    if (!socket) return;

    // Connection status
    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    // Game events
    const handleGameStateUpdate = (state: GameStateUpdate) => {
      handleGameState(state);
    };

    const handleFruitSpawned = (fruit: Fruit) => {
      onFruitSpawned(fruit);
    };

    const handleFruitEaten = (data: FruitEatenData) => {
      onFruitEaten(data);

      const eatSound = new Audio("/sound/bite.mp3");
      eatSound.volume = parseFloat(localStorage.getItem("effectsVolume") || "0.5");
      eatSound.play().catch(() => {
        console.log("Sound blocked until user interacts");
      });
    };

    const handlePlayerDied = (data: PlayerDiedData) => {
      onPlayerDied(data);
      const eatSound = new Audio("/sound/death.mp3");
      eatSound.volume = parseFloat(localStorage.getItem("effectsVolume") || "0.5");
      eatSound.play().catch(() => {
        console.log("Sound blocked until user interacts");
      });
    };

    const handleGameEnded = (data: GameEndedData) => {
      if (onGameEnded) {
        onGameEnded(data);
        const eatSound = new Audio("/sound/gameOver.mp3");
        eatSound.volume = parseFloat(localStorage.getItem("effectsVolume") || "0.5");
        eatSound.play().catch(() => {
          console.log("Sound blocked until user interacts");
        });
      }
    };

    const handlePlayerRespawned = (data: PlayerRespawnedData) => {
      if (onPlayerRespawned) {
        onPlayerRespawned(data);
      }
    };

    // Register event listeners
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("game:state", handleGameStateUpdate);
    socket.on("fruit:spawned", handleFruitSpawned);
    socket.on("fruit:eaten", handleFruitEaten);
    socket.on("player:died", handlePlayerDied);
    socket.on("game:ended", handleGameEnded);
    socket.on("player:respawned", handlePlayerRespawned);

    // Cleanup
    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("game:state", handleGameStateUpdate);
      socket.off("fruit:spawned", handleFruitSpawned);
      socket.off("fruit:eaten", handleFruitEaten);
      socket.off("player:died", handlePlayerDied);
      socket.off("game:ended", handleGameEnded);
      socket.off("player:respawned", handlePlayerRespawned);
    };
  }, [
    socket,
    handleGameState,
    onFruitSpawned,
    onFruitEaten,
    onPlayerDied,
    onGameEnded,
    onPlayerRespawned,
  ]);

  return {
    sendInput,
    predictMovement,
    reconcile,
    isConnected,
    inputSequence: inputSequence.current,
    lastProcessedSequence: lastProcessedSequence.current,
    predictedState: predictedState.current,
  };
}