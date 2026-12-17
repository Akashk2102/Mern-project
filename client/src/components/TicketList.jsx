function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function TicketList({
  result,
  loading,
  error,
  page,
  onPageChange,
  onSelect,
  onRetry,
  selectedId,
}) {
  const tickets = result?.data ?? [];
  const pagination = result?.pagination ?? { total: 0, totalPages: 0 };

  return (
    <section aria-label="Incident list" className="panel ticket-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Live queue</p>
          <h2>Incidents</h2>
        </div>
        <span className="result-count">{pagination.total} results</span>
      </div>

      {loading ? (
        <p className="state-message" role="status">Loading incidents…</p>
      ) : error ? (
        <div className="state-message state-message--error" role="alert">
          <p>{error.message}</p>
          <button className="button button--quiet" onClick={onRetry} type="button">
            Retry loading incidents
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon" aria-hidden="true">✓</span>
          <h3>No incidents found</h3>
          <p>Try changing your filters or create a new incident.</p>
        </div>
      ) : (
        <div className="ticket-table-wrap">
          <table className="ticket-table">
            <thead>
              <tr>
                <th scope="col">Incident</th>
                <th scope="col">Service / team</th>
                <th scope="col">Status</th>
                <th scope="col">Assignee</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr
                  aria-selected={ticket._id === selectedId}
                  className={ticket._id === selectedId ? "ticket-row ticket-row--selected" : "ticket-row"}
                  key={ticket._id}
                >
                  <td>
                    <button className="ticket-link" onClick={() => onSelect(ticket._id)} type="button">
                      <span className={`severity-badge severity-badge--${ticket.severity.toLowerCase()}`}>
                        {ticket.severity}
                      </span>
                      <span>
                        <strong>{ticket.title}</strong>
                        <small>{ticket.description}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    <strong>{ticket.service}</strong>
                    <small>{ticket.team}</small>
                  </td>
                  <td>
                    <span className={`status-badge status-badge--${ticket.status}`}>
                      {ticket.status}
                    </span>
                  </td>
                  <td>{ticket.assignee || <span className="muted">Unassigned</span>}</td>
                  <td>{formatDate(ticket.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span>Page {page} of {Math.max(pagination.totalPages, 1)}</span>
        <div>
          <button
            className="button button--quiet"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
            type="button"
          >
            Previous
          </button>
          <button
            className="button button--quiet"
            disabled={page >= pagination.totalPages || loading}
            onClick={() => onPageChange(page + 1)}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
