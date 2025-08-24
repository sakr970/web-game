import React, { useState, useEffect, useRef, useMemo } from "react";
import PauseMenu from "./PauseMenu";
import { useSocket } from "../hooks/useSocket";

interface OverlayProps {
  currentPlayerId: string | null;
  scores: { id: string; score: number }[];
  onPause?: () => void;
  onResume?: () => void;
  roomCode?: string;
  isMultiplayer?: boolean;
  onRestart: () => void;
}

const Overlay: React.FC<OverlayProps> = ({ currentPlayerId, scores, onPause, onResume, roomCode, isMultiplayer, onRestart }) => {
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
        if (newPaused && onPause) {
          onPause();
        } else if (!newPaused && onResume) {
          onResume();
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

    const handleResumed = (data: { gameEndTime: number }) => {
      setPaused(false);
      setPausedByName(null);
      const pauseDuration = Date.now() - (pauseStartTimeRef.current || Date.now());
      startTimeRef.current += pauseDuration;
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
  const animationFrameRef = useRef<number | undefined>(undefined);
  const timerElementRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    const updateTimer = () => {
      if (!paused && startTimeRef.current) {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const minutes = Math.floor(elapsed / 60);
        const seconds = elapsed % 60;
        const formattedTime = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

        // Direct DOM update - bypasses React entirely
        if (timerElementRef.current) {
          timerElementRef.current.textContent = `Time: ${formattedTime}`;
        }
      }
      animationFrameRef.current = requestAnimationFrame(updateTimer);
    };

      const delayTimeout = setTimeout(() => {
        startTimeRef.current = Date.now();
        animationFrameRef.current = requestAnimationFrame(updateTimer);
      }, 3000);

      return () => {
        clearTimeout(delayTimeout);
        if (animationFrameRef.current !== undefined) {
          cancelAnimationFrame(animationFrameRef.current);
        }
      };
  }, [paused]);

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
          onResume={() => {
            if (isMultiplayer && roomCode && socket) {
              socket.emit("game:resume", { roomCode });
            } else {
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