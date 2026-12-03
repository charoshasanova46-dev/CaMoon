"use client";
import { useI18n } from "@/components/i18n";

import Link from "@/components/navigation";
import { Brand } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) { const { t } = useI18n(); return <main className="standalone-error frame"><Brand/><h1>{t("Biror xatolik yuz berdi")}</h1><span>{t("Sahifani qaytadan yuklang yoki bosh sahifaga o‘ting.")}</span><div className="button-row"><button onClick={reset} className="btn btn-primary">{t("Qayta urinish")}</button><Link href="/" className="btn btn-outline">{t("Bosh sahifa")}</Link></div></main>; }
