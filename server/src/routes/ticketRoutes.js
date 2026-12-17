import { Router } from "express";
import * as ticketController from "../controllers/ticketController.js";
import { validate } from "../middleware/validate.js";
import {
  createTicketSchema,
  listTicketsQuerySchema,
  ticketIdParamsSchema,
  updateTicketSchema,
} from "../validators/ticketValidators.js";

const router = Router();

router
  .route("/")
  .post(validate(createTicketSchema, "body"), ticketController.createTicket)
  .get(validate(listTicketsQuerySchema, "query"), ticketController.listTickets);

router.get("/stats", ticketController.getTicketStats);

router
  .route("/:id")
  .get(validate(ticketIdParamsSchema, "params"), ticketController.getTicket)
  .patch(
    validate(ticketIdParamsSchema, "params"),
    validate(updateTicketSchema, "body"),
    ticketController.updateTicket,
  )
  .delete(validate(ticketIdParamsSchema, "params"), ticketController.deleteTicket);

export default router;
