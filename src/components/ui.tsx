"use client";

import Link from "./navigation";
import { createPortal } from "react-dom";
import { useEffect, useId, useRef, type ComponentType, type InputHTMLAttributes, type ReactNode } from "react";
import { AlertCircle, ArrowRight, Inbox, LoaderCircle, Star, X } from "lucide-react";
import { getLocale } from "@/lib/locale";
import { tr } from "@/lib/text";
import { useI18n } from "./i18n";
import { phoneFormat } from "@/lib/domain";

export function Brand({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  const { t } = useI18n();
  return <Link className={`brand${compact ? " brand--compact" : ""}`} href={href} aria-label={t("Camoon — bosh sahifa")}>
    <svg className="brand-mark camoon-mark" width="41" height="44" viewBox="0 0 46 46" fill="none" aria-hidden="true"><path d="M27.7 4.1C16.2 2.2 6 10.9 6 22.3c0 10.1 8.1 18.4 18.4 18.4 7.7 0 14.5-4.6 17.2-11.6-10.6 2.6-20.2-4.5-20.2-14.7 0-3.9 2.1-7.7 6.3-10.3Z" stroke="currentColor" strokeWidth="1.85" strokeLinejoin="round"/><path d="M34.5 6.1c.9 3.8 2.7 5.6 6.5 6.5-3.8.9-5.6 2.7-6.5 6.5-.9-3.8-2.7-5.6-6.5-6.5 3.8-.9 5.6-2.7 6.5-6.5Z" fill="currentColor"/><circle cx="13.4" cy="29.7" r="1.35" fill="currentColor"/></svg>
    <span className="brand-type"><span>Camoon</span><small>{t(compact ? t("RESTORAN") : t("RESTORANLAR VA KAFELAR"))}</small></span>
  </Link>;
}
export function Ornament({ size = 15 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 0c1.5 7.1 4.9 10.5 12 12-7.1 1.5-10.5 4.9-12 12C10.5 16.9 7.1 13.5 0 12 7.1 10.5 10.5 7.1 12 0Z" fill="currentColor"/><path d="M12 8.4 15.6 12 12 15.6 8.4 12 12 8.4Z" stroke="currentColor"/></svg>;
}
export function Kicker({ children }: { children: ReactNode }) { return <div className="kicker"><span className="kicker-line"/><Ornament size={12}/><span>{children}</span></div>; }
export function SectionTitle({ kicker, title, description, action }: { kicker: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="section-head"><div><Kicker>{kicker}</Kicker><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>;
}
export function PageTitle({ kicker, title, description, extra }: { kicker: string; title: string; description?: string; extra?: ReactNode }) {
  return <div className="page-title"><div><Kicker>{kicker}</Kicker><h1>{title}</h1>{description && <p>{description}</p>}</div>{extra}</div>;
}
export function Stars({ rating, size = 16 }: { rating: number; size?: number }) { const { t } = useI18n();
  return <div className="stars" aria-label={t("{0} / 5 yulduz", rating)}>{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={size} strokeWidth={1.6} fill={star <= rating ? "currentColor" : "none"} aria-hidden="true"/>)}</div>;
}
export function Modal({ open, close, title, children, variant = "", locked = false }: { open: boolean; close: () => void; title: string; children: ReactNode; variant?: "" | "drawer" | "wide"; locked?: boolean }) { const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const modalTitle = useId();
  const latest = useRef({ close, locked });
  latest.current = { close, locked };
  useEffect(() => {
    if (!open) return;
    const current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => ref.current?.focus());
    const listen = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !latest.current.locked) { event.preventDefault(); latest.current.close(); }
      if (event.key === "Tab" && ref.current) {
        const nodes = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter((node) => node.offsetParent !== null);
        if (!nodes.length) { event.preventDefault(); return; }
        const first = nodes[0], last = nodes[nodes.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", listen);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("keydown", listen); document.body.style.overflow = old; if (current?.isConnected) current.focus(); };
  }, [open]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(<div className={`modal-backdrop${variant ? ` modal-backdrop--${variant}` : ""}`} onMouseDown={(event) => { if (event.target === event.currentTarget && !locked) close(); }}>
    <div className={`modal${variant ? ` modal--${variant}` : ""}`} aria-labelledby={modalTitle} role="dialog" aria-modal="true" tabIndex={-1} ref={ref}>
      <div className="modal-head"><h2 id={modalTitle}>{title}</h2><button className="icon-btn modal-close" aria-label={t("Yopish")} onClick={close} disabled={locked}><X size={22}/></button></div>
      {children}
    </div>
  </div>, document.body);
}
export function Empty({ title, text, icon: Icon = Inbox, action }: { title: string; text?: string; icon?: ComponentType<{ size?: number }>; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={25}/></span><strong>{title}</strong>{text && <p>{text}</p>}{action}</div>;
}
export function Loading({ label = "Yuklanmoqda…" }: { label?: string }) { const { t } = useI18n(); return <div className="loading-state" role="status"><LoaderCircle size={21} className="spin"/><span>{t(label)}</span></div>; }
export function ErrorState({ message, retry }: { message: string; retry?: () => void }) { const { t } = useI18n(); return <Empty icon={AlertCircle} title={message} action={retry ? <button className="btn btn-outline btn-sm" onClick={retry}>{t("Qayta urinish")}</button> : undefined}/>; }
export function Badge({ children, tone }: { children: ReactNode; tone?: string }) { return <span className={`badge badge--${tone || "neutral"}`}>{children}</span>; }
export function PhoneInput({ onValue, value, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & { value: string; onValue: (value: string) => void }) {
  return <input {...props} type="tel" autoComplete={props.autoComplete || "tel"} placeholder="+998 90 123 45 67" value={value} onChange={(event) => onValue(event.target.value.replace(/\D/g, "").length <= 3 && value.length > event.target.value.length ? "" : phoneFormat(event.target.value))}/>;
}
export function GoLink({ href, children }: { href: string; children: ReactNode }) { return <Link className="text-link" href={href}>{children}<ArrowRight size={17}/></Link>; }
export const formObject = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));
export const errorMessage = (error: unknown) => error instanceof Error ? error.message : tr(getLocale(typeof document !== "undefined" ? document.documentElement.lang : undefined), "Amal bajarilmadi. Qaytadan urinib ko‘ring.");
