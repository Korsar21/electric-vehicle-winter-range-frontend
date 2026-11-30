import { useEffect, useState } from 'react';
import { Alert, Button } from 'react-bootstrap';

interface InstallPrompt extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PwaInstall() {
    const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
    const [instructions, setInstructions] = useState(false);
    const [ready, setReady] = useState(false);
    const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    useEffect(() => {
        const available = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
        const finished = () => { setInstalled(true); setPrompt(null); };
        window.addEventListener('beforeinstallprompt', available);
        window.addEventListener('appinstalled', finished);
        let active = true;
        if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(() => { if (active) setReady(true); });
        return () => {
            active = false;
            window.removeEventListener('beforeinstallprompt', available);
            window.removeEventListener('appinstalled', finished);
        };
    }, []);

    async function install() {
        if (!prompt) { setInstructions(true); return; }
        await prompt.prompt();
        await prompt.userChoice;
        setPrompt(null);
    }

    return <div className="pwa-actions">
        {ready && <span className="pwa-ready" role="status">Готово к работе офлайн</span>}
        {!installed && (prompt || ios) && <Button size="sm" variant="outline-primary" onClick={install}>Установить приложение</Button>}
        {instructions && <Alert variant="info" dismissible onClose={() => setInstructions(false)}>В Safari нажмите «Поделиться» → «На экран “Домой”» и подтвердите добавление.</Alert>}
    </div>;
}
