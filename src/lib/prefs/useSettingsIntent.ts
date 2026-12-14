import { useMutationState, useQueryClient } from "@tanstack/react-query";
import { $api } from "../api/api";
import type { components } from "../api/api.d";
import { invalidateChains } from "../api/queryKeys";

type Patch = components["schemas"]["SettingsRequest"];

/** Each POST returns the entire settings record. Serialize commits, not interactions. */
export default function useSettingsIntent() {
  const client = useQueryClient();
  const settings = $api.useQuery("get", "/v1/settings", {});
  const queryKey = $api.queryOptions("get", "/v1/settings", {}).queryKey;
  const save = $api.useMutation("post", "/v1/settings", {
    scope: { id: "settings" },
    onSuccess: async (stored, { body }) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, stored);
      if (body.slurpEvery !== undefined)
        void client.invalidateQueries({ queryKey: ["get", "/v1/status"] });
      if (body.mePersonId !== undefined) void invalidateChains(client);
    },
    onError: () => {
      void client.invalidateQueries({ queryKey });
    },
  });
  // Pending variables survive navigation. Never publish an unconfirmed identity to compose.
  const patches = useMutationState({
    filters: { mutationKey: ["post", "/v1/settings"], status: "pending" },
    select: (mutation) => (mutation.state.variables as { body: Patch }).body,
  });
  const pending = patches.reduce<Patch>((result, patch) => ({ ...result, ...patch }), {});
  return { settings, save, pending, values: { ...settings.data, ...pending } };
}
