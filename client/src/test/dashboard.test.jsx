import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../pages/App.jsx";
import CreateIncidentForm from "../components/CreateIncidentForm.jsx";
import TicketDetail from "../components/TicketDetail.jsx";
import { ApiError, checkHealth } from "../api/client.js";
import { ticketsApi } from "../api/tickets.js";

vi.mock("../api/client.js", () => ({
  ApiError: class ApiError extends Error {
    constructor({ code, message, details, status }) {
      super(message);
      this.code = code;
      this.details = details ?? null;
      this.status = status;
    }
  },
  checkHealth: vi.fn(),
}));

vi.mock("../api/tickets.js", () => ({
  ticketsApi: {
    list: vi.fn(),
    stats: vi.fn(),
    get: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));

const ticket = {
  _id: "65f0c1a882a204d1578f1234",
  title: "Checkout latency",
  description: "Elevated latency for checkout requests.",
  service: "checkout",
  team: "payments",
  status: "investigating",
  severity: "P1",
  assignee: "sam",
  createdBy: "on-call",
  resolutionNote: "",
  version: 2,
  createdAt: "2026-12-17T10:00:00.000Z",
  updatedAt: "2026-12-17T10:30:00.000Z",
  timeline: [
    { action: "updated", actor: "incident-commander", at: "2026-12-17T10:30:00.000Z", changes: { status: "investigating" } },
    { action: "created", actor: "on-call", at: "2026-12-17T10:00:00.000Z" },
  ],
};

function listResponse(data = [ticket]) {
  return {
    data,
    pagination: { page: 1, limit: 10, total: data.length, totalPages: data.length ? 1 : 0 },
  };
}

function statsResponse() {
  return {
    data: {
      total: 4,
      byStatus: { open: 1, investigating: 1, mitigating: 1, resolved: 1 },
      bySeverity: { P1: 2, P2: 1, P3: 1, P4: 0 },
    },
  };
}

beforeEach(() => {
  checkHealth.mockResolvedValue({ status: "ok", db: "connected" });
  ticketsApi.stats.mockResolvedValue(statsResponse());
  ticketsApi.list.mockResolvedValue(listResponse());
  ticketsApi.get.mockResolvedValue({ data: ticket });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("incident dashboard", () => {
  it("renders metrics and the ticket queue", async () => {
    render(<App />);

    expect(await screen.findByText("Checkout latency")).toBeInTheDocument();
    expect(screen.getByText("Incident API connected")).toBeInTheDocument();
    const metrics = screen.getByRole("region", { name: "Incident metrics" });
    expect(within(metrics).getByText("Total incidents")).toBeInTheDocument();
    expect(within(metrics).getByText("P1 Critical")).toBeInTheDocument();
    expect(within(metrics).getByText("4")).toBeInTheDocument();
    expect(screen.getByText("payments")).toBeInTheDocument();
  });

  it("shows the empty state when no incidents match", async () => {
    ticketsApi.list.mockResolvedValue(listResponse([]));
    ticketsApi.stats.mockResolvedValue({
      data: {
        total: 0,
        byStatus: { open: 0, investigating: 0, mitigating: 0, resolved: 0 },
        bySeverity: { P1: 0, P2: 0, P3: 0, P4: 0 },
      },
    });

    render(<App />);
    expect(await screen.findByText("No incidents found")).toBeInTheDocument();
    expect(screen.getByText("0 results")).toBeInTheDocument();
  });

  it("shows a retryable outage banner and a list error", async () => {
    checkHealth.mockRejectedValue(
      new ApiError({ code: "DATABASE_UNAVAILABLE", message: "Database disconnected", status: 503 }),
    );
    ticketsApi.list.mockRejectedValue(
      new ApiError({ code: "DATABASE_UNAVAILABLE", message: "Ticket service unavailable", status: 503 }),
    );

    render(<App />);
    expect(await screen.findByText("Incident service unavailable")).toBeInTheDocument();
    expect(await screen.findByText("Ticket service unavailable")).toBeInTheDocument();

    checkHealth.mockResolvedValue({ status: "ok", db: "connected" });
    await userEvent.click(screen.getByRole("button", { name: "Retry connection" }));
    await waitFor(() => expect(screen.getByText("Incident API connected")).toBeInTheDocument());
  });
});

describe("create incident form", () => {
  it("validates required fields inline and reports a duplicate conflict", async () => {
    const user = userEvent.setup();
    ticketsApi.create.mockRejectedValue(
      new ApiError({
        code: "DUPLICATE_ACTIVE_TICKET",
        message: "An active ticket already exists for this service and title",
        status: 409,
      }),
    );
    render(<CreateIncidentForm onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Create incident" }));
    expect((await screen.findAllByText("This field is required.")).length).toBeGreaterThan(0);
    expect(ticketsApi.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Incident title/), "Checkout latency");
    await user.type(screen.getByLabelText(/Description/), "Slow checkout response");
    await user.type(screen.getByLabelText(/^Service/), "checkout");
    await user.type(screen.getByLabelText(/^Team/), "payments");
    await user.selectOptions(screen.getByLabelText(/^Severity/), "P1");
    await user.type(screen.getByLabelText(/Created by/), "on-call");
    await user.click(screen.getByRole("button", { name: "Create incident" }));

    expect(await screen.findByText("Duplicate active incident")).toBeInTheDocument();
    expect(ticketsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Checkout latency", severity: "P1", createdBy: "on-call" }),
    );
  });
});

describe("ticket detail", () => {
  it("shows metadata and timeline in chronological order", () => {
    render(
      <TicketDetail
        onDelete={vi.fn()}
        onReload={vi.fn()}
        onTicketUpdated={vi.fn()}
        ticket={ticket}
        updateTicket={vi.fn()}
      />,
    );

    expect(screen.getByText("Created by").parentElement).toHaveTextContent("on-call");
    expect(screen.getByText("Version").parentElement).toHaveTextContent("2");
    const timeline = screen.getByRole("region", { name: "Activity timeline" });
    const createdIndex = timeline.textContent.indexOf("Incident created");
    const updatedIndex = timeline.textContent.indexOf("Incident updated");
    expect(createdIndex).toBeGreaterThanOrEqual(0);
    expect(updatedIndex).toBeGreaterThan(createdIndex);
    expect(timeline).toHaveTextContent("on-call");
    expect(timeline).toHaveTextContent("incident-commander");
  });

  it("sends the version and actor and offers reload after a conflict", async () => {
    const user = userEvent.setup();
    const updateTicket = vi.fn().mockRejectedValue(
      new ApiError({
        code: "VERSION_CONFLICT",
        message: "The ticket version is stale",
        status: 409,
      }),
    );
    const onReload = vi.fn();
    render(
      <TicketDetail
        onDelete={vi.fn()}
        onReload={onReload}
        onTicketUpdated={vi.fn()}
        ticket={ticket}
        updateTicket={updateTicket}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("This incident changed elsewhere.")).toBeInTheDocument();
    expect(updateTicket).toHaveBeenCalledWith(
      ticket._id,
      expect.objectContaining({ version: 2, actor: "ops" }),
    );
    await user.click(screen.getByRole("button", { name: "Reload latest ticket" }));
    expect(onReload).toHaveBeenCalledOnce();
  });
});
