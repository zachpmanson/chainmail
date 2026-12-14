import type { QueryKey } from "@tanstack/react-query";
import { errText } from "../ui/errText";
import { pushFailure } from "../ui/toasts";
import { ApiError } from "./api";

const sources: Record<string, string> = {
  "/v1/search": "Mail search",
  "/v1/chains/{rootExtId}": "Thread",
  "/v1/entries/{extId}": "Message",
  "/v1/entries/{extId}/original": "Original message",
  "/v1/specs": "Braids",
  "/v1/specs/{name}": "Braid",
  "/v1/ops/plan": "Merge plan",
  "/v1/ops/orgs": "Organisations",
  "/v1/labels": "Folders",
  "/v1/settings": "Settings",
  "/v1/stats": "Corpus statistics",
  "/v1/people": "People",
  "/auth/status": "Accounts",
  "/v1/status": "Connected services",
  "/v1/drafts": "Gmail drafts",
  "/v1/drafts/{id}": "Gmail draft",
  "/v1/hassles/calendars": "Calendars",
  "/v1/hassles/location": "Reminder calendar",
  "/v1/hassles": "Hassles",
};

export function reportReadError(error: unknown, key: QueryKey) {
  // Use only the route template, never search terms, account IDs or draft identifiers.
  const source =
    key[0] === "draft-save-preflight" ? "Draft check" : (sources[String(key[1])] ?? "Data");
  const status = error instanceof ApiError ? ` (HTTP ${error.status})` : "";
  pushFailure(`${source} could not be loaded${status}: ${errText(error)}`);
}
