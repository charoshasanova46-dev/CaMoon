"use client";

import type { ReactNode } from "react";
import { Search, type LucideIcon } from "lucide-react";
import { useI18n } from "./i18n";
import { Modal } from "./ui";

export type Run = (action: string, fields: Record<string, unknown>, message: string) => Promise<boolean>;
export function Switch({ checked, label, change, disabled }: { checked: boolean; label: string; change: (checked: boolean) => void; disabled?: boolean }) { return <button className={`switch${checked ? " switch--on" : ""}`} type="button" role="switch" aria-label={label} aria-checked={checked} disabled={disabled} onClick={() => change(!checked)}><span/></button>; }
export function SearchInput({ value, change, placeholder }: { value: string; change: (value: string) => void; placeholder: string }) { return <label className="search-box"><Search size={18}/><input type="search" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(event) => change(event.target.value)}/></label>; }
export function Metric({ label, value, note, icon: Icon, tone }: { label: string; value: string | number; note: string; icon: LucideIcon; tone: string }) { return <article className="metric panel"><span className={`metric-icon metric-icon--${tone}`}><Icon size={21} strokeWidth={1.8}/></span><div><p>{label}</p><strong>{value}</strong><small>{note}</small></div></article>; }
export function ManagerPanel({ title, subtitle, action, children, className = "" }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) { return <section className={`panel manager-panel ${className}`}><div className="manager-panel-head"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</div>{children}</section>; }
export type Confirmation = { title: string; description: string; action: string; values: Record<string, unknown>; message: string; button?: string };
export function Confirm({ value, close, run, busy }: { value: Confirmation | null; close: () => void; run: Run; busy: boolean }) { const { t } = useI18n(); return <Modal open={!!value} close={close} title={value?.title ?? t("Tasdiqlash")} locked={busy}>{value && <div className="modal-body stack"><p>{value.description}</p><div className="button-row end"><button className="btn btn-outline" onClick={close} disabled={busy}>{t("Orqaga")}</button><button className="btn btn-danger" onClick={async () => { if (await run(value.action, value.values, value.message)) close(); }} disabled={busy}>{value.button ?? t("O‘chirish")}</button></div></div>}</Modal>; }
export function SaveButtons({ cancel, busy, label = "Saqlash" }: { cancel: () => void; busy: boolean; label?: string }) { const { t } = useI18n(); return <div className="button-row end form-actions"><button type="button" className="btn btn-outline" disabled={busy} onClick={cancel}>{t("Orqaga")}</button><button className="btn btn-primary" disabled={busy}>{busy ? t("Saqlanmoqda…") : t(label)}</button></div>; }
