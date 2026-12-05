import Image from 'next/image';
import { profile } from '@/data/profile';
import { NewTab } from './icons';
import { SectionHead } from './section-head';

export function Story() {
  return (
    <section className="block" id="story" aria-labelledby="story-title">
      <div className="wrap">
        <SectionHead id="story-title" waypoint="Waypoint 01" title="My story" />
        <div className="story">
          <div className="story-side reveal">
            <div className="portrait">
              <Image src={profile.portrait.src} alt={profile.portrait.alt} width={1536} height={2048} sizes="340px" style={{ objectPosition: '50% 16%' }} />
            </div>
            <dl className="caption">
              {profile.facts.map((f) => (
                <div key={f.label} className={f.live ? 'open' : undefined}>
                  <dt>{f.label}{f.live && <> <span className="live" aria-hidden="true" /></>}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="story-body reveal" style={{ '--i': 1 } as React.CSSProperties}>
            <p>Hi everyone, I’m Justin, a Year 4 Business Analytics student at NUS. I’m currently exploring different career paths, with a strong interest in areas like Software Engineering, AI Engineering, and Cloud Architecture.</p>
            <p>I enjoy building projects for fun as a way to gain hands-on experience with technologies that interest me and to continuously learn new things.</p>
            <p>Outside of tech, I enjoy hiking and working out — one of my life goals is to visit every National Park in the US before I die!</p>
            <p>I’m always open to connecting with like-minded people. If you’re interested in tech, building projects, or just want to chat, feel free to drop me a message on <a href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<NewTab /></a>!</p>
          </div>
        </div>
      </div>
    </section>
  );
}
