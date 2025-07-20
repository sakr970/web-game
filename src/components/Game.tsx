import React, {useEffect, useState} from "react";
import type {GameGrid, GameState, PlayerCell} from "../types.ts";


const Game: React.FC<GameGrid & GameState> = ({cellSize, gridWidth, gridHeight}) => {

    const [playerCells, setSnakeSegments] = useState<Map<number, PlayerCell>>(new Map());

    const coordinateToIndex = (x: number, y: number): number => {
        return y * gridWidth + x;
    };

    // Add segment at specific coordinates
    const addCellAt = (x: number, y: number, type: 'head' | 'body', player: string) => {
        const index = coordinateToIndex(x, y);
        const cell: PlayerCell = {
            player,
            index,
            type,
            color: type === 'head' ? '#0f0' : '#090'
        };

        setSnakeSegments(prev => {
            const newMap = new Map(prev);
            newMap.set(index, cell);  // Add to Map
            return newMap;              // React re-renders grid!
        });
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
                backgroundColor: cell.color || '#0f0'
            };
        }

        return baseStyle;
    };

    // Example: Add snake segments when component mounts
    useEffect(() => {
        // Add head at position (10, 5)
        addCellAt(10, 5, 'head', 'Lettuce');

        // Add body segments
        addCellAt(9, 5, 'body', 'Lettuce');
        addCellAt(8, 5, 'body', 'Lettuce');
        addCellAt(7, 5, 'body', 'Lettuce');
    }, []);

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
                        addCellAt(x, y, 'body', 'Lettuce');
                    }}
                />
            ))}
        </div>
    );
};

export default Game;