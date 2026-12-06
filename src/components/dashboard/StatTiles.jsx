export default function StatTiles({ stats }) {
  const tiles = [
    { label: "Connected inboxes", value: stats.connected },
    { label: "Open invite links", value: stats.active },
    { label: "Connected this week", value: stats.recent },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {tiles.map((t) => (
        <div key={t.label} className="status-card px-4 py-3">
          <p className="label-mono">{t.label}</p>
          <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.02em] text-foreground">{t.value}</p>
        </div>
      ))}
    </div>
  );
}
