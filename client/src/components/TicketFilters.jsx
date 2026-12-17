const statuses = ["open", "investigating", "mitigating", "resolved"];
const severities = ["P1", "P2", "P3", "P4"];

export default function TicketFilters({ filters, onChange, onReset }) {
  return (
    <section aria-label="Filter incidents" className="filters-panel">
      <label className="search-field">
        <span>Search incidents</span>
        <input
          aria-label="Search incidents"
          maxLength={200}
          onChange={(event) => onChange("search", event.target.value)}
          placeholder="Search title, service, team…"
          type="search"
          value={filters.search}
        />
      </label>
      <label>
        <span>Status</span>
        <select
          aria-label="Filter by status"
          onChange={(event) => onChange("status", event.target.value)}
          value={filters.status}
        >
          <option value="">All statuses</option>
          {statuses.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Severity</span>
        <select
          aria-label="Filter by severity"
          onChange={(event) => onChange("severity", event.target.value)}
          value={filters.severity}
        >
          <option value="">All severities</option>
          {severities.map((severity) => (
            <option key={severity} value={severity}>
              {severity}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>Service</span>
        <input
          aria-label="Filter by service"
          maxLength={120}
          onChange={(event) => onChange("service", event.target.value)}
          placeholder="Any service"
          value={filters.service}
        />
      </label>
      <label>
        <span>Assignee</span>
        <input
          aria-label="Filter by assignee"
          maxLength={120}
          onChange={(event) => onChange("assignee", event.target.value)}
          placeholder="Anyone"
          value={filters.assignee}
        />
      </label>
      <button className="button button--quiet reset-button" onClick={onReset} type="button">
        Reset filters
      </button>
    </section>
  );
}
