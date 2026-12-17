const metrics = [
  ["total", "Total incidents", "metric-card--total"],
  ["open", "Open", "metric-card--open"],
  ["investigating", "Investigating", "metric-card--investigating"],
  ["mitigating", "Mitigating", "metric-card--mitigating"],
  ["resolved", "Resolved", "metric-card--resolved"],
];

export default function MetricsSummary({ stats, loading, error }) {
  const values = [
    ...metrics.map(([key, label, style]) => ({
      key,
      label,
      style,
      value: key === "total" ? stats?.total : stats?.byStatus?.[key],
    })),
    {
      key: "critical",
      label: "P1 Critical",
      style: "metric-card--critical",
      value: stats?.bySeverity?.P1,
    },
  ];

  return (
    <section aria-label="Incident metrics" className="metrics-grid">
      {values.map((metric) => (
        <article className={`metric-card ${metric.style}`} key={metric.key}>
          <span className="metric-label">{metric.label}</span>
          <strong aria-live="polite">
            {error ? "—" : loading ? "…" : (metric.value ?? 0)}
          </strong>
        </article>
      ))}
    </section>
  );
}
