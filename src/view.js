// The driving view. Seen from beside and above the road through a long lens, so the road runs diagonally up the screen.
// TILT is degrees above the horizon, TURN how far round to the side: less on tall screens, which show less road across.
// Wide screens: 42 degrees runs the road almost corner to corner, so the cars can be big and there is still as much road ahead to react to.
// The car sits low on the left, so the road ahead fills the screen and the police show close behind. test/view.test.js checks how far ahead can be seen.
export const VIEW = { high: 26.1, wide: 40, ahead: 0.48, x: -2 }; // wide screens: how much is in view, up the screen and at least across it; how far ahead of the car it looks, and to which side
export const TILT = { wide: 40, tall: 43 }, TURN = { wide: 42, tall: 20 }, FOV = 18;
export const PULL = { near: 0.92, far: 1.07 }; // how much closer the view may come with the police on the bumper, and how much wider at speed
