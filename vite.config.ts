import { defineConfig } from 'vite';
import { poseEditorServer } from './scripts/poseEditorServer.js';

// The artist's LibreSprite files are served as they are: the game reads their layers.
export default defineConfig({ assetsInclude: ['**/*.ase'], plugins: [poseEditorServer()] });
