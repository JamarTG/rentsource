import type { AvailabilityStatus, PricePeriod } from '@rentsource/shared';

/**
 * DEMO CONTENT for development and design review only. Loaded by `npm run db:seed:demo`
 * and removed by `npm run db:seed:demo -- --remove`. Never runs in production.
 */
export const DEMO_EMAIL_PREFIX = 'demo.owner+';
export const DEMO_EMAIL_DOMAIN = '@example.com'; // reserved domain: mail to it never reaches anyone

export const DEMO_OWNERS = [
  'Marcia Brown',
  'Andre Williams',
  'Kerry-Ann Campbell',
  'Dwayne Thompson',
  'Shanice Reid',
];

export interface DemoListing {
  title: string;
  /** Search term for a real CC0 / public-domain photo (see demo.ts). */
  image: string;
  category: string;
  parish: string;
  area: string;
  price: number; // whole J$
  period: PricePeriod;
  availability?: AvailabilityStatus;
  delivery?: string;
  description: string;
  conditions?: string;
}

export const DEMO_LISTINGS: DemoListing[] = [
  {
    title: 'Karcher K5 Pressure Washer',
    image: 'car wash#0',
    category: 'pressure-washers',
    parish: 'kingston-st-andrew',
    area: 'Constant Spring',
    price: 3000,
    period: 'day',
    description:
      'Electric pressure washer, perfect for driveways, verandahs, vehicles and walls. Includes patio cleaner attachment.',
  },
  {
    title: 'Gas Pressure Washer 3200 PSI',
    image: 'car wash#3',
    category: 'pressure-washers',
    parish: 'st-james',
    area: 'Montego Bay',
    price: 5000,
    period: 'day',
    delivery: 'Delivery within MoBay for J$1,500',
    description:
      'Heavy-duty petrol pressure washer for roofs, commercial floors and fences. Four nozzle tips included.',
  },
  {
    title: 'DeWalt 20V Cordless Drill Set',
    image: 'cordless drill',
    category: 'power-tools',
    parish: 'kingston-st-andrew',
    area: 'New Kingston',
    price: 1500,
    period: 'day',
    description:
      'Drill and impact driver with two batteries, charger and a 40-piece bit set. Great for furniture assembly and shelving.',
  },
  {
    title: 'Makita Angle Grinder 9"',
    image: 'angle grinder',
    category: 'power-tools',
    parish: 'manchester',
    area: 'Mandeville',
    price: 1800,
    period: 'day',
    description:
      'Powerful 9-inch angle grinder for cutting steel, tile and concrete. Comes with three discs.',
  },
  {
    title: 'Concrete Mixer, 1-Bag Electric',
    image: 'cement mixer',
    category: 'construction-equipment',
    parish: 'clarendon',
    area: 'May Pen',
    price: 4500,
    period: 'day',
    delivery: 'Delivery available in Clarendon',
    description:
      'Electric concrete mixer, mixes one bag at a time. Ideal for small slabs, steps and block work.',
  },
  {
    title: 'Jackhammer / Demolition Hammer',
    image: 'demolition#1',
    category: 'construction-equipment',
    parish: 'st-catherine',
    area: 'Spanish Town',
    price: 6000,
    period: 'day',
    description:
      'Electric demolition hammer for breaking concrete, tile and rock. Pointed and flat chisels included.',
  },
  {
    title: 'Aluminium Extension Ladder 28ft',
    image: 'ladder#4',
    category: 'ladders-scaffolding',
    parish: 'kingston-st-andrew',
    area: 'Barbican',
    price: 2000,
    period: 'day',
    description:
      'Sturdy extension ladder for roofing, painting and gutter work. Rated for 300 lbs.',
  },
  {
    title: 'Scaffolding Set (2 Frames + Planks)',
    image: 'scaffolding#0',
    category: 'ladders-scaffolding',
    parish: 'st-ann',
    area: 'Ocho Rios',
    price: 8000,
    period: 'week',
    description:
      'Two 5ft scaffold frames, cross braces and two planks. Reaches about 10 feet working height.',
  },
  {
    title: 'Gas Weed Whacker / Line Trimmer',
    image: 'string trimmer',
    category: 'garden-yard',
    parish: 'portland',
    area: 'Port Antonio',
    price: 2000,
    period: 'day',
    description:
      'Two-stroke line trimmer for overgrown yards and road verges. Comes with spare line.',
  },
  {
    title: 'Canon EOS R6 Mirrorless Camera',
    image: 'canon camera',
    category: 'cameras',
    parish: 'kingston-st-andrew',
    area: 'New Kingston',
    price: 9000,
    period: 'day',
    description:
      'Full-frame camera with 24-105mm lens, two batteries and 128GB card. Excellent for weddings and events.',
    conditions: 'Valid ID required. No beach or rain use without a cover.',
  },
  {
    title: 'Sony A7 III with 28-70mm Lens',
    image: 'sony camera#1',
    category: 'cameras',
    parish: 'st-james',
    area: 'Montego Bay',
    price: 7500,
    period: 'day',
    availability: 'check_with_owner',
    description:
      'Full-frame mirrorless kit, great in low light. Includes camera bag and spare battery.',
  },
  {
    title: 'DJI Mini 4 Pro Drone',
    image: 'drone#0',
    category: 'drones',
    parish: 'kingston-st-andrew',
    area: 'Liguanea',
    price: 8000,
    period: 'day',
    description:
      '4K drone with three batteries and remote with screen. Under 250g, ideal for property and event footage.',
    conditions: 'Renter is responsible for flying legally and safely, and for any crash damage.',
  },
  {
    title: 'Godox Studio Lighting Kit',
    image: 'studio lighting softbox',
    category: 'lighting',
    parish: 'kingston-st-andrew',
    area: 'Cross Roads',
    price: 5000,
    period: 'day',
    description:
      'Two 300W strobes with softboxes, stands and wireless trigger. Perfect for portraits and product shoots.',
  },
  {
    title: 'Sigma 70-200mm f/2.8 Lens (Canon)',
    image: 'camera lens',
    category: 'lenses',
    parish: 'kingston-st-andrew',
    area: 'Mona',
    price: 4000,
    period: 'day',
    description:
      'Fast telephoto zoom for sports, events and portraits. Canon EF mount, adapter available.',
  },
  {
    title: 'JBL PartyBox 710 Speaker',
    image: 'bluetooth speaker',
    category: 'speakers-sound-systems',
    parish: 'st-catherine',
    area: 'Portmore',
    price: 6000,
    period: 'event',
    delivery: 'Free delivery in Portmore',
    description:
      'Loud Bluetooth party speaker with lights and two mic inputs. Fills a backyard party easily.',
  },
  {
    title: 'Complete Sound System with 2 Subs',
    image: 'speakers#0',
    category: 'speakers-sound-systems',
    parish: 'kingston-st-andrew',
    area: 'Downtown',
    price: 35000,
    period: 'event',
    delivery: 'Delivery and setup included in Kingston & St. Andrew',
    description:
      'Two 18-inch subwoofers, two tops, amplifier rack and mixer. Selector available on request for an extra fee.',
  },
  {
    title: 'Pioneer DDJ-FLX6 DJ Controller',
    image: 'dj mixer#1',
    category: 'dj-equipment',
    parish: 'kingston-st-andrew',
    area: 'Papine',
    price: 5000,
    period: 'day',
    description: 'Four-channel controller for Serato and rekordbox, with case and headphones.',
  },
  {
    title: 'Shure Wireless Microphone Pair',
    image: 'microphone',
    category: 'microphones',
    parish: 'manchester',
    area: 'Mandeville',
    price: 3000,
    period: 'event',
    description:
      'Two wireless handheld mics with receiver. Great for church events, weddings and MCs.',
  },
  {
    title: 'Yamaha Keyboard PSR-E473 with Stand',
    image: 'keyboard instrument#1',
    category: 'musical-instruments',
    parish: 'st-elizabeth',
    area: 'Santa Cruz',
    price: 3500,
    period: 'event',
    description: '61-key keyboard with stand, sustain pedal and adapter.',
  },
  {
    title: '20x30 Party Tent with Sides',
    image: 'wedding tent',
    category: 'tents-canopies',
    parish: 'st-catherine',
    area: 'Old Harbour',
    price: 25000,
    period: 'event',
    delivery: 'Setup and takedown included in St. Catherine',
    description: 'White wedding tent, seats about 60 guests. Removable sidewalls for rain.',
  },
  {
    title: '10x10 Pop-Up Canopy',
    image: 'white tent#0',
    category: 'tents-canopies',
    parish: 'st-ann',
    area: "St. Ann's Bay",
    price: 3000,
    period: 'day',
    description: 'Quick-setup canopy for vending, beach days and yard events. Comes with weights.',
  },
  {
    title: '50 White Folding Chairs',
    image: 'white chairs',
    category: 'tables-chairs',
    parish: 'kingston-st-andrew',
    area: 'Half Way Tree',
    price: 7500,
    period: 'event',
    delivery: 'Delivery J$3,000 within KSA',
    description:
      'Clean white resin folding chairs, sold as a set of 50. Larger quantities on request.',
  },
  {
    title: '6ft Banquet Tables (Set of 10)',
    image: 'banquet tables',
    category: 'tables-chairs',
    parish: 'st-james',
    area: 'Ironshore',
    price: 8000,
    period: 'event',
    description: 'Ten 6-foot folding tables. Table cloths available for an extra J$200 each.',
  },
  {
    title: 'Chafing Dish Set (8 Pieces)',
    image: 'chafing dish#0',
    category: 'catering-equipment',
    parish: 'westmoreland',
    area: 'Savanna-la-Mar',
    price: 4000,
    period: 'event',
    description:
      'Eight stainless steel chafing dishes with fuel holders. Keeps food hot for weddings and parties.',
  },
  {
    title: 'Bounce House with Slide',
    image: 'birthday party kids',
    category: 'bounce-houses-games',
    parish: 'kingston-st-andrew',
    area: 'Red Hills',
    price: 15000,
    period: 'event',
    delivery: 'Delivery and setup included',
    description:
      'Kids bounce house with slide and blower. Suitable for ages 3 to 10, up to 8 children at a time.',
    conditions: 'Adult supervision required at all times. Not for use in rain.',
  },
  {
    title: 'Wedding Arch with Floral Décor',
    image: 'wedding decoration#0',
    category: 'decor',
    parish: 'hanover',
    area: 'Lucea',
    price: 12000,
    period: 'event',
    availability: 'check_with_owner',
    description: 'Gold metal arch with white and blush artificial flowers and draping.',
  },
  {
    title: 'Epson 4K Projector with 120" Screen',
    image: 'projector#0',
    category: 'projectors-screens',
    parish: 'kingston-st-andrew',
    area: 'New Kingston',
    price: 7000,
    period: 'day',
    description:
      'Bright projector with portable screen. Perfect for movie nights, presentations and church services. HDMI cables included.',
  },
  {
    title: 'PlayStation 5 with 2 Controllers',
    image: 'game controller#0',
    category: 'gaming',
    parish: 'st-catherine',
    area: 'Portmore',
    price: 3500,
    period: 'day',
    description:
      'PS5 disc edition with FIFA, Call of Duty and Spider-Man. Great for parties and weekend game nights.',
  },
  {
    title: 'MacBook Pro 14" M3',
    image: 'macbook',
    category: 'laptops-computers',
    parish: 'kingston-st-andrew',
    area: 'Liguanea',
    price: 20000,
    period: 'week',
    availability: 'unavailable',
    description: 'For video editing or a short-term project. Freshly reset, includes charger.',
  },
  {
    title: '65" Samsung 4K TV with Stand',
    image: 'television',
    category: 'tvs-displays',
    parish: 'st-james',
    area: 'Montego Bay',
    price: 6000,
    period: 'day',
    delivery: 'Delivery J$2,000 in MoBay',
    description:
      'Large TV for sports viewing parties, events and displays. Portable stand included.',
  },
  {
    title: 'Industrial Floor Fans (Pair)',
    image: 'electric fan#1',
    category: 'fans-cooling',
    parish: 'clarendon',
    area: 'May Pen',
    price: 2500,
    period: 'event',
    description: 'Two 24-inch high-velocity fans. Keeps a tent or hall cool in the heat.',
  },
  {
    title: 'Carpet Cleaner / Shampooer',
    image: 'vacuum cleaner',
    category: 'cleaning-equipment',
    parish: 'kingston-st-andrew',
    area: 'Vineyard Town',
    price: 2500,
    period: 'day',
    description: 'Deep cleans carpets, rugs and sofas. Cleaning solution included for one room.',
  },
  {
    title: 'Commercial Rice Cooker (50 Cups)',
    image: 'cooking pot#2',
    category: 'kitchen-appliances',
    parish: 'st-thomas',
    area: 'Morant Bay',
    price: 2000,
    period: 'event',
    description:
      'Large rice cooker and warmer for big family gatherings, nine nights and church events.',
  },
  {
    title: 'Office Desk & Ergonomic Chair',
    image: 'office desk chair',
    category: 'office-furniture',
    parish: 'kingston-st-andrew',
    area: 'Barbican',
    price: 8000,
    period: 'month',
    delivery: 'Delivery available in KSA',
    description: 'Height-adjustable desk and mesh office chair. Ideal for a temporary home office.',
  },
  {
    title: 'Outdoor Patio Set (Table + 6 Chairs)',
    image: 'patio furniture',
    category: 'outdoor-furniture',
    parish: 'st-mary',
    area: 'Port Maria',
    price: 6000,
    period: 'weekend',
    description:
      'Weatherproof patio set with umbrella. Good for villa rentals and family gatherings.',
  },
  {
    title: '4-Person Camping Tent Kit',
    image: 'camping tent',
    category: 'camping',
    parish: 'portland',
    area: 'Boston',
    price: 3000,
    period: 'weekend',
    description:
      'Tent, two sleeping mats, lantern and cooler. Ready for the Blue Mountains or the beach.',
  },
  {
    title: 'Snorkel Gear Set (4 People)',
    image: 'snorkel mask',
    category: 'water-sports',
    parish: 'westmoreland',
    area: 'Negril',
    price: 2500,
    period: 'day',
    description: 'Masks, snorkels and fins in assorted sizes. Sanitised after every rental.',
  },
  {
    title: 'Stand-Up Paddle Board',
    image: 'paddle board#2',
    category: 'water-sports',
    parish: 'st-ann',
    area: 'Ocho Rios',
    price: 4000,
    period: 'day',
    description: 'Inflatable paddle board with pump, paddle and leash.',
  },
  {
    title: 'Mountain Bike (Medium Frame)',
    image: 'mountain bike',
    category: 'bicycles',
    parish: 'kingston-st-andrew',
    area: 'Hope Pastures',
    price: 2000,
    period: 'day',
    description:
      '21-speed mountain bike with helmet and lock. Good for Hope Gardens and Holywell trails.',
  },
  {
    title: 'Home Gym Weight Set',
    image: 'dumbbells#0',
    category: 'fitness',
    parish: 'kingston-st-andrew',
    area: 'Kingston Gardens',
    price: 6000,
    period: 'month',
    description:
      'Adjustable dumbbells up to 25kg each, bench and mat. Perfect for training at home.',
  },
  {
    title: 'Baby Stroller & Car Seat Combo',
    image: 'baby stroller#0',
    category: 'other',
    parish: 'trelawny',
    area: 'Falmouth',
    price: 5000,
    period: 'week',
    description: 'Travel system for visiting families. Cleaned and sanitised between rentals.',
  },
  {
    title: 'Honda EU7000 Inverter Generator',
    image: 'electric generator#1',
    category: 'generators',
    parish: 'kingston-st-andrew',
    area: 'Half Way Tree',
    price: 6500,
    period: 'day',
    description:
      'Quiet 7000W inverter generator. Runs fridge, lights, fans and TV during outages. Electric start, about 8 hours per tank at half load.',
    conditions: 'Return with a full tank. ID and proof of address required.',
  },
  {
    title: 'Firman 3650W Portable Generator',
    image: 'generator engine',
    category: 'generators',
    parish: 'st-catherine',
    area: 'Portmore',
    price: 3500,
    period: 'day',
    availability: 'check_with_owner',
    description:
      'Reliable petrol generator for small events and home backup. Comes with two extension cords.',
  },
];
