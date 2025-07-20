import React, {useEffect, useState} from "react";
import type {GameState} from "../pages/GamePage.tsx";

export interface GameGrid {
    cellSize: number;
    gridWidth: number;
    gridHeight: number;
}

const Game: React.FC<GameGrid & GameState> = ({cellSize, gridWidth, gridHeight, players, score, isGameOver}) => {

    const gridStyle = {
        display: 'grid',
        gridTemplateColumns: `repeat(${gridWidth}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${gridHeight}, ${cellSize}px)`,
        gap: '1px'
    };

    // Track which grid cells contain snake segments
    const [snakeCells, setSnakeCells] = useState<Set<number>>(new Set());

    // Convert coordinates to grid index
    const coordinateToIndex = (x: number, y: number): number => {
        return y * gridWidth + x;
    };

    // Add snake segment at position (x, y)
    const addSnakeSegment = (x: number, y: number) => {
        const index = coordinateToIndex(x, y);
        setSnakeCells(prevSet => {
            const newSet = new Set(prevSet);
            newSet.add(index);
            return newSet;
        });
    };

    // Remove snake segment at position (x, y)
    const removeSnakeSegment = (x: number, y: number) => {
        const index = coordinateToIndex(x, y);
        setSnakeCells(prevSet => {
            const newSet = new Set(prevSet);
            newSet.delete(index);
            return newSet;
        });
    };

    // Check if position has snake segment
    const hasSnakeAt = (x: number, y: number): boolean => {
        const index = coordinateToIndex(x, y);
        return snakeCells.has(index);
    };

    // Example: snake at positions (5,3), (6,3), (7,3)
    useEffect(() => {
        addSnakeSegment(5, 3);
        addSnakeSegment(6, 3);
        addSnakeSegment(7, 3);
        // snakeCells is now Set {53, 63, 73} (assuming gridWidth = 20)
    }, []);

    return (
        <div style={gridStyle}>
            {Array.from({length: gridWidth * gridHeight}).map((_, index) => {
                const isSnake = snakeCells.has(index);
                return (
                    <div
                        key={index}
                        style={{
                            width: cellSize,
                            height: cellSize,
                            backgroundColor: isSnake ? '#0f0' : '#000'  // Green if snake
                        }}
                    />
                );
            })}
        </div>
    );
};

export default Game;