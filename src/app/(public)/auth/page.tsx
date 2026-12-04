import { localizedTitle } from "@/lib/server/metadata";
import { AuthPage } from "@/components/auth";

export const generateMetadata = () => localizedTitle("Kirish");
export default async function Page({ searchParams }: { searchParams: Promise<{ reason?: string }> }) { const { reason } = await searchParams; return <AuthPage reason={reason ?? ""}/>; }
