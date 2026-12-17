"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Save,
  Server,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { AutoSaveBadge } from "@/components/ui/AutoSaveBadge";
import { useAutoSave } from "@/lib/useAutoSave";
import {
  ADMIN_ROLES,
  ROLE_LABELS,
  SCANNER_TYPES,
  type AdminRole,
  type ScannerType,
} from "@/lib/constants";
import type { PublicAdmin } from "@/lib/types";
import { initialsOf } from "@/lib/format";

type SettingsMap = Record<string, string | boolean>;

export function SettingsPanel({
  initialSettings,
  initialAdmins,
  currentAdminId,
}: {
  initialSettings: SettingsMap;
  initialAdmins: PublicAdmin[];
  currentAdminId: number;
}) {
  const [tab, setTab] = useState<"portal" | "smtp" | "team">("portal");

  return (
    <div className="space-y-4">
      <header>
        <p className="eyebrow">Master admin</p>
        <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
          Settings & team
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          Conference defaults, email delivery and who can access the console.
        </p>
      </header>

      <div className="inline-flex w-full rounded-full border border-line bg-surface p-1 shadow-sm sm:w-auto">
        {[
          { key: "portal", label: "Portal", icon: ShieldCheck },
          { key: "smtp", label: "Email", icon: Server },
          { key: "team", label: "Team", icon: Users },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[12.5px] font-semibold transition sm:flex-none ${
              tab === item.key
                ? "bg-frost text-[#0A0B0E] shadow-sm"
                : "text-muted hover:bg-mist hover:text-primary"
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === "portal" && <PortalSettings initial={initialSettings} />}
      {tab === "smtp" && <SmtpSettings initial={initialSettings} />}
      {tab === "team" && (
        <TeamSettings initial={initialAdmins} currentAdminId={currentAdminId} />
      )}
    </div>
  );
}

function useSaveState() {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return { saving, setSaving, message, setMessage, error, setError };
}

function PortalSettings({ initial }: { initial: SettingsMap }) {
  const [activeDay, setActiveDay] = useState(String(initial.active_day ?? "1"));
  const [portalUrl, setPortalUrl] = useState(String(initial.portal_url ?? ""));
  const [wifi, setWifi] = useState(String(initial.campus_wifi ?? ""));
  const [notes, setNotes] = useState(String(initial.conference_notes ?? ""));
  const { saving, setSaving, message, setMessage, error, setError } = useSaveState();
  const autoSave = useAutoSave();

  function autoSavePortal(
    next: { active_day: string; portal_url: string; campus_wifi: string; conference_notes: string },
    delay = 400,
  ) {
    autoSave.schedule(async () => {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          active_day: next.active_day,
          portal_url: next.portal_url.trim(),
          campus_wifi: next.campus_wifi,
          conference_notes: next.conference_notes,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        const msg = data.error || "Could not save settings.";
        setError(msg);
        return msg;
      }
      setError(null);
      return null;
    }, delay);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          active_day: activeDay,
          portal_url: portalUrl.trim(),
          campus_wifi: wifi,
          conference_notes: notes,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not save settings.");
        return;
      }
      setMessage("Portal settings saved.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card max-w-2xl p-5">
      <h2 className="text-[17px] font-bold tracking-tight text-primary">
        Conference defaults
      </h2>
      <p className="mt-1 text-[11.5px] leading-5 text-muted">
        The active day drives the public schedule, meal windows, attendance
        counters and every portal screen.
      </p>
      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="settings-panel-1" className="label">Active conference day</label>
          <select id="settings-panel-1"
            className="select"
            value={activeDay}
            onChange={(event) => {
              const next = event.target.value;
              setActiveDay(next);
              autoSavePortal(
                { active_day: next, portal_url: portalUrl, campus_wifi: wifi, conference_notes: notes },
                0,
              );
            }}
          >
            <option value="1">Day 1 · Friday, Dec 18</option>
            <option value="2">Day 2 · Saturday, Dec 19</option>
            <option value="3">Day 3 · Sunday, Dec 20</option>
          </select>
          <p className="mt-1 text-[10.5px] text-subtle">
            Outside Dec 18–20 the app uses this override. On the real conference
            dates it follows the calendar automatically.
          </p>
        </div>
        <div>
          <label htmlFor="settings-panel-2" className="label">Portal URL</label>
          <input id="settings-panel-2"
            className="input"
            value={portalUrl}
            onChange={(event) => {
              const next = event.target.value;
              setPortalUrl(next);
              autoSavePortal({
                active_day: activeDay,
                portal_url: next,
                campus_wifi: wifi,
                conference_notes: notes,
              });
            }}
            placeholder="http://192.168.1.20:3000"
          />
          <p className="mt-1 text-[10.5px] text-subtle">
            Used in welcome emails so delegates can tap straight through.
          </p>
        </div>
        <div>
          <label htmlFor="settings-panel-3" className="label">Campus Wi-Fi</label>
          <input id="settings-panel-3"
            className="input"
            value={wifi}
            onChange={(event) => {
              const next = event.target.value;
              setWifi(next);
              autoSavePortal({
                active_day: activeDay,
                portal_url: portalUrl,
                campus_wifi: next,
                conference_notes: notes,
              });
            }}
          />
        </div>
        <div>
          <label htmlFor="settings-panel-4" className="label">Conference notes</label>
          <textarea id="settings-panel-4"
            className="textarea min-h-[80px]"
            value={notes}
            onChange={(event) => {
              const next = event.target.value;
              setNotes(next);
              autoSavePortal({
                active_day: activeDay,
                portal_url: portalUrl,
                campus_wifi: wifi,
                conference_notes: next,
              });
            }}
          />
        </div>
      </div>
      <Status error={error} message={message} />
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" className="btn-primary btn-sm" disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {saving ? "Saving…" : "Save portal settings"}
        </button>
        <AutoSaveBadge status={autoSave.status} />
      </div>
    </form>
  );
}

function SmtpSettings({ initial }: { initial: SettingsMap }) {
  const [host, setHost] = useState(String(initial.smtp_host ?? ""));
  const [port, setPort] = useState(String(initial.smtp_port ?? "587"));
  const [secure, setSecure] = useState(initial.smtp_secure === "true");
  const [user, setUser] = useState(String(initial.smtp_user ?? ""));
  const [fromName, setFromName] = useState(String(initial.smtp_from_name ?? ""));
  const [fromEmail, setFromEmail] = useState(String(initial.smtp_from_email ?? ""));
  const [subject, setSubject] = useState(String(initial.email_subject ?? ""));
  const [password, setPassword] = useState("");
  const [clearPassword, setClearPassword] = useState(false);
  const { saving, setSaving, message, setMessage, error, setError } = useSaveState();
  const autoSave = useAutoSave();
  const passwordSet = Boolean(initial.smtp_pass_set);

  function autoSaveSmtp(
    next: {
      host: string;
      port: string;
      secure: boolean;
      user: string;
      fromName: string;
      fromEmail: string;
      subject: string;
      clearPassword?: boolean;
    },
    delay = 400,
  ) {
    autoSave.schedule(async () => {
      const payload: Record<string, string> = {
        smtp_host: next.host.trim(),
        smtp_port: next.port.trim(),
        smtp_secure: next.secure ? "true" : "false",
        smtp_user: next.user.trim(),
        smtp_from_name: next.fromName.trim(),
        smtp_from_email: next.fromEmail.trim(),
        email_subject: next.subject.trim(),
      };
      if (next.clearPassword) payload.smtp_clear_password = "true";
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        const msg = data.error || "Could not save email settings.";
        setError(msg);
        return msg;
      }
      if (next.clearPassword) setClearPassword(false);
      setError(null);
      return null;
    }, delay);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload: Record<string, string> = {
        smtp_host: host.trim(),
        smtp_port: port.trim(),
        smtp_secure: secure ? "true" : "false",
        smtp_user: user.trim(),
        smtp_from_name: fromName.trim(),
        smtp_from_email: fromEmail.trim(),
        email_subject: subject.trim(),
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
        setError(data.error || "Could not save email settings.");
        return;
      }
      setPassword("");
      setClearPassword(false);
      setMessage("Email settings saved.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="card max-w-2xl p-5">
      <h2 className="text-[17px] font-bold tracking-tight text-primary">SMTP delivery</h2>
      <p className="mt-1 text-[11.5px] leading-5 text-muted">
        The app password is encrypted at rest and never shown again. Leave it
        blank to keep the saved one.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="settings-panel-5" className="label">Host</label>
          <input id="settings-panel-5"
            className="input"
            value={host}
            onChange={(event) => {
              const next = event.target.value;
              setHost(next);
              autoSaveSmtp({ host: next, port, secure, user, fromName, fromEmail, subject });
            }}
            placeholder="smtp.gmail.com"
          />
        </div>
        <div>
          <label htmlFor="settings-panel-6" className="label">Port</label>
          <input id="settings-panel-6"
            className="input"
            value={port}
            onChange={(event) => {
              const next = event.target.value;
              setPort(next);
              autoSaveSmtp({ host, port: next, secure, user, fromName, fromEmail, subject });
            }}
          />
        </div>
        <div>
          <label htmlFor="settings-panel-7" className="label">Username</label>
          <input id="settings-panel-7"
            className="input"
            value={user}
            onChange={(event) => {
              const next = event.target.value;
              setUser(next);
              autoSaveSmtp({ host, port, secure, user: next, fromName, fromEmail, subject });
            }}
          />
        </div>
        <div>
          <label htmlFor="settings-panel-8" className="label">App password</label>
          <input id="settings-panel-8"
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={passwordSet ? "•••••••• (saved)" : "Not set"}
            autoComplete="new-password"
          />
          <p className={`mt-1 text-[10.5px] leading-4 ${password ? "font-semibold text-amber-300" : "text-subtle"}`}>
            {password ? "Not saved yet: press the save button below." : "Saved only when you press the save button."}
          </p>
        </div>
        <div>
          <label htmlFor="settings-panel-9" className="label">From name</label>
          <input id="settings-panel-9"
            className="input"
            value={fromName}
            onChange={(event) => {
              const next = event.target.value;
              setFromName(next);
              autoSaveSmtp({ host, port, secure, user, fromName: next, fromEmail, subject });
            }}
          />
        </div>
        <div>
          <label htmlFor="settings-panel-10" className="label">From email</label>
          <input id="settings-panel-10"
            className="input"
            value={fromEmail}
            onChange={(event) => {
              const next = event.target.value;
              setFromEmail(next);
              autoSaveSmtp({ host, port, secure, user, fromName, fromEmail: next, subject });
            }}
          />
        </div>
      </div>
      <div>
        <label htmlFor="settings-panel-11" className="label mt-3">Welcome email subject</label>
        <input id="settings-panel-11"
          className="input"
          value={subject}
          onChange={(event) => {
            const next = event.target.value;
            setSubject(next);
            autoSaveSmtp({ host, port, secure, user, fromName, fromEmail, subject: next });
          }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-[12px] text-secondary">
          <input
            type="checkbox"
            checked={secure}
            onChange={(event) => {
              const next = event.target.checked;
              setSecure(next);
              autoSaveSmtp({ host, port, secure: next, user, fromName, fromEmail, subject }, 0);
            }}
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
              if (next) {
                autoSaveSmtp({ host, port, secure, user, fromName, fromEmail, subject, clearPassword: true }, 0);
              }
            }}
            className="h-4 w-4 rounded"
          />
          Clear saved password
        </label>
      </div>
      <Status error={error} message={message} />
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" className="btn-primary btn-sm" disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          {saving ? "Saving…" : "Save email settings"}
        </button>
        <AutoSaveBadge status={autoSave.status} />
      </div>
    </form>
  );
}

