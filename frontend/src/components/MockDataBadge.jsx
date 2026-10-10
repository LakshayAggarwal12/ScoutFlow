export default function MockDataBadge() {
  return (
    <span
      className="badge badge-warning"
      title="This dataset was produced from seeded demo listings, not a live source, because no real source was reachable/configured."
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
      Demo data
    </span>
  );
}
