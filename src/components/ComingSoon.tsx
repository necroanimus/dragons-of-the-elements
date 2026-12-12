export function ComingSoon({
  kicker,
  title,
  lede,
  points,
}: {
  kicker: string;
  title: string;
  lede: string;
  points: string[];
}) {
  return (
    <article className="panel soon-panel">
      <p className="eyebrow">{kicker}</p>
      <h1>{title}</h1>
      <p className="soon-pill">Coming soon</p>
      <p className="lede">{lede}</p>
      <ul className="soon-list">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </article>
  );
}
