export interface YearMonth {
  y: number;
  m: number; // 1–12
}

export interface Experience {
  id: string;
  company: string;
  /** Short form for the timeline label on narrow screens. */
  abbr?: string;
  role: string;
  start: YearMonth;
  /** Last month worked (inclusive). */
  end: YearMonth;
  /** Shown under the name on the timeline, e.g. "6 months". */
  duration: string;
  location: string;
  summary: string;
  tags: string[];
  highlights: string[];
  /** Shown in place of highlights when there are none yet. */
  note?: string;
  /** Long form for the dialog. Blank lines split paragraphs; lines starting with "- " become a list. */
  writeup: string;
  url: string;
  logo: string;
  /** Wordmark logos need more of the tile's width. */
  logoWide?: boolean;
}

/** Oldest first: the timeline runs left to right. */
export const experiences: Experience[] = [
  {
    id: 'precix',
    company: 'PreciX',
    role: 'Data Science and Operations Intern',
    start: { y: 2025, m: 5 },
    end: { y: 2025, m: 11 },
    duration: '6 months',
    location: 'Singapore',
    summary: 'Medtech startup focused on orthopaedics and knee health.',
    tags: ['PyTorch', 'FastAPI', 'PWA', 'n8n'],
    highlights: [
      'Knee health prediction at 0.84 AUC-ROC, with A*STAR (PyTorch, tsai)',
      'End-to-end ML inference platform on Fly.io (React, FastAPI, Docker, Supabase)',
      'PWA for the GATOR2 medical device (Astro, Svelte, ElysiaJS)',
      'n8n automation: report processing from 25 minutes to 5',
    ],
    writeup: `My first internship, at a medtech startup. On paper I was in data science and operations; in practice there was always something new to build, across the whole stack.

- Built knee health prediction pipelines that reached 0.84 AUC-ROC, as part of a collaboration with A*STAR (PyTorch, tsai).
- Deployed an end-to-end ML inference platform on Fly.io (React, FastAPI, Docker, Supabase).
- Built a progressive web app for the GATOR2 medical device (Astro, Svelte, ElysiaJS).
- Automated report workflows with n8n, cutting processing time from 25 minutes to 5.
- Ran the devices on site at corporate health events.

What stuck with me: a team where no question was too basic to ask is where I learnt the fastest.`,
    url: 'https://www.precix.io/',
    logo: '/images/logos/precix.png',
  },
  {
    id: 'ntfgh',
    company: 'Ng Teng Fong General Hospital',
    abbr: 'NTFGH',
    role: 'AI Engineering Intern',
    start: { y: 2026, m: 5 },
    end: { y: 2026, m: 11 },
    duration: '6 months',
    location: 'Singapore',
    summary: 'Built IntelliRounds, an agentic platform that summarises overnight patient changes before morning rounds.',
    tags: ['Python', 'AWS Bedrock', 'Strands Agents', 'React'],
    highlights: [
      'Clinical lenses: pre-rounding, surgical and nursing handover views, each with its own prompt and layout',
      'Drug subsidy audit agent checking 10,000+ prescription orders, with every quote verified against source',
      'Virtual clinic triage: rules first, then an LLM decision, scored against a golden dataset',
    ],
    writeup: `Every morning, clinicians come in 30 to 60 minutes before their shift to read what changed overnight for each patient and decide who to see first. IntelliRounds, the agentic platform I worked on, pulls patient data from different sources, summarises it and puts it on one dashboard.

What I built:
- One timeline of overnight events per patient, in place of three separate summary fields.
- Clinical lenses: pre-rounding, surgical and nursing handover views, each with its own prompt, output and layout, plus Ask AI across a whole patient list.
- An adoption dashboard for admins: who starts, who comes back, who drops off.
- Access control and field-level encryption for stored agent traces.
- A drug subsidy audit agent that checks past prescriptions, 10,000+ orders per upload. Plain code makes the final verdict, and every quote is checked word for word against the source.
- A virtual clinic triage pipeline: fixed rules first, then an LLM decides who can be seen virtually, measured against a golden dataset.
- Explored moving the agents to AWS AgentCore Runtime.

Stack: Python, FastAPI, Strands Agents on AWS Bedrock, DynamoDB, React.

My biggest takeaway: learn your users’ workflow before you build. I went down to the wards to watch clinicians and nurses use the app, and that shaped what I built more than any spec. AI makes shipping fast, which also makes it easy to build the wrong thing.`,
    url: 'http://ntfgh.com.sg/',
    logo: '/images/logos/ntfgh.png',
  },
  {
    id: 'visa',
    company: 'Visa',
    role: 'Innovations Immersion Program',
    start: { y: 2027, m: 1 },
    end: { y: 2027, m: 5 },
    duration: 'Incoming',
    location: 'Incoming',
    summary: 'Exploring and developing agentic solutions in the payments space.',
    tags: ['Agents', 'Payments'],
    highlights: [],
    note: 'Starts in January 2027.',
    writeup: `Incoming, January to May 2027.

Exploring and developing agentic solutions in the payments space.`,
    url: 'https://www.visa.com/',
    logo: '/images/logos/visa.svg',
    logoWide: true,
  },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const monthName = (m: number) => MONTHS[(((m - 1) % 12) + 12) % 12];
export const formatYearMonth = ({ y, m }: YearMonth) => `${monthName(m)} ${y}`;
export const formatPeriod = (e: Experience) => `${formatYearMonth(e.start)} – ${formatYearMonth(e.end)}`;
