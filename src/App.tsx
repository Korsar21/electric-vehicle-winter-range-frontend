import AuthPage from './pages/auth/AuthPage';
import AddPage from './pages/add/AddPage';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import BottomNavbar from './widgets/navbar/BottomNavbar';
import FeedPage from './pages/feed/FeedPage';
import TilePage from './pages/tile/TilePage';
import LoadDetailsPage from './pages/details/LoadDetailsPage';
import { isMockMode } from './shared/config/runtime';

function AppLayout() {
    const { pathname } = useLocation();
    return <div className={`app-shell${pathname === '/tile' ? ' app-shell--wide' : ''}`}>
        <Routes>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/add" element={<AddPage />} />
            <Route path="/" element={<FeedPage />} />
            <Route path="/tile" element={<TilePage />} />
            <Route path="/loads/:id" element={<LoadDetailsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <BottomNavbar />
    </div>;
}

export default function App() {
    // Hash routes survive refresh on GitHub Pages without server rewrites.
    const Router = isMockMode ? HashRouter : BrowserRouter;
    return <Router><AppLayout /></Router>;
}
