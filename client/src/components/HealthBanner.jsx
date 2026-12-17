export default function HealthBanner({ error, loading, onRetry }) {
  if (loading && !error) {
    return (
      <div className="health-banner health-banner--checking" role="status">
        Checking incident API…
      </div>
    );
  }

  if (!error) {
    return (
      <div className="health-banner health-banner--ok" role="status">
        <span className="health-dot" />
        Incident API connected
      </div>
    );
  }

  return (
    <div className="health-banner health-banner--error" role="alert">
      <div>
        <strong>Incident service unavailable</strong>
        <span>{error.message}</span>
      </div>
      <button className="button button--light" onClick={onRetry} type="button">
        Retry connection
      </button>
    </div>
  );
}
