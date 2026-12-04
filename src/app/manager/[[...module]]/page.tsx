import { localizedPath } from "@/lib/server/metadata";
import { notFound, redirect } from "next/navigation";
import { ManagerEntry } from "@/components/manager";
import { withDemoPath } from "@/lib/demo";
import { isAdminModule, modules, type Module } from "@/lib/domain";
import { isVenueId, venueUrl } from "@/lib/venues";
import { demoAccessEnabled, readActor } from "@/lib/server/core";

type Props = { params: Promise<{ module?: string[] }>; searchParams: Promise<{ notice?: string; venue?: string; demo?: string }> };
export default async function ManagerRoute({ params, searchParams }: Props) {
  const [{ module: segments }, query] = await Promise.all([params, searchParams]);
  const demo = query.demo === "1" && demoAccessEnabled();
  const actor = demo ? null : await readActor();
  const staff = actor?.role === "admin" || actor?.role === "manager" ? actor : null;
  const requested = isVenueId(query.venue) ? query.venue : null;
  const active = staff?.venueId ?? requested;
  const panelPath = (path: string) => localizedPath(withDemoPath(active ? venueUrl(path, active) : path, demo));
  if (!staff && !demo) redirect(await localizedPath(requested ? venueUrl("/auth?reason=staff", requested) : "/auth?reason=staff"));
  if (!segments?.length) redirect(await panelPath("/manager/overview"));
  const [module, ...remaining] = segments;
  if (staff?.role === "manager" && staff.venueId && requested !== staff.venueId) redirect(await panelPath(requested ? "/manager/overview?notice=venue" : `/manager/${segments.join("/")}${query.notice ? `?notice=${encodeURIComponent(query.notice)}` : ""}`));
  if (staff?.role === "manager" && isAdminModule(module)) redirect(await panelPath("/manager/overview?notice=admin"));
  if (remaining.length || !Object.hasOwn(modules, module)) notFound();
  // Demo shells never depend on cookies, including when prefetched before login.
  return <ManagerEntry module={module as Module} notice={query.notice ?? ""} requestedVenue={requested}/>;
}
