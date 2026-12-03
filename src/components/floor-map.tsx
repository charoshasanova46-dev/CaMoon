"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowUp, Leaf, UsersRound } from "lucide-react";
import { useI18n } from "./i18n";
import { tableLabels, type DiningTable, type TableStatus } from "@/lib/domain";

const statuses: TableStatus[] = ["free", "reserved", "occupied", "cleaning"];
export function FloorLegend({ booking = false }: { booking?: boolean }) { const { t } = useI18n(); return <div className="floor-legend">{statuses.map((status) => <span key={status}><i className={`legend-${status}`}/>{t(tableLabels[status])}</span>)}{booking && <span><i className="legend-selected"/>{t("Tanlangan")}</span>}</div>; }
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));
export function FloorMap({ tables, name, selected, onSelect, eligible, onMove }: { tables: DiningTable[]; name: string; selected?: string; onSelect?: (table: DiningTable) => void; eligible?: (table: DiningTable) => boolean; onMove?: (id: string, x: number, y: number) => void }) {
  const { t } = useI18n();
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; atX: number; atY: number; moved: boolean } | null>(null);
  const stopClick = useRef(false);
  function begin(event: PointerEvent<HTMLButtonElement>, table: DiningTable) {
    if (!onMove || event.button !== 0) return;
    stopClick.current = false;
    drag.current = { id: table.id, x: table.x, y: table.y, atX: event.clientX, atY: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (!onMove || !drag.current || !canvas.current) return;
    const { id, x, y, atX, atY } = drag.current;
    if (Math.abs(event.clientX - atX) + Math.abs(event.clientY - atY) < 4 && !drag.current.moved) return;
    drag.current.moved = true;
    const bounds = canvas.current.getBoundingClientRect();
    onMove(id, clamp(x + (event.clientX - atX) / bounds.width * 100, 10, 90), clamp(y + (event.clientY - atY) / bounds.height * 100, 12, 85));
  }
  function finish() { stopClick.current = !!drag.current?.moved; drag.current = null; }
  function keyboard(event: KeyboardEvent<HTMLButtonElement>, table: DiningTable) {
    const dx = event.key === "ArrowRight" ? 2 : event.key === "ArrowLeft" ? -2 : 0;
    const dy = event.key === "ArrowDown" ? 2 : event.key === "ArrowUp" ? -2 : 0;
    if (onMove && (dx || dy)) { event.preventDefault(); onMove(table.id, clamp(table.x + dx, 10, 90), clamp(table.y + dy, 12, 85)); }
  }
  return <div className={`floor-map${onMove ? " floor-map--editor" : ""}`} aria-label={t("{0} stollari", name)} ref={canvas}>
    <div className="floor-wall" aria-hidden="true"/><div className="floor-window floor-window--a" aria-hidden="true"/><div className="floor-window floor-window--b" aria-hidden="true"/><div className="floor-window floor-window--c" aria-hidden="true"/>
    <span className="floor-plant floor-plant--top" aria-hidden="true"><Leaf size={17}/></span><span className="floor-plant floor-plant--bottom" aria-hidden="true"><Leaf size={17}/></span>
    <span className="floor-name">{name}</span>
    {tables.map((table) => { const disabled = !!eligible && !eligible(table); return <button key={table.id} type="button" className={`floor-table floor-table--${table.shape} floor-table--${table.status}${selected === table.id ? " floor-table--selected" : ""}`} style={{ left: `${table.x}%`, top: `${table.y}%` }} disabled={disabled} aria-label={t("Stol {0}, {1} o‘rin, {2}", table.number, table.seats, t(tableLabels[table.status]))} aria-pressed={selected === table.id} title={t("Stol #{0} · {1} o‘rin · {2}", table.number, table.seats, t(tableLabels[table.status]))} onPointerDown={(event) => begin(event, table)} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onClick={() => { if (!stopClick.current) onSelect?.(table); stopClick.current = false; }} onKeyDown={(event) => keyboard(event, table)}>
      <i className="floor-seat floor-seat--top"/><i className="floor-seat floor-seat--right"/><i className="floor-seat floor-seat--bottom"/><i className="floor-seat floor-seat--left"/><strong>#{table.number}</strong><span><UsersRound size={11}/>{table.seats}</span>
    </button>; })}
    <div className="floor-entry"><ArrowUp size={14}/>{" " + t("Kirish joyi")}</div>
  </div>;
}