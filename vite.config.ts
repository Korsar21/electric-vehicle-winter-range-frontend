import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

export default defineConfig(({ mode, command }) => {
    const pages = mode === 'pages';
    const tls = command === 'serve' ? {
        cert: readFileSync(new URL('./.local/https/localhost.pem', import.meta.url)),
        key: readFileSync(new URL('./.local/https/localhost.pem', import.meta.url)),
    } : undefined;
    return {
        plugins: [react()],
        base: pages ? '/electric-vehicle-winter-range-frontend/' : '/',
        define: { 'import.meta.env.VITE_DATA_MODE': JSON.stringify(pages ? 'mock' : 'api') },
        build: { outDir: pages ? 'dist-pages' : 'dist' },
        server: {
            https: tls, host: 'localhost', port: 3000, strictPort: true,
            proxy: {
                '/api/': {
                    target: 'http://[::1]:8080', changeOrigin: true,
                    configure(proxy) {
                        proxy.on('error', (_error, _request, response) => {
                            if ('writeHead' in response && !response.headersSent) {
                                response.writeHead(503, { 'Content-Type': 'application/json' });
                                response.end(JSON.stringify({ message: 'API upstream unavailable' }));
                            }
                        });
                    },
                },
                '/s3': { target: 'http://127.0.0.1:9000', changeOrigin: true, rewrite: path => path.replace(/^\/s3/, '') },
                '/api-static': { target: 'http://[::1]:8080', changeOrigin: true, rewrite: path => path.replace(/^\/api-static/, '/static') },
            },
        },
        preview: { https: tls, host: 'localhost', port: 4173, strictPort: true },
    };
});
