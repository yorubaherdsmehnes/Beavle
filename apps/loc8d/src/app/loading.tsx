export default function Loading() {
  return (
    <div className="shell">
      <div className="wrap results">{[220, 260].map((h) => <div key={h} className="skel" style={{ height: h }} />)}</div>
    </div>
  );
}
