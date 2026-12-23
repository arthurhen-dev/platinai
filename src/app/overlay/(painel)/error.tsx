"use client";

import { ErrorView } from "@/components/error-view";

export default function OverlayError({ error, reset }: { error: Error; reset: () => void }) {
  return <ErrorView error={error} retry={reset} />;
}
