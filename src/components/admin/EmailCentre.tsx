"use client";

import { reveal } from "@/lib/reveal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  Eye,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  Server,
  Settings2,
  Smartphone,
  X,
} from "lucide-react";
import { formatDateTime } from "@/lib/time";
import { AutoSaveBadge } from "@/components/ui/AutoSaveBadge";
import { useAutoSave } from "@/lib/useAutoSave";
import { initialsOf } from "@/lib/format";
import { PERSON_SHORT, PERSON_TYPES, type PersonType } from "@/lib/constants";

type EmailRow = {
  id: number;
  delegate_code: string;
  full_name: string;
  email: string;
  email_sent: number;
  email_sent_at: string | null;
  person_type: PersonType;
};

type SettingsMap = Record<string, string | boolean>;

export function EmailCentre({
  initialRows,
  initialSettings,
  canManageSmtp = true,
  initialSelectedId,
}: {
  initialRows: EmailRow[];
  initialSettings: SettingsMap;
  canManageSmtp?: boolean;
  initialSelectedId?: number;
}) {
  const [rows, setRows] = useState(initialRows);
  const [selectedId, setSelectedId] = useState<number | null>(
    initialSelectedId ?? initialRows[0]?.id ?? null,
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [tab, setTab] = useState<"dispatch" | "smtp">("dispatch");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<PersonType | "">("");
  const [sending, setSending] = useState<number | null>(null);
  const [bulk, setBulk] = useState<{
    running: boolean;
    done: number;
    total: number;
    failed: number;
  }>({ running: false, done: 0, total: 0, failed: 0 });
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [offline, setOffline] = useState<{
    html: string;
    passDataUrl: string;
    filename: string;
  } | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  // Bring a delegate chosen from the delegates page into view in the long list.
  useEffect(() => {
    if (!initialSelectedId) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-id="${initialSelectedId}"]`);
    if (list && row) list.scrollTop = row.offsetTop - list.offsetTop;
  }, [initialSelectedId]);

  const selected = useMemo(
    () => rows.find((row) => row.id === selectedId) ?? null,
    [rows, selectedId],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (row) =>
        (!typeFilter || row.person_type === typeFilter) &&
        (!q ||
          row.full_name.toLowerCase().includes(q) ||
          row.delegate_code.toLowerCase().includes(q) ||
          row.email.toLowerCase().includes(q)),
    );
  }, [rows, query, typeFilter]);
  // "Send all" follows the type chosen above the list, not the search box.
  const inScope = rows.filter(
    (row) => row.email_sent === 0 && (!typeFilter || row.person_type === typeFilter),
  );
  // People with no address cannot be emailed: skip them instead of counting failures.
  const unsent = inScope.filter((row) => row.email.includes("@"));
  const noEmail = inScope.length - unsent.length;
  const totalSent = rows.filter((row) => row.email_sent === 1).length;

  function flash(kind: "ok" | "error", text: string) {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 4200);
  }

  const loadPreview = useCallback(async (id: number) => {
    setPreviewBusy(true);
    setPreview(null);
    try {
      const response = await fetch(`/api/admin/emails/preview/${id}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as { html?: string; error?: string };
      if (!response.ok || !data.html) {
        setPreview(
          `<div style="font-family:sans-serif;padding:24px;color:#A61B1B">${data.error || "Could not build the preview."}</div>`,
        );
        return;
      }
      setPreview(data.html);
    } catch {
      setPreview(
        '<div style="font-family:sans-serif;padding:24px;color:#A61B1B">Could not reach the server.</div>',
      );
    } finally {
      setPreviewBusy(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) void loadPreview(selectedId);
  }, [selectedId, loadPreview]);

  async function sendOne(row: EmailRow) {
    setSending(row.id);
    try {
      const response = await fetch(`/api/admin/emails/send/${row.id}`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        sentAt?: string;
      };
      if (!response.ok || !data.ok) {
        flash("error", data.error || "Email could not be sent.");
        return false;
      }
      setRows((current) =>
        current.map((item) =>
          item.id === row.id
            ? { ...item, email_sent: 1, email_sent_at: data.sentAt ?? new Date().toISOString() }
            : item,
        ),
      );
      flash("ok", `Email sent to ${row.full_name}.`);
      return true;
    } catch {
      flash("error", "Could not reach the server.");
      return false;
    } finally {
      setSending(null);
    }
  }

  async function sendAll() {
    if (unsent.length === 0) return;
    setBulk({ running: true, done: 0, total: unsent.length, failed: 0 });
    // Closing the tab stops the run, so ask before it happens.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    let failed = 0;
    let streak = 0;
    let attempted = 0;
    for (let index = 0; index < unsent.length; index += 1) {
      const row = unsent[index];
      const ok = await sendOne(row);
      attempted += 1;
      streak = ok ? 0 : streak + 1;
      if (!ok) failed += 1;
      setBulk((current) => ({ ...current, done: index + 1, failed }));
      // Several failures in a row means the server or password is wrong;
      // carrying on can get the mail account locked.
      if (streak >= 3) break;
      if (index < unsent.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
    window.removeEventListener("beforeunload", warn);
    setBulk((current) => ({ ...current, running: false }));
    const stopped = attempted < unsent.length;
    flash(
      failed === 0 ? "ok" : "error",
      failed === 0
        ? `All ${unsent.length} emails sent.`
        : stopped
          ? `Stopped after repeated failures: ${attempted - failed} sent, ${unsent.length - attempted + failed} still to send. Check the SMTP settings.`
          : `${unsent.length - failed} sent, ${failed} failed. Check the SMTP settings.`,
    );
  }

  async function openOffline(row: EmailRow) {
    try {
      const response = await fetch(`/api/admin/emails/offline/${row.id}`, {
        method: "POST",
        cache: "no-store",
      });
      const data = (await response.json()) as {
        html?: string;
        passDataUrl?: string;
        filename?: string;
        error?: string;
      };
      if (!response.ok || !data.html) {
        flash("error", data.error || "Could not build the offline email.");
        return;
      }
      setOffline({
        html: data.html,
        passDataUrl: data.passDataUrl || "",
        filename: data.filename || "gate-pass.png",
      });
    } catch {
      flash("error", "Could not reach the server.");
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Communication</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Email dispatch
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {totalSent}/{rows.length} welcome emails sent. Each contains the gate
            pass, ID and a new PIN (and a new staff password for anyone with a
            staff login). Sending again replaces the old ones.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-line bg-surface p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setTab("dispatch")}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                tab === "dispatch" ? "bg-frost text-[#0A0B0E]" : "text-muted"
              }`}
            >
              Dispatch
            </button>
            {canManageSmtp && (
              <button
                type="button"
                onClick={() => setTab("smtp")}
                className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                  tab === "smtp" ? "bg-frost text-[#0A0B0E]" : "text-muted"
                }`}
              >
                SMTP
              </button>
            )}
          </div>
        </div>
      </header>

      {toast && (
        <div
          ref={reveal}
          key={toast.text}
          style={{ scrollMarginTop: 84 }}
          className={`flex items-start gap-2 rounded-xl px-4 py-2.5 text-[12px] font-medium ${
            toast.kind === "ok"
              ? "border border-emerald-brand/30 bg-emerald-brand/10 text-emerald-300"
              : "border border-alert/20 bg-alert/[0.06] text-red-300"
          }`}
        >
          {toast.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          {toast.text}
        </div>
      )}

      {tab === "smtp" && canManageSmtp ? (
        <SmtpSettings initial={initialSettings} onSaved={(text) => flash("ok", text)} />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {(["", ...PERSON_TYPES] as const).map((type) => (
              <button
                key={type || "ALL"}
                type="button"
                aria-pressed={typeFilter === type}
                disabled={bulk.running}
                onClick={() => setTypeFilter(type)}
                className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition ${
                  typeFilter === type
                    ? "border-frost bg-frost text-[#0A0B0E]"
                    : "border-line bg-surface text-muted hover:bg-mist"
                }`}
              >
                {type ? PERSON_SHORT[type] : "Everyone"} ·{" "}
                {type ? rows.filter((row) => row.person_type === type).length : rows.length}
              </button>
            ))}
          </div>

          <section className="card p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-primary">
                  {unsent.length === 0
                    ? "Everyone listed has their welcome email."
                    : `${unsent.length} ${unsent.length === 1 ? "person still needs" : "people still need"} an email.`}
                </p>
                <p className="mt-0.5 text-[11px] text-subtle">
                  Sends one at a time with a 1.5-second gap so SMTP providers do not
                  rate-limit the burst.
                </p>
                {noEmail > 0 && (
                  <p className="mt-0.5 text-[11px] text-amber-300">
                    {noEmail} {noEmail === 1 ? "person has" : "people have"} no email address and
                    will be skipped. Add one in People, or print their pass at the desk.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => void sendAll()}
                disabled={unsent.length === 0 || bulk.running}
                className="btn-primary btn-sm shrink-0"
              >
                {bulk.running ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {bulk.running
                  ? `Sending ${bulk.done}/${bulk.total}…`
                  : `Send all unsent (${unsent.length})`}
              </button>
            </div>
            {bulk.total > 0 && (
              <div className="mt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-mist">
                  <div
                    className="h-full rounded-full bg-cyan-brand transition-all"
                    style={{ width: `${Math.round((bulk.done / bulk.total) * 100)}%` }}
                  />
                </div>
                <p className="mt-1 text-[10.5px] text-subtle">
                  {bulk.done} of {bulk.total} processed
                  {bulk.failed > 0 ? ` · ${bulk.failed} failed` : ""}
                </p>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_1fr]">
            <section className="card overflow-hidden">
              <div className="border-b border-line p-3">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
                  <input
                    className="input py-2 pl-9 text-[12px]"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search people…"
                    aria-label="Search people"
                  />
                </div>
              </div>
              <div ref={listRef} className="max-h-[600px] divide-y divide-line overflow-y-auto">
                {filtered.map((row) => (
                  <button
                    key={row.id}
                    data-id={row.id}
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition ${
                      selectedId === row.id ? "bg-cyan-pale/70" : "hover:bg-mist/60"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                        row.email_sent === 1
                          ? "bg-emerald-brand/10 text-emerald-400"
                          : "bg-mist text-subtle"
                      }`}
                    >
                      {row.email_sent === 1 ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        initialsOf(row.full_name)
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-semibold text-primary">
                        {row.full_name}
                      </span>
                      <span className="block truncate text-[10.5px] text-subtle">
                        {row.delegate_code} · {row.email}
                      </span>
                    </span>
                  </button>
                ))}
                {filtered.length === 0 && (
                  <p className="px-4 py-12 text-center text-[12px] text-subtle">
                    Nobody matches.
                  </p>
                )}
              </div>
            </section>

            <section className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-primary">
                    {selected ? selected.full_name : "Select a person"}
                  </p>
                  <p className="truncate text-[10.5px] text-subtle">
                    {selected
                      ? selected.email_sent === 1
                        ? `Sent ${formatDateTime(selected.email_sent_at)}`
                        : "Not sent yet"
                      : "Live preview updates instantly"}
                  </p>
                </div>
                {selected && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void loadPreview(selected.id)}
                      className="btn-secondary btn-sm"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${previewBusy ? "animate-spin" : ""}`} />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => void openOffline(selected)}
                      className="btn-secondary btn-sm"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Offline
                    </button>
                    <button
                      type="button"
                      onClick={() => void sendOne(selected)}
                      disabled={sending === selected.id || bulk.running}
                      className="btn-primary btn-sm"
                    >
                      {sending === selected.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      {selected.email_sent === 1 ? "Resend" : "Send"}
                    </button>
                  </div>
                )}
              </div>
              <div className="bg-mist/50 p-3 sm:p-4">
                {previewBusy && !preview ? (
                  <div className="grid h-[520px] place-items-center rounded-xl border border-line bg-surface">
                    <span className="inline-flex items-center gap-2 text-[12px] text-subtle">
                      <Loader2 className="h-4 w-4 animate-spin" /> Building live preview…
                    </span>
                  </div>
                ) : preview ? (
                  <iframe
                    title="Email preview"
                    srcDoc={preview}
                    sandbox="allow-same-origin"
                    className="h-[560px] w-full rounded-xl border border-line bg-surface"
                  />
                ) : (
                  <div className="grid h-[520px] place-items-center rounded-xl border border-line bg-surface">
                    <span className="inline-flex items-center gap-2 text-[12px] text-subtle">
                      <Eye className="h-4 w-4" /> Choose a delegate to preview their email.
                    </span>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {offline && (
        <div className="fixed inset-0 z-[85] !mt-0 flex items-end justify-center sm:items-center sm:p-5">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in bg-black/65 backdrop-blur-md"
            aria-label="Close"
            onClick={() => setOffline(null)}
          />
          <div className="animate-scale-in relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#0F1014]/95 shadow-2xl backdrop-blur-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[17px] font-bold tracking-tight text-primary">
                  Offline fallback
                </h2>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  Copy the email into your mail app and attach the PNG pass.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOffline(null)}
                className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-mist"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(offline.html);
                      flash("ok", "Email HTML copied.");
                    } catch {
                      flash("error", "Copy failed. Open the preview and copy manually.");
                    }
                  }}
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  Copy HTML
                </button>
                {offline.passDataUrl && (
                  <a
                    href={offline.passDataUrl}
                    download={offline.filename}
                    className="btn-secondary btn-sm"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PNG pass
                  </a>
                )}
              </div>
              <iframe
                title="Offline email preview"
                srcDoc={offline.html}
                sandbox="allow-same-origin"
                className="mt-4 h-[460px] w-full rounded-xl border border-line"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SmtpSettings({
  initial,
  onSaved,
}: {
  initial: SettingsMap;
  onSaved: (text: string) => void;
}) {
  const [form, setForm] = useState({
    smtp_host: String(initial.smtp_host ?? ""),
    smtp_port: String(initial.smtp_port ?? "587"),
    smtp_secure: initial.smtp_secure === "true",
    smtp_user: String(initial.smtp_user ?? ""),
    smtp_from_name: String(initial.smtp_from_name ?? "KWSMUN 7.0 Secretariat"),
    smtp_from_email: String(initial.smtp_from_email ?? "mun@kws.edu.np"),
    portal_url: String(initial.portal_url ?? ""),
    campus_wifi: String(initial.campus_wifi ?? ""),
    active_day: String(initial.active_day ?? "1"),
    email_subject: String(initial.email_subject ?? ""),
  });
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autoSave = useAutoSave();
  const passwordSet = Boolean(initial.smtp_pass_set);

  function autoSaveTab(
    next: typeof form,
    options?: { clear?: boolean; delay?: number },
  ) {
    autoSave.schedule(async () => {
      const payload: Record<string, string> = {
        smtp_host: next.smtp_host.trim(),
        smtp_port: next.smtp_port.trim(),
        smtp_secure: next.smtp_secure ? "true" : "false",
        smtp_user: next.smtp_user.trim(),
        smtp_from_name: next.smtp_from_name.trim(),
        smtp_from_email: next.smtp_from_email.trim(),
        portal_url: next.portal_url.trim(),
        campus_wifi: next.campus_wifi,
        active_day: next.active_day,
        email_subject: next.email_subject.trim(),
      };
      if (options?.clear) payload.smtp_clear_password = "true";
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        const msg = data.error || "Could not save SMTP settings.";
        setError(msg);
        return msg;
      }
      if (options?.clear) setClearPassword(false);
      setError(null);
      return null;
    }, options?.delay ?? 400);
  }

  function updateField<K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
    immediate = false,
  ) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      autoSaveTab(next, { delay: immediate ? 0 : 400 });
      return next;
    });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload: Record<string, string> = {
        smtp_host: form.smtp_host.trim(),
        smtp_port: form.smtp_port.trim(),
        smtp_secure: form.smtp_secure ? "true" : "false",
        smtp_user: form.smtp_user.trim(),
        smtp_from_name: form.smtp_from_name.trim(),
        smtp_from_email: form.smtp_from_email.trim(),
        portal_url: form.portal_url.trim(),
        campus_wifi: form.campus_wifi,
        active_day: form.active_day,
        email_subject: form.email_subject.trim(),
      };
      if (password.trim()) payload.smtp_pass = password.trim();
      if (clearPassword) payload.smtp_clear_password = "true";
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not save SMTP settings.");
        return;
      }
      setPassword("");
      setClearPassword(false);
      setMessage("SMTP settings saved.");
      onSaved("SMTP settings saved.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid grid-cols-1 gap-4 xl:grid-cols-[1.3fr_0.7fr]">
      <section className="card p-5">
        <div className="flex items-center gap-2">
          <Server className="h-4 w-4 text-cyan-brand" />
          <h2 className="text-[17px] font-bold tracking-tight text-primary">
            SMTP server
          </h2>
        </div>
        <p className="mt-1 text-[11.5px] leading-5 text-muted">
          Gmail and most providers require an app password, not your normal
          password. The app password is encrypted with the session secret.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="email-centre-1" className="label">Host</label>
            <input id="email-centre-1"
              className="input"
              value={form.smtp_host}
              onChange={(event) => updateField("smtp_host", event.target.value)}
              placeholder="smtp.gmail.com"
            />
          </div>
          <div>
            <label htmlFor="email-centre-2" className="label">Port</label>
            <input id="email-centre-2"
              className="input"
              value={form.smtp_port}
              onChange={(event) => updateField("smtp_port", event.target.value)}
              placeholder="587"
            />
          </div>
          <div>
            <label htmlFor="email-centre-3" className="label">Username</label>
            <input id="email-centre-3"
              className="input"
              value={form.smtp_user}
              onChange={(event) => updateField("smtp_user", event.target.value)}
              placeholder="you@gmail.com"
              autoComplete="off"
            />
          </div>
          <div>
            <label htmlFor="email-centre-4" className="label">App password</label>
            <input id="email-centre-4"
              className="input"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={passwordSet ? "•••••••• (saved)" : "Not set"}
              autoComplete="new-password"
            />
            <p className={`mt-1 text-[10.5px] leading-4 ${password ? "font-semibold text-amber-300" : "text-subtle"}`}>
              {password ? "Not saved yet: press Save settings." : "Saved only when you press Save settings."}
            </p>
          </div>
          <div>
            <label htmlFor="email-centre-5" className="label">From name</label>
            <input id="email-centre-5"
              className="input"
              value={form.smtp_from_name}
              onChange={(event) => updateField("smtp_from_name", event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="email-centre-6" className="label">From email</label>
            <input id="email-centre-6"
              className="input"
              value={form.smtp_from_email}
              onChange={(event) => updateField("smtp_from_email", event.target.value)}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-[12px] text-secondary">
            <input
              type="checkbox"
              checked={form.smtp_secure}
              onChange={(event) => updateField("smtp_secure", event.target.checked, true)}
              className="h-4 w-4 rounded"
            />
            Use TLS/SSL (port 465)
          </label>
          <label className="flex items-center gap-2 text-[12px] text-secondary">
            <input
              type="checkbox"
              checked={clearPassword}
              onChange={(event) => {
                const next = event.target.checked;
                setClearPassword(next);
                if (next) autoSaveTab(form, { clear: true, delay: 0 });
              }}
              className="h-4 w-4 rounded"
            />
            Clear saved password
          </label>
        </div>
      </section>

      <section className="card p-5">
        <div className="flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-cyan-brand" />
          <h2 className="text-[17px] font-bold tracking-tight text-primary">Portal</h2>
        </div>
        <div className="mt-4 space-y-3">
          <div>
            <label htmlFor="email-centre-7" className="label">Active conference day</label>
            <select id="email-centre-7"
              className="select"
              value={form.active_day}
              onChange={(event) => updateField("active_day", event.target.value, true)}
            >
              <option value="1">Day 1 · Dec 18</option>
              <option value="2">Day 2 · Dec 19</option>
              <option value="3">Day 3 · Dec 20</option>
            </select>
          </div>
          <div>
            <label htmlFor="email-centre-8" className="label">Portal URL</label>
            <input id="email-centre-8"
              className="input"
              value={form.portal_url}
              onChange={(event) => updateField("portal_url", event.target.value)}
              placeholder="http://192.168.1.20:3000"
            />
          </div>
          <div>
            <label htmlFor="email-centre-9" className="label">Campus Wi-Fi</label>
            <input id="email-centre-9"
              className="input"
              value={form.campus_wifi}
              onChange={(event) => updateField("campus_wifi", event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="email-centre-10" className="label">Email subject</label>
            <input id="email-centre-10"
              className="input"
              value={form.email_subject}
              onChange={(event) => updateField("email_subject", event.target.value)}
            />
          </div>
        </div>
        {error && (
          <p className="mt-3 flex items-start gap-1.5 text-[11.5px] text-alert">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {error}
          </p>
        )}
        {message && (
          <p className="mt-3 flex items-start gap-1.5 text-[11.5px] text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {message}
          </p>
        )}
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="submit" className="btn-primary btn-sm" disabled={saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {saving ? "Saving…" : "Save settings"}
          </button>
          <AutoSaveBadge status={autoSave.status} />
        </div>
      </section>
    </form>
  );
}
