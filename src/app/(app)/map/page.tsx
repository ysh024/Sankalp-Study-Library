import React, { Suspense } from "react";
import { HallMapView } from "@/components/seat-map/HallMapView";

export default function SeatMapPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-48 animate-pulse rounded-xl bg-slate-200" />
          <div className="h-[460px] animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      }
    >
      <HallMapView />
    </Suspense>
  );
}
