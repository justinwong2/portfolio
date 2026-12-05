export interface Photo {
  src: string;
  alt: string;
  caption: string;
  orientation: 'portrait' | 'landscape';
}

const img = (file: string) => `/images/${file}.jpg`;

/** Rotating hero backgrounds, in order. Each one's framing lives in globals.css (.s1, .s2, … by position),
    so adding or reordering a slide means adding or reordering its rule there too. */
export const heroSlides = [
  {
    src: img('rain4'),
    alt: 'Snow-covered mountain ridge above evergreen forest at Mount Rainier, under a blue sky streaked with contrails',
    caption: 'Mount Rainier · Apr 2026',
  },
  {
    src: img('grand-canyon-south-kaibab-cedar-ridge-2026-03'),
    alt: 'Red rock butte at Cedar Ridge on the South Kaibab Trail, with the Grand Canyon opening out under streaky clouds',
    caption: 'Grand Canyon · Mar 2026',
  },
  {
    src: img('ys3'),
    alt: 'Granite domes rising above pine forest in Yosemite under a clear blue sky',
    caption: 'Yosemite · Dec 2025',
  },
  {
    src: img('rialto-beach-sea-stack-dusk-2026-04'),
    alt: 'A dark sea stack and forested headland silhouetted against a pink and gold sunset under heavy clouds at Rialto Beach',
    caption: 'Rialto Beach · Apr 2026',
  },
  {
    src: img('oregon-coast-boardman-sea-stacks-2026-04'),
    alt: 'Sea stacks scattered in teal surf below a dark forested headland on the Oregon coast, under a grey overcast sky',
    caption: 'Oregon coast · Apr 2026',
  },
  {
    src: img('grand-canyon-yavapai-point-sunrise-clouds-2026-03'),
    alt: 'Pink and orange clouds streaked across the sky above the shadowed buttes and layers of the Grand Canyon',
    caption: 'Grand Canyon · Mar 2026',
  },
];

export interface Chapter {
  id: string;
  place: string;
  date: string;
  title: string;
  text: string;
  /** Exactly three prints, back to front. `width` is the print's share of the stack. */
  prints: (Photo & { width: string })[];
}

export const chapters: Chapter[] = [
  {
    id: 'rainier',
    place: 'Mount Rainier, USA',
    date: 'Apr 2026',
    title: 'My favourite park so far',
    text: 'Snowfields above Paradise, with Mount St. Helens on the horizon.',
    prints: [
      { src: img('mount-rainier-paradise-snowfield-climb-2026-04'), alt: 'Hikers climbing a steep snowfield above Paradise at Mount Rainier', caption: 'Paradise snowfield', orientation: 'portrait', width: '40%' },
      { src: img('rain4'), alt: 'Snowy ridges and forested valleys at Mount Rainier under a blue sky', caption: 'Panorama Point', orientation: 'landscape', width: '56%' },
      { src: img('rain1'), alt: 'Justin standing on a rocky summit above snow-covered peaks at Mount Rainier, under a blue sky', caption: 'Above Paradise', orientation: 'landscape', width: '62%' },
    ],
  },
  {
    id: 'olympic',
    place: 'Olympic, USA',
    date: 'Apr 2026',
    title: 'Rainforest, mountains and ocean in one park',
    text: 'Mount Storm King, Lake Crescent and Rialto Beach at golden hour.',
    prints: [
      { src: img('rialto-beach-sea-stack-portrait-2026-04'), alt: 'Justin taking a photo from the rocks at Rialto Beach, with a forested sea stack and a golden-hour sky behind', caption: 'Rialto Beach', orientation: 'portrait', width: '40%' },
      { src: img('mount-storm-king-friends-2026-04'), alt: 'A group of friends at the top of Mount Storm King, with Lake Crescent below', caption: 'Mount Storm King', orientation: 'portrait', width: '40%' },
      { src: img('lake-crescent-friends-shore-2026-04'), alt: 'Justin and two friends on the rocky shore of Lake Crescent, with forested mountains across the blue water', caption: 'Lake Crescent', orientation: 'landscape', width: '62%' },
    ],
  },
];

