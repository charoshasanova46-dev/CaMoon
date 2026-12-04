import { localizedPath, localizedTitle } from "@/lib/server/metadata";
import { redirect } from "next/navigation";
import { CabinetPage } from "@/components/cabinet";
import { isVenueId, venueUrl } from "@/lib/venues";
import { demoAccessEnabled, readActor } from "@/lib/server/core";

export const generateMetadata = () => localizedTitle("Mening kabinetim", true);
export default async function Page({ searchParams }: { searchParams: Promise<{ demo?: string; venue?: string }> }) {
  const query = await searchParams;
  const demo = query.demo === "1" && demoAccessEnabled();
  if (!demo && !(await readActor())) redirect(await localizedPath(isVenueId(query.venue) ? venueUrl("/auth?reason=cabinet", query.venue) : "/auth?reason=cabinet"));
  return <CabinetPage/>;
}
