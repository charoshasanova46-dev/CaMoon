import { localizedTitle } from "@/lib/server/metadata";
import { MenuPage } from "@/components/menu";

export const generateMetadata = () => localizedTitle("Menyu");
export default function Page() { return <MenuPage/>; }
