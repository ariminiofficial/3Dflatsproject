export const PROJECT_INFO = {
  name: 'Aurelia Heights',
  location: 'Balewadi High Street, Pune',
  rera: 'P52100048912',
  possession: 'Dec 2027',
};

export const TOWERS = [
  {
    id: 'A',
    name: 'Tower A · Aura',
    short: 'Tower A',
    position: [-25, 0, -14],
    floors: 10,
    facing: 'East / Central Lawn',
    accent: '#d4a853',
  },
  {
    id: 'B',
    name: 'Tower B · Crest',
    short: 'Tower B',
    position: [0, 0, -23],
    floors: 10,
    facing: 'North-East / Infinity Pool',
    accent: '#e2be76',
  },
  {
    id: 'C',
    name: 'Tower C · Horizon',
    short: 'Tower C',
    position: [25, 0, -14],
    floors: 10,
    facing: 'West / Zen Courtyard',
    accent: '#c89b4b',
  },
];

export const UNIT_TEMPLATES = {
  '3BHK': {
    type: '3BHK',
    title: '3BHK Luxe Residence',
    carpetSqFt: 1265,
    builtUpSqFt: 1740,
    basePriceLakhs: 184,
    bedrooms: 3,
    bathrooms: 3,
    balconies: 2,
    parking: '2 Covered EV Bays',
  },
  '4BHK': {
    type: '4BHK',
    title: '4BHK Sky Villa',
    carpetSqFt: 1820,
    builtUpSqFt: 2490,
    basePriceLakhs: 274,
    bedrooms: 4,
    bathrooms: 4,
    balconies: 3,
    parking: '2 Covered EV Bays + Store',
  },
};

const FACINGS = ['East · Pool View', 'North-East · Garden', 'West · Sunset Deck', 'South-East · Avenue'];

function deterministicStatus(towerId, floor, unitIdx) {
  const seed = (towerId.charCodeAt(0) * 17 + floor * 13 + unitIdx * 7) % 11;
  if (seed <= 4) return 'available';
  if (seed <= 6) return 'reserved';
  return 'sold';
}

export function generateInventory() {
  const units = [];
  for (const tower of TOWERS) {
    for (let floor = 1; floor <= tower.floors; floor++) {
      for (let u = 1; u <= 4; u++) {
        const type = tower.id === 'B' || (floor >= 8 && (u === 1 || u === 4)) ? '4BHK' : '3BHK';
        const tpl = UNIT_TEMPLATES[type];
        const floorRiseLakhs = (floor - 1) * 2.5;
        const totalLakhs = Math.round(tpl.basePriceLakhs + floorRiseLakhs);
        const unitNumber = `${tower.id}-${floor}0${u}`;
        units.push({
          id: unitNumber,
          towerId: tower.id,
          towerName: tower.name,
          floor,
          unitIndex: u - 1,
          type,
          title: tpl.title,
          carpetSqFt: tpl.carpetSqFt,
          builtUpSqFt: tpl.builtUpSqFt,
          priceLakhs: totalLakhs,
          priceDisplay: `₹${(totalLakhs / 100).toFixed(2)} Cr`,
          facing: FACINGS[(u - 1) % FACINGS.length],
          status: deterministicStatus(tower.id, floor, u),
          parking: tpl.parking,
          bedrooms: tpl.bedrooms,
          bathrooms: tpl.bathrooms,
          balconies: tpl.balconies,
        });
      }
    }
  }
  return units;
}

