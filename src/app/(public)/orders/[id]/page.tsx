import { localizedTitle } from "@/lib/server/metadata";
import { OrderPage } from "@/components/menu";

export const generateMetadata = () => localizedTitle("Buyurtma holati", true);
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <OrderPage id={id}/>; }
