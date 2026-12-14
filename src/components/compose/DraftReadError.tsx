import Button from "../ui/Button";
import InlineAlert from "../ui/InlineAlert";

export default function DraftReadError({
  retrying,
  onRetry,
}: {
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <InlineAlert>
      Autosave is paused. Copy your text before leaving.
      <Button
        type="button"
        variant="subtle"
        density="compact"
        className="ml-2"
        disabled={retrying}
        onClick={onRetry}
      >
        {retrying ? "Checking…" : "Retry draft check"}
      </Button>
    </InlineAlert>
  );
}
