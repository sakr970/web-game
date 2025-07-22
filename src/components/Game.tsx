import React, {useCallback, useEffect, useRef} from "react";
import type {GameGrid, GameState, Player, PlayerCell} from "../types.ts";
import CellTracker from "../utils/CellTracker.tsx";

const Game: React.FC<GameGrid & GameState> = ({ cellSize, gridWidth, gridHeight, players }) => {
    const gridRef = useRef<HTMLDivElement>(null);
    const cellsRef = useRef<HTMLDivElement[]>([]);
    const trackerRef = useRef(new CellTracker(gridWidth * gridHeight));
    const frameRef = useRef<number>(0);
    const lastTimeRef = useRef<number>(0);
    const isGameActiveRef = useRef(true);
    const playersRef = useRef(players);
    const moveCounterRef = useRef(0);
    // Removed speedRef - now using player.speed directly

    // Update players ref when props change
    useEffect(() => {
        playersRef.current = players;
    }, [players]);

    const coordinateToIndex = useCallback((x: number, y: number): number => {
        return y * gridWidth + x;
    }, [gridWidth]);

    // React re-rendering:
    // <div style={{backgroundColor: cell?.color || '#000'}} />

    // Direct manipulation (current):
    // domCell.style.backgroundColor = cell ? cell.color : '#000';

    // React Way: Virtual DOM diffing → reconciliation → DOM update
    // Direct Way: Immediate DOM style change
    const updateCellDOM = useCallback((index: number) => {
        const cell = trackerRef.current.getCell(index);
        const domCell = cellsRef.current[index];

        if (domCell) {
            domCell.style.backgroundColor = cell ? cell.color : '#000';
        }
    }, []);

    const addCellAt = useCallback((x: number, y: number, type: 'head' | 'body' | 'nothing', player: Player) => {
        if (type === 'nothing') return;

        const index = coordinateToIndex(x, y);
        const cell: PlayerCell = {
            player: player.name,
            lifetime: player.length,
            index,
            type,
            color: type === 'head' ? player.colorHead : player.colorBody
        };

        trackerRef.current.setCell(index, cell);
    }, [coordinateToIndex]);

    const canMove = useCallback((player: Player): boolean => {
        const nextX = player.posX + (player.direction === 'left' ? -1 : player.direction === 'right' ? 1 : 0);
        const nextY = player.posY + (player.direction === 'up' ? -1 : player.direction === 'down' ? 1 : 0);

        // Check boundaries
        if (nextX < 0 || nextX >= gridWidth || nextY < 0 || nextY >= gridHeight) {
            return false;
        }

        // Check self-collision
        const nextIndex = coordinateToIndex(nextX, nextY);
        const cellAtNext = trackerRef.current.getCell(nextIndex);
        if (cellAtNext && cellAtNext.type === 'body') {
            return false;
        }

        return true;
    }, [gridWidth, gridHeight, coordinateToIndex]);

    const move = useCallback((player: Player) => {
        if (!canMove(player)) {
            isGameActiveRef.current = false;
            return;
        }

        // Add body segment at current position
        addCellAt(player.posX, player.posY, 'body', player);

        // Move player
        switch (player.direction) {
            case 'left': player.posX -= 1; break;
            case 'right': player.posX += 1; break;
            case 'up': player.posY -= 1; break;
            case 'down': player.posY += 1; break;
        }

        // Add head at new position
        addCellAt(player.posX, player.posY, 'head', player);

        // Update lifetimes
        trackerRef.current.updateLifetimes();

        // Update only changed cells in the DOM
        const changedIndices = trackerRef.current.getChangedIndices();
        changedIndices.forEach(index => updateCellDOM(index));
    }, [canMove, addCellAt, updateCellDOM]);

    // Initialize snake
    useEffect(() => {
        const player = playersRef.current[0];
        player.posX = 10;
        player.posY = 5;
        // Use player's speed if not set, default to 100ms
        if (!player.speed) player.speed = 100;
        addCellAt(10, 5, 'head', player);

        // Initial render
        const changedIndices = trackerRef.current.getChangedIndices();
        changedIndices.forEach(index => updateCellDOM(index));
    }, [addCellAt, updateCellDOM]);

    // Optimized game loop
    const gameLoop = useCallback((timestamp: number) => {
        if (!isGameActiveRef.current) return;

        const deltaTime = timestamp - lastTimeRef.current;
        moveCounterRef.current += deltaTime;

        // Get the current player and their speed
        const player = playersRef.current[0];
        const playerSpeed = player.speed || 100; // Default to 100ms if not set

        // Move snake at player-specific speed
        if (moveCounterRef.current >= playerSpeed) {
            move(player);
            moveCounterRef.current = 0;
        }

        lastTimeRef.current = timestamp;
        frameRef.current = requestAnimationFrame(gameLoop);
    }, [move]);

    // Start game loop
    useEffect(() => {
        lastTimeRef.current = performance.now();
        frameRef.current = requestAnimationFrame(gameLoop);

        return () => {
            if (frameRef.current) {
                cancelAnimationFrame(frameRef.current);
            }
        };
    }, [gameLoop]);

    // Keyboard controls
    useEffect(() => {
        const handleKeyPress = (event: KeyboardEvent) => {
            const player = playersRef.current[0];
            const prevDirection = player.direction;

            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'w', 'a', 's', 'd'].includes(event.key.toLowerCase())) {
                event.preventDefault();
            }

            switch (event.key.toLowerCase()) {
                case 'arrowup':
                case 'w':
                    if (prevDirection !== 'down') player.direction = 'up';
                    break;
                case 'arrowdown':
                case 's':
                    if (prevDirection !== 'up') player.direction = 'down';
                    break;
                case 'arrowleft':
                case 'a':
                    if (prevDirection !== 'right') player.direction = 'left';
                    break;
                case 'arrowright':
                case 'd':
                    if (prevDirection !== 'left') player.direction = 'right';
                    break;
                case ' ':
                    isGameActiveRef.current = !isGameActiveRef.current;
                    if (isGameActiveRef.current) {
                        lastTimeRef.current = performance.now();
                        frameRef.current = requestAnimationFrame(gameLoop);
                    }
                    break;
                case 'escape':
                    isGameActiveRef.current = false;
                    break;
            }
        };
        document.addEventListener('keydown', handleKeyPress);
        return () => document.removeEventListener('keydown', handleKeyPress);
    }, [gameLoop]);

    const gridStyle: React.CSSProperties = {
        display: 'grid',
        gridTemplateColumns: `repeat(${gridWidth}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${gridHeight}, ${cellSize}px)`,
        gap: '1px',
        backgroundColor: '#333'
    };

    const cellStyle: React.CSSProperties = {
        width: `${cellSize}px`,
        height: `${cellSize}px`,
        backgroundColor: '#000'
    };

    // Get current player for display
    const currentPlayer = players[0];

    return (
        <div className="game-container">
            <div className="game-info" style={{ marginBottom: '10px', color: '#fff' }}>
                <p>Player: {currentPlayer.name} | Speed: {currentPlayer.speed}ms | Length: {currentPlayer.length}</p>
                <p>Controls: Arrow Keys/WASD to move, Space to pause</p>
            </div>
            <div ref={gridRef} style={gridStyle}>
                {Array.from({ length: gridWidth * gridHeight }).map((_, index) => (
                    <div
                        key={index}
                        ref={el => { if (el) cellsRef.current[index] = el; }}
                        style={cellStyle}
                        className="cell"
                    />
                ))}
            </div>
        </div>
    );
};

export default Game;