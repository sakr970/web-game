import { useState, useEffect, useRef } from "react";
import io, { Socket } from "socket.io-client";
import { useNavigate, useParams } from "react-router-dom";

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

type Player = {
  id: string;
  name: string;
  isHost: boolean;
};

function generateRoomCode() {
  // Always 6 digits, easy to type
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function LobbyPage() {
  const navigate = useNavigate();

  const { step } = useParams();
  const currentStep = step || "choose";
  const [roomCode, setRoomCode] = useState<string>("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [nameInput, setNameInput] = useState(localStorage.getItem("name") || "");
  const [gameLength, setGameLength] = useState(localStorage.getItem("gameLength") || 0);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [hostId, setHostId] = useState<string | null>(null);

  // Socket connection
  const socketRef = useRef<typeof Socket | null>(null);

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
      navigate("/lobby");
    });

    socket.on("room:host", (hostId: string) => {
      setHostId(hostId);
    });

    socket.on("game:started", () => {
      // Redirect to game page or handle game start logic
      console.log("Game started!");
    });

    // Cleanup on unmount
    return () => {
      socket.off("player:update");
      socket.off("room:created");
      socket.off("error");
      socket.off("room:host");
    };
  }, []);

  // Step 1: Choose to create or join a lobby
  if (currentStep === "choose") {
    return (
      <div className=" w-full flexCenter">
        <div
          className="grid menu gap1em"
        >
          <div className="gridColumn gap1em">
            <button
              className="navButtonGreen"
              onClick={() => {
                setRoomCode(generateRoomCode());
                navigate("/lobby/create");
                setError("");
              }}
            >
              Create Lobby
            </button>
            <button
              className="navButtonGreen"
              onClick={() => {
                navigate("/lobby/join");
                setError("");
              }}
            >
              Join Lobby
            </button>
          </div>
          <button className="navButtonGrey" onClick={() => navigate("/home")}>Back</button>
        </div>
      </div>
    );
  }

  // Step 2: Create a lobby
  if (currentStep === "create") {
    return (
      <div className=" w-full flexCenter">
        <div
          className="grid menu gap1em"
        >
          <h2>Room Created</h2>
          <div>
            Room Code: <b>{roomCode}</b>
          </div>
          <div className="grid gap1em">
            <input
              type="text"
              placeholder="Enter your name"
              className="input"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              maxLength={16}
            />
            <button
              className="navButtonGreen"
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
                navigate("/lobby/room");
                setError("");
              }}
            >
              Create Lobby
            </button>
            {error && <div style={{ color: "red" }}>{error}</div>}
          </div>
          <div>
            Share this code with your friends to join: <b>{roomCode}</b>
          </div>
          <button className="navButtonGrey" onClick={() => navigate("/lobby")}>Back</button>
        </div>
      </div>
    );
  }

  // Step 3: Join a lobby
  if (currentStep === "join") {
    return (
      <div className="w-full flexCenter">
        <div className="grid menu gap1em">
          <h2>Join Lobby</h2>
          <input
            type="text"
            placeholder="Enter Room Code"
            value={joinCodeInput}
            className="input"
            onChange={(e) => setJoinCodeInput(e.target.value)}
            maxLength={6}
          />
          <input
            type="text"
            placeholder="Enter your name"
            value={nameInput}
            className="input"
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={16}
          />
          <button
            className="navButtonGreen"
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
              navigate("/lobby/room");
              setError("");
            }}
          >
            Join Lobby
          </button>
          {error && <div style={{ color: "red" }}>{error}</div>}
          <button className="navButtonGrey" onClick={() => navigate("/lobby")}>Back</button>
        </div>
      </div>
    );
  }

  // Step 4: Lobby
  const isCurrentUserHost = currentId === hostId;

  const handleStartGame = () => {
    // Emit event to start the game
    socketRef.current?.emit("game:start", roomCode);
  };

  if (currentStep === "room") {
    return (
      <div className="w-full flexCenter">
        <div className="grid menu gap1em">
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
            <button
              onClick={handleStartGame}
              disabled={players.length < MIN_PLAYERS}

              className={
                players.length < MIN_PLAYERS
                  ? "navButtonDisabled"
                  : "navButtonGreen"
              }
            >
              Start Game
            </button>
          )}
          <input type="number" className="input" value={gameLength} onChange={(e) => setGameLength(parseInt(e.target.value))} />
          <div>
            {players.length < MIN_PLAYERS
              ? `Waiting for at least ${MIN_PLAYERS} players to join...`
              : "All players are ready!"}
          </div>
          <button className="navButtonGrey" onClick={() => navigate("/lobby")}>Back</button>
        </div>
      </div>
    );
  }
}

export default LobbyPage;
