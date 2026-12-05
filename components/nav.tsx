import { profile } from '@/data/profile';
import { NewTab } from './icons';

const sections = [
  ['#story', 'Story'],
  ['#experience', 'Experience'],
  ['#projects', 'Projects'],
  ['#field-notes', 'Field notes'],
  ['#guestbook', 'Guestbook'],
];

export function Nav() {
  return (
    <header className="nav">
      <nav className="wrap nav-inner" aria-label="Primary">
        <a className="brand" href="#top" aria-label={`${profile.name}, back to top`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M2 20 9 8l4 6 3-4 6 10Z" /></svg>
          {profile.name}
        </a>
        <ul className="nav-links">
          {sections.map(([href, label]) => (
            <li key={href}><a className="pill" href={href}>{label}</a></li>
          ))}
        </ul>
        <div className="nav-ext">
          <a className="pill" href={profile.github} target="_blank" rel="noopener noreferrer">GitHub<NewTab /></a>
          <a className="pill" href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<NewTab /></a>
        </div>
      </nav>
    </header>
  );
}