type AdminForm = {
  username: string;
  full_name: string;
  password: string;
  role: AdminRole;
  scanner_type: ScannerType;
};

function TeamSettings({
  initial,
  currentAdminId,
}: {
  initial: PublicAdmin[];
  currentAdminId: number;
}) {
  const [admins, setAdmins] = useState(initial);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PublicAdmin | null>(null);
  const [form, setForm] = useState<AdminForm>({
    username: "",
    full_name: "",
    password: "",
    role: "SECRETARIAT_ADMIN",
    scanner_type: "GATE",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PublicAdmin | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const autoSave = useAutoSave();

  function openCreate() {
    autoSave.reset();
    setEditing(null);
    setForm({
      username: "",
      full_name: "",
      password: "",
      role: "SECRETARIAT_ADMIN",
      scanner_type: "GATE",
    });
    setError(null);
    setOpen(true);
  }

  function openEdit(admin: PublicAdmin) {
    autoSave.reset();
    setEditing(admin);
    setForm({
      username: admin.username,
      full_name: admin.full_name,
      password: "",
      role: admin.role,
      scanner_type: admin.scanner_type ?? "GATE",
    });
    setError(null);
    setOpen(true);
  }

  function persistAdminEdit(next: AdminForm, delay = 400) {
    if (!editing) return;
    const targetId = editing.id;
    if (!next.username.trim() || !next.full_name.trim()) {
      setError("Username and full name are required.");
      autoSave.cancel();
      return;
    }
    setError(null);
    autoSave.schedule(async () => {
      const payload: Record<string, unknown> = {
        username: next.username.trim(),
        full_name: next.full_name.trim(),
        role: next.role,
        scanner_type: next.role === "SCANNER_ADMIN" ? next.scanner_type : null,
      };
      // Passwords are never auto-saved; see finishEdit().
      const response = await fetch(`/api/admin/admins/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        admin?: PublicAdmin;
        error?: string;
      };
      if (!response.ok || !data.admin) {
        const msg = data.error || "Could not save the admin.";
        setError(msg);
        return msg;
      }
      setEditing((current) => (current?.id === targetId ? data.admin! : current));
      setAdmins((current) =>
        current.map((item) => (item.id === data.admin!.id ? data.admin! : item)),
      );
      return null;
    }, delay);
  }

  function updateAdminForm(patch: Partial<AdminForm>, immediate = false) {
    setForm((current) => {
      const next = { ...current, ...patch };
      if (editing) persistAdminEdit(next, immediate ? 0 : 400);
      return next;
    });
  }

  /** "Done" on an existing account: a typed password is saved only here. */
  async function finishEdit() {
    if (!editing) return;
    if (form.password) {
      if (form.password.length < 10) {
        setError("New password must be at least 10 characters.");
        return;
      }
      setSaving(true);
      try {
        const response = await fetch(`/api/admin/admins/${editing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: form.password }),
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) {
          setError(data.error || "Could not change the password.");
          return;
        }
        setFlash(`Password changed for ${editing.username}.`);
        window.setTimeout(() => setFlash(null), 4000);
      } catch {
        setError("Could not reach the server.");
        return;
      } finally {
        setSaving(false);
      }
    }
    autoSave.reset();
    setOpen(false);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (editing) return void finishEdit();
    setError(null);
    if (!form.username.trim() || !form.full_name.trim()) {
      return setError("Username and full name are required.");
    }
    if (form.password.length < 10) {
      return setError("Password must be at least 10 characters.");
    }
    if (form.role === "SCANNER_ADMIN" && !form.scanner_type) {
      return setError("Choose a scanner type.");
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        role: form.role,
        scanner_type: form.role === "SCANNER_ADMIN" ? form.scanner_type : null,
      };
      payload.password = form.password;
      const response = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        admin?: PublicAdmin;
        error?: string;
      };
      if (!response.ok || !data.admin) {
        setError(data.error || "Could not save the admin.");
        return;
      }
      setAdmins((current) => [...current, data.admin!]);
      setOpen(false);
      setFlash("Team member added.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/admin/admins/${deleting.id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not delete the account.");
        setDeleting(null);
        return;
      }
      setAdmins((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      setFlash("Account removed.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold tracking-tight text-primary">Admin accounts</h2>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Master Admins manage everything. Secretariat run the conference.
            Scanner volunteers only see their scanner.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary btn-sm">
          <UserPlus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {flash && (
        <p className="flex items-center gap-1.5 rounded-xl border border-emerald-brand/30 bg-emerald-brand/10 px-4 py-2.5 text-[12px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" /> {flash}
        </p>
      )}
      {error && !open && (
        <p className="flex items-start gap-1.5 rounded-xl border border-alert/20 bg-alert/[0.06] px-4 py-2.5 text-[12px] text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      <div className="card overflow-hidden">
        <div className="divide-y divide-line">
          {admins.map((admin) => (
            <div key={admin.id} className="flex items-center gap-3 px-5 py-3.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy-950 text-[11px] font-bold text-cyan-brand">
                {initialsOf(admin.full_name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-primary">
                  {admin.full_name}
                  {admin.id === currentAdminId && (
                    <span className="ml-1.5 pill bg-cyan-pale text-cyan-brand">You</span>
                  )}
                </p>
                <p className="truncate text-[10.5px] text-subtle">
                  @{admin.username} · {ROLE_LABELS[admin.role]}
                  {admin.role === "SCANNER_ADMIN" && admin.scanner_type
                    ? ` · ${admin.scanner_type.toLowerCase()}`
                    : ""}
                </p>
              </div>
              {admin.person_id ? (
                <a href="/admin/delegates" className="shrink-0 text-[10.5px] font-semibold text-subtle underline-offset-2 hover:text-primary hover:underline">
                  Managed from People
                </a>
              ) : (
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(admin)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-mist hover:text-primary"
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(admin)}
                  disabled={admin.id === currentAdminId}
                  className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-alert/10 hover:text-alert disabled:opacity-30"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit team member" : "Add team member"}
        subtitle={
          editing
            ? "Leave the password blank to keep the current one."
            : "Scanner accounts are locked to their assigned scanner."
        }
        footer={
          <div className="flex items-center justify-between gap-3">
            {editing ? (
              <AutoSaveBadge status={autoSave.status} idleLabel="Changes save as you type" />
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {editing ? (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  disabled={saving}
                  onClick={() => void finishEdit()}
                >
                  {form.password ? "Change password" : "Done"}
                </button>
              ) : (
                <>
                  <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" form="admin-form" className="btn-primary btn-sm" disabled={saving}>
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                    {saving ? "Saving…" : "Add account"}
                  </button>
                </>
              )}
            </div>
          </div>
        }
      >
        <form id="admin-form" onSubmit={save} className="space-y-3">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[12px] text-red-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-panel-12" className="label">Full name *</label>
              <input id="settings-panel-12"
                className="input"
                value={form.full_name}
                onChange={(event) => updateAdminForm({ full_name: event.target.value })}
                required
              />
            </div>
            <div>
              <label htmlFor="settings-panel-13" className="label">Username *</label>
              <input id="settings-panel-13"
                className="input"
                value={form.username}
                onChange={(event) => updateAdminForm({ username: event.target.value })}
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor="settings-panel-14" className="label">
              {editing ? "New password (optional)" : "Password *"}
            </label>
            <input id="settings-panel-14"
              className="input"
              type="password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              autoComplete="new-password"
              placeholder={editing ? "Leave blank to keep" : "At least 10 characters"}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-panel-15" className="label">Role</label>
              <select id="settings-panel-15"
                className="select"
                value={form.role}
                onChange={(event) =>
                  updateAdminForm({ role: event.target.value as AdminRole }, true)
                }
              >
                {ADMIN_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>
            {form.role === "SCANNER_ADMIN" && (
              <div>
                <label htmlFor="settings-panel-16" className="label">Scanner</label>
                <select id="settings-panel-16"
                  className="select"
                  value={form.scanner_type}
                  onChange={(event) =>
                    updateAdminForm({ scanner_type: event.target.value as ScannerType }, true)
                  }
                >
                  {SCANNER_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type.toLowerCase()}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <p className="flex items-start gap-1.5 text-[10.5px] leading-4 text-subtle">
            <Lock className="mt-0.5 h-3 w-3 shrink-0" />
            Passwords are stored as salted scrypt hashes.
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete account?"
        message={
          deleting
            ? `Delete ${deleting.full_name} (@${deleting.username})? They will be signed out and lose access immediately.`
            : ""
        }
        confirmLabel="Delete account"
        danger
        busy={deleteBusy}
        onConfirm={remove}
      />
    </div>
  );
}

function Status({ error, message }: { error: string | null; message: string | null }) {
  if (!error && !message) return null;
  return (
    <p
      className={`mt-3 flex items-start gap-1.5 text-[11.5px] ${
        error ? "text-alert" : "text-emerald-300"
      }`}
    >
      {error ? (
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      )}
      {error || message}
    </p>
  );
}
