import { Game } from './core/Game.js';

// Entry point. Exposed on window for console poking during prototyping.
const game = new Game(document.getElementById('app'));
window.__game = game;
