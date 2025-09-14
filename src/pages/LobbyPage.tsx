import { useState, useEffect, useRef } from "react";
import type { LobbyPlayer, Fruit, Player } from "../types.ts";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useSocket } from "../hooks/useSocket";

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;
const COLOR_OPTIONS = [
  "#E53935",
  "#1E88E5",
  "#43A047",
  "#FDD835",
  "#8E24AA",
  "#FB8C00",
  "#00897B",
  "#D81B60",
];

function generateRoomCode() {
  // Always 6 digits, easy to type
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function LobbyPage() {
  const navigate = useNavigate();

  const { step } = useParams();
  const currentStep = step || "choose";
  const [roomCode, setRoomCode] = useState<string>("");
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);
  // NPCs are now part of the server-synced player list
  const [npcPlayers, setNpcPlayers] = useState<
    {
      id: string;
      name: string;
      colorHead: string;
      npcConfig: {
        difficulty: "Novice" | "Skilled" | "Expert";
        personality: "Aggressive" | "Collector" | "Balanced";
      };
    }[]
  >([]);
  const [npcDifficulty, setNpcDifficulty] = useState<
    "Novice" | "Skilled" | "Expert"
  >("Novice");
  const [npcPersonality, setNpcPersonality] = useState<
    "Aggressive" | "Collector" | "Balanced"
  >("Balanced");
  const [nameInput, setNameInput] = useState("");
  const [selectedColor, setSelectedColor] = useState(""); // Player color
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [hostId, setHostId] = useState<string | null>(null);
  const [gameMode, setGameMode] = useState<"easy" | "hard">("easy");
  const [isGameStarting, setIsGameStarting] = useState(false);
  const [obstaclesEnabled, setObstaclesEnabled] = useState(false);
  const [respawnMode, setRespawnMode] = useState(false);

  const location = useLocation();
  const roomJoined = useRef(false);
  const lastProcessedState = useRef<{
    players?: LobbyPlayer[];
    roomCode?: string;
    hostId?: string;
    gameMode?: "easy" | "hard";
    currentPlayerId?: string;
  } | null>(null);
  const { socket } = useSocket();

  // Ref to keep track of players array
  const playersRef = useRef<LobbyPlayer[]>([]);

  // Keep track of taken and available colors
  const takenColors = [
    ...players.map((p) => p.colorHead).filter(Boolean),
    ...npcPlayers.map((npc) => npc.colorHead),
  ];
  const isColorTaken = (color: string) => takenColors.includes(color);
  // Add Bot handler
  function handleAddBot() {
    if (players.length + npcPlayers.length >= MAX_PLAYERS) return;
    // Find available color
    const availableColors = COLOR_OPTIONS.filter((c) => !isColorTaken(c));
    const color = availableColors[0] || COLOR_OPTIONS[0];
    const botNum = npcPlayers.length + 1;
    const id = `npc-bot-${botNum}`;
    const name = `Bot${botNum}`;
    const newBot = {
      id,
      name,
      colorHead: color,
      npcConfig: { difficulty: npcDifficulty, personality: npcPersonality },
    };
    const updated = [...npcPlayers, newBot];
    setNpcPlayers(updated);
  }

  function handleRemoveBot(botId: string) {
    const updated = npcPlayers.filter((npc) => npc.id !== botId);
    setNpcPlayers(updated);
  }

  function ColorSwatch({
    color,
    selected,
    disabled,
    onClick,
  }: {
    color: string;
    selected: boolean;
    disabled: boolean;
    onClick: () => void;
  }) {
    return (
      <button
        type="button"
        style={{
          background: color,
          border: selected ? "3px solid #222" : "2px solid #ccc",
          opacity: disabled ? 0.3 : 1,
          width: 52,
          height: 52,
          borderRadius: "50%",
          margin: 4,
          cursor: disabled ? "not-allowed" : "pointer",
          outline: selected ? "2px solid #007bff" : "none",
        }}
        disabled={disabled}
        onClick={onClick}
        aria-label={color}
      />
    );
  }

  useEffect(() => {
    const lobbyData = location.state as {
      players?: LobbyPlayer[];
      roomCode?: string;
      hostId?: string;
      gameMode?: "easy" | "hard";
      currentPlayerId?: string;
    } | null;

    // Skip if we've already processed this exact state object
    if (lobbyData && lastProcessedState.current === lobbyData) {
      return;
    }

    if (lobbyData) {
      // Mark this state as processed
      lastProcessedState.current = lobbyData;
      // Reset room joined flag when returning from game
      roomJoined.current = false;

      // Returning from game
      if (lobbyData.players?.length) {
        setPlayers(lobbyData.players);
      }

      if (lobbyData.roomCode) {
        setRoomCode(lobbyData.roomCode);
      }

      if (lobbyData.hostId) {
        setHostId(lobbyData.hostId);
      }

      if (lobbyData.gameMode) {
        setGameMode(lobbyData.gameMode);
      }

      if (lobbyData.currentPlayerId) {
        setCurrentId(lobbyData.currentPlayerId);
        localStorage.setItem("currentPlayerId", lobbyData.currentPlayerId);
      }

      // Re-join the room on the server
      if (
        socket &&
        lobbyData.roomCode &&
        lobbyData.currentPlayerId &&
        !roomJoined.current
      ) {
        const currentPlayer = lobbyData.players?.find(
          (p) => p.id === lobbyData.currentPlayerId
        );
        if (currentPlayer) {
          roomJoined.current = true;
          socket.emit("room:join", {
            roomCode: lobbyData.roomCode,
            player: currentPlayer,
          });
        }
      }
    }
  }, [location.state, socket]);

  useEffect(() => {
    // Early return if socket isn't ready
    if (!socket) {
      return;
    }

    // Handle incoming messages from the server
    socket.on("player:update", (updatedPlayers: LobbyPlayer[]) => {
      setPlayers(updatedPlayers);
      // Update NPCs from server-synced player list
      const bots = updatedPlayers.filter((p) => p.isNPC);
      setNpcPlayers(
        bots.map((bot) => ({
          id: bot.id,
          name: bot.name,
          colorHead: bot.colorHead,
          npcConfig: bot.npcConfig ?? {
            difficulty: "Novice",
            personality: "Balanced",
          },
        }))
      );
    });

    socket.on("room:created", (code: string) => {
      setRoomCode(code);
    });

    socket.on("error", (message: string) => {
      setError(message);
      // Navigate back to default lobby page for certain errors
      if (
        message.includes("Room not found") ||
        message.includes("Player name already exists") ||
        message.includes("Room code already exists") ||
        message.includes("Room is full")
      ) {
        setTimeout(() => navigate("/lobby"), 2000);
      }
    });

    socket.on("room:host", (hostId: string) => {
      setHostId(hostId);
    });

    socket.on(
      "game:started",
      (gameData: {
        roomCode: string;
        hostId: string;
        gameMode: string;
        initialState?: {
          players: Player[]; // Full Player type from server
          fruits: Fruit[];
        };
      }) => {
        setIsGameStarting(true);

        // Navigate to game page immediately
        // The GamePage will receive the full game state from the server
        navigate("/game", {
          state: {
            roomCode: gameData.roomCode,
            hostId: gameData.hostId,
            gameMode: gameData.gameMode,
            currentPlayerId: currentId,
            // Don't pass players or initialState - let the server handle it
          },
        });
      }
    );

    socket.on("disconnect", () => {
      setNpcPlayers([]);
    });

    // Cleanup on unmount
    return () => {
      socket.off("player:update");
      socket.off("room:created");
      socket.off("error");
      socket.off("room:host");
      socket.off("game:started");
      socket.off("disconnect");
    };
  }, [currentId, navigate, socket]);

  // Update the ref whenever players change
  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  // Step 1: Choose to create or join a lobby
  if (currentStep === "choose") {
    return (
      <div className=" w-full flexCenter">
        <div className="grid menu gap1em">
          <h2>Multiplayer</h2>
          {error && (
            <div
              style={{
                color: "red",
                textAlign: "center",
                padding: "10px",
                background: "rgba(255,0,0,0.1)",
                borderRadius: "6px",
              }}
            >
              {error}
            </div>
          )}
          <button
            className="navButtonGreen"
            onClick={() => {
              setError(""); // Clear error when navigating
              navigate("/lobby/create");
            }}
          >
            Create Lobby
          </button>
          <button
            className="navButtonBlue"
            onClick={() => {
              setError(""); // Clear error when navigating
              navigate("/lobby/join");
            }}
          >
            Join Lobby
          </button>
          <button className="navButtonGrey" onClick={() => navigate("/home")}>
            Back
          </button>
        </div>
      </div>
    );
  }

  // Step 2: Create a lobby
  if (currentStep === "create") {
    return (
      <div className=" w-full flexCenter">
        <div className="grid menu gap1em">
          <h2>Create Lobby</h2>
          <label>
            Name:
            <input
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                localStorage.setItem("name", e.target.value);
              }}
              autoFocus
              maxLength={20}
              placeholder="Enter your name"
            />
          </label>

          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            {COLOR_OPTIONS.map((opt) => (
              <ColorSwatch
                key={opt}
                color={opt}
                selected={selectedColor === opt}
                disabled={isColorTaken(opt)}
                onClick={() => setSelectedColor(opt)}
              />
            ))}
          </div>

          <button
            className={
              nameInput.trim() && selectedColor
                ? "navButtonGreen"
                : "navButtonDisabled"
            }
            disabled={!nameInput.trim() || !selectedColor}
            onClick={() => {
              const code = generateRoomCode();
              const id = Math.random().toString(36).slice(2);
              setRoomCode(code);
              setHostId(id);
              setCurrentId(id);
              // Emit event to create room on the server
              socket?.emit("room:create", {
                roomCode: code,
                player: {
                  id,
                  name: nameInput.trim(),
                  isHost: true,
                  colorHead: selectedColor,
                },
              });
              navigate("/lobby/room");
              setError("");
            }}
          >
            Create Lobby
          </button>
          {error && <div style={{ color: "red" }}>{error}</div>}
          <button className="navButtonGrey" onClick={() => navigate("/lobby")}>
            Back
          </button>
        </div>
      </div>
    );
  }

  // Step 3: Join a lobby
  if (currentStep === "join") {
    return (
      <div className=" w-full flexCenter">
        <div className="grid menu gap1em">
          <h2>Join Lobby</h2>
          <label>
            Name:
            <input
              type="text"
              value={nameInput}
              onChange={(e) => {
                setNameInput(e.target.value);
                localStorage.setItem("name", e.target.value);
              }}
              autoFocus
              maxLength={20}
              placeholder="Enter your name"
            />
          </label>

          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            {COLOR_OPTIONS.map((opt) => (
              <ColorSwatch
                key={opt}
                color={opt}
                selected={selectedColor === opt}
                disabled={isColorTaken(opt)}
                onClick={() => setSelectedColor(opt)}
              />
            ))}
          </div>

          <label>
            Room Code:
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value)}
              maxLength={6}
              placeholder="Enter 6-digit code"
            />
          </label>
          <button
            className={
              nameInput.trim() && joinCodeInput.trim() && selectedColor
                ? "navButtonBlue"
                : "navButtonDisabled"
            }
            disabled={
              !nameInput.trim() || !joinCodeInput.trim() || !selectedColor
            }
            onClick={() => {
              if (!nameInput.trim() || !joinCodeInput.trim()) {
                setError("Please enter both name and room code.");
                return;
              }
              if (players.length >= MAX_PLAYERS) {
                setError("Lobby is full.");
                return;
              }
              const id = Math.random().toString(36).slice(2);
              setCurrentId(id);
              // Emit event to join room on the server
              socket?.emit("room:join", {
                roomCode: joinCodeInput.trim(),
                player: {
                  id,
                  name: nameInput.trim(),
                  isHost: false,
                  colorHead: selectedColor,
                },
              });
              navigate("/lobby/room");
              setError("");
            }}
          >
            Join Lobby
          </button>
          {error && <div style={{ color: "red" }}>{error}</div>}
          <button className="navButtonGrey" onClick={() => navigate("/lobby")}>
            Back
          </button>
        </div>
      </div>
    );
  }

  // Step 4: Lobby
  if (currentId) {
    localStorage.setItem("currentPlayerId", currentId);
  } else {
    setCurrentId(localStorage.getItem("currentPlayerId") || null);
  }

  const isCurrentUserHost = currentId === hostId;

  const handleStartGame = () => {
    setIsGameStarting(true);

    // Store current player ID in localStorage for game page
    if (currentId) {
      localStorage.setItem("currentPlayerId", currentId);
    }

    // Also emit socket event for other players
    socket?.emit("game:start", {
      roomCode,
      gameMode,
      players,
      obstaclesEnabled,
      respawnMode,
      npcPlayers,
    });
  };

  return (
    <>
      {isGameStarting && <div className="w-full flexCenter">Loading...</div>}
      <div className="w-full flexCenter">
        <div className="grid menu gap1em">
          <h2>Lobby</h2>
          <div>
            Room Code: <b>{roomCode}</b>
          </div>
          <div
            className="playerList"
            style={{
              border: "1px solid #ffffffff",
              borderRadius: "10px",
              padding: "10px",
              position: "relative",
            }}
          >
            <span
              style={{
                position: "absolute",
                top: "-20px",
                left: "30px",
                color: "#fff",
                padding: "0 5px",
                fontSize: "14px",
              }}
            >
              Players
            </span>
            {players.map((player) => (
              <div
                key={player.id}
                className="gridcolumn"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginLeft: 180,
                }}
              >
                <span
                  style={{
                    background: player.colorHead,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    display: "inline-block",
                    border: "2px solid #ffffffff",
                  }}
                />
                <span style={{ fontWeight: "bold" }}>{player.name}</span>
                {player.isHost && (
                  <span style={{ color: "#007bff" }}>(Host)</span>
                )}
              </div>
            ))}
            {npcPlayers.map((npc) => (
              <div
                key={npc.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginLeft: 180,
                }}
              >
                <span
                  style={{
                    background: npc.colorHead,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    display: "inline-block",
                    border: "2px solid #ffffffff",
                  }}
                />
                <span style={{ fontWeight: "bold" }}>{npc.name}</span>
                <span style={{ marginLeft: 8, fontSize: 12, color: "#888" }}>
                  {npc.npcConfig.difficulty} / {npc.npcConfig.personality}
                </span>
                {isCurrentUserHost && (
                  <button
                    style={{
                      marginLeft: 8,
                      color: "#E53935",
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                    }}
                    onClick={() => handleRemoveBot(npc.id)}
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
          {isCurrentUserHost && (
            <div className="grid gap1em">
              <label>Game Mode:</label>
              <div>
                <label>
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
                <label>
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
              <label>
                <input
                  type="checkbox"
                  checked={obstaclesEnabled}
                  onChange={(e) => setObstaclesEnabled(e.target.checked)}
                />
                Enable Obstacles
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={respawnMode}
                  onChange={(e) => setRespawnMode(e.target.checked)}
                />
                Enable Respawn Mode
              </label>
              {/*BOT PART*/}
              <div>
                <h3>Add Bot</h3>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <label>
                    Difficulty:
                    <select
                      value={npcDifficulty}
                      onChange={(e) =>
                        setNpcDifficulty(
                          e.target.value as "Novice" | "Skilled" | "Expert"
                        )
                      }
                    >
                      <option value="Novice">Novice</option>
                      <option value="Skilled">Skilled</option>
                      <option value="Expert">Expert</option>
                    </select>
                  </label>
                  <label>
                    Personality:
                    <select
                      value={npcPersonality}
                      onChange={(e) =>
                        setNpcPersonality(
                          e.target.value as
                            | "Aggressive"
                            | "Collector"
                            | "Balanced"
                        )
                      }
                    >
                      <option value="Aggressive">Aggressive</option>
                      <option value="Collector">Collector</option>
                      <option value="Balanced">Balanced</option>
                    </select>
                  </label>
                  <button
                    onClick={handleAddBot}
                    disabled={
                      players.length + npcPlayers.length >= MAX_PLAYERS ||
                      takenColors.length >= COLOR_OPTIONS.length
                    }
                  >
                    Add Bot
                  </button>
                </div>
                <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                  Max 3 bots. Each bot gets a unique color and name.
                </div>
              </div>
            </div>
          )}
          <div className="flexCenter">
            {players.length < MIN_PLAYERS
              ? `Waiting for at least ${MIN_PLAYERS} players to join...`
              : "All players are ready!"}
          </div>
          {isCurrentUserHost && (
            <button
              onClick={handleStartGame}
              disabled={players.length + npcPlayers.length < MIN_PLAYERS}
              className={
                players.length + npcPlayers.length < MIN_PLAYERS
                  ? "navButtonDisabled"
                  : "navButtonGreen"
              }
            >
              Start Game
            </button>
          )}
          {error && (
            <div style={{ color: "red", textAlign: "center", padding: "10px" }}>
              {error}
            </div>
          )}
          <button
            className="navButtonGrey"
            onClick={() => navigate("/home?reset=true")}
          >
            Back
          </button>
        </div>
      </div>
    </>
  );
}
export default LobbyPage;
