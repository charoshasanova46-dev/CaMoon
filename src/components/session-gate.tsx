"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, LayoutDashboard, ShieldCheck, UserRound } from "lucide-react";
import { roleLabels, type Account, type Role } from "@/lib/domain";
import { venueUrl } from "@/lib/venues";
import { useI18n } from "./i18n";
import Link from "./navigation";
import { useStore } from "./store";
import { errorMessage, ErrorState, Loading } from "./ui";

const roleIcons: Record<Role, typeof UserRound> = { guest: UserRound, manager: LayoutDashboard, admin: ShieldCheck };

/**
 * Shown on /cabinet and /manager when there is no active session.
 * When demo access is enabled it offers the demo roles DIRECTLY here — a click
 * signs in on this exact page (no navigation), so the session cannot be lost
 * in an iframe/preview that drops cookies or storage between navigations.
 */
export function SessionGate({ staff = false, children }: { staff?: boolean; children: (user: Account) => ReactNode }) {
  const { t } = useI18n();
  const { authReady, authPending, authError, data, demoAvailable, venueId, refreshPublic, signIn, toast, clearToasts } = useStore();
  const [progress, setProgress] = useState<Role | null>(null);
  const [demoError, setDemoError] = useState("");

  const profile = data.profile;

  if (authPending || progress || (!authReady && !authError)) return <div className="frame page-content session-gate"><Loading label={t("Sessiya tekshirilmoqda…")}/></div>;
  if (!authReady) return <div className="frame page-content session-gate"><ErrorState message={authError} retry={refreshPublic}/></div>;
  if (profile && (!staff || profile.role !== "guest")) return children(profile);

  const roles: Role[] = staff ? ["manager", "admin"] : ["guest"];

  async function enterDemo(role: Role) {
    if (progress) return;
    setProgress(role);
    setDemoError("");
    try {
      const result = await signIn("demo-login", { role });
      if (result) {
        clearToasts();
        toast(t("Xush kelibsiz, {0}!", result.profile.name.split(" ")[0]));
      }
    } catch (error) {
      setDemoError(errorMessage(error));
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="frame page-content session-gate">
      <div className="panel gate-panel">
        <div className="gate-icon"><UserRound size={26} strokeWidth={1.7}/></div>
        <h2>{t("Avval hisobingizga kiring.")}</h2>
        {demoAvailable ? (
          <>
            <p className="gate-sub">{t(staff ? "Boshqaruvni sinash uchun rol tanlang — bir bosishda kirasiz." : "Kabinetni sinash uchun Mehmon demosini bosing.")}</p>
            <div className="gate-demo-roles" role="group" aria-label={t("Demo hisoblar")} aria-busy={!!progress}>
              {roles.map((role) => {
                const Icon = roleIcons[role];
                return (
                  <button key={role} type="button" className="gate-demo-btn" disabled={!!progress} onClick={() => void enterDemo(role)}>
                    <span className="gate-demo-icon"><Icon size={19}/></span>
                    <strong>{progress === role ? t("Kirilmoqda…") : t(roleLabels[role])}</strong>
                    {progress !== role && <ArrowRight size={16} className="gate-demo-arrow"/>}
                  </button>
                );
              })}
            </div>
            {demoError && <p className="gate-error">{demoError}</p>}
          </>
        ) : (
          <p className="gate-sub">{t("Davom etish uchun hisobingizga kiring.")}</p>
        )}
        <Link demo={false} className="btn btn-primary btn-sm gate-go" href={venueUrl(`/auth?reason=${staff ? "staff" : "cabinet"}`, venueId)}>
          {t(demoAvailable ? "Boshqa usul: hisobga kirish" : "Kirish")}<ArrowRight size={16}/>
        </Link>
      </div>
    </div>
  );
}
