import { DetailProvider } from '@/components/detail-dialog';
import { Experience } from '@/components/experience';
import { FieldNotes } from '@/components/field-notes';
import { Footer } from '@/components/footer';
import { Guestbook } from '@/components/guestbook/guestbook';
import { Hero } from '@/components/hero';
import { Nav } from '@/components/nav';
import { Projects } from '@/components/projects';
import { RevealObserver } from '@/components/reveal';
import { Story } from '@/components/story';
import { Terrain } from '@/components/terrain/terrain';
import { getStones } from '@/lib/stones';

// Cached; posting a note revalidates it (app/api/messages/route.ts).
export const revalidate = 3600;

export default async function Home() {
  const stones = await getStones();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <Terrain />
      {/* reusable elevation profile for section waypoints */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <symbol id="profile" viewBox="0 0 96 22"><path pathLength="1" d="M1 20 10 15 17 17 27 8 34 12 43 3 52 11 60 9 70 16 79 13 95 20" /></symbol>
      </svg>
      <Nav />
      <DetailProvider>
        <main id="main">
          <Hero />
          <Story />
          <Experience />
          <Projects />
          <FieldNotes />
          <Guestbook stones={stones} />
        </main>
      </DetailProvider>
      <Footer />
      <RevealObserver />
    </>
  );
}