export const AMENITIES = [
  {
    id: 'clubhouse',
    name: 'Horizon Clubhouse',
    tag: '22,000 sq.ft. Social Hub',
    desc: 'See-through glass pavilion featuring double-height reception, lounge seating, co-working café, and indoor fitness studio.',
    position: [0, 3.8, 14.5],
    cameraPos: [12, 8.5, 27],
    target: [0, 2.5, 14.5],
    panoId: 'society_pool',
  },
  {
    id: 'pool',
    name: 'Infinity Edge Pool',
    tag: 'West Resort Wing',
    desc: '25-meter temperature-controlled resort pool shifted to the serene West Deck with teak loungers and shaded pergolas.',
    position: [-23, 1.5, 11],
    cameraPos: [-35, 10.5, 22],
    target: [-23, 1.2, 11],
    panoId: 'society_pool',
  },
  {
    id: 'lawn',
    name: 'Central Garden & Walk',
    tag: 'Vehicle-Free Heart',
    desc: 'Lush central park with paved reflexology walking promenade, shaded gazebo pergola, garden benches, and mature canopy trees.',
    position: [0, 1.5, -2],
    cameraPos: [14, 13, 12],
    target: [0, 1.5, -2],
    panoId: 'society_pool',
  },
  {
    id: 'temple',
    name: 'Shanti Mandir (Temple)',
    tag: 'East Vastu Courtyard',
    desc: 'Traditional marble-and-sandstone temple with stepped plinth, carved pillars, Shikhara spire, and tranquil landscaped courtyard.',
    position: [24, 3.0, 9],
    cameraPos: [34, 9.5, 19],
    target: [24, 2.5, 9],
  },
  {
    id: 'skydeck',
    name: 'Tower B Sky Lounge',
    tag: 'Level 11 Rooftop',
    desc: 'Stargazing observatory deck, sky bar, fire-pit lounge, and solar-shaded sit-outs overlooking the city skyline.',
    position: [0, 35.5, -23],
    cameraPos: [9, 44.5, -12.5],
    target: [0, 35.5, -23],
  },
  {
    id: 'evhub',
    name: 'Main Gate & EV Plaza',
    tag: 'Grand Arrival Boulevard',
    desc: 'Aurelia Heights grand security portal with RFID boom barriers, perimeter compound wall, and fast EV charging bays.',
    position: [17, 1.5, 24.5],
    cameraPos: [26, 10, 38],
    target: [10, 1.8, 25],
  },
];

export const FLOOR_MATERIALS = [
  { id: 'marble', name: 'Calacatta Marble', color: 0xf4f0e8, roughness: 0.25, metalness: 0.04 },
  { id: 'teak', name: 'Herringbone Oak', color: 0xb6865c, roughness: 0.45, metalness: 0.02 },
  { id: 'concrete', name: 'Architectural Stone', color: 0xa4a6a8, roughness: 0.68, metalness: 0.04 },
];

export const WALL_PALETTES = [
  { id: 'ivory', name: 'Ivory Plaster', color: 0xf4f0e8 },
  { id: 'sand', name: 'Warm Sand', color: 0xe7ddcc },
  { id: 'sage', name: 'Sage Stone', color: 0xd9e0d5 },
];

