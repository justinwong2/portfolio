export interface Photo {
  src: string;
  alt: string;
  caption: string;
  orientation: 'portrait' | 'landscape';
}

const img = (file: string) => `/images/${file}.jpg`;

/** Rotating hero backgrounds. The framing for each lives in globals.css (.s1–.s3). */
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
    title: 'Lake to ocean in two days',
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
  ],
  [
    { src: img('san-francisco-twin-peaks-city-view-2025-12'), caption: 'Twin Peaks', alt: 'San Francisco spread out below Twin Peaks under a cloudy sky', orientation: 'portrait' },
    { src: img('grand-canyon-ooh-aah-point-friends-2026-03'), caption: 'Ooh Aah Point', alt: 'Friends cheering on a red rock point in the Grand Canyon', orientation: 'landscape' },
    { src: img('yosemite-upper-falls-trail-silhouette-2025-12'), caption: 'Upper Falls', alt: 'A hiker on the Upper Yosemite Falls trail', orientation: 'portrait' },
    { src: img('rain3'), caption: 'Mount Rainier', alt: 'Snowfields and ridges at Mount Rainier under a streaked sky', orientation: 'landscape' },
    { src: img('olympic'), caption: 'Olympic', alt: 'Friends above Lake Crescent in Olympic National Park', orientation: 'portrait' },
    { src: img('grand-canyon-hopi-point-bench-silhouettes-2026-03'), caption: 'Hopi Point bench', alt: 'Silhouettes on a bench above the Grand Canyon', orientation: 'portrait' },
  ],
];
