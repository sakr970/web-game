import {createContext, type ReactNode, useCallback, useContext, useEffect, useState} from "react";
import io from "socket.io-client";

// Use ReturnType to get the type of what io() returns
type SocketType = ReturnType<typeof io>;

// Define the context type
interface SocketContextType {
    socket: SocketType | null;
    resetConnection: () => void;
}

// Create context with the proper type
const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
    const [socket, setSocket] = useState<SocketType | null>(null);
    const [reconnectTrigger, setReconnectTrigger] = useState(0);

    useEffect(() => {
        const newSocket = io("http://localhost:5000", {
            forceNew: true
        });

        newSocket.on('connect', () => {
            console.log('Socket connected:', newSocket.id);
            setSocket(newSocket);
        });

        return () => {
            newSocket.disconnect();
        };
    }, [reconnectTrigger]);

    const resetConnection = useCallback(() => {
        setSocket(null);
        setReconnectTrigger(prev => prev + 1);
    }, []);

    return (
        <SocketContext.Provider value={{socket, resetConnection}}>
            {children}
        </SocketContext.Provider>
    );
}

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error('useSocket must be used within a SocketProvider');
    }
    return context;
};