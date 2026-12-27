import { hintAction } from './solver.js';

// A snapshot of the board arrives without Undo history or any account data.
self.onmessage = ({data}) => self.postMessage(hintAction(data));
