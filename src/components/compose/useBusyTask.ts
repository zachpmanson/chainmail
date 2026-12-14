import { useRef, useState } from "react";

/** The mutation cache reports errors; the composer still owns its send safety state. */
export default function useBusyTask() {
  const operationRevision = useRef(0);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>, onFailure?: () => void) {
    operationRevision.current++;
    busyRef.current = true;
    setBusy(true);
    try {
      await task();
    } catch {
      onFailure?.();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return { busy, busyRef, operationRevision, run };
}
