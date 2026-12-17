import { useEffect, useState } from "react";
import { ApiError } from "../api/client.js";

function dateTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function TicketDetail({
  ticket,
  updateTicket,
  onTicketUpdated,
  onDelete,
  onReload,
}) {
  const [status, setStatus] = useState(ticket.status);
  const [severity, setSeverity] = useState(ticket.severity);
  const [assignee, setAssignee] = useState(ticket.assignee || "");
  const [resolutionNote, setResolutionNote] = useState(ticket.resolutionNote || "");
  const [actor, setActor] = useState("ops");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [conflict, setConflict] = useState(false);

  useEffect(() => {
    setStatus(ticket.status);
    setSeverity(ticket.severity);
    setAssignee(ticket.assignee || "");
    setResolutionNote(ticket.resolutionNote || "");
    setError(null);
    setConflict(false);
  }, [ticket]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setConflict(false);
    try {
      const updated = await updateTicket(ticket._id, {
        version: ticket.version,
        status,
        severity,
        assignee,
        resolutionNote,
        actor: actor.trim() || "ops",
      });
      onTicketUpdated(updated);
    } catch (requestError) {
      if (requestError instanceof ApiError) {
        setError(requestError);
        setConflict(requestError.code === "VERSION_CONFLICT");
      } else {
        throw requestError;
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${ticket.title}"? This cannot be undone.`)) return;
    setDeleting(true);
    setError(null);
    try {
      await onDelete(ticket._id);
    } catch (requestError) {
      if (requestError instanceof ApiError) setError(requestError);
      else throw requestError;
    } finally {
      setDeleting(false);
    }
  }

  const timeline = [...(ticket.timeline || [])].sort(
    (first, second) => new Date(first.at) - new Date(second.at),
  );

  return (
    <section aria-label="Incident detail" className="panel detail-panel">
      <div className="panel-heading detail-heading">
        <div>
          <p className="eyebrow">Incident detail</p>
          <h2>{ticket.title}</h2>
        </div>
        <span className={`severity-badge severity-badge--${ticket.severity.toLowerCase()}`}>
          {ticket.severity}
        </span>
      </div>

      <p className="detail-description">{ticket.description}</p>
      <dl className="metadata-grid">
        <div><dt>Service</dt><dd>{ticket.service}</dd></div>
        <div><dt>Team</dt><dd>{ticket.team}</dd></div>
        <div><dt>Created by</dt><dd>{ticket.createdBy}</dd></div>
        <div><dt>Version</dt><dd>{ticket.version}</dd></div>
        <div><dt>Created</dt><dd>{dateTime(ticket.createdAt)}</dd></div>
        <div><dt>Last updated</dt><dd>{dateTime(ticket.updatedAt)}</dd></div>
        <div className="metadata-wide"><dt>Resolution note</dt><dd>{ticket.resolutionNote || "No resolution note"}</dd></div>
      </dl>

      <form className="form-grid detail-form" onSubmit={save}>
        <label className="form-field">
          <span>Status</span>
          <select onChange={(event) => setStatus(event.target.value)} value={status}>
            {["open", "investigating", "mitigating", "resolved"].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="form-field">
          <span>Severity</span>
          <select onChange={(event) => setSeverity(event.target.value)} value={severity}>
            {["P1", "P2", "P3", "P4"].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="form-field">
          <span>Assignee</span>
          <input maxLength={120} onChange={(event) => setAssignee(event.target.value)} value={assignee} />
        </label>
        <label className="form-field">
          <span>Updated by</span>
          <input maxLength={120} onChange={(event) => setActor(event.target.value)} value={actor} />
        </label>
        <label className="form-field form-field--wide">
          <span>Resolution note</span>
          <textarea
            maxLength={5000}
            onChange={(event) => setResolutionNote(event.target.value)}
            rows={2}
            value={resolutionNote}
          />
        </label>
        {error && (
          <div className="form-error form-field--wide" role="alert">
            <strong>{conflict ? "This incident changed elsewhere." : "Could not update incident."}</strong>
            <span>{error.message}</span>
            {conflict && (
              <button className="button button--light" onClick={onReload} type="button">
                Reload latest ticket
              </button>
            )}
          </div>
        )}
        <div className="form-actions form-field--wide detail-actions">
          <button className="button button--primary" disabled={saving} type="submit">
            {saving ? "Saving…" : "Save changes"}
          </button>
          <button className="button button--danger" disabled={deleting} onClick={remove} type="button">
            {deleting ? "Deleting…" : "Delete incident"}
          </button>
        </div>
      </form>

      <section aria-label="Activity timeline" className="timeline-section">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Audit log</p>
            <h3>Activity timeline</h3>
          </div>
        </div>
        {timeline.length === 0 ? (
          <p className="muted">No activity recorded.</p>
        ) : (
          <ol className="timeline">
            {timeline.map((entry, index) => (
              <li className="timeline-entry" key={`${entry.at}-${index}`}>
                <span className="timeline-marker" aria-hidden="true" />
                <div>
                  <strong>{entry.action === "created" ? "Incident created" : "Incident updated"}</strong>
                  <p>
                    {entry.actor} · {dateTime(entry.at)}
                  </p>
                  {entry.changes && (
                    <ul>
                      {Object.entries(entry.changes).map(([field, value]) => (
                        <li key={field}>{field}: {String(value)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
