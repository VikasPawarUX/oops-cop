// Lays out the next stretch of an endless run away from the game's own thread, so that driving never stutters.
import { layout } from './road.js';
addEventListener('message', (e) => postMessage(layout(e.data)));
