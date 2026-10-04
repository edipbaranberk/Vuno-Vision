import { defineConfig } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  root: path.resolve(__dirname, 'src/renderer'),
  base: './',
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    target: 'esnext',
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'src/renderer/index.html'),
        snip: path.resolve(__dirname, 'src/renderer/snip.html'),
        pin: path.resolve(__dirname, 'src/renderer/pin.html'),
      }
    }
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
