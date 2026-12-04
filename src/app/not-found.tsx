"use client";
import { useI18n } from "@/components/i18n";
import Link from "@/components/navigation";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/ui";

export default function NotFound() { const { t } = useI18n(); return <main className="standalone-error frame"><Brand/><p>404</p><h1>{t("Sahifa topilmadi")}</h1><span>{t("Manzil o‘zgargan yoki sahifa o‘chirilgan bo‘lishi mumkin.")}</span><Link className="btn btn-primary" href="/">{t("Bosh sahifaga") + " "}<ArrowRight size={17}/></Link></main>; }
