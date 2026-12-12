import { defineConfig } from 'vite';

// The artist's LibreSprite files are served as they are: the game reads their layers.
export default defineConfig({ assetsInclude: ['**/*.ase'] });
