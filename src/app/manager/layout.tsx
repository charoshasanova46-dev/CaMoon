import { localizedTitle } from "@/lib/server/metadata";
import type { ReactNode } from "react";

export const generateMetadata = () => localizedTitle("Boshqaruv paneli", true);
export const dynamic = "force-dynamic";
export default function ManagerLayout({ children }: { children: ReactNode }) { return children; }
