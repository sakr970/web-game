import { useCallback, useEffect } from "react";
import { useSocket } from "../utils/SocketContext";
import type { GameState } from "../types";

export function useServerValidation(
  roomCode: string,
  isMultiplayer: boolean,
  onStateUpdate: (state: GameState) => void,
  onCollisionResolved: (playerId: string, isValid: boolean) => void
) {
  const { socket } = useSocket();

  // Handle server collision validation
  const handleCollisionValidation = useCallback(
    (data: {
      playerId: string;
      isValid: boolean;
      resultingState: GameState;
      timestamp: number;
    }) => {
      // Apply the resulting state from the server
      onStateUpdate(data.resultingState);
      onCollisionResolved(data.playerId, data.isValid);
    },
    [onCollisionResolved, onStateUpdate]
  );

  //Handle server state updates
  const handleStateUpdate = useCallback(
    (data: {
      correctedState: GameState;
      reason: string;
      timestamp: number;
    }) => {
      onStateUpdate(data.correctedState);
    },
    [onStateUpdate]
  );

  // Setup server validation listeners
  useEffect(() => {
    if (!isMultiplayer || !socket) return;

    socket.on("collisionValidation", handleCollisionValidation);
    socket.on("stateUpdate", handleStateUpdate);

    return () => {
      socket.off("collisionValidation", handleCollisionValidation);
      socket.off("stateUpdate", handleStateUpdate);
    };
  }, [isMultiplayer, socket, handleCollisionValidation, handleStateUpdate]);

  return {
    requestValidation: useCallback(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (action: string, data: any) => {
        if (socket && isMultiplayer) {
          socket.emit("validateAction", {
            roomCode,
            action,
            data,
            timestamp: Date.now(),
          });
        }
      },
      [socket, isMultiplayer, roomCode]
    ),
  };
}
