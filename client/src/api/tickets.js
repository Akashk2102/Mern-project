import { request } from "./client.js";

function encodeQuery(query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== "" && value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

export const ticketsApi = {
  async list(query) {
    return request(`/tickets${encodeQuery(query)}`);
  },
  async stats() {
    return request("/tickets/stats");
  },
  async get(id) {
    return request(`/tickets/${encodeURIComponent(id)}`);
  },
  async create(ticket) {
    return request("/tickets", {
      method: "POST",
      body: JSON.stringify(ticket),
    });
  },
  async update(id, ticket) {
    return request(`/tickets/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(ticket),
    });
  },
  async remove(id) {
    return request(`/tickets/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};
