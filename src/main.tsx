import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import './index.css'
import HomePage from "./pages/HomePage.tsx";
import LobbyPage from "./pages/LobbyPage.tsx";
import GamePage from "./pages/GamePage.tsx";
import ResultsPage from "./pages/ResultsPage.tsx";
import { SelectedOptions } from './components/SelectedOptions.tsx';
import Options from "./pages/Options.tsx";
import Solo from "./pages/Solo.tsx";
import {SocketProvider} from "./utils/SocketContext.tsx";
import GlobalMusic from "./components/GlobalMusic";

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <SocketProvider>
            <SelectedOptions>
                <Router>
                        <GlobalMusic />
                    <Routes>
                        <Route path="/" element={<HomePage/>}/>
                        <Route path="/home/:step?" element={<HomePage/>}/>
                        <Route path="/solo" element={<Solo/>}/>
                        <Route path="/lobby/:step?" element={<LobbyPage/>}/>
                        <Route path="/game" element={<GamePage/>}/>
                        <Route path="/results" element={<ResultsPage/>}/>
                        <Route path="/options" element={<Options/>}/>
                        <Route path="*" element={<HomePage/>}/>
                    </Routes>
                </Router>
            </SelectedOptions>
        </SocketProvider>
    </StrictMode>
)
