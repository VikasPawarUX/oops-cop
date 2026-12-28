// Cars: what they cost and how quickly they come up for sale. Finishing levels reveals a car; coins buy it. Everything here can be changed freely; nothing affects how a car drives.
// levels: how many new levels it takes to reveal the car. The first ones come fast, so a new player soon has something new to drive, and each takes a little longer than the last.
// price: about what is earned by the time the car is out, for someone who collects well; others need up to a third more levels. By level: roughly 250 to 360 coins by 2, 1,200 to 1,750 by 9, 3,400 to 4,600 by 20, 7,800 to 10,000 by 37 and 20,000 to 26,000 by 70, all cars before it included.
// tier: only the backdrop of its picture.
// In the order they are offered. The first car is free.
export const CARS = {
  pip: { tier: 'common', levels: 0, price: 0 },
  scoop: { tier: 'common', levels: 2, price: 250 }, loaf: { tier: 'common', levels: 3, price: 500 }, posy: { tier: 'common', levels: 4, price: 800 },
  nook: { tier: 'rare', levels: 5, price: 1200 }, tubby: { tier: 'rare', levels: 6, price: 1800 }, clod: { tier: 'rare', levels: 8, price: 2600 }, marlin: { tier: 'rare', levels: 9, price: 3500 },
  kettle: { tier: 'premium', levels: 10, price: 4500 }, zip: { tier: 'premium', levels: 11, price: 6000 }, duchess: { tier: 'premium', levels: 12, price: 8000 },
};
const ORDER = Object.keys(CARS), shown = (save, id) => Math.max(0, Math.min(99, Number(save.progress?.[id]) || 0));

// For sale: fully revealed, whether bought yet or not.
export const isOpen = (save, id) => save.owned.includes(id) || !!save.open?.includes(id);
// The car being revealed now: the first one not for sale yet. null once every car has been shown.
export function target(save) { const id = ORDER.find((q) => !isOpen(save, q)); return id ? { id, part: shown(save, id) } : null; }
// Call when a level is finished for the first time. Returns what to show, or null if every car is out already. A car that is full is not given away: it goes on sale.
export function advance(save) {
  const t = target(save); if (!t) return null; const { levels } = CARS[t.id], to = Math.min(100, Math.round((Math.round((t.part * levels) / 100) + 1) * 100 / levels)), won = to >= 100; save.progress ||= {};
  if (won) { (save.open ||= []).push(t.id); delete save.progress[t.id]; } else save.progress[t.id] = to; return { id: t.id, from: t.part, to, won };
}
// For a game saved when cars took longer: puts every car on sale that its level has already earned. Does nothing to a newer save.
export function catchUp(save) { let need = 0; for (const id of ORDER) { need += CARS[id].levels; if (need > save.level - 1) break; if (!isOpen(save, id)) { (save.open ||= []).push(id); delete save.progress?.[id]; } } }
// Buys a car that is for sale. False if it is not, if it is owned already, or if it costs too much.
export function buy(save, id) {
  const car = CARS[id]; if (!car || save.owned.includes(id) || !isOpen(save, id) || save.shells < car.price) return false; save.shells -= car.price; save.owned.push(id); save.open = save.open.filter((q) => q !== id); return true;
}
