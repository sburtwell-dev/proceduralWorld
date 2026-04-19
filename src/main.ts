// ─── Main Entry Point ─────────────────────────────────────────────────────────

import { Game } from './game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const debugPanel = document.getElementById('debug-panel') as HTMLDivElement;

const game = new Game(canvas, debugPanel);
game.start();
