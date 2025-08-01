import {useState, useEffect, useRef} from "react";
import type {Player} from "../types.ts";
import {useLocation, useNavigate, useParams} from "react-router-dom";
import {useSocket} from '../utils/SocketContext';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

function generateRoomCode() {
    // Always 6 digits, easy to type
    return Math.floor(100000 + Math.random() * 900000).toString();
}

function LobbyPage() {
    const navigate = useNavigate();

    const {step} = useParams();
    const currentStep = step || "choose";
    const [roomCode, setRoomCode] = useState<string>("");
    const [players, setPlayers] = useState<Player[]>([]);
    const [nameInput, setNameInput] = useState(localStorage.getItem("name") || "");
    const [joinCodeInput, setJoinCodeInput] = useState("");
    const [currentId, setCurrentId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [hostId, setHostId] = useState<string | null>(null);
    const [gameMode, setGameMode] = useState<"easy" | "hard">("easy");
    const [isGameStarting, setIsGameStarting] = useState(false);

    const location = useLocation();
    const {socket} = useSocket();

    // Ref to keep track of players array
    const playersRef = useRef<Player[]>([]);

    useEffect(() => {
        // Type the location.state properly
        const lobbyData = location.state as {
            players?: Player[],
            roomCode: string
        } | null;

        if (lobbyData?.players?.length) {
            console.log("Received players from game:", lobbyData.players);
            setPlayers(lobbyData.players);
            setRoomCode(lobbyData.roomCode);
        }
    }, [location.state, navigate]);

    useEffect(() => {
        // Early return if socket isn't ready
        if (!socket) {
            return;
        }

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
                                socket?.emit("room:create", {
                                    roomCode,
                                    player: {id, name: nameInput.trim(), isHost: true},
                                });
                                navigate("/lobby/room");
                                setError("");
                            }}
                        >
                            Create Lobby
                        </button>
                        {error && <div style={{color: "red"}}>{error}</div>}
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
                            socket?.emit("room:join", {
                                roomCode: joinCodeInput.trim(),
                                player: {id, name: nameInput.trim(), isHost: false},
                            });
                            navigate("/lobby/room");
                            setError("");
                        }}
                    >
                        Join Lobby
                    </button>
                    {error && <div style={{color: "red"}}>{error}</div>}
                    <button className="navButtonGrey" onClick={() => navigate("/lobby")}>Back</button>
                </div>
            </div>
        );
    }

    // Step 4: Lobby
    const isCurrentUserHost = (localStorage.getItem("isCurrentUserHost") === "true"
    || currentId ? currentId === hostId : false);

    const handleStartGame = () => {
        setIsGameStarting(true);

        // Store current player ID in localStorage for game page
        if (currentId) {
            localStorage.setItem("currentPlayerId", currentId);

            if (currentId === hostId) {
                localStorage.setItem("isCurrentUserHost", "true");
            }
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
        socket?.emit("game:start", {roomCode, gameMode, players});
    };

    return (
        <>
            {isGameStarting && (
                <div className="w-full flexCenter">
                    Loading...
                </div>
            )}
            <div className="w-full flexCenter">
                <div className="grid menu gap1em">
                    <h2>Lobby</h2>
                    <div>
                        Room Code: <b>{roomCode}</b>
                    </div>
                    {players.map((p) => (
                        <span key={p.id} className="gridcolumn">
                        {p.name}{" "}
                            {p.isHost && (
                                <span style={{ color: "#007bff" }}>(Host)</span>
                            )}
                        </span>
                    ))}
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
                    <button
                        className="navButtonGrey"
                        onClick={() => navigate("/home")}
                    >
                        Back
                    </button>
                </div>
            </div>
        </>
    );
}
export default LobbyPage;
