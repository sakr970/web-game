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
}

const Overlay: React.FC<OverlayProps> = ({ currentPlayerId, scores, onPause, returnToLobby, onResume, roomCode, isMultiplayer }) => {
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

  // Listen for server pause/resume events
  useEffect(() => {
    if (!socket || !isMultiplayer) return;

    const handlePaused = (data: { pausedBy: string }) => {
      setPaused(true);
      setPausedByName(data.pausedBy);
      if (onPause) onPause();
    };

    const handleResumed = () => {
      setPaused(false);
      setPausedByName(null);
      if (onResume) onResume();
    };

    socket.on("game:paused", handlePaused);
    socket.on("game:resumed", handleResumed);

    return () => {
      socket.off("game:paused", handlePaused);
      socket.off("game:resumed", handleResumed);
    };
  }, [socket, isMultiplayer, onPause, onResume]);

  // Memoize score to prevent unnecessary re-renders
  const currentPlayerScore = useMemo(() => 
    scores.find((p) => p.id === currentPlayerId)?.score ?? 0,
    [scores, currentPlayerId]
  );

  // Direct DOM manipulation timer - no React state updates
  const startTimeRef = useRef<number>(Date.now());
  const animationFrameRef = useRef<number | undefined>(undefined);
  const timerElementRef = useRef<HTMLDivElement>(null);
  const initialTime = parseInt(localStorage.getItem("gameLength") || "300", 10);
  
  useEffect(() => {
    if (!paused) {
      const updateTimer = () => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const timeLeft = Math.max(0, initialTime - elapsed);
        
        // Direct DOM update - bypasses React entirely
        if (timerElementRef.current) {
          timerElementRef.current.textContent = `Time: ${timeLeft}s`;
        }
        
        if (timeLeft > 0) {
          animationFrameRef.current = requestAnimationFrame(updateTimer);
        }
      };
      
      animationFrameRef.current = requestAnimationFrame(updateTimer);
    }

    return () => {
      if (animationFrameRef.current !== undefined) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [paused, initialTime]);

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
      <div className="flexCenter" ref={timerElementRef}>Time: {initialTime}s</div>
      <div className="flexCenter">Points: {currentPlayerScore}</div>
      <button className="navButtonGrey" onClick={togglePause}>
        | |
      </button>

      {paused && <PauseMenu 
        returnToLobby={returnToLobby}
        onResume={() => {
          if (isMultiplayer && roomCode && socket) {
            socket.emit("game:resume", { roomCode });
          } else {
            setPaused(false);
            if (onResume) onResume();
          }
        }}
        pausedByName={pausedByName}
      />}
    </div>
  );
};

export default Overlay;