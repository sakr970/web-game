import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import io, { Socket } from "socket.io-client";
import type { Player } from "../types.ts";

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

function generateRoomCode() {
  // Always 6 digits, easy to type
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function LobbyPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<"choose" | "create" | "join" | "lobby">(
    "choose"
  );
  const [roomCode, setRoomCode] = useState<string>("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [nameInput, setNameInput] = useState("");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [hostId, setHostId] = useState<string | null>(null);
  const [gameMode, setGameMode] = useState<"easy" | "hard">("easy");

  // Socket connection
  const socketRef = useRef<typeof Socket | null>(null);
  const [isGameStarting, setIsGameStarting] = useState(false);

  // Ref to keep track of players array
  const playersRef = useRef<Player[]>([]);

  useEffect(() => {
    if (!socketRef.current) {
      socketRef.current = io("http://localhost:5000"); // Adjust the URL as needed
    }

    const socket = socketRef.current;

    // Handle incoming messages from the server
    socket.on("player:update", (updatedPlayers: Player[]) => {
      setPlayers(updatedPlayers);
    });

    socket.on("room:created", (code: string) => {
      setRoomCode(code);
    });

    socket.on("error", (message: string) => {
      setError(message);
      setStep("choose");
    });

    socket.on("room:host", (hostId: string) => {
      setHostId(hostId);
    });

    socket.on(
      "game:started",
      (gameData: {
        roomCode: string;
        gameMode: "easy" | "hard";
        hostId: string;
      }) => {
        console.log("Game started event received:", gameData);
        setIsGameStarting(true);

        // Store current player ID in localStorage for game page
        if (currentId) {
          localStorage.setItem("currentPlayerId", currentId);
        }

        // Navigate to game page with lobby data after some delay
        setTimeout(() => {
          navigate("/game", {
            state: {
              players: playersRef.current, // Use ref for fresh data
              roomCode: gameData.roomCode,
              hostId: gameData.hostId,
              gameMode: gameData.gameMode,
              currentPlayerId: currentId,
            },
          });
        }, 1000);
      }
    );

    // Cleanup on unmount
    return () => {
      socket.off("player:update");
      socket.off("room:created");
      socket.off("error");
      socket.off("room:host");
      socket.off("game:started");
    };
  }, [currentId, navigate]);

  // Update the ref whenever players change
  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  // Step 1: Choose to create or join a lobby
  if (step === "choose") {
    return (
      <div
        style={{
          maxWidth: 400,
          margin: "2rem auto",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: 8,
        }}
      >
        <h2>Welcome!</h2>
        <button
          onClick={() => {
            setRoomCode(generateRoomCode());
            setStep("create");
            setError("");
          }}
        >
          Create Lobby
        </button>
        <button
          onClick={() => {
            setStep("join");
            setError("");
          }}
        >
          Join Lobby
        </button>
        <div>{error && <div style={{ color: "red" }}>{error}</div>}</div>
      </div>
    );
  }

  // Step 2: Create a lobby
  if (step === "create") {
    return (
      <div
        style={{
          maxWidth: 400,
          margin: "2rem auto",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: 8,
        }}
      >
        <h2>Room Created</h2>
        <div>
          Room Code: <b>{roomCode}</b>
        </div>
        <div>
          <input
            type="text"
            placeholder="Enter your name"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={16}
          />
          <button
            onClick={() => {
              if (nameInput.trim().length === 0) {
                setError("Name cannot be empty");
                return;
              }
              const id = Math.random().toString(36).slice(2);
              setCurrentId(id);
              setHostId(id);
              // Emit event to create room on the server
              socketRef.current?.emit("room:create", {
                roomCode,
                player: { id, name: nameInput.trim(), isHost: true },
              });
              setStep("lobby");
              setError("");
            }}
          >
            Join Lobby
          </button>
          {error && <div style={{ color: "red" }}>{error}</div>}
        </div>
        <div style={{ marginTop: "1rem", fontSize: "0.9rem", color: "#555" }}>
          Share this code with your friends to join: <b>{roomCode}</b>
        </div>
      </div>
    );
  }

  // Step 3: Join a lobby
  if (step === "join") {
    return (
      <div
        style={{
          maxWidth: 400,
          margin: "2rem auto",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: 8,
        }}
      >
        <h2>Join Lobby</h2>
        <input
          type="text"
          placeholder="Enter Room Code"
          value={joinCodeInput}
          onChange={(e) => setJoinCodeInput(e.target.value)}
          maxLength={6}
        />
        <input
          type="text"
          placeholder="Enter your name"
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          maxLength={16}
        />
        <button
          onClick={() => {
            if (!joinCodeInput.trim() || joinCodeInput.length !== 6) {
              setError("Room code must be 6 digits.");
              return;
            }
            if (nameInput.trim().length === 0) {
              setError("Name cannot be empty");
              return;
            }
            // Check unique name on client side, but ideally this should be done on the server
            if (
              players.some(
                (p) => p.name.toLowerCase() === nameInput.trim().toLowerCase()
              )
            ) {
              setError("Name already taken.");
              return;
            }
            if (players.length >= MAX_PLAYERS) {
              setError("Lobby is full.");
              return;
            }
            const id = Math.random().toString(36).slice(2);
            setCurrentId(id);
            // Emit event to join room on the server
            socketRef.current?.emit("room:join", {
              roomCode: joinCodeInput.trim(),
              player: { id, name: nameInput.trim(), isHost: false },
            });
            setStep("lobby");
            setError("");
          }}
        >
          Join Lobby
        </button>
        {error && <div style={{ color: "red" }}>{error}</div>}
      </div>
    );
  }

  // Step 4: Lobby
  const isCurrentUserHost = currentId === hostId;

  const handleStartGame = () => {
    setIsGameStarting(true);
    // Store current player ID in localStorage for game page
    if (currentId) {
      localStorage.setItem("currentPlayerId", currentId);
    }

    // Navigate to game page with lobby data
    navigate("/game", {
      state: {
        players,
        roomCode,
        hostId,
        gameMode,
        currentPlayerId: currentId,
      },
    });

    // Also emit socket event for other players
    socketRef.current?.emit("game:start", { roomCode, gameMode, players });
  };

  return (
    <>
      {isGameStarting && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            color: "#fff",
            fontSize: "1.5rem",
          }}
        >
          Loading...
        </div>
      )}

      <div
        style={{
          maxWidth: 400,
          margin: "2rem auto",
          padding: "1rem",
          border: "1px solid #ccc",
          borderRadius: 8,
        }}
      >
        <h2>Lobby </h2>
        <div>
          Room Code: <b>{roomCode}</b>
        </div>
        <ul style={{ listStyle: "none", padding: 0 }}>
          {players.map((p) => (
            <li
              key={p.id}
              style={{
                margin: "0.5rem 0",
                display: "flex",
                alignItems: "center",
              }}
            >
              <span style={{ fontWeight: p.isHost ? "bold" : "normal" }}>
                {p.name}{" "}
                {p.isHost && <span style={{ color: "#007bff" }}>(Host)</span>}
              </span>
            </li>
          ))}
        </ul>
        {isCurrentUserHost && (
          <div style={{ marginTop: "1rem" }}>
            <div style={{ marginBottom: "1rem" }}>
              <label
                style={{
                  display: "block",
                  marginBottom: "0.5rem",
                  fontWeight: "bold",
                }}
              >
                Game Mode:
              </label>
              <div style={{ display: "flex", gap: "1rem" }}>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <input
                    type="radio"
                    name="gameMode"
                    value="easy"
                    checked={gameMode === "easy"}
                    onChange={(e) =>
                      setGameMode(e.target.value as "easy" | "hard")
                    }
                  />
                  Easy (Slower)
                </label>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <input
                    type="radio"
                    name="gameMode"
                    value="hard"
                    checked={gameMode === "hard"}
                    onChange={(e) =>
                      setGameMode(e.target.value as "easy" | "hard")
                    }
                  />
                  Hard (Faster)
                </label>
              </div>
            </div>
            <button
              onClick={handleStartGame}
              disabled={players.length < MIN_PLAYERS}
              style={{
                backgroundColor:
                  players.length >= MIN_PLAYERS ? "#28a745" : "#ccc",
                color: "#fff",
                padding: "0.5rem 1rem",
                border: "none",
                borderRadius: "4px",
                cursor:
                  players.length >= MIN_PLAYERS ? "pointer" : "not-allowed",
              }}
            >
              Start Game
            </button>
          </div>
        )}
        <div style={{ marginTop: "1rem", fontSize: "0.9rem", color: "#555" }}>
          {players.length < MIN_PLAYERS
            ? `Waiting for at least ${MIN_PLAYERS} players to join...`
            : "All players are ready!"}
        </div>
      </div>
    </>
  );
}

export default LobbyPage;
