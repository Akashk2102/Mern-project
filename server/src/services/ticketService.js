import Ticket, { TICKET_SEVERITIES, TICKET_STATUSES } from "../models/Ticket.js";
import { AppError } from "../middleware/errorHandler.js";

export async function createTicket(data) {
  const ticket = await Ticket.create({
    ...data,
    timeline: [{ action: "created", actor: data.createdBy, at: new Date() }],
  });
  return ticket;
}

export async function listTickets(query) {
  const { page, limit, status, severity, service, assignee, search } = query;
  const filter = {};

  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = service;
  if (assignee) filter.assignee = assignee;
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = new RegExp(escapedSearch, "i");
    filter.$or = [
      { title: expression },
      { description: expression },
      { service: expression },
      { team: expression },
    ];
  }

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  return {
    data: tickets,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getTicket(id) {
  const ticket = await Ticket.findById(id).lean();
  if (!ticket) {
    throw new AppError(404, "NOT_FOUND", "Ticket not found");
  }
  return ticket;
}

export async function getTicketStats() {
  const [result] = await Ticket.aggregate([
    {
      $facet: {
        byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        bySeverity: [{ $group: { _id: "$severity", count: { $sum: 1 } } }],
        total: [{ $count: "count" }],
      },
    },
  ]);

  const counts = (rows, keys) =>
    Object.fromEntries([
      ...keys.map((key) => [
        key,
        rows.find((row) => row._id === key)?.count ?? 0,
      ]),
    ]);

  return {
    total: result.total[0]?.count ?? 0,
    byStatus: counts(result.byStatus, TICKET_STATUSES),
    bySeverity: counts(result.bySeverity, TICKET_SEVERITIES),
  };
}

export async function updateTicket(id, data) {
  const { version, actor, ...changes } = data;
  const updated = await Ticket.findOneAndUpdate(
    { _id: id, version },
    {
      $set: changes,
      $inc: { version: 1 },
      $push: {
        timeline: {
          action: "updated",
          actor,
          at: new Date(),
          changes,
        },
      },
    },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (updated) {
    return updated;
  }

  const exists = await Ticket.exists({ _id: id });
  if (!exists) {
    throw new AppError(404, "NOT_FOUND", "Ticket not found");
  }
  throw new AppError(409, "VERSION_CONFLICT", "The ticket version is stale");
}

export async function deleteTicket(id) {
  const deleted = await Ticket.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError(404, "NOT_FOUND", "Ticket not found");
  }
}
