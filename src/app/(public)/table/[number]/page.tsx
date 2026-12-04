import { localizedTitle } from "@/lib/server/metadata";
import { TablePage } from "@/components/menu";

export const generateMetadata = () => localizedTitle("Stol xizmati", true);
export default async function Page({ params }: { params: Promise<{ number: string }> }) { const { number } = await params; return <TablePage number={number}/>; }