/** Two rows of prints that drift in opposite directions under "More from the trail". */
export const driftRows: Photo[][] = [
  [
    { src: img('yosemite-half-dome-columbia-rock-2025-12'), caption: 'Yosemite', alt: 'Half Dome above the snowy Yosemite Valley, framed by pine branches', orientation: 'portrait' },
    { src: img('grand-canyon-hopi-point-sunset-friends-2026-03'), caption: 'Hopi Point', alt: 'Friends at a Grand Canyon overlook at sunset', orientation: 'landscape' },
    { src: img('san-francisco-golden-gate-bridge-friends-2025-12'), caption: 'Golden Gate', alt: 'Justin and friends giving a thumbs up on the Golden Gate Bridge walkway', orientation: 'portrait' },
    { src: img('ys3'), caption: 'Yosemite Valley', alt: 'Granite domes and pines in Yosemite under a deep blue sky', orientation: 'landscape' },
    { src: img('grand-canyon-south-kaibab-switchbacks-2026-03'), caption: 'South Kaibab', alt: 'A hiker on the stone-stepped switchbacks of the South Kaibab Trail', orientation: 'portrait' },
    { src: img('hoover-dam-friends-bypass-bridge-2026-03'), caption: 'Hoover Dam', alt: 'Friends in front of the Hoover Dam bypass bridge', orientation: 'landscape' },
    { src: img('joshua-tree-ryan-mountain-trail-portrait-2026-03'), caption: 'Joshua Tree', alt: 'Justin in a white tee and sunglasses standing on a boulder beside a rocky trail, with tilted granite slabs and a desert hill behind', orientation: 'portrait' },
    { src: img('redwoods-stout-grove-fallen-giant-2026-04'), caption: 'Stout Grove', alt: 'Towering redwood trunks rising above a fallen giant log and a carpet of ferns', orientation: 'landscape' },
    { src: img('oregon-coast-natural-bridges-cove-2026-04'), caption: 'Natural Bridges', alt: 'Looking down on a turquoise cove with rock arches and tree-topped sea cliffs on the Oregon coast', orientation: 'portrait' },
    { src: img('everglades-flamingo-palm-sunset-2026-03'), caption: 'Everglades', alt: 'A lone palm silhouetted against an orange sunset fading into a deep blue sky', orientation: 'portrait' },
    { src: img('mount-rainier-paradise-summit-view-2026-04'), caption: 'Rainier summit', alt: 'The snow-covered summit of Mount Rainier above dark firs and a smooth snow slope under a deep blue sky', orientation: 'portrait' },
  ],
  [
    { src: img('san-francisco-twin-peaks-city-view-2025-12'), caption: 'Twin Peaks', alt: 'San Francisco spread out below Twin Peaks under a cloudy sky', orientation: 'portrait' },
    { src: img('grand-canyon-ooh-aah-point-friends-2026-03'), caption: 'Ooh Aah Point', alt: 'Friends cheering on a red rock point in the Grand Canyon', orientation: 'landscape' },
    { src: img('yosemite-upper-falls-trail-silhouette-2025-12'), caption: 'Upper Falls', alt: 'A hiker on the Upper Yosemite Falls trail', orientation: 'portrait' },
    { src: img('rain3'), caption: 'Mount Rainier', alt: 'Snowfields and ridges at Mount Rainier under a streaked sky', orientation: 'landscape' },
    { src: img('olympic'), caption: 'Olympic', alt: 'Friends above Lake Crescent in Olympic National Park', orientation: 'portrait' },
    { src: img('grand-canyon-hopi-point-bench-silhouettes-2026-03'), caption: 'Hopi Point bench', alt: 'Silhouettes on a bench above the Grand Canyon', orientation: 'portrait' },
    { src: img('oregon-coast-cape-perpetua-basalt-ledge-2026-04'), caption: 'Cape Perpetua', alt: 'Justin sitting on the edge of a dark basalt ledge above churning water, with a green forested headland behind', orientation: 'landscape' },
    { src: img('redwoods-stout-grove-hollow-trunk-2026-04'), caption: 'Inside a redwood', alt: 'Justin crouching with two thumbs up inside the hollow, burnt-red base of a giant redwood', orientation: 'portrait' },
    { src: img('sonoran-desert-saguaro-friends'), caption: 'Saguaro trail', alt: 'Two friends flexing beside a tall saguaro cactus on a desert trail, with yellow wildflowers and a mountain range across the valley', orientation: 'portrait' },
    { src: img('olympic-sol-duc-falls-2026-04'), caption: 'Sol Duc Falls', alt: 'Sunbeams through tall conifers above a waterfall dropping into a mossy, snow-dusted gorge', orientation: 'portrait' },
    { src: img('washington-dc-reflecting-pool-monument-2026-04'), caption: 'Reflecting Pool', alt: 'The Washington Monument mirrored in the Reflecting Pool under a blue sky, with a duck in the foreground', orientation: 'portrait' },
  ],
];
