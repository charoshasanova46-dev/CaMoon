import { notFound } from "next/navigation";
import { VenuePage } from "@/components/venue-pages";
import { currentLocale } from "@/lib/server/metadata";
import { isVenueId, venueById } from "@/lib/venues";

type Props = { params: Promise<{ venue: string }> };
export async function generateMetadata({ params }: Props) {
  const { venue } = await params;
  if (!isVenueId(venue)) return {};
  const info = venueById(venue);
  return { title: info.name, description: info.description[await currentLocale()] };
}
export default async function Page({ params }: Props) {
  const { venue } = await params;
  if (!isVenueId(venue)) notFound();
  return <VenuePage id={venue}/>;
}
