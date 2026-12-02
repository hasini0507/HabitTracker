import { Loader2 } from "lucide-react";

export default function PageLoader() {
  return (
    <div
      className="min-h-[50vh] flex flex-col items-center justify-center gap-3"
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={32}
        className="animate-spin text-brand-500"
      />

      <p className="text-sm text-muted">
        Loading page...
      </p>
    </div>
  );
}