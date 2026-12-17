import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const screenshotDirectory = fileURLToPath(
  new URL("../../docs/screenshots/", import.meta.url),
);

async function submitIncident(page, incident) {
  const form = page.locator(".create-panel");
  await form.getByLabel("Incident title").fill(incident.title);
  await form.getByLabel("Description").fill(incident.description);
  await form.getByLabel("Service").fill(incident.service);
  await form.getByLabel("Team").fill(incident.team);
  await form.getByLabel("Severity").selectOption(incident.severity);
  await form.getByLabel("Created by").fill(incident.createdBy);
  if (incident.assignee) {
    await form.getByLabel("Assignee (optional)").fill(incident.assignee);
  }

  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/tickets") &&
      response.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Create incident" }).click();
  return responsePromise;
}

async function assertNoHorizontalOverflow(page) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(
    dimensions.viewport,
  );
}

test("incident lifecycle, filtering, responsive layout, and clean browser console", async ({
  page,
}) => {
  const browserErrors = [];
  const expectedConflictResponses = [];
  page.on("pageerror", (error) => browserErrors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (/Failed to load resource: the server responded with a status of 409/.test(message.text())) {
      expectedConflictResponses.push(message.text());
      return;
    }
    browserErrors.push(`console: ${message.text()}`);
  });

  await mkdir(screenshotDirectory, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(page.getByText("Incident API connected")).toBeVisible();
  await expect(page.getByText("No incidents found")).toBeVisible();
  await assertNoHorizontalOverflow(page);

  const incident = {
    title: "E2E checkout latency",
    description: "Checkout requests are timing out in the E2E environment.",
    service: "e2e-checkout",
    team: "payments",
    severity: "P1",
    createdBy: "e2e-oncall",
    assignee: "",
  };

  const createResponse = await submitIncident(page, incident);
  expect(createResponse.status()).toBe(201);
  const created = (await createResponse.json()).data;
  await expect(
    page.getByRole("heading", { name: "E2E checkout latency" }),
  ).toBeVisible();
  await expect(page.getByText("Total incidents").locator("..").locator("strong")).toHaveText("1");
  await expect(page.getByText("P1 Critical").locator("..").locator("strong")).toHaveText("1");
  await page.screenshot({
    path: resolve(screenshotDirectory, "dashboard-desktop.png"),
    fullPage: true,
  });

  const duplicateResponse = await submitIncident(page, incident);
  expect(duplicateResponse.status()).toBe(409);
  await expect(page.getByText("Duplicate active incident")).toBeVisible();
  await expect(
    page.getByText("An active ticket already exists for this service and title"),
  ).toBeVisible();

  const details = page.getByRole("region", { name: "Incident detail" });
  await details.getByLabel("Status").selectOption("resolved");
  await details.getByRole("button", { name: "Save changes" }).click();
  await expect(details.getByText("Incident updated")).toBeVisible();

  const recreateResponse = await submitIncident(page, incident);
  expect(recreateResponse.status()).toBe(201);
  const recreated = (await recreateResponse.json()).data;
  expect(recreated._id).not.toBe(created._id);
  await expect(details.getByText("Incident created")).toBeVisible();

  await details.getByLabel("Status").selectOption("investigating");
  await details.getByLabel("Assignee").fill("e2e-responder");
  await details.getByLabel("Updated by").fill("e2e-commander");
  await details.getByLabel("Resolution note").fill("Mitigation in progress.");
  await details.getByRole("button", { name: "Save changes" }).click();
  await expect(details.getByText("Incident updated")).toBeVisible();
  await expect(details).toContainText("e2e-commander");
  await expect(details).toContainText("Mitigation in progress.");
  await page.screenshot({
    path: resolve(screenshotDirectory, "ticket-detail-timeline.png"),
    fullPage: true,
  });

  const ticketResponse = await page.request.get(`/api/tickets/${recreated._id}`);
  expect(ticketResponse.status()).toBe(200);
  const latestTicket = await ticketResponse.json();
  expect(latestTicket.data.version).toBeGreaterThan(1);
  const staleUpdate = await page.request.patch(`/api/tickets/${recreated._id}`, {
    data: {
      version: latestTicket.data.version,
      status: "resolved",
      actor: "external-commander",
    },
  });
  expect(staleUpdate.status()).toBe(200);

  await details.getByRole("button", { name: "Save changes" }).click();
  await expect(details.getByText("This incident changed elsewhere.")).toBeVisible();
  await details.getByRole("button", { name: "Reload latest ticket" }).click();
  await expect(details.getByLabel("Status")).toHaveValue("resolved");

  page.once("dialog", (dialog) => dialog.accept());
  await details.getByRole("button", { name: "Delete incident" }).click();
  await expect(page.getByText("Select an incident")).toBeVisible();

  const fixtureTickets = Array.from({ length: 12 }, (_, index) => ({
    title: `E2E batch incident ${String(index + 1).padStart(2, "0")}`,
    description: `Pagination fixture incident ${index + 1}`,
    service: "e2e-batch",
    team: "platform",
    severity: index === 0 ? "P1" : "P2",
    createdBy: "e2e-fixture",
    assignee: index % 2 === 0 ? "batch-a" : "batch-b",
  }));
  for (const fixture of fixtureTickets) {
    const response = await page.request.post("/api/tickets", { data: fixture });
    expect(response.status()).toBe(201);
  }

  await page.getByRole("button", { name: "Refresh data" }).click();
  await expect(page.getByText("13 results")).toBeVisible();
  await page.getByRole("textbox", { name: "Filter by service" }).fill("e2e-batch");
  await page.getByRole("searchbox", { name: "Search incidents" }).fill("incident 01");
  await page.getByLabel("Filter by status").selectOption("open");
  await page.getByLabel("Filter by severity").selectOption("P1");
  await page.getByRole("textbox", { name: "Filter by assignee" }).fill("batch-a");
  await expect(page.getByText("E2E batch incident 01")).toBeVisible();
  await expect(page.getByText("1 results")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search incidents" }).fill("");
  await page.getByLabel("Filter by status").selectOption("");
  await page.getByLabel("Filter by severity").selectOption("");
  await page.getByRole("textbox", { name: "Filter by assignee" }).fill("");
  await expect(page.getByText("12 results")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next" })).toBeEnabled();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();
  await expect(page.getByText("E2E batch incident 12")).not.toBeVisible();

  await page.getByRole("textbox", { name: "Filter by service" }).fill("e2e-no-matches");
  await expect(page.getByText("No incidents found")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page.getByText("13 results")).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await assertNoHorizontalOverflow(page);
  await page.screenshot({
    path: resolve(screenshotDirectory, "dashboard-mobile.png"),
    fullPage: true,
  });

  expect(browserErrors).toEqual([]);
  expect(expectedConflictResponses).toHaveLength(2);
});
