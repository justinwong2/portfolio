import { profile } from '@/data/profile';
import { NewTab } from './icons';

export function Footer() {
  return (
    <footer className="foot">
      <div className="wrap">
        <div className="foot-inner">
          <div>
            <h2>Say hello</h2>
            <p>Tech, projects, or trail recommendations. All welcome.</p>
          </div>
          <ul>
            <li><a className="btn btn-ghost mail" href={`mailto:${profile.email}`}>{profile.email}</a></li>
            <li><a className="btn btn-ghost" href={profile.github} target="_blank" rel="noopener noreferrer">GitHub<NewTab /></a></li>
            <li><a className="btn btn-ghost" href={profile.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<NewTab /></a></li>
          </ul>
        </div>
        <small>© {new Date().getFullYear()} {profile.name} · Singapore</small>
      </div>
    </footer>
  );
}
