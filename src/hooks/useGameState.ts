import { useState, useRef, useEffect, useCallback } from "react";
import type { Player, GameStateSnapshot, PendingInput } from "../types";

export function useGameState(initialPlayers: Player[]) {
  // Auth state
  const [authoritativeState, setAuthoritativeState] =
    useState<GameStateSnapshot>({
      players: initialPlayers,
      fruits: [],
      timestamp: Date.now(),
      sequence: 0,
    });

  //Predicated state (client-side prediction)
  const [predictedState, setPredictedState] = useState<GameStateSnapshot>({
    players: initialPlayers,
    fruits: [],
    timestamp: Date.now(),
    sequence: 0,
  });

  // Input management
  const [pendingInputs, setPendingInputs] = useState<PendingInput[]>([]);
  const inputSequence = useRef(0);
  const lastAcknowledgedSequence = useRef(0);

  // Current players
  const currentPlayerId = useRef(initialPlayers[0]?.id || "");

  // State refs for last values
  const authoritativeStateRef = useRef(authoritativeState);
  const predictedStateRef = useRef(predictedState);

  useEffect(() => {
    authoritativeStateRef.current = authoritativeState;
  }, [authoritativeState]);

  useEffect(() => {
    predictedStateRef.current = predictedState;
  }, [predictedState]);

  // Apply movment to a player
  const applyMovement = useCallback(
    (player: Player, direction: string): Player => {
      const newPlayer = { ...player };

      // Prevent reverse direction
      const oppositeDirections: Record<string, string> = {
        up: "down",
        down: "up",
        left: "right",
        right: "left",
      };

      if (oppositeDirections[direction] === player.direction) {
        return newPlayer; // No movement if trying to reverse
      }

      newPlayer.direction = direction as Player["direction"];

      // Calc new position
      switch (direction) {
        case "up":
          newPlayer.posY -= 1;
          break;
        case "down":
          newPlayer.posY += 1;
          break;
        case "left":
          newPlayer.posX -= 1;
          break;
        case "right":
          newPlayer.posX += 1;
          break;
      }

      // Update snake body
      newPlayer.snakeBody = [
        { x: newPlayer.posX, y: newPlayer.posY },
        ...newPlayer.snakeBody.slice(0, newPlayer.length - 1),
      ];

      return newPlayer;
    },
    []
  );

  // Client side prediction
  const predictInput = useCallback(
    (input: string) => {
      const sequence = inputSequence.current++;
      const timestamp = Date.now();

      // Add to pending inputs
      const pendingInput: PendingInput = {
        id: `${currentPlayerId.current}-${sequence}`,
        input,
        timestamp,
        sequence,
      };
      setPendingInputs((prev) => [...prev, pendingInput]);

      // Apply prediction locally
      setPredictedState((prev) => {
        const currentPlayer = prev.players.find(
          (p) => p.id === currentPlayerId.current
        );
        if (!currentPlayer) return prev;

        const updatedPlayer = applyMovement(currentPlayer, input);

        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === currentPlayerId.current ? updatedPlayer : p
          ),
          timestamp,
        };
      });

      return pendingInput;
    },
    [applyMovement]
  );

  // Server reconciliation
  const reconcileWithServer = useCallback(
    (serverState: GameStateSnapshot, acknowledgedSequences: number[]) => {
      // Update the authoritative state with the server state
      setAuthoritativeState(serverState);

      // Remove acknowledged inputs from the pending inputs
      setPendingInputs((prev) =>
        prev.filter((input) => !acknowledgedSequences.includes(input.sequence))
      );

      // Re-apply unacknowledged inputs to top of server state
      const currentPlayer = serverState.players.find(
        (p) => p.id === currentPlayerId.current
      );
      if (!currentPlayer) {
        setPredictedState(serverState);
        return;
      }

      let reconciledPlayer = { ...currentPlayer };
      const unacknowledgedInputs = pendingInputs.filter(
        (input) => !acknowledgedSequences.includes(input.sequence)
      );

      // Re-apply pending inputs
      unacknowledgedInputs.forEach((input) => {
        reconciledPlayer = applyMovement(reconciledPlayer, input.input);
      });

      setPredictedState({
        ...serverState,
        players: serverState.players.map((p) =>
          p.id === currentPlayerId.current ? reconciledPlayer : p
        ),
      });

      lastAcknowledgedSequence.current = Math.max(
        ...acknowledgedSequences,
        lastAcknowledgedSequence.current
      );
    },
    [applyMovement, pendingInputs]
  );

  // Force sync with server state (for error recovery)
  const forceSync = useCallback((serverState: GameStateSnapshot) => {
    setAuthoritativeState(serverState);
    setPredictedState(serverState);
    setPendingInputs([]);
    inputSequence.current = serverState.sequence;
    lastAcknowledgedSequence.current = serverState.sequence;
  }, []);

  // Get current display state
  const getDisplayState = useCallback((): GameStateSnapshot => {
    return predictedState;
  }, [predictedState]);

  // // Fruit system state
  // const [fruits, setFruits] = useState<Fruit[]>([]);

  // // Game refs
  // const playersRef = useRef(players);
  // const isGameActiveRef = useRef(true);
  // const frameRef = useRef<number>(0);
  // const lastTimeRef = useRef<number>(0);
  // const moveCounterRef = useRef(0);

  // // Current player ID
  // const currentPlayerId =
  //   localStorage.getItem("currentPlayerId") || players[0]?.id;

  // // Update players ref when props change
  // useEffect(() => {
  //   playersRef.current = players;
  // }, [players]);

  return {
    authoritativeState,
    predictedState,
    pendingInputs,
    currentPlayerId: currentPlayerId.current,
    predictInput,
    reconcileWithServer,
    forceSync,
    getDisplayState,
    setCurrentPlayerId: (id: string) => {
      currentPlayerId.current = id;
    },
  };
}
