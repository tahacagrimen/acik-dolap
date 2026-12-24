import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// base './': site bir alt klasörden de sunulabilir
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' }, optimizeDeps: { exclude: ['manifold-3d'] }, build: { target: 'es2023', chunkSizeWarningLimit: 1500 } });
