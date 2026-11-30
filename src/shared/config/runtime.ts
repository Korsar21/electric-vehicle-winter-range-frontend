export const isMockMode = import.meta.env.VITE_DATA_MODE === 'mock';

/** Public assets must respect Vite's repository prefix on GitHub Pages. */
export function publicAsset(path: string) {
    return import.meta.env.BASE_URL + path.replace(/^\/+/, '');
}
