import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const target = 'http://localhost:4150';
export default defineConfig({ plugins: [react()], server: { port: 5173, proxy: { '/api': target, '/socket.io': { target, ws: true } } }, build: { assetsInlineLimit: 0 } });
