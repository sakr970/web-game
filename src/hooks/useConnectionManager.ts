import { useCallback, useEffect, useRef, useState } from "react";
import { useSocket } from "../utils/SocketContext";

interface ConnectionState {
  status: "connected" | "disconnected" | "reconnecting" | "connecting";
  latency: number;
  lastPing: number;
  reconnectAttempts: number;
  error?: string;
}

export function useConnectionManager(isMultiplayer: boolean, roomCode: string) {
  const { socket } = useSocket();
  const [connectionState, setConnectionState] = useState<ConnectionState>({
    status: "connecting",
    latency: 0,
    lastPing: Date.now(),
    reconnectAttempts: 0,
  });

  const reconnectTimer = useRef<NodeJS.Timeout | null>(null);
  const pingInterval = useRef<NodeJS.Timeout | null>(null);
  const maxReconnectAttempts = 5;
  const gracePeriod = 5000; // 5 seconds

  // Ping monitor
  const startPingMonitor = useCallback(() => {
    if (!socket || !isMultiplayer) return;

    pingInterval.current = setInterval(() => {
      const pingTime = Date.now();
      socket.emit("ping", pingTime);

      const handlePong = () => {
        const latency = Date.now() - pingTime;
        setConnectionState((prev: ConnectionState) => ({
          ...prev,
          latency,
          lastPing: Date.now(),
        }));
        socket.off("pong", handlePong);
      };

      socket.once("pong", handlePong);
    }, 5000); // Ping every 5 seconds
  }, [socket, isMultiplayer]);

  // Handle reconnection logic
  const attemptReconnection = useCallback(() => {
    if (!socket || !isMultiplayer) return;

    setConnectionState((prev: ConnectionState) => ({
      ...prev,
      status: "reconnecting",
      reconnectAttempts: prev.reconnectAttempts + 1,
    }));

    // Attempt to rejoin the room
    socket.emit("rejoijnRoom", {
      roomCode,
      timestamp: Date.now(),
    });
  }, [socket, isMultiplayer, roomCode]);

  // Setup connection event listeners
  useEffect(() => {
    if (!socket || !isMultiplayer) {
      setConnectionState((prev: ConnectionState) => ({
        ...prev,
        status: "connected",
      }));
      return;
    }

    const handleConnect = () => {
      setConnectionState((prev: ConnectionState) => ({
        ...prev,
        status: "connected",
        reconnectAttempts: 0,
        error: undefined,
      }));
      startPingMonitor();
    };

    const handleDisconnect = (reason: string) => {
      setConnectionState((prev: ConnectionState) => ({
        ...prev,
        status: "disconnected",
        error: `Disconnected: ${reason}`,
      }));

      // Clear ping monitor
      if (pingInterval.current) {
        clearInterval(pingInterval.current);
      }

      // Auto-reconnect after grace period
      if (reason === "io server disconnect" || reason === "trasmport close") {
        reconnectTimer.current = setTimeout(() => {
          if (connectionState.reconnectAttempts < maxReconnectAttempts) {
            attemptReconnection();
          }
        }, gracePeriod);
      }
    };

    const handleConnectError = (error: string) => {
      setConnectionState((prev: ConnectionState) => ({
        ...prev,
        status: "disconnected",
        error: `Connection Error: ${error}`,
      }));
    };

    const handleReconnectSuccess = (data: { resumeGame: boolean }) => {
      setConnectionState((prev: ConnectionState) => ({
        ...prev,
        status: "connected",
        reconnectAttempts: 0,
        error: undefined,
      }));
      if (data.resumeGame) {
        // Request game state sync
        socket.emit("requestGameState", { roomCode });
      }
    };

    const handleReconnectFailed = () => {
      setConnectionState((prev: ConnectionState) => ({
        ...prev,
        status: "disconnected",
        error: "Reconnection failed",
      }));
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("reconnect_success", handleReconnectSuccess);
    socket.on("reconnect_failed", handleReconnectFailed);

    // Intial connection setup
    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("reconnect_success", handleReconnectSuccess);
      socket.off("reconnect_failed", handleReconnectFailed);

      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
      }
      if (pingInterval.current) {
        clearInterval(pingInterval.current);
      }
    };
  }, [
    socket,
    isMultiplayer,
    startPingMonitor,
    attemptReconnection,
    connectionState.reconnectAttempts,
    roomCode,
  ]);

  return {
    connectionState,
    isConnected: connectionState.status === "connected",
    isReconnecting: connectionState.status === "reconnecting",
    hasHighLatency: connectionState.latency > 200, // Example threshold
    canReconnect: connectionState.reconnectAttempts < maxReconnectAttempts,
  };
}
