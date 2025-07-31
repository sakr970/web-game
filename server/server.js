import express from "express";
import {createServer} from "node:http";
import {Server} from "socket.io";
import dotenv from "dotenv";

// Load environment variables
dotenv.config({path: "../.env"});

// Constants
const PORT = process.env.BACKEND_PORT || 5000;
const MAX_ROOM_SIZE = 4;

// Initialize Express app
const app = express();
const server = createServer(app);

// Configure Socket.io with CORS
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
        methods: ["GET", "POST"],
        credentials: true,
    },
});

// Middleware
app.use(express.json());

// Room management
let rooms = new Map();

// Socket.io connection handler
io.on("connection", (socket) => {
    console.log("Client connected");

    // Initialize user data for this socket
    socket.userData = {};

    // Handle room join
    socket.on("room:join", (data) => {
        console.log("Room join attempt");
        const {roomCode, player} = data;
        const {id, name, isHost} = player;

        // Store user data on socket
        socket.userData.roomCode = roomCode;
        socket.userData.id = id;
        socket.userData.name = name;
        socket.userData.isHost = isHost;

        console.log(`Player ${name} (${id}) joining room ${roomCode}`);

        // Check if room exists
        if (!rooms.has(roomCode)) {
            socket.emit("error", "Room not found");
            console.log("Room not found");
            return;
        }

        // Check room capacity
        const room = io.sockets.adapter.rooms.get(roomCode);
        if (room && room.size >= MAX_ROOM_SIZE) {
            socket.emit("error", "Room is full");
            console.log("Room is full");
            return;
        }

        // Join the room
        socket.join(roomCode);

        const roomPlayers = getRoomUsersData(roomCode);

        io.to(roomCode).emit("player:update", roomPlayers);

        console.log("Room joined", roomPlayers);
    });

    // Handle room creation
    socket.on("room:create", (data) => {
        const {roomCode, player} = data;
        const {id, name, isHost} = player;

        // Store user data on socket
        socket.userData.roomCode = roomCode;
        socket.userData.id = id;
        socket.userData.name = name;
        socket.userData.isHost = isHost;

        console.log(`Creating room ${roomCode} for host ${name} (${id})`);

        // Create room mapping
        rooms.set(roomCode, socket.id);

        // Join the room
        socket.join(roomCode);

        const roomPlayers = getRoomUsersData(roomCode);

        socket.emit("player:update", roomPlayers);
        console.log("Room created");
    });

    // Handle game start
    socket.on("game:start", (data) => {
        const {roomCode, gameMode} = data;
        // const roomSocket = rooms.get(roomCode);

        if (rooms.has(roomCode)) {
            // Start the game for all players in the room
            io.to(roomCode).emit("game:started", {
                roomCode,
                gameMode,
                hostId: socket.userData.id,
            });
            console.log(`Game started: ${roomCode}`);
        } else {
            console.error(`Room ${roomCode} not found`);
            socket.emit("error", "Room not found");
        }
    });

    // Hande returning the whole session from game to lobby
    socket.on("game:returnToLobby", (data) => {
        const {roomCode} = data;

        if (rooms.has(roomCode)) {
            io.to(roomCode).emit("game:returnToLobby", {roomCode});
            console.log("Return to Lobby: " + roomCode);
        } else {
            console.error(`Room ${roomCode} not found`);
        }
    })

    socket.on("disconnect", () => {
        const roomCode = socket.userData.roomCode;

        if (roomCode) {
            // Get players excluding the disconnecting one
            const roomPlayers = getRoomUsersData(roomCode, socket.id);

            // Emit to the room
            io.to(roomCode).emit("player:update", roomPlayers);
            console.log("Updating players: ", roomPlayers);

            // Check if room is now empty
            const room = io.sockets.adapter.rooms.get(roomCode);

            if (!room || room.size === 0) {
                console.log(`Room ${roomCode} is now empty!`);
                rooms.delete(roomCode);
            }
        }

        // Clear the user's room data
        socket.userData.roomCode = undefined;
    });
});

function getRoomUsersData(roomCode, excludeSocketId = null) {
    const room = io.sockets.adapter.rooms.get(roomCode);
    const usersData = [];

    if (room) {
        for (const socketId of room) {
            if (socketId === excludeSocketId) continue;

            const socket = io.sockets.sockets.get(socketId);
            if (socket && socket.userData) {
                usersData.push({...socket.userData});
            }
        }
    }

    return usersData;
}

// Start server
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