export const PANORAMA_SCENES = [
  {
    id: 'living_3bhk',
    title: '3BHK Grand Living & Dining',
    subtitle: 'Calacatta Marble · Golden Hour',
    url: './panoramas/living_3bhk.jpg',
    hotspots: [
      { label: 'Modular Kitchen →', yaw: -0.95, pitch: -0.05, target: 'kitchen_island' },
      { label: 'Master Suite →', yaw: 1.15, pitch: -0.04, target: 'master_suite' },
      { label: 'Society Pool & Clubhouse ↗', yaw: 0.05, pitch: 0.02, target: 'society_pool' },
    ],
  },
  {
    id: 'kitchen_island',
    title: 'Modular Island Kitchen',
    subtitle: 'Quartz Waterfall Island · Fluted Oak',
    url: './panoramas/kitchen_island.jpg',
    hotspots: [
      { label: '← Back to Living Pavilion', yaw: 1.2, pitch: -0.04, target: 'living_3bhk' },
      { label: 'Guest & Study Suite →', yaw: -1.1, pitch: -0.05, target: 'bedroom_guest' },
    ],
  },
  {
    id: 'master_suite',
    title: 'Primary Master Suite',
    subtitle: 'Herringbone Oak · Corner Skyline Glass',
    url: './panoramas/master_suite.jpg',
    hotspots: [
      { label: '← Living & Dining', yaw: -1.1, pitch: -0.04, target: 'living_3bhk' },
      { label: 'Bedroom 2 / Study →', yaw: 1.0, pitch: -0.04, target: 'bedroom_guest' },
    ],
  },
  {
    id: 'bedroom_guest',
    title: 'Bedroom & Executive Study',
    subtitle: 'Queen Suite · Sunlit Work Nook',
    url: './panoramas/bedroom_guest.jpg',
    hotspots: [
      { label: '← Primary Suite', yaw: -1.0, pitch: -0.04, target: 'master_suite' },
      { label: '4BHK Sky Villa Pavilion →', yaw: 0.9, pitch: -0.03, target: 'living_4bhk' },
    ],
  },
  {
    id: 'living_4bhk',
    title: '4BHK Sky Villa Pavilion',
    subtitle: 'Double-Bay Lounge · Sunset Sky Terrace',
    url: './panoramas/living_4bhk.jpg',
    hotspots: [
      { label: 'Chef Island Kitchen →', yaw: -0.9, pitch: -0.05, target: 'kitchen_island' },
      { label: 'Primary Master Suite →', yaw: 1.05, pitch: -0.04, target: 'master_suite' },
      { label: 'Society Podium & Pool ↗', yaw: 0.05, pitch: 0.02, target: 'society_pool' },
    ],
  },
  {
    id: 'society_pool',
    title: 'Podium Pool & Clubhouse Deck',
    subtitle: 'Infinity Edge Pool · Landscaped Towers',
    url: './panoramas/society_pool.jpg',
    hotspots: [
      { label: 'Step into 3BHK Living →', yaw: 0.7, pitch: 0.04, target: 'living_3bhk' },
      { label: 'Step into 4BHK Sky Villa →', yaw: -0.7, pitch: 0.04, target: 'living_4bhk' },
    ],
  },
];

