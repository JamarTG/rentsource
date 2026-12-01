/**
 * Starting category structure. Admins can rename, reorder, add or deactivate categories
 * later; the seed only inserts categories whose slug doesn't exist yet.
 */
export interface SeedCategory {
  slug: string;
  name: string;
  description?: string;
  isActive?: boolean;
  children?: { slug: string; name: string }[];
}

const BASE_CATEGORIES: SeedCategory[] = [
  {
    slug: 'tools-equipment',
    name: 'Tools & Equipment',
    description: 'Power tools, construction and yard equipment',
    children: [
      { slug: 'power-tools', name: 'Power tools' },
      { slug: 'construction-equipment', name: 'Construction equipment' },
      { slug: 'generators', name: 'Generators' },
      { slug: 'pressure-washers', name: 'Pressure washers' },
      { slug: 'garden-yard', name: 'Garden & yard' },
      { slug: 'ladders-scaffolding', name: 'Ladders & scaffolding' },
    ],
  },
  {
    slug: 'cameras-photography',
    name: 'Cameras & Photography',
    description: 'Cameras, lenses, lighting and drones',
    children: [
      { slug: 'cameras', name: 'Cameras' },
      { slug: 'lenses', name: 'Lenses' },
      { slug: 'lighting', name: 'Lighting' },
      { slug: 'drones', name: 'Drones' },
      { slug: 'video-equipment', name: 'Video equipment' },
    ],
  },
  {
    slug: 'sound-music',
    name: 'Sound & Music',
    description: 'Speakers, sound systems and instruments',
    children: [
      { slug: 'speakers-sound-systems', name: 'Speakers & sound systems' },
      { slug: 'dj-equipment', name: 'DJ equipment' },
      { slug: 'microphones', name: 'Microphones' },
      { slug: 'musical-instruments', name: 'Musical instruments' },
    ],
  },
  {
    slug: 'events-parties',
    name: 'Events & Parties',
    description: 'Tents, seating, décor and catering gear',
    children: [
      { slug: 'tents-canopies', name: 'Tents & canopies' },
      { slug: 'tables-chairs', name: 'Tables & chairs' },
      { slug: 'decor', name: 'Décor' },
      { slug: 'catering-equipment', name: 'Catering equipment' },
      { slug: 'bounce-houses-games', name: 'Bounce houses & games' },
    ],
  },
  {
    slug: 'appliances-household',
    name: 'Appliances & Household',
    description: 'Appliances and equipment for the home',
    children: [
      { slug: 'kitchen-appliances', name: 'Kitchen appliances' },
      { slug: 'cleaning-equipment', name: 'Cleaning equipment' },
      { slug: 'fans-cooling', name: 'Fans & cooling' },
      { slug: 'laundry', name: 'Laundry' },
    ],
  },
  {
    slug: 'electronics',
    name: 'Electronics',
    description: 'Projectors, computers and gaming',
    children: [
      { slug: 'projectors-screens', name: 'Projectors & screens' },
      { slug: 'laptops-computers', name: 'Laptops & computers' },
      { slug: 'gaming', name: 'Gaming' },
      { slug: 'tvs-displays', name: 'TVs & displays' },
    ],
  },
  {
    slug: 'furniture',
    name: 'Furniture',
    description: 'Home, office and outdoor furniture',
    children: [
      { slug: 'home-furniture', name: 'Home furniture' },
      { slug: 'office-furniture', name: 'Office furniture' },
      { slug: 'outdoor-furniture', name: 'Outdoor furniture' },
    ],
  },
  {
    slug: 'sports-outdoors',
    name: 'Sports & Outdoors',
    description: 'Camping, water sports and fitness',
    children: [
      { slug: 'camping', name: 'Camping' },
      { slug: 'water-sports', name: 'Water sports' },
      { slug: 'fitness', name: 'Fitness' },
      { slug: 'bicycles', name: 'Bicycles' },
    ],
  },
  {
    slug: 'vehicles',
    name: 'Vehicles',
    description: 'Cars, vans, motorcycles and trailers',
    children: [
      { slug: 'cars', name: 'Cars' },
      { slug: 'vans-trucks', name: 'Vans & trucks' },
      { slug: 'motorcycles-scooters', name: 'Motorcycles & scooters' },
      { slug: 'trailers', name: 'Trailers' },
    ],
  },
  {
    slug: 'property',
    name: 'Property',
    description: 'Homes, rooms, venues and commercial space',
    children: [
      { slug: 'apartments', name: 'Apartments' },
      { slug: 'houses', name: 'Houses' },
      { slug: 'rooms', name: 'Rooms' },
      { slug: 'event-venues', name: 'Event venues' },
      { slug: 'commercial-space', name: 'Commercial space' },
      { slug: 'land-parking', name: 'Land & parking' },
    ],
  },
  { slug: 'other', name: 'Other', description: 'Anything else worth renting' },
];

/**
 * Every category with subcategories also gets an "Other …" subcategory, listed last, so an
 * item that doesn't fit a specific subcategory always has somewhere to go.
 */
function withCatchAll(category: SeedCategory): SeedCategory {
  if (!category.children?.length) return category;
  return {
    ...category,
    children: [
      ...category.children,
      { slug: `other-${category.slug}`, name: `Other ${category.name.toLowerCase()}` },
    ],
  };
}

export const SEED_CATEGORIES: SeedCategory[] = BASE_CATEGORIES.map(withCatchAll);
