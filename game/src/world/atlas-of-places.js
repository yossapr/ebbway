// The atlas: every named place of the Ebbway, where it stands, and what is written about it.
// North is -Z, east is +X, and y = 0 is the sea at full flood.

export const WORLD_RADIUS = 800;

/** The eight great places. `bell` marks the five that hold a sleeping Tide Bell. */
export const PLACES = {
  gate: { name: 'The Moon Gate', x: 0, z: 0, radius: 95, tint: '#ffe2a8', icon: 'gate' },
  tarrow: { name: 'Tarrow Quay', x: 0, z: 535, radius: 125, tint: '#ff8d6b', icon: 'town' },
  choir: { name: 'The Coral Choir', x: -525, z: 120, radius: 120, tint: '#ff6f91', icon: 'coral', bell: true },
  marrow: { name: 'Old Marrow', x: -400, z: -330, radius: 125, tint: '#fff1d6', icon: 'whale', bell: true },
  candlewick: { name: 'Candlewick Stack', x: 40, z: -570, radius: 80, tint: '#ffd166', icon: 'light', bell: true },
  kelpwood: { name: 'The Kelpwood', x: 430, z: -340, radius: 130, tint: '#9bd770', icon: 'kelp', bell: true },
  heron: { name: 'The Gilded Heron', x: 565, z: 110, radius: 110, tint: '#f7b23b', icon: 'wreck', bell: true },
  saltstair: { name: 'Saltstair Mills', x: 350, z: 425, radius: 115, tint: '#ffc9dd', icon: 'mill' },
};

/** The order of the Moon Clock's face; the quest accepts the bells in any order. */
export const BELL_PLACES = ['choir', 'marrow', 'candlewick', 'kelpwood', 'heron'];

/** Smaller things worth leaving the road for. `depth` is the sea level that uncovers them. */
export const CURIOSITIES = {
  buoys: { name: 'The Nine Buoys', x: -330, z: 420, lore: 'Nine channel buoys dragged up by one storm and too heavy to drag back. Children of Tarrow have painted them ever since.' },
  anchor: { name: "Pilgrim's Anchor", x: -150, z: 300, lore: 'No ship was ever big enough for it. The quay folk say the island itself was once at anchor.' },
  carousel: { name: 'The Drowned Carousel', x: 170, z: 285, lore: 'The fair came for one low tide and stayed for the rest of them. On quiet nights the horses still go round.' },
  orchard: { name: 'Barnacle Orchard', x: -255, z: -95, lore: 'Apple trees that never noticed the water. They fruit in barnacles now, and twice a year in pearls.' },
  diver: { name: "The Diver's Table", x: 235, z: -150, lore: 'A table laid for two at the bottom of the sea. One helmet, one chair pushed back.' },
  columns: { name: 'Glass Columns', x: 120, z: 175, lore: 'Black glass poured by a warm crack in the seabed, and cooled so slowly it had time to choose a shape.' },
  mailboat: { name: 'Mailboat No. 7', x: 281, z: 64, lore: 'Lost with four hundred letters. The crabs have been delivering them, one at a time, to the wrong houses.' },
  parliament: { name: 'Crab Parliament', x: -235, z: 130, lore: 'They sit in a circle at every ebb and settle nothing. It is the oldest government on the coast.' },
  moonpool: { name: 'The Moon Pool', x: -165, z: -270, lore: 'The one pool the tide never empties. The moon in it is always a day older than the moon above it.' },
  ribs: { name: 'The Calf', x: -215, z: -430, lore: 'A smaller whale, facing Old Marrow. The sand between them never drifts.' },
  signal: { name: 'Listening Shells', x: 255, z: -520, lore: 'Two shells the size of houses. Stand in one and whisper, and Candlewick hears.' },
  stilts: { name: 'Stilt Market', x: 480, z: 290, lore: 'Shops on legs, so that trade need not stop for the sea. Closed today: everyone is out looking at the mud.' },
};

export const ALL_SITES = { ...PLACES, ...CURIOSITIES };

export function nearestSite(x, z, withinRadius = 0) {
  let best = null;
  let bestDistance = Infinity;
  for (const [id, site] of Object.entries(ALL_SITES)) {
    const d = Math.hypot(site.x - x, site.z - z) - (site.radius ?? 28);
    if (d < bestDistance) {
      best = id;
      bestDistance = d;
    }
  }
  return bestDistance <= withinRadius ? best : null;
}
