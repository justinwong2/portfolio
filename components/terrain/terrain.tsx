import { contoursSvg } from './contours';
import { Trail } from './trail';

/** Background layers below the hero: shaded relief, contour lines and the trail. Decorative. */
export function Terrain() {
  return (
    <div className="terrain" id="terrain" aria-hidden="true">
      <div className="relief" />
      <div className="contours" dangerouslySetInnerHTML={{ __html: contoursSvg }} />
      <div className="terrain-fade" />
      <div className="trailwrap" id="trailwrap" />
      <Trail />
    </div>
  );
}
