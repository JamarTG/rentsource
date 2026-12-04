/**
 * Finding the right category by the words people actually use ("weed whacker", "genny",
 * "sound system"), for the category picker and to suggest a category from a listing's title.
 * Brand names that span categories (Sony, Samsung, Honda, Yamaha) are left out on purpose.
 */
export const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'power-tools': [
    'drill',
    'grinder',
    'saw',
    'jigsaw',
    'circular saw',
    'sander',
    'impact driver',
    'nail gun',
    'router',
    'dewalt',
    'makita',
    'ryobi',
    'milwaukee',
    'bosch',
  ],
  'construction-equipment': [
    'jackhammer',
    'concrete mixer',
    'cement mixer',
    'cement',
    'concrete',
    'compactor',
    'plate compactor',
    'excavator',
    'backhoe',
    'tiller',
    'wheelbarrow',
    'demolition',
    'breaker',
    'tile cutter',
  ],
  generators: ['generator', 'genny', 'inverter generator', 'kva', 'firman', 'champion generator'],
  'pressure-washers': ['pressure washer', 'power washer', 'jet wash', 'karcher'],
  'garden-yard': [
    'weed whacker',
    'weed eater',
    'whacker',
    'lawn mower',
    'mower',
    'trimmer',
    'chainsaw',
    'hedge trimmer',
    'leaf blower',
    'brush cutter',
  ],
  'ladders-scaffolding': ['ladder', 'step ladder', 'extension ladder', 'scaffold', 'scaffolding'],
  cameras: ['camera', 'dslr', 'mirrorless', 'canon', 'nikon', 'fujifilm', 'gopro', 'action camera'],
  lenses: ['lens', 'lenses', 'zoom lens', 'prime lens', 'sigma', 'tamron'],
  lighting: [
    'softbox',
    'ring light',
    'studio light',
    'studio lighting',
    'godox',
    'strobe',
    'led panel',
    'light stand',
  ],
  drones: ['drone', 'dji', 'mavic', 'quadcopter'],
  'video-equipment': [
    'camcorder',
    'gimbal',
    'tripod',
    'stabilizer',
    'teleprompter',
    'video camera',
    'slider',
  ],
  'speakers-sound-systems': [
    'speaker',
    'speakers',
    'sound system',
    'sound',
    'jbl',
    'partybox',
    'bose',
    'amplifier',
    'amp',
    'subwoofer',
    'sub',
    'pa system',
    'bass bin',
  ],
  'dj-equipment': [
    'dj',
    'dj controller',
    'dj mixer',
    'turntable',
    'turntables',
    'cdj',
    'serato',
    'pioneer',
  ],
  microphones: ['mic', 'mics', 'microphone', 'microphones', 'wireless mic', 'shure', 'lapel mic'],
  'musical-instruments': [
    'keyboard',
    'piano',
    'guitar',
    'drum',
    'drums',
    'drum set',
    'bass guitar',
    'violin',
    'saxophone',
    'trumpet',
  ],
  'tents-canopies': ['tent', 'party tent', 'canopy', 'marquee', 'pop up', 'pop-up', 'gazebo'],
  'tables-chairs': [
    'chair',
    'chairs',
    'table',
    'tables',
    'banquet table',
    'folding chair',
    'chiavari',
  ],
  decor: [
    'decor',
    'décor',
    'arch',
    'balloon',
    'backdrop',
    'centerpiece',
    'centrepiece',
    'draping',
    'chair covers',
    'flowers',
  ],
  'catering-equipment': [
    'chafing',
    'chafing dish',
    'urn',
    'food warmer',
    'catering',
    'rice cooker',
    'grill',
    'bbq',
    'barbecue',
    'cooler',
    'ice chest',
    'dutchie',
  ],
  'bounce-houses-games': [
    'bounce house',
    'bouncy castle',
    'bouncy house',
    'jumper',
    'water slide',
    'popcorn machine',
    'cotton candy',
    'snow cone',
    'party games',
  ],
  'kitchen-appliances': [
    'blender',
    'microwave',
    'oven',
    'stove',
    'fridge',
    'refrigerator',
    'freezer',
    'deep fryer',
    'air fryer',
    'mixer stand',
  ],
  'cleaning-equipment': [
    'carpet cleaner',
    'shampooer',
    'vacuum',
    'steam cleaner',
    'floor polisher',
    'wet vac',
    'shop vac',
  ],
  'fans-cooling': [
    'fan',
    'fans',
    'standing fan',
    'industrial fan',
    'air conditioner',
    'portable ac',
    'ac unit',
    'air cooler',
  ],
  laundry: ['washing machine', 'washer', 'dryer', 'tumble dryer'],
  'projectors-screens': ['projector', 'projector screen', 'screen', 'epson'],
  'laptops-computers': [
    'laptop',
    'macbook',
    'computer',
    'pc',
    'desktop',
    'ipad',
    'tablet',
    'printer',
  ],
  gaming: [
    'ps5',
    'ps4',
    'playstation',
    'xbox',
    'nintendo',
    'switch',
    'gaming',
    'vr headset',
    'game console',
  ],
  'tvs-displays': [
    'tv',
    'television',
    'smart tv',
    'monitor',
    'display',
    'led screen',
    'video wall',
  ],
  'home-furniture': [
    'sofa',
    'couch',
    'bed',
    'mattress',
    'dining set',
    'wardrobe',
    'crib',
    'dresser',
  ],
  'office-furniture': ['office chair', 'desk', 'ergonomic', 'filing cabinet', 'conference table'],
  'outdoor-furniture': [
    'patio',
    'patio set',
    'lounger',
    'beach chair',
    'umbrella',
    'outdoor set',
    'hammock',
  ],
  camping: ['camping', 'sleeping bag', 'camping tent', 'lantern', 'hiking', 'backpack'],
  'water-sports': [
    'snorkel',
    'snorkeling',
    'kayak',
    'paddle board',
    'paddleboard',
    'sup',
    'jet ski',
    'surfboard',
    'life jacket',
    'scuba',
    'boat',
  ],
  fitness: [
    'weights',
    'weight set',
    'dumbbell',
    'dumbbells',
    'treadmill',
    'bench press',
    'gym',
    'exercise bike',
    'kettlebell',
  ],
  bicycles: ['bike', 'bicycle', 'mountain bike', 'e-bike', 'ebike', 'bmx'],
  cars: [
    'car',
    'sedan',
    'suv',
    'rental car',
    'mercedes',
    'bmw',
    'nissan',
    'axio',
    'fielder',
    'corolla',
    'prado',
  ],
  'vans-trucks': [
    'van',
    'truck',
    'pickup',
    'pick-up',
    'bus',
    'coaster',
    'hiace',
    'box truck',
    'tipper',
    'voxy',
    'noah',
  ],
  'motorcycles-scooters': ['motorbike', 'motorcycle', 'scooter', 'moped', 'dirt bike'],
  trailers: ['trailer', 'flatbed'],
  apartments: [
    'apartment',
    'studio',
    'flat',
    '1 bedroom',
    '2 bedroom',
    'one bedroom',
    'two bedroom',
  ],
  houses: ['house', 'villa', 'cottage', 'townhouse'],
  rooms: ['room', 'bedroom', 'room for rent'],
  'event-venues': ['venue', 'hall', 'event space', 'wedding venue', 'banquet hall'],
  'commercial-space': ['office space', 'shop space', 'store', 'warehouse', 'commercial'],
  'land-parking': ['land', 'lot', 'parking', 'parking space', 'yard space'],
};

