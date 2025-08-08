import { useCallback, useEffect, useRef, useState } from "react";
import { useSocket } from "../utils/SocketContext";
import type { Player, Fruit } from "../types";

interface GameStateSync {
  players: Player[];
  fruits: Fruit[];
  gameTime: number;
  isPaused: boolean;
  sequence: number;
}

interface PendingInput {
  id: string;
  direction: string;
  timestamp: number;
  sequence: number;
}

export function useGameStateSync(
  initialPlayers: Player[],
  currentPlayerId: string,
  isMultiplayer: boolean,
  roomCode: string
) {
  const { socket } = useSocket();

  // Server state
  const [serverState, setServerState] = useState<GameStateSync>({
    players: initialPlayers,
    fruits: [],
    gameTime: 0,
    isPaused: false,
    sequence: 0,
  });

  // Client predicted state
  const [predictedState, setPredictedState] =
    useState<GameStateSync>(serverState);

  // Input management
  const pendingInputs = useRef<PendingInput[]>([]);
  const inputSequence = useRef(0);
  const lastServerUpdate = useRef(Date.now());

  // State reconciliation
  const reconcileState = useCallback(
    (newServerState: GameStateSync, acknowledgedInputs: string[]) => {
      setServerState(newServerState);
      lastServerUpdate.current = Date.now();

      // Server state is always authoritative
      const wasCorrection =
        Math.abs(newServerState.sequence - predictedState.sequence) > 1;

      if (wasCorrection) {
        setPredictedState(newServerState);
        pendingInputs.current = [];
        return;
      }

      // Remove acknowledged inputs
      pendingInputs.current = pendingInputs.current.filter(
        (input) => !acknowledgedInputs.includes(input.id)
      );

      // Apply gradual correction for smooth gameplay
      if (isMultiplayer && pendingInputs.current.length > 0) {
        const predictedPlayers = [...newServerState.players];
        const currentPlayer = predictedPlayers.find(
          (p) => p.id === currentPlayerId
        );

        if (currentPlayer) {
          pendingInputs.current.forEach((input) => {
            applyMovementPrediction(currentPlayer, input.direction);
          });
        }
        setPredictedState({
          ...newServerState,
          players: predictedPlayers,
        });
      } else {
        setPredictedState(newServerState);
      }
    },
    [currentPlayerId, isMultiplayer, predictedState.sequence]
  );

  // Apply movement prediction locally
  const applyMovementPrediction = useCallback(
    (player: Player, direction: string) => {
      const opposites: { [key: string]: string } = {
        up: "down",
        down: "up",
        left: "right",
        right: "left",
      };

      // Prevent reverse direction
      if (opposites[direction] === player.direction) return;

      player.direction = direction as Player["direction"];

      // Simple position prediction
      switch (direction) {
        case "up":
          player.posY = Math.max(0, player.posY - 1);
          break;
        case "down":
          player.posY = player.posY + 1;
          break;
        case "left":
          player.posX = Math.max(0, player.posX - 1);
          break;
        case "right":
          player.posX = player.posX + 1;
          break;
      }
    },
    []
  );

  // Send input to server
  const sendInput = useCallback(
    (direction: string) => {
      if (!isMultiplayer || !socket) return;

      const inputId = `${currentPlayerId}-${Date.now()}-${inputSequence.current++}`;
      const timestamp = Date.now();

      // Store pending input
      pendingInputs.current.push({
        id: inputId,
        direction,
        timestamp,
        sequence: inputSequence.current,
      });

      // Apply optimistic prediction
      setPredictedState((prev) => {
        const newPlayers = [...prev.players];
        const currentPlayer = newPlayers.find((p) => p.id === currentPlayerId);

        if (currentPlayer) {
          applyMovementPrediction(currentPlayer, direction);
        }

        return {
          ...prev,
          players: newPlayers,
        };
      });

      // Emit input to server
      socket.emit("playerInput", {
        roomCode,
        playerId: currentPlayerId,
        inputId,
        direction,
        timestamp,
        sequence: inputSequence.current,
      });
    },
    [isMultiplayer, socket, currentPlayerId, roomCode, applyMovementPrediction]
  );

  // Set up socket listeners
  useEffect(() => {
    if (!isMultiplayer || !socket) return;

    const handleGameState = (data: {
      state: GameStateSync;
      acknowledgedInputs: string[];
      timestamp: number;
    }) => {
      reconcileState(data.state, data.acknowledgedInputs);
    };

    const handleInputAck = (data: { inputId: string; timestamp: number }) => {
      pendingInputs.current = pendingInputs.current.filter(
        (input) => input.id !== data.inputId
      );
    };

    socket.on("gameState", handleGameState);
    socket.on("inputAck", handleInputAck);

    return () => {
      socket.off("gameState", handleGameState);
      socket.off("inputAck", handleInputAck);
    };
  }, [isMultiplayer, socket, reconcileState]);

  return {
    gameState: predictedState,
    serverState,
    sendInput,
    isStateStale: Date.now() - lastServerUpdate.current > 500,
    pendingInputsCount: pendingInputs.current.length,
  };
}
