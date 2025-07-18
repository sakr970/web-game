import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '../.env' });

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
        credentials: true
    }
});

// Middleware
app.use(express.json());

// Room management
let rooms = new Map();

// Socket.io connection handler
io.on('connection', (socket) => {
    console.log('Client connected');

    // Initialize user data for this socket
    socket.userData = {};

    // Handle room join
    socket.on('room:join', (data) => {
        console.log('Room join attempt');
        const { roomCode, player } = data;
        const { id, name, isHost } = player;

        // Store user data on socket
        socket.userData.roomCode = roomCode;
        socket.userData.id = id;
        socket.userData.name = name;
        socket.userData.isHost = isHost;

        console.log(socket.userData.roomCode, id, name, isHost);

        const roomSocket = rooms.get(roomCode);

        // Check room capacity
        if (io.sockets.adapter.rooms.get(roomSocket)?.size >= MAX_ROOM_SIZE) {
            return;
        }

        // Join the room
        socket.join(roomSocket);

        // Notify other users in room
        socket.to(roomSocket).emit('user:joined', {
            name,
            userId: socket.id,
            message: `${name} joined the lobby`
        });

        // Send confirmation to joining user
        socket.emit('player:update', {
            sessionId: roomSocket,
            message: `You joined ${roomSocket}`,
            playerCount: io.sockets.adapter.rooms.get(roomSocket)?.size || 1
        });

        // Get all players in room and broadcast update
        const roomPlayers = getRoomUsersData(roomSocket);
        io.to(roomSocket).emit('player:update', roomPlayers);

        console.log('Room joined', roomPlayers);
    });

    // Handle room creation
    socket.on('room:create', (data) => {
        const { roomCode, player } = data;
        const { id, name, isHost } = player;

        // Store user data on socket
        socket.userData.roomCode = roomCode;
        socket.userData.id = id;
        socket.userData.name = name;
        socket.userData.isHost = isHost;

        console.log(socket.userData.roomCode, id, name, isHost);

        // Create room mapping
        rooms.set(roomCode, socket.id);
        console.log('Room created');
    });

    // Handle disconnection
    socket.on('disconnect', () => {
        // Check all rooms this socket was in
        for (let sessionId of socket.rooms) {
            // Check if room is now empty
            const room = io.sockets.adapter.rooms.get(sessionId);

            if (!room || room.size === 0) {
                console.log(`Room ${sessionId} is now empty!`);
                rooms.delete(sessionId);
            }
        }

        socket.userData.roomCode = undefined;
    });
});

// Helper function to get all users data in a room
function getRoomUsersData(roomId) {
    const room = io.sockets.adapter.rooms.get(roomId);
    const usersData = [];

    if (room) {
        // Iterate through socket IDs in the room
        for (const socketId of room) {
            const socket = io.sockets.sockets.get(socketId);

            if (socket && socket.userData) {
                usersData.push({ ...socket.userData });
            }
        }
    }

    return usersData;
}

// Start server
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});