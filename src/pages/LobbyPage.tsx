import React, { useState } from "react";

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

type Player = {
  id: string;
  name: string;
  ready: boolean;
  isHost: boolean;
};

function generateRoomCode() {
  const min = 100000; // smallest 6-digit number
  const max = 999999; // largest 6-digit number
  return Math.floor(Math.random() * (max - min + 1) + min).toString();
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
              setPlayers([
                { id, name: nameInput.trim(), ready: false, isHost: true },
              ]);
              setCurrentId(id);
              setHostId(id);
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
            if (!joinCodeInput.trim()) {
              setError("Room code required.");
              return;
            }
            if (nameInput.trim().length === 0) {
              setError("Name cannot be empty");
              return;
            }
            // Simulate room code check (replace with server logic)
            if (joinCodeInput !== roomCode) {
              setError("Room code not found.");
              return;
            }
            if (players.some((p) => p.name === nameInput)) {
              setError("Name already taken");
              return;
            }
            if (players.length >= MAX_PLAYERS) {
              setError("Lobby is full");
              return;
            }
            const id = Math.random().toString(36).slice(2);
            setPlayers([
              ...players,
              {
                id,
                name: nameInput.trim(),
                ready: false,
                isHost: false,
              },
            ]);
            setCurrentId(id);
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
  const handleReady = (id: string) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ready: !p.ready } : p))
    );
  };
  const allReady =
    players.length >= MIN_PLAYERS && players.every((p) => p.ready);

  const isCurrentUserHost = currentId === hostId;

  const handleStartGame = () => {
    // Logic to start the game, e.g., navigate to game page
    console.log("Game started with players:", players);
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
            <span style={{ marginLeft: "auto" }}>
              {p.id === currentId ? (
                <button onClick={() => handleReady(p.id)}>
                  {p.ready ? "Unready" : "Ready"}
                </button>
              ) : (
                <span style={{ color: p.ready ? "green" : "red" }}>
                  {p.ready ? "Ready" : "Not Ready"}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {isCurrentUserHost && (
        <button
          onClick={handleStartGame}
          disabled={!allReady}
          style={{
            marginTop: "1rem",
            backgroundColor: allReady ? "#28a745" : "#ccc",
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
          : allReady
          ? "All players are ready!"
          : "Waiting for players to be ready..."}
      </div>
    </div>
  );
}

export default LobbyPage;
