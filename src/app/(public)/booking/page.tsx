import { localizedTitle } from "@/lib/server/metadata";
import { BookingPage } from "@/components/booking";

export const generateMetadata = () => localizedTitle("Joy bron qilish");
export default async function Page({ searchParams }: { searchParams: Promise<{ hall?: string | string[] }> }) { const { hall } = await searchParams; return <BookingPage initialHall={typeof hall === "string" ? hall : ""}/>; }
