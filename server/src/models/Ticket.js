import mongoose from "mongoose";

export const TICKET_STATUSES = [
  "open",
  "investigating",
  "mitigating",
  "resolved",
];
export const TICKET_SEVERITIES = ["P1", "P2", "P3", "P4"];
export const ACTIVE_TICKET_STATUSES = [
  "open",
  "investigating",
  "mitigating",
];

const timelineEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["created", "updated"],
      required: true,
    },
    actor: { type: String, required: true },
    at: { type: Date, required: true, default: Date.now },
    changes: { type: mongoose.Schema.Types.Mixed, default: undefined },
  },
  { _id: false },
);

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 10000 },
    service: { type: String, required: true, trim: true, maxlength: 120 },
    team: { type: String, required: true, trim: true, maxlength: 120 },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      required: true,
      default: "open",
    },
    severity: {
      type: String,
      enum: TICKET_SEVERITIES,
      required: true,
    },
    assignee: { type: String, trim: true, maxlength: 120, default: "" },
    createdBy: { type: String, required: true, trim: true, maxlength: 120 },
    resolutionNote: { type: String, trim: true, maxlength: 5000, default: "" },
    version: { type: Number, required: true, default: 1, min: 1 },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true },
);

ticketSchema.index(
  { service: 1, title: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["open", "investigating", "mitigating"] },
    },
    name: "unique_active_ticket_per_service_title",
  },
);

const Ticket =
  mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);

export default Ticket;