export const APARTMENT_SPECS = {
  '3BHK': {
    type: '3BHK',
    label: '3BHK Luxe',
    area: '1,740 sq.ft.',
    rooms: [
      { id: 'dollhouse', name: '3D Floor Plan', dims: '3 Bed · 3 Bath · 1,740 sq.ft.', desc: 'Complete 3BHK corner residence with main foyer, 3 full bedrooms, 3 baths, island kitchen, living-dining, and deck balcony.', cam: [17, 15, 18], target: [0, 0.5, 0], panoId: 'living_3bhk' },
      { id: 'blueprint', name: 'Top Blueprint', dims: '1,740 sq.ft. Built-up', desc: 'Overhead architectural plan showing private bedroom wings and zero-wastage circulation.', cam: [0, 26, 0.01], target: [0, 0, 0], panoId: 'living_3bhk' },
      { id: 'foyer', name: 'Main Entrance', dims: "6' × 5' Foyer", desc: 'Grand teakwood main entrance door with smart digital lock opening into the dining and living pavilion.', cam: [-1.85, 2.15, -7.1], target: [-0.8, 1.0, -1.2], panoId: 'living_3bhk' },
      { id: 'living', name: 'Living & Dining', dims: "22' × 14'", desc: 'Expansive living-dining pavilion opening onto the timber deck balcony.', cam: [-0.2, 2.2, 4.4], target: [-0.5, 0.95, -2.5], panoId: 'living_3bhk' },
      { id: 'kitchen', name: 'Island Kitchen', dims: "12' × 9.5'", desc: 'Quartz waterfall island, walnut cabinetry, built-in appliances, and dry utility.', cam: [-3.2, 2.15, -0.4], target: [-6.5, 0.95, -3.8], panoId: 'kitchen_island' },
      { id: 'master', name: 'Master Suite (B1)', dims: "15' × 12'", desc: 'Primary king suite with walk-in wardrobe, study corner, and en-suite bath.', cam: [3.2, 2.15, -0.7], target: [6.5, 0.95, -3.2], panoId: 'master_suite' },
      { id: 'bed2', name: 'Guest Suite (B2)', dims: "12.5' × 11'", desc: 'Second full bedroom with queen bed, wardrobe wall, and sunlit window.', cam: [3.2, 2.15, 0.7], target: [6.5, 0.95, 3.2], panoId: 'bedroom_guest' },
      { id: 'bed3', name: 'Kids / Study (B3)', dims: "11.5' × 10'", desc: 'Third bedroom positioned off the left corridor with bed, study desk, and bath.', cam: [-3.2, 2.15, 0.7], target: [-6.2, 0.95, 3.4], panoId: 'bedroom_guest' },
      { id: 'balcony', name: 'Sky Deck Balcony', dims: "16' × 5.5'", desc: 'Timber-deck balcony with frameless glass railing and outdoor seating.', cam: [2.0, 2.1, 6.8], target: [-2.2, 0.95, 4.8], panoId: 'society_pool' },
    ],
  },
  '4BHK': {
    type: '4BHK',
    label: '4BHK Sky Villa',
    area: '2,490 sq.ft.',
    rooms: [
      { id: 'dollhouse', name: '3D Floor Plan', dims: '4 Bed · 4 Bath · 2,490 sq.ft.', desc: 'Flagship 4BHK Sky Villa with main foyer, 4 bedrooms, 4 baths, pavilion living, chef kitchen, and wraparound terrace.', cam: [20, 17, 21], target: [0, 0.5, 0], panoId: 'living_4bhk' },
      { id: 'blueprint', name: 'Top Blueprint', dims: '2,490 sq.ft. Built-up', desc: 'Full floor-plate perspective showing dual-wing 4-bedroom layout.', cam: [0, 31, 0.01], target: [0, 0, 0], panoId: 'living_4bhk' },
      { id: 'foyer', name: 'Main Entrance', dims: "7' × 5' Foyer", desc: 'Grand teakwood main entrance door with smart digital lock opening into the 4BHK pavilion.', cam: [-2.45, 2.2, -7.8], target: [-1.2, 1.0, -1.4], panoId: 'living_4bhk' },
      { id: 'living', name: 'Pavilion Living', dims: "26' × 15.5'", desc: 'Double-bay living and formal dining with panoramic glass opening to the sky terrace.', cam: [-0.2, 2.3, 5.0], target: [-0.5, 0.95, -2.8], panoId: 'living_4bhk' },
      { id: 'kitchen', name: 'Chef Kitchen', dims: "14' × 10'", desc: 'Gourmet island kitchen with walnut cabinetry, wine bar, and utility deck.', cam: [-3.8, 2.2, -0.5], target: [-7.5, 0.95, -4.4], panoId: 'kitchen_island' },
      { id: 'master', name: 'Primary Suite (B1)', dims: "17' × 13'", desc: 'Corner master retreat with lounge armchair, walk-in closet, and spa bath.', cam: [3.8, 2.2, -0.8], target: [7.5, 0.95, -3.5], panoId: 'master_suite' },
      { id: 'bed2', name: 'Junior Suite (B2)', dims: "13.5' × 11.5'", desc: 'Second bedroom suite with queen bed, dresser, and private balcony access.', cam: [3.8, 2.2, 0.8], target: [7.5, 0.95, 3.6], panoId: 'bedroom_guest' },
      { id: 'bed3', name: 'Guest Suite (B3)', dims: "12.5' × 10.5'", desc: 'Third bedroom in the west wing with plush bed, wardrobe, and attached bath.', cam: [-3.8, 2.2, 0.8], target: [-7.4, 0.95, 3.8], panoId: 'bedroom_guest' },
      { id: 'bed4', name: 'Study / Bed 4 (B4)', dims: "12' × 10'", desc: 'Fourth bedroom / executive home office suite with daybed and study desk.', cam: [0.5, 2.2, -1.8], target: [2.2, 0.95, -4.5], panoId: 'bedroom_guest' },
      { id: 'balcony', name: 'Wraparound Terrace', dims: "24' × 6.5'", desc: 'Expansive sky terrace with outdoor dining lounge and panoramic planters.', cam: [2.4, 2.2, 7.6], target: [-2.6, 0.95, 5.5], panoId: 'society_pool' },
    ],
  },
};
