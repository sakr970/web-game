import React, { useState, useEffect, useRef, useMemo } from "react";
import PauseMenu from "./PauseMenu";
import { useSocket } from "../hooks/useSocket";

interface OverlayProps {
  currentPlayerId: string | null;
  scores: { id: string; score: number }[];
  onPause?: () => void;
  returnToLobby: () => void;
  onResume?: () => void;
  roomCode?: string;
  isMultiplayer?: boolean;
  onRestart: () => void;
  gameStartTime?: number;
  gameEndTime?: number | null;
  isGameOver?: boolean;
}

const Overlay: React.FC<OverlayProps> = ({ currentPlayerId, scores, onPause, returnToLobby, onResume, roomCode, isMultiplayer, onRestart, gameStartTime, gameEndTime, isGameOver }) => {
  const [paused, setPaused] = useState(false);
  const [pausedByName, setPausedByName] = useState<string | null>(null);
  const { socket } = useSocket();
  
  const togglePause = () => {
    if (isMultiplayer && roomCode && socket) {
      // Send pause/resume request to server
      if (paused) {
        socket.emit("game:resume", { roomCode });
      } else {
        socket.emit("game:pause", { roomCode });
      }
    } else {
      // Single player - handle locally
      setPaused((prev) => {
        const newPaused = !prev;
        if (newPaused) {
          pauseStartTimeRef.current = Date.now();
          if (onPause) onPause();
        } else if (!newPaused) {
          const pauseDuration = Date.now() - (pauseStartTimeRef.current || Date.now());
          startTimeRef.current += pauseDuration;
          if (onResume) onResume();
        }
        return newPaused;
      });
    }
  };

  const handleRestart = () => {
    if (isMultiplayer && roomCode && socket) {
      socket.emit("game:restart", { roomCode }); // Notify server to restart game 
    }
    setPaused(false);
    onRestart();
  };

  // Listen for server pause/resume events
  useEffect(() => {
    if (!socket || !isMultiplayer) return;

    const handlePaused = (data: { pausedBy: string }) => {
      setPaused(true);
      setPausedByName(data.pausedBy);
      pauseStartTimeRef.current = Date.now();
      if (onPause) onPause();
    };

    const handleResumed = (data: { gameEndTime: number; gameStartTime?: number }) => {
      setPaused(false);
      setPausedByName(null);
      
      // Track total pause duration for timer calculation
      if (pauseStartTimeRef.current) {
        const pauseDuration = Date.now() - pauseStartTimeRef.current;
        totalPauseDurationRef.current += pauseDuration;
      }
      
      // Use server-provided gameStartTime if available, otherwise calculate locally
      if (data.gameStartTime) {
        startTimeRef.current = data.gameStartTime;
      } else {
        const pauseDuration = Date.now() - (pauseStartTimeRef.current || Date.now());
        startTimeRef.current += pauseDuration;
      }
      
      gameEndTimeRef.current = data.gameEndTime;
      if (onResume) onResume();
    };

    socket.on("game:paused", handlePaused);
    socket.on("game:resumed", handleResumed);
    socket.on("game:restarted", handleRestart);

    return () => {
      socket.off("game:paused", handlePaused);
      socket.off("game:resumed", handleResumed);
      socket.off("game:restarted", handleRestart);
    };
  }, [socket, isMultiplayer, onPause, onResume]);

  // Memoize score to prevent unnecessary re-renders
  const currentPlayerScore = useMemo(() => 
    scores.find((p) => p.id === currentPlayerId)?.score ?? 0,
    [scores, currentPlayerId]
  );

  // Direct DOM manipulation timer
  const startTimeRef = useRef<number>(Date.now());
  const gameEndTimeRef = useRef<number | null>(null);
  const pauseStartTimeRef = useRef<number | null>(null);
  const totalPauseDurationRef = useRef<number>(0);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const timerElementRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const updateTimer = () => {
      const currentTime = Date.now();
      const gameHasEnded = (gameEndTime && currentTime >= gameEndTime) || isGameOver;
      
      if (!paused && gameStartTime && !gameHasEnded) {
        // Calculate elapsed time, subtracting 4 seconds for countdown and pause duration
        const rawElapsed = Math.floor((currentTime - gameStartTime) / 1000);
        const elapsed = Math.max(0, rawElapsed - 4 - Math.floor(totalPauseDurationRef.current / 1000));
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

        // Direct DOM update - bypasses React entirely
        if (timerElementRef.current) {
          timerElementRef.current.textContent = `Time: ${formattedTime}`;
        }
      } else if (timerElementRef.current && !gameStartTime) {
        // Show 00:00 only when game hasn't started yet or during countdown
        timerElementRef.current.textContent = `Time: 00:00`;
      }
      // If gameHasEnded is true, timer stays frozen at current value
      animationFrameRef.current = requestAnimationFrame(updateTimer);
    };

    if (!paused) {
      animationFrameRef.current = requestAnimationFrame(updateTimer);
    }

    return () => {
      if (animationFrameRef.current !== undefined) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [paused, gameStartTime, gameEndTime, isGameOver]);

  // Initialize timer with gameStartTime when provided
  useEffect(() => {
    if (gameStartTime) {
      startTimeRef.current = gameStartTime;
    }
  }, [gameStartTime]);

  // Update gameEndTime ref when prop changes
  useEffect(() => {
    gameEndTimeRef.current = gameEndTime || null;
  }, [gameEndTime]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        togglePause();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="overlay gridColumn">
      <div className="flexCenter" ref={timerElementRef}>
        Time: 00:00
      </div>
      <div className="flexCenter">Points: {currentPlayerScore}</div>
      <button className="navButtonGrey" onClick={togglePause}>
        | |
      </button>

      {paused && (
        <PauseMenu
          returnToLobby={returnToLobby}
          onResume={() => {
            if (isMultiplayer && roomCode && socket) {
              socket.emit("game:resume", { roomCode });
            } else {
              // Track total pause duration for timer calculation
              if (pauseStartTimeRef.current) {
                const pauseDuration = Date.now() - pauseStartTimeRef.current;
                totalPauseDurationRef.current += pauseDuration;
              }
              setPaused(false);
              if (onResume) onResume();
            }
          }}
          onRestart={handleRestart}
          pausedByName={pausedByName}
        />
      )}
    </div>
  );
};

export default Overlay;