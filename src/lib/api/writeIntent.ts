import type { MutationKey } from "@tanstack/react-query";
import { ApiError, type MailActionRequest, type MarkReadRequest } from "./api";
import { pushToast } from "../ui/toasts";
import { errText } from "../ui/errText";

// Show the operation, not message bodies, titles, recipient addresses or other private input.
const labels: Record<string, string> = {
  "/v1/slurp": "Fetching mail",
  "/v1/send": "Sending reply",
  "/v1/media/pull": "Fetching attachments",
  "/v1/spec": "Building braid",
  "/v1/ops/merge": "Merging people",
  "/v1/ops/orgs": "Saving organisation",
  "/v1/ops/orgs/preview": "Checking organisation changes",
  "/v1/settings": "Saving settings",
  "/auth/accounts/{accountId}/disconnect": "Disconnecting account",
  "/v1/refresh": "Refreshing braid",
  "/v1/people/{personId}": "Saving person preferences",
  "/v1/compose": "Sending message",
  "/v1/drafts": "Saving draft",
  "/v1/drafts/{id}/send": "Sending draft",
  "/v1/mail/undo": "Undoing mail change",
  "/v1/hassles/location": "Saving reminder calendar",
  "/v1/hassles": "Updating Calendar",
};

type Write = {
  options: { mutationKey?: MutationKey };
  state: { variables: unknown };
};

export function writeLabel(mutation: Write): string {
  const [method, path] = mutation.options.mutationKey ?? [];
  const { body } = (mutation.state.variables ?? {}) as {
    body?: Partial<MailActionRequest & MarkReadRequest>;
  };
  switch (path) {
    case "/v1/mail":
      return body?.action === "archive"
        ? "Archiving mail"
        : body?.action === "trash"
          ? "Moving mail to trash"
          : "Moving mail";
    case "/v1/read":
      return body?.unread ? "Marking unread" : "Marking read";
    case "/v1/drafts/{id}":
      return method === "delete" ? "Deleting draft" : "Saving draft";
    default:
      return labels[String(path)] ?? "Saving changes";
  }
}

// Mail, Calendar and sync own their error toasts. Draft autosave and Ops need persistent
// recovery instructions in place, not a second, generic notification on every refusal.
const notify = new Set([
  "/v1/settings",
  "/v1/hassles/location",
  "/auth/accounts/{accountId}/disconnect",
  "/v1/send",
  "/v1/compose",
  "/v1/drafts/{id}/send",
  "/v1/media/pull",
  "/v1/spec",
]);

export function reportWriteError(error: unknown, mutation: Write) {
  const path = String(mutation.options.mutationKey?.[1]);
  if (!notify.has(path)) return;
  const label = writeLabel(mutation);
  if (!(error instanceof ApiError) || error.status >= 500) {
    pushToast(`${label}: unconfirmed. Check the result before trying again.`, "fail");
  } else {
    pushToast(`${label}: ${errText(error)}`, "fail");
  }
}
