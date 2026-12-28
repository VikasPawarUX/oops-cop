// What makes each car itself: its horn, what it leaves behind, and what its Fever looks like. Looks and sound only: they all drive the same.
// horn: the notes its reeds sound together, in Hz, and how long each blast lasts, in seconds.
// trail: colours, size, and how it moves. fever: the flames from outside to inside, and the bits that fly off.
export const CHARACTERS = {
  pip: { horn: { hz: [415, 523], beeps: [0.07, 0.16] }, trail: { colors: ['#ffffff', '#ffd0d0'], size: 0.13 }, fever: { flames: ['#ff4a1c', '#ffb01f', '#fff6c8'], bits: ['#ff7a1c', '#ffd23f'] } },
  scoop: { horn: { hz: [494, 587], beeps: [0.07, 0.07, 0.2] }, trail: { colors: ['#ff8fc4', '#fff3d6', '#8fe8d0'], size: 0.17, up: 1.6 }, fever: { flames: ['#ff4fa3', '#ff9fd0', '#ffffff'], bits: ['#ff8fc4', '#fff3d6', '#8fe8d0'] } },
  loaf: { horn: { hz: [330, 415], beeps: [0.3] }, trail: { colors: ['#ffc46b', '#c97f35'], size: 0.15 }, fever: { flames: ['#e2661a', '#ffa63d', '#ffe9b0'], bits: ['#ffc46b', '#a85f22'] } },
  posy: { horn: { hz: [440, 554], beeps: [0.09, 0.2] }, trail: { colors: ['#ff7fb5', '#ffe14d', '#ffffff'], size: 0.17, up: 1.4 }, fever: { flames: ['#18b352', '#8cf06a', '#f7ffd0'], bits: ['#ff7fb5', '#ffe14d', '#7dff8a'] } },
  nook: { horn: { hz: [466, 587], beeps: [0.07, 0.14] }, trail: { colors: ['#7ff2ff', '#d9fcff'], size: 0.15, up: 1.8 }, fever: { flames: ['#00a5c9', '#5cf0ff', '#ffffff'], bits: ['#7ff2ff', '#ffffff'] } },
  tubby: { horn: { hz: [262, 330], beeps: [0.14, 0.34] }, trail: { colors: ['#8fb6ff', '#ffffff'], size: 0.2 }, fever: { flames: ['#1f5cff', '#6fb0ff', '#ffffff'], bits: ['#6fb0ff', '#ffffff'] } },
  clod: { horn: { hz: [156, 196, 233], beeps: [0.55] }, trail: { colors: ['#8a6238', '#b98a55', '#6b4a28'], size: 0.21, up: 2.6 }, fever: { flames: ['#c22a0a', '#ff6a1a', '#ffd45c'], bits: ['#8a6238', '#ff6a1a'] } },
  marlin: { horn: { hz: [349, 440], beeps: [0.4] }, trail: { colors: ['#4fc3ff', '#e2f7ff'], size: 0.16, up: 2.4 }, fever: { flames: ['#0077e6', '#38d0ff', '#f0ffff'], bits: ['#4fc3ff', '#ffffff'] } },
  kettle: { horn: { hz: [523, 659], beeps: [0.06, 0.12] }, trail: { colors: ['#ffffff', '#ddd8ff'], size: 0.2, up: 2.6 }, fever: { flames: ['#5b35ff', '#a78bff', '#ffffff'], bits: ['#c5b5ff', '#ffffff'] } },
  zip: { horn: { hz: [466, 622], beeps: [0.05, 0.05, 0.18] }, trail: { colors: ['#ffe14d', '#fff9c9'], size: 0.12 }, fever: { flames: ['#ff9d00', '#ffee33', '#ffffff'], bits: ['#ffee33', '#ffffff', '#3b3f6b'] } },
  duchess: { horn: { hz: [311, 392, 466], beeps: [0.45] }, trail: { colors: ['#ffd84d', '#d58bff', '#ffffff'], size: 0.15, up: 1.2 }, fever: { flames: ['#8a1fe0', '#e36bff', '#fff0c0'], bits: ['#ffd84d', '#e36bff'] } },
};
export const characterOf = (id) => CHARACTERS[id] || CHARACTERS.pip;
