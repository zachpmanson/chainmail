import { createElement as h } from "react";
import { act, create } from "react-test-renderer";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import WriteStatus from "../src/components/ui/WriteStatus";
import { $api } from "../src/lib/api/api";
import { makeQueryClient } from "../src/lib/api/queryClient";
import { useMailAction } from "../src/lib/inbox/mailActions";
import useSettingsIntent from "../src/lib/prefs/useSettingsIntent";
import { clearToasts, useToasts } from "../src/lib/ui/toasts";

function deferred() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
afterEach(() => {
  clearToasts();
  vi.unstubAllGlobals();
});

it("shows the latest settings intent without publishing it; refusal of an older write leaves later input alone", async () => {
  const client = makeQueryClient();
  const key = $api.queryOptions("get", "/v1/settings", {}).queryKey;
  const initial = { slurpEvery: "10m", mePersonId: 1 };
  client.setQueryData(key, initial);
  const first = deferred(),
    second = deferred();
  const posts: unknown[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    if (request.method === "GET") return json(initial);
    posts.push(await request.json());
    return posts.length === 1 ? first.promise : second.promise;
  });
  let view!: ReturnType<typeof useSettingsIntent>;
  let notices!: ReturnType<typeof useToasts>;
  function Probe() {
    view = useSettingsIntent();
    notices = useToasts();
    return h(WriteStatus);
  }
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(h(QueryClientProvider, { client }, h(Probe)));
  });
  try {
    await act(async () => {
      view.save.mutate({ body: { slurpEvery: "15m" } });
      view.save.mutate({ body: { slurpEvery: "off" } });
      await vi.waitFor(() => expect(view.values.slurpEvery).toBe("off"));
    });
    expect(posts).toEqual([{ slurpEvery: "15m" }]);
    expect(client.getQueryData(key)).toEqual(initial);
    expect(JSON.stringify(tree.toJSON())).toContain("queued");
    await act(async () => {
      first.resolve(json({ error: "Not allowed" }, 403));
      await vi.waitFor(() => expect(posts).toHaveLength(2));
    });
    expect(notices[0]?.text).toContain("Not allowed");
    expect(view.pending.slurpEvery).toBe("off");
    await act(async () => {
      second.resolve(json({ ...initial, slurpEvery: "off" }));
      await vi.waitFor(() => expect(view.pending).toEqual({}));
    });
    expect(view.values.slurpEvery).toBe("off");
    expect(client.getQueryData(key)).toEqual({ ...initial, slurpEvery: "off" });
  } finally {
    act(() => tree.unmount());
    client.clear();
  }
});

it("reports a lost send reply as unconfirmed without retrying", async () => {
  const client = makeQueryClient();
  const send = vi.fn().mockRejectedValue(new TypeError("Lost response"));
  const mutation = client.getMutationCache().build(client, {
    mutationKey: ["post", "/v1/compose"],
    mutationFn: send,
  });
  let notices!: ReturnType<typeof useToasts>;
  function Probe() {
    notices = useToasts();
    return null;
  }
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(h(Probe));
  });
  try {
    await act(async () => {
      await expect(mutation.execute(undefined)).rejects.toThrow("Lost response");
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(notices[0]?.text).toContain("Sending message: unconfirmed");
  } finally {
    act(() => tree.unmount());
    client.clear();
  }
});

it("keeps archive intent visible after its row unmounts and clears it on acknowledgement", async () => {
  const client = makeQueryClient();
  const response = deferred();
  vi.stubGlobal("fetch", () => response.promise);
  let mail!: ReturnType<typeof useMailAction>;
  function Row() {
    mail = useMailAction();
    return null;
  }
  const screen = (open: boolean) =>
    h(QueryClientProvider, { client }, h(WriteStatus), open && h(Row));
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(screen(true));
  });
  try {
    await act(async () => {
      mail.mutate({ body: { action: "archive", chains: ["private identifier"] } });
      tree.update(screen(false));
      await vi.waitFor(() => expect(JSON.stringify(tree.toJSON())).toContain("Archiving mail…"));
    });
    expect(JSON.stringify(tree.toJSON())).not.toContain("private identifier");
    await act(async () => {
      response.resolve(json({ action: "archive", changed: 1, skipped: 0 }));
      await vi.waitFor(() => expect(JSON.stringify(tree.toJSON())).not.toContain("Archiving"));
    });
  } finally {
    act(() => tree.unmount());
    client.clear();
  }
});
