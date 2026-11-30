import { publicAsset } from './runtime';

export function registerPwa() {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const register = () => {
        navigator.serviceWorker.register(publicAsset('sw.js'), {
            scope: import.meta.env.BASE_URL,
            updateViaCache: 'none',
        }).catch(error => console.error('Не удалось подготовить приложение для работы офлайн', error));
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
}
