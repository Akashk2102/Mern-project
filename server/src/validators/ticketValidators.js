import { z } from "zod";
import {
  TICKET_SEVERITIES,
  TICKET_STATUSES,
} from "../models/Ticket.js";

const requiredText = (max) => z.string().trim().min(1).max(max);

export const createTicketSchema = z
  .object({
    title: requiredText(200),
    description: requiredText(10000),
    service: requiredText(120),
    team: requiredText(120),
    status: z.enum(TICKET_STATUSES).default("open"),
    severity: z.enum(TICKET_SEVERITIES),
    assignee: z.string().trim().max(120).optional().default(""),
    createdBy: requiredText(120),
    resolutionNote: z.string().trim().max(5000).optional().default(""),
  })
  .strict();

const patchFields = {
  title: requiredText(200).optional(),
  description: requiredText(10000).optional(),
  service: requiredText(120).optional(),
  team: requiredText(120).optional(),
  status: z.enum(TICKET_STATUSES).optional(),
  severity: z.enum(TICKET_SEVERITIES).optional(),
  assignee: z.string().trim().max(120).optional(),
  resolutionNote: z.string().trim().max(5000).optional(),
};

export const updateTicketSchema = z
  .object({
    ...patchFields,
    version: z.number().int().min(1),
    actor: z.string().trim().min(1).max(120).default("ops"),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).some((key) => key !== "version" && key !== "actor"),
    "At least one ticket field must be updated",
  );

export const ticketIdParamsSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid ticket id"),
});

export const listTicketsQuerySchema = z
  .object({
    status: z.enum(TICKET_STATUSES).optional(),
    severity: z.enum(TICKET_SEVERITIES).optional(),
    service: z.string().trim().min(1).max(120).optional(),
    assignee: z.string().trim().min(1).max(120).optional(),
    search: z.string().trim().min(1).max(200).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
