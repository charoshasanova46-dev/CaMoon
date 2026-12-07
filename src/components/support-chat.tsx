"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Bot, LoaderCircle, MessageCircle, SendHorizontal, Sparkles, X } from "lucide-react";
import { useI18n } from "./i18n";

type ChatMessage = { id: string; role: "user" | "assistant"; content: string };

const prompts = [
  "Qanday restoranlar bor?",
  "Stolni qanday bron qilaman?",
  "Demo kirish qanday ishlaydi?",
  "Menyuni qayerdan ko‘raman?",
];

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function SupportChat() {
  const { t, locale } = useI18n();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open || messages.length) return;
    setMessages([{
      id: uid(),
      role: "assistant",
      content: t("Assalomu alaykum! Men Camoon qo‘llab-quvvatlash AI agentiman. Restoranlar, menyu, bron yoki demo kirish haqida so‘rang."),
    }]);
  }, [open, messages.length, t]);

  useEffect(() => {
    if (!open) return;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending, open]);

  useEffect(() => {
    const openChat = () => setOpen(true);
    window.addEventListener("camoon:support-open", openChat);
    return () => window.removeEventListener("camoon:support-open", openChat);
  }, []);

  useEffect(() => {
    if (!open) return;
    const focus = window.setTimeout(() => input.current?.focus(), 80);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => { window.clearTimeout(focus); document.removeEventListener("keydown", onKey); };
  }, [open]);

  async function ask(text: string) {
    const content = text.trim();
    if (!content || pending) return;
    setError("");
    setDraft("");
    const history = messages.map(({ role, content: body }) => ({ role, content: body }));
    const nextUser: ChatMessage = { id: uid(), role: "user", content };
    setMessages((current) => [...current, nextUser]);
    setPending(true);
    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, locale, history }),
      });
      const payload = await response.json().catch(() => null) as { ok?: boolean; message?: string; data?: { reply?: string } } | null;
      if (!response.ok || !payload?.ok || !payload.data?.reply) {
        throw new Error(payload?.message || t("Javob olinmadi. Qaytadan urinib ko‘ring."));
      }
      setMessages((current) => [...current, { id: uid(), role: "assistant", content: payload.data!.reply! }]);
    } catch (err) {
      const message = err instanceof Error ? err.message : t("Javob olinmadi. Qaytadan urinib ko‘ring.");
      setError(message);
      setMessages((current) => [...current, {
        id: uid(),
        role: "assistant",
        content: t("Hozir javob berolmadim. Birozdan keyin qayta yozing yoki /venues sahifasini oching."),
      }]);
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(draft);
  }

  return <>
    <button
      type="button"
      className={`support-fab${open ? " is-open" : ""}`}
      aria-expanded={open}
      aria-controls={panelId}
      aria-label={open ? t("Chatni yopish") : t("Qo‘llab-quvvatlash")}
      onClick={() => setOpen((value) => !value)}
    >
      {open ? <X size={22} strokeWidth={2}/> : <MessageCircle size={22} strokeWidth={1.9}/>}
      {!open && <span>{t("Qo‘llab-quvvatlash")}</span>}
    </button>

    {open && <section id={panelId} className="support-panel" role="dialog" aria-label={t("Qo‘llab-quvvatlash AI")}>
      <header className="support-head">
        <div className="support-avatar" aria-hidden="true"><Bot size={20}/></div>
        <div>
          <strong>{t("Camoon yordamchi")}</strong>
          <small><Sparkles size={12}/> {t("AI agent · onlayn")}</small>
        </div>
        <button type="button" className="icon-btn support-close" aria-label={t("Chatni yopish")} onClick={() => setOpen(false)}><X size={18}/></button>
      </header>

      <div className="support-scroll" ref={scroller}>
        {messages.map((item) => (
          <div key={item.id} className={`support-bubble support-bubble--${item.role}`}>
            {item.role === "assistant" && <span className="support-mini" aria-hidden="true"><Bot size={14}/></span>}
            <p>{item.content}</p>
          </div>
        ))}
        {pending && <div className="support-bubble support-bubble--assistant support-typing"><span className="support-mini" aria-hidden="true"><Bot size={14}/></span><p><LoaderCircle size={15} className="spin"/> {t("Yozmoqda…")}</p></div>}
      </div>

      <div className="support-prompts" aria-label={t("Tezkor savollar")}>
        {prompts.map((prompt) => (
          <button key={prompt} type="button" disabled={pending} onClick={() => void ask(t(prompt))}>{t(prompt)}</button>
        ))}
      </div>

      <form className="support-compose" onSubmit={onSubmit}>
        <label className="sr-only" htmlFor={`${panelId}-input`}>{t("Xabaringiz")}</label>
        <textarea
          id={`${panelId}-input`}
          ref={input}
          rows={2}
          maxLength={1200}
          value={draft}
          disabled={pending}
          placeholder={t("Savolingizni yozing…")}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void ask(draft);
            }
          }}
        />
        <button type="submit" className="btn btn-primary support-send" disabled={pending || !draft.trim()} aria-label={t("Yuborish")}>
          <SendHorizontal size={17}/>
        </button>
      </form>
      {error && <p className="support-error" role="status">{error}</p>}
    </section>}
  </>;
}

/** Opens the floating support chat from links such as the footer. */
export function openSupportChat() {
  window.dispatchEvent(new Event("camoon:support-open"));
}