export interface SearchableCategory {
  slug: string;
  name: string;
  /** The top-level category's name, for subcategories. */
  parentName?: string | null;
}

const normalise = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** True when `phrase` appears in `text` as whole words. */
function hasPhrase(text: string, phrase: string): boolean {
  return ` ${text} `.includes(` ${normalise(phrase)} `);
}

/**
 * Categories matching what the owner typed, best first: the category's own name, then its
 * parent's name, then everyday words. Every word typed must match something.
 */
export function searchCategories<T extends SearchableCategory>(
  query: string,
  categories: T[],
): T[] {
  const words = normalise(query).split(' ').filter(Boolean);
  if (words.length === 0) return categories;
  const scored = categories.map((category) => {
    const name = normalise(category.name);
    const parent = normalise(category.parentName ?? '');
    const keywords = (CATEGORY_KEYWORDS[category.slug] ?? []).map(normalise);
    let score = 0;
    for (const word of words) {
      const inName = name.split(' ').some((w) => w.startsWith(word));
      const inParent = parent.split(' ').some((w) => w.startsWith(word));
      const inKeywords = keywords.some((k) => k.split(' ').some((w) => w.startsWith(word)));
      if (!inName && !inParent && !inKeywords) return { category, score: 0 };
      score += inName ? 3 : inKeywords ? 2 : 1;
    }
    return { category, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.category);
}

/**
 * A likely category for a listing title ("Honda EU7000 inverter generator" -> generators), or
 * null if nothing stands out. Longer phrases count more ("office chair" beats "chair").
 */
export function guessCategory<T extends SearchableCategory>(
  title: string,
  categories: T[],
): T | null {
  const text = normalise(title);
  if (!text) return null;
  let best: { category: T; score: number } | null = null;
  let tie = false;
  for (const category of categories) {
    const phrases = [category.name, ...(CATEGORY_KEYWORDS[category.slug] ?? [])];
    const score = Math.max(
      0,
      ...phrases.filter((p) => hasPhrase(text, p)).map((p) => normalise(p).split(' ').length),
    );
    if (score === 0) continue;
    if (!best || score > best.score) {
      best = { category, score };
      tie = false;
    } else if (score === best.score) {
      tie = true;
    }
  }
  return best && !tie ? best.category : null;
}
