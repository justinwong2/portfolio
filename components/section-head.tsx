/** Section heading with its trail waypoint label and elevation-profile mark (the #profile symbol lives in app/page.tsx). */
export function SectionHead({ id, waypoint, title }: { id: string; waypoint: string; title: string }) {
  return (
    <div className="sec-head reveal">
      <p className="waypoint"><svg aria-hidden="true"><use href="#profile" /></svg>{waypoint}</p>
      <h2 id={id}>{title}</h2>
    </div>
  );
}
