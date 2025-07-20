import React, {useEffect, useState} from "react";
import type {GameGrid, GameState, Player, PlayerCell} from "../types.ts";


const Game: React.FC<GameGrid & GameState> = ({cellSize, gridWidth, gridHeight, players}) => {

    const [playerCells, setSnakeSegments] = useState<Map<number, PlayerCell>>(new Map());
    const [isGameActive, setIsGameActive] = useState(true);

    // Example: Add snake segments when component mounts
    useEffect(() => {
        // Add head at position (10, 5)
        addCellAt(10, 5, 'head', players[0]);
        players[0].posX = 10;
        players[0].posY = 5;
        players[0].direction = 'right';

        // Add body segments
        addCellAt(9, 5, 'body', players[0]);
        addCellAt(8, 5, 'body', players[0]);
        addCellAt(7, 5, 'body', players[0]);
    }, []);

    useEffect(() => {
        const handleKeyPress = (event: KeyboardEvent) => {
            const player = players[0];
            // Only handle keys when game is active
            if (!isGameActive) return;

            // Prevent default browser behavior (scrolling, etc.)
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
                event.preventDefault();
            }

            switch (event.key) {
                case 'ArrowUp':
                case 'w':
                case 'W':
                    move('up', player);
                    break;
                case 'ArrowDown':
                case 's':
                case 'S':
                    move('down', player);
                    break;
                case 'ArrowLeft':
                case 'a':
                case 'A':
                    move('left', player);
                    break;
                case 'ArrowRight':
                case 'd':
                case 'D':
                    move('right', player);
                    break;
                case ' ':  // Spacebar
                    event.preventDefault();
                    setIsGameActive(prev => !prev);  // Pause/unpause
                    break;
                case 'Escape':
                    setIsGameActive(false);
                    break;
            }
        };

        // Add event listener to document
        document.addEventListener('keydown', handleKeyPress);

        // Cleanup on unmount
        return () => {
            document.removeEventListener('keydown', handleKeyPress);
        };
    }, [isGameActive]);  // Re-run if isGameActive changes

    const coordinateToIndex = (x: number, y: number): number => {
        return y * gridWidth + x;
    };

    // Add segment at specific coordinates
    const addCellAt = (x: number, y: number, type: 'head' | 'body' | 'nothing', player: Player) => {
        const index = coordinateToIndex(x, y);

        if (type != 'nothing' && player) {
            const cell: PlayerCell = {
                player: player.name,
                index,
                type,
                color: type === 'head' ? player.colorHead : player.colorBody,
            };

            setSnakeSegments(prev => {
                const newMap = new Map(prev);
                newMap.set(index, cell);    // Add to Map
                return newMap;              // React re-renders grid!
            });
        }
    };

    // This function determines what each cell looks like
    const getCellStyle = (index: number) => {
        const baseStyle = {
            width: `${cellSize}px`,
            height: `${cellSize}px`,
            backgroundColor: '#000'  // Default: black
        };

        // Check if this cell has a snake segment
        if (playerCells.has(index)) {
            const cell = playerCells.get(index)!;
            return {
                ...baseStyle,
                backgroundColor: cell.color || '#f000ff'
            };
        }

        return baseStyle;
    };

    // Temporary
    const canMove = (player: Player) => {
        return true
    }

    const move = ( direction: string, player: Player) => {
        player.direction = direction;

        if (canMove(player)) {
            addCellAt(player.posX, player.posY, 'body', player);

            switch (player.direction) {
                case 'left': player.posX += -1; break;
                case 'right': player.posX += 1; break;
                case 'up': player.posY += -1; break;
                case 'down': player.posY += 1; break;
            }

            addCellAt(player.posX, player.posY, 'head', player);
        }
    }



    const gridStyle = {
        display: 'grid',
        gridTemplateColumns: `repeat(${gridWidth}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${gridHeight}, ${cellSize}px)`,
        gap: '1px'
    };

    return (
        <div style={gridStyle}>
            {Array.from({ length: gridWidth * gridHeight }).map((_, index) => (
                <div
                    key={index}
                    style={getCellStyle(index)}  // This checks the Map!
                    className="cell"
                    onClick={() => {
                        // Example: Click to add body segment
                        const x = index % gridWidth;
                        const y = Math.floor(index / gridWidth);
                        addCellAt(x, y, 'body', players[0]);
                    }}
                />
            ))}
        </div>
    );
};

export default Game;