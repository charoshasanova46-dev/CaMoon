"use client";

import { useLocalizedRouter } from "./navigation";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronDown, MapPin } from "lucide-react";
import { venues, type VenueId } from "@/lib/venues";
import { useI18n } from "./i18n";
import { useStore } from "./store";

export function VenueSwitcher({ staff = false, assigned }: { staff?: boolean; assigned?: VenueId | null }) {
  const { t } = useI18n();
  const { venueId } = useStore();
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useLocalizedRouter();
  const allowed = assigned ? venues.filter((venue) => venue.id === assigned) : venues;
  return <label className={`venue-switcher${staff ? " venue-switcher--staff" : ""}`}><MapPin size={17} strokeWidth={1.75}/><select aria-label={t("Joyni tanlang")} value={assigned ?? venueId} onChange={(event) => {
    const query = new URLSearchParams(params.toString());
    query.set("venue", event.target.value); query.delete("hall"); query.delete("notice");
    router.push(`${pathname}?${query}`);
  }}>{allowed.map((venue) => <option value={venue.id} key={venue.id}>{venue.name}</option>)}</select><ChevronDown size={14}/></label>;
}
