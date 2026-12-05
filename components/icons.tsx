/** Small stroke icons. All decorative: the control they sit in carries the name. */
const base = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  'aria-hidden': true,
};

export const ArrowRight = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} {...base}><path d="M3 8h10M9 4l4 4-4 4" /></svg>
);

export const ArrowLeft = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} {...base}><path d="M13 8H3M7 4 3 8l4 4" /></svg>
);

export const ArrowDown = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} {...base}><path d="M8 2v12M3 9l5 5 5-5" /></svg>
);

/** Up-and-out arrow for links that open a new tab. */
export const ArrowOut = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} {...base}><path d="M5 11 11 5M6 5h5v5" /></svg>
);

export const NewTab = () => <span className="visually-hidden"> (opens in new tab)</span>;
