import { useState, useEffect, useRef } from "react";
import io from "socket.io-client";
import type { Socket } from "socket.io-client";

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

    // Socket connection
    const socketRef = useRef<Socket | null>(null);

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
        });

        socket.on("room:host", (hostId: string) => {
            setHostId(hostId);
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
                    }}
                >
                    Create Lobby
                </button>
                <button onClick={() => setStep("join")}>Join Lobby</button>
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
        // Emit event to start the game
        socketRef.current?.emit("game:start", roomCode);
    };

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
                    style={{
                        marginTop: "1rem",
                        backgroundColor: players.length >= MIN_PLAYERS ? "#28a745" : "#ccc",
                        color: "#fff",
                        padding: "0.5rem 1rem",
                    }}
                >
                    Start Game
                </button>
            )}
            <div style={{ marginTop: "1rem", fontSize: "0.9rem", color: "#555" }}>
                {players.length < MIN_PLAYERS
                    ? `Waiting for at least ${MIN_PLAYERS} players to join...`
                    : "All players are ready!"}
            </div>
        </div>
    );
}

export default LobbyPage;