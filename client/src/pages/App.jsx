import { useCallback, useEffect, useState } from "react";
import { ApiError, checkHealth } from "../api/client.js";
import { ticketsApi } from "../api/tickets.js";
import CreateIncidentForm from "../components/CreateIncidentForm.jsx";
import HealthBanner from "../components/HealthBanner.jsx";
import MetricsSummary from "../components/MetricsSummary.jsx";
import TicketDetail from "../components/TicketDetail.jsx";
import TicketFilters from "../components/TicketFilters.jsx";
import TicketList from "../components/TicketList.jsx";

const emptyFilters = {
  status: "",
  severity: "",
  service: "",
  assignee: "",
  search: "",
};

export default function App() {
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState(null);
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [listResult, setListResult] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [detailReloadCount, setDetailReloadCount] = useState(0);
  const [refreshCount, setRefreshCount] = useState(0);

  const refreshHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      await checkHealth();
      setHealthError(null);
    } catch (error) {
      setHealthError(
        error instanceof ApiError
          ? error
          : new ApiError({ code: "NETWORK_ERROR", message: "Backend unavailable" }),
      );
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    let active = true;
    setStatsLoading(true);
    setStatsError(null);
    ticketsApi
      .stats()
      .then(({ data }) => {
        if (active) setStats(data);
      })
      .catch((error) => {
        if (active) setStatsError(error);
      })
      .finally(() => {
        if (active) setStatsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshCount]);

  useEffect(() => {
    let active = true;
    setListLoading(true);
    setListError(null);
    ticketsApi
      .list({ ...filters, page, limit: 10 })
      .then((result) => {
        if (active) setListResult(result);
      })
      .catch((error) => {
        if (active) setListError(error);
      })
      .finally(() => {
        if (active) setListLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters, page, refreshCount]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedTicket(null);
      setDetailError(null);
      return undefined;
    }

    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    ticketsApi
      .get(selectedId)
      .then(({ data }) => {
        if (active) setSelectedTicket(data);
      })
      .catch((error) => {
        if (active) setDetailError(error);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId, detailReloadCount]);

  function changeFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  function resetFilters() {
    setFilters(emptyFilters);
    setPage(1);
  }

  function refreshData() {
    setRefreshCount((count) => count + 1);
    void refreshHealth();
  }

  async function updateTicket(id, changes) {
    const { data } = await ticketsApi.update(id, changes);
    return data;
  }

  async function deleteTicket(id) {
    await ticketsApi.remove(id);
    setSelectedId(null);
    setSelectedTicket(null);
    refreshData();
  }

  function handleCreated(ticket) {
    setSelectedId(ticket._id);
    setSelectedTicket(ticket);
    refreshData();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a aria-label="Incident Command Center home" className="brand" href="/">
          <span aria-hidden="true" className="brand-mark">IC</span>
          <span>
            <strong>Incident Command</strong>
            <small>Operations center</small>
          </span>
        </a>
        <div className="topbar-meta">
          <span className="environment-tag">LIVE OPS</span>
          <span className="topbar-date">
            {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date())}
          </span>
        </div>
      </header>

      <main>
        <section className="page-intro">
          <div>
            <p className="eyebrow">DevOps response workspace</p>
            <h1>Incident command center</h1>
            <p className="muted">Triage, coordinate, and resolve service disruptions.</p>
          </div>
          <button className="button button--quiet refresh-button" onClick={refreshData} type="button">
            ↻ <span>Refresh data</span>
          </button>
        </section>

        <HealthBanner
          error={healthError}
          loading={healthLoading}
          onRetry={() => void refreshHealth()}
        />
        {statsError && !healthError && (
          <div className="inline-alert" role="alert">
            Metrics could not be loaded: {statsError.message}
          </div>
        )}
        <MetricsSummary error={statsError} loading={statsLoading} stats={stats} />

        <div className="workspace-grid">
          <div className="workspace-primary">
            <CreateIncidentForm onCreated={handleCreated} />
            <TicketFilters filters={filters} onChange={changeFilter} onReset={resetFilters} />
            <TicketList
              error={listError}
              loading={listLoading}
              onPageChange={setPage}
              onRetry={refreshData}
              onSelect={setSelectedId}
              page={page}
              result={listResult}
              selectedId={selectedId}
            />
          </div>

          <aside className="workspace-aside">
            {selectedId ? (
              detailLoading ? (
                <section className="panel state-message" role="status">Loading incident details…</section>
              ) : detailError ? (
                <section className="panel state-message state-message--error" role="alert">
                  <p>{detailError.message}</p>
                  <button
                    className="button button--quiet"
                    onClick={() => setDetailReloadCount((count) => count + 1)}
                    type="button"
                  >
                    Retry
                  </button>
                </section>
              ) : selectedTicket ? (
                <TicketDetail
                  key={selectedTicket._id}
                  onDelete={deleteTicket}
                  onReload={() => setDetailReloadCount((count) => count + 1)}
                  onTicketUpdated={(ticket) => {
                    setSelectedTicket(ticket);
                    refreshData();
                  }}
                  ticket={selectedTicket}
                  updateTicket={updateTicket}
                />
              ) : null
            ) : (
              <section className="panel detail-placeholder">
                <span aria-hidden="true" className="placeholder-icon">↗</span>
                <p className="eyebrow">Incident workspace</p>
                <h2>Select an incident</h2>
                <p className="muted">Choose an item from the queue to review details, coordinate response, and follow its activity.</p>
              </section>
            )}
          </aside>
        </div>
      </main>
      <footer className="footer">
        <span>Incident Command Center</span>
        <span>Operational visibility · Response coordination</span>
      </footer>
    </div>
  );
}
