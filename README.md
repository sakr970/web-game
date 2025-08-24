# KoodWebGame - Real-time Multiplayer Snake Game

A high-performance, real-time multiplayer Snake game built with React, TypeScript, Node.js, and Socket.io. Features server-authoritative gameplay, immediate input processing, and smooth interpolation for responsive gameplay up to 4 players.

## 🎮 Features

- **Real-time Multiplayer**: Up to 4 players per room with lobby system
- **Solo Mode**: Single-player snake game with customizable difficulty
- **Server-Authoritative**: All game logic runs on server, preventing cheating
- **Immediate Input Processing**: Zero-delay input handling for responsive controls
- **Smooth Interpolation**: Visual smoothing for multiplayer gameplay with minimal lag
- **WebSocket Optimization**: Direct WebSocket transport for lowest latency
- **Synchronized Movement System**: Tick-based movement with all players moving at server tick boundaries
- **High-Performance Rendering**: Optimized React components with memoization and efficient DOM updates
- **Memory-Optimized**: Shallow copying and cleanup routines to prevent memory leaks
- **Responsive Design**: Adapts to different screen sizes

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm

### Local Development

```bash
# Install dependencies
npm install
cd server && npm install && cd ..

# Start both client and server
npm run dev
```

Open `http://localhost:3000` to play locally.

### Share with Friends (Online Multiplayer)

```bash
# 1. Get ngrok account (free): https://ngrok.com
# 2. Authenticate: npx ngrok authtoken <your-token>
# 3. Start with tunnel:
npm run dev:tunnel
```

Share the tunnel URL with friends to play together online!

### Available Scripts

- `npm run dev` - Local development (localhost only)
- `npm run dev:tunnel` - Online multiplayer with ngrok tunnel

## 🏗️ Tech Stack

**Frontend**: React + TypeScript + Vite  
**Backend**: Node.js + Express + Socket.io  
**Architecture**: Server-authoritative multiplayer with real-time WebSocket communication

Included in the root directory is an .excalidraw file that you can use at https://excalidraw.com/ which we used to plan and divide our tasks.

## 🎮 How It Works

- **Real-time Multiplayer**: Up to 4 players per room with server-authoritative gameplay
- **60 FPS Server**: Smooth gameplay with client-side interpolation  
- **Instant Input**: Zero-delay input processing for responsive controls
- **Anti-cheat**: All game logic runs on server, preventing client manipulation