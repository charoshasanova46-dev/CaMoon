import { DirectoryPage } from "@/components/venue-pages";
import { localizedTitle } from "@/lib/server/metadata";

export const generateMetadata = () => localizedTitle("Restoran va kafelar");
export default function Page() { return <DirectoryPage/>; }
