import * as ticketService from "../services/ticketService.js";

export async function createTicket(req, res) {
  const ticket = await ticketService.createTicket(req.validated.body);
  res.status(201).json({ data: ticket });
}

export async function listTickets(req, res) {
  const result = await ticketService.listTickets(req.validated.query);
  res.json(result);
}

export async function getTicket(req, res) {
  const ticket = await ticketService.getTicket(req.validated.params.id);
  res.json({ data: ticket });
}

export async function getTicketStats(_req, res) {
  const stats = await ticketService.getTicketStats();
  res.json({ data: stats });
}

export async function updateTicket(req, res) {
  const ticket = await ticketService.updateTicket(
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: ticket });
}

export async function deleteTicket(req, res) {
  await ticketService.deleteTicket(req.validated.params.id);
  res.status(204).end();
}
