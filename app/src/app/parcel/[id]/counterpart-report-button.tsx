"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ReportBlockButton } from "./report-block-button";

/**
 * Bottom-of-page report entry. The reported user is known from the parcel
 * row (passed in), but the counterpart must be loadable via get_counterpart —
 * which only works for ACCEPTED/COLLECTED/DELIVERED. When it isn't loadable
 * (e.g. a CANCELLED parcel), the button stays hidden.
 */
export function CounterpartReportButton({
  parcelId,
  reportedId,
}: {
  parcelId: string;
  reportedId: string | null;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!reportedId) return;
    let cancelled = false;
    const supabase = createClient();
    supabase
      .rpc("get_counterpart", { p_parcel_id: parcelId })
      .then(({ data, error: rpcError }) => {
        if (cancelled) return;
        if (rpcError) setAvailable(false);
        else setAvailable(Array.isArray(data) && data.length > 0);
      });
    return () => {
      cancelled = true;
    };
  }, [parcelId, reportedId]);

  if (!reportedId || !available) return null;
  return <ReportBlockButton parcelId={parcelId} reportedId={reportedId} />;
}
