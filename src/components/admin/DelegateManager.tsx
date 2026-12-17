"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  Loader2,
  Mail,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { Modal, ConfirmDialog } from "@/components/ui/Modal";
import { AutoSaveBadge } from "@/components/ui/AutoSaveBadge";
import { useAutoSave } from "@/lib/useAutoSave";
import type { Committee, Delegate } from "@/lib/types";
import {
  DIETARY_LABELS,
  PACKAGE_LABELS,
  PERSON_LABELS,
  PERSON_SHORT,
  PERSON_TYPES,
  TEAM_NAMES,
  type DietaryType,
  type PackageType,
  type PersonType,
} from "@/lib/constants";
import { PaymentControl } from "@/components/admin/PaymentControl";
import { RoleFields, type RoleValues } from "@/components/admin/people/RoleFields";
import { RoleTag } from "@/components/ui/RoleTag";

export type DelegateRow = Delegate & {
  days_present: number;
  days_list?: string | null;
  meals_total: number;
  meals_redeemed: number;
};

/** Same field names as the API, so the form is sent as it is. */
type FormValues = RoleValues & {
  full_name: string;
  email: string;
  phone: string;
  school: string;
  package_type: PackageType;
  dietary: DietaryType;
  allergy_medical_notes: string;
  bus_route: string;
  hostel_wing: string;
  room_number: string;
  guardian_contact: string;
};

type StaffLogin = { username: string; password: string };
type Counts = {
  total: number;
  residential: number;
  nonResidential: number;
  byType: Record<PersonType, number>;
  people: number;
};

const emptyForm: FormValues = {
  person_type: "DELEGATE",
  staff_access: "",
  full_name: "",
  email: "",
  phone: "",
  school: "",
  committee: "",
  portfolio: "",
  package_type: "RESIDENTIAL",
  dietary: "VEG",
  allergy_medical_notes: "",
  bus_route: "",
  hostel_wing: "",
  room_number: "",
  guardian_contact: "",
};

function formFromDelegate(delegate: Delegate): FormValues {
  const form = { ...emptyForm };
  for (const key of Object.keys(emptyForm) as Array<keyof FormValues>) {
    (form as Record<string, string>)[key] = delegate[key] ?? "";
  }
  return form;
}

/** The first thing wrong with the form, or null. The server checks again. */
function formProblem(values: FormValues): string | null {
  if (!values.full_name.trim()) return "Enter their full name.";
  if (!values.email.trim() || !values.email.includes("@")) return "Enter a valid email address.";
  if (!TEAM_NAMES[values.person_type] && !values.committee) return "Choose a committee.";
  if (values.person_type === "EB" && !values.portfolio) return "Choose a position: Chair, Vice-Chair or Director.";
  return null;
}

function StaffLoginCard({ login }: { login: StaffLogin }) {
  return (
    <div className="rounded-xl border border-cyan-brand/30 bg-mist/50 p-3">
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-subtle">
        Staff login — shown once
      </p>
      <p className="mt-1 break-all font-mono text-[13px] font-bold text-primary">
        {login.username} / {login.password}
      </p>
      <p className="mt-1 text-[10.5px] text-subtle">
        Sign in at /login. Emailing their credentials replaces this password.
      </p>
    </div>
  );
}

function Toast({
  message,
  kind,
}: {
  message: string;
  kind: "success" | "error";
}) {
  return (
    <div className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[90] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 sm:bottom-5 sm:left-auto sm:right-5 sm:top-auto sm:translate-x-0">
      <div
        className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 shadow-lift ${
          kind === "success"
            ? "bg-frost text-[#0A0B0E]"
            : "bg-alert text-white"
        }`}
      >
        {kind === "success" ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-brand" />
        ) : (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <p className="text-[12.5px] font-medium leading-5">{message}</p>
      </div>
    </div>
  );
}

export function DelegateManager({
  initialDelegates,
  committees,
  initialCounts,
  isMaster,
}: {
  initialDelegates: DelegateRow[];
  committees: Committee[];
  initialCounts: Counts;
  isMaster: boolean;
}) {
  const [delegates, setDelegates] = useState(initialDelegates);
  const [counts, setCounts] = useState(initialCounts);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<PersonType | "">("");
  const [committeeFilter, setCommitteeFilter] = useState("");
  const [packageFilter, setPackageFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [hostelFilter, setHostelFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; kind: "success" | "error" } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Delegate | null>(null);
  const [revealedPin, setRevealedPin] = useState<string | null>(null);
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<Delegate | null>(null);
  const [staffLogin, setStaffLogin] = useState<StaffLogin | null>(null);
  const autoSave = useAutoSave();

  const [deleting, setDeleting] = useState<Delegate | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    created: number;
    failed: Array<{ row: number; name: string; error: string }>;
  } | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);

  const showToast = useCallback((message: string, kind: "success" | "error" = "success") => {
    setToast({ message, kind });
    window.setTimeout(() => setToast(null), 3800);
  }, []);

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (typeFilter) params.set("type", typeFilter);
      if (committeeFilter) params.set("committee", committeeFilter);
      if (packageFilter) params.set("package", packageFilter);
      if (paymentFilter) params.set("payment", paymentFilter);
      if (hostelFilter) params.set("hostel", hostelFilter);
      try {
        const response = await fetch(`/api/admin/delegates?${params.toString()}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          showToast("Could not load the list.", "error");
          return;
        }
        const data = (await response.json()) as {
          delegates: DelegateRow[];
          counts: Counts;
        };
        setDelegates(data.delegates);
        setCounts(data.counts);
      } catch {
        showToast("Could not reach the server.", "error");
      } finally {
        setLoading(false);
      }
    },
    [committeeFilter, hostelFilter, packageFilter, paymentFilter, query, showToast, typeFilter],
  );

  useEffect(() => {
    const timer = setTimeout(() => void reload(true), 280);
    return () => clearTimeout(timer);
  }, [reload]);

  function openCreate() {
    autoSave.reset();
    setEditing(null);
    setStaffLogin(null);
    setForm(typeFilter && typeFilter !== "DELEGATE"
      ? { ...emptyForm, person_type: typeFilter, package_type: "NON_RESIDENTIAL" }
      : emptyForm);
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(delegate: Delegate) {
    autoSave.reset();
    setEditing(delegate);
    setRevealedPin(null);
    setStaffLogin(null);
    setForm(formFromDelegate(delegate));
    setFormError(null);
    setFormOpen(true);
  }

  function persistEdit(next: FormValues, delay = 400) {
    if (!editing) return;
    const targetId = editing.id;
    const problem = formProblem(next);
    if (problem) {
      setFormError(problem);
      autoSave.cancel();
      return;
    }
    setFormError(null);
    autoSave.schedule(async () => {
      const response = await fetch(`/api/admin/delegates/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = (await response.json()) as {
        delegate?: Delegate;
        error?: string;
        passWarning?: string | null;
        staffLogin?: StaffLogin | null;
      };
      if (!response.ok || !data.delegate) {
        const message = data.error || "Could not save the changes.";
        setFormError(message);
        return message;
      }
      // The window may have moved on to someone else while this was saving.
      setEditing((current) => (current?.id === targetId ? data.delegate! : current));
      if (data.staffLogin) setStaffLogin(data.staffLogin);
      setDelegates((current) =>
        current.map((item) =>
          item.id === data.delegate!.id ? { ...item, ...data.delegate! } : item,
        ),
      );
      if (data.passWarning) showToast(data.passWarning, "error");
      void reload(true);
      return null;
    }, delay);
  }

  function update<K extends keyof FormValues>(
    key: K,
    value: FormValues[K],
    immediate = false,
  ) {
    setForm((current) => {
      const next = { ...current, [key]: value };
      if (editing) persistEdit(next, immediate ? 0 : 400);
      return next;
    });
  }

  function updateFields(patch: Partial<FormValues>, immediate = false) {
    setForm((current) => {
      const next = { ...current, ...patch };
      if (editing) persistEdit(next, immediate ? 0 : 400);
      return next;
    });
  }

  function changeType(type: PersonType) {
    if (type === form.person_type) return;
    if (
      editing &&
      !window.confirm(
        `Change ${editing.full_name} to ${PERSON_LABELS[type]}? Their committee, position and any staff login are replaced.`,
      )
    ) {
      return;
    }
    const team = TEAM_NAMES[type] || TEAM_NAMES[form.person_type];
    updateFields(
      {
        person_type: type,
        // A country is not a position, and a team is not a committee.
        portfolio: "",
        committee: team ? "" : form.committee,
        staff_access: TEAM_NAMES[type] ? form.staff_access : "",
        ...(editing ? {} : { package_type: type === "DELEGATE" ? "RESIDENTIAL" : "NON_RESIDENTIAL" }),
      },
      true,
    );
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    const problem = formProblem(form);
    if (problem) return setFormError(problem);

    setSaving(true);
    try {
      const response = await fetch(
        editing ? `/api/admin/delegates/${editing.id}` : "/api/admin/delegates",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        },
      );
      const data = (await response.json()) as {
        delegate?: Delegate;
        error?: string;
        passWarning?: string | null;
        staffLogin?: StaffLogin | null;
      };
      if (!response.ok || !data.delegate) {
        setFormError(data.error || "Could not save.");
        return;
      }
      setFormOpen(false);
      setCreated(editing ? null : data.delegate);
      setStaffLogin(data.staffLogin ?? null);
      showToast(
        editing
          ? `${data.delegate.full_name} updated.`
          : `${data.delegate.full_name} added as ${data.delegate.delegate_code}.`,
      );
      if (data.passWarning) showToast(data.passWarning, "error");
      await reload(true);
    } catch {
      setFormError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      let response = await fetch(`/api/admin/delegates/${deleting.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json()) as {
          error?: string;
          requiresForce?: boolean;
        };
        if (response.status === 409 && data.requiresForce) {
          const confirmed = window.confirm(
            `${data.error ?? "This person has recorded activity."}\n\nDelete anyway?`,
          );
          if (!confirmed) return;
          response = await fetch(
            `/api/admin/delegates/${deleting.id}?force=true`,
            { method: "DELETE" },
          );
        }
      }
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        showToast(data.error || "Could not delete.", "error");
        return;
      }
      showToast(`${deleting.full_name} deleted.`);
      setDeleting(null);
      await reload(true);
    } catch {
      showToast("Could not reach the server.", "error");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function runImport(event: React.FormEvent) {
    event.preventDefault();
    if (!importFile) return showToast("Choose a CSV file first.", "error");
    setImporting(true);
    setImportResult(null);
    try {
      const data = new FormData();
      data.append("file", importFile);
      const response = await fetch("/api/admin/delegates/import", {
        method: "POST",
        body: data,
      });
      const result = (await response.json()) as {
        created?: number;
        failed?: Array<{ row: number; name: string; error: string }>;
        error?: string;
      };
      if (!response.ok) {
        showToast(result.error || "Import failed.", "error");
        return;
      }
      setImportResult({ created: result.created ?? 0, failed: result.failed ?? [] });
      showToast(`${result.created ?? 0} ${result.created === 1 ? "person" : "people"} imported.`);
      await reload(true);
    } catch {
      showToast("Import failed. Check the file and try again.", "error");
    } finally {
      setImporting(false);
    }
  }

  const committeeNames = useMemo(
    () => committees.map((committee) => committee.name),
    [committees],
  );

  async function resetStaffPassword(person: Delegate) {
    if (!window.confirm(`Issue a new staff password for ${person.full_name}? They will be signed out of the scanner.`)) return;
    try {
      const response = await fetch(`/api/admin/delegates/${person.id}/staff-password`, { method: "POST" });
      const data = (await response.json()) as { staffLogin?: StaffLogin; error?: string };
      if (!response.ok || !data.staffLogin) {
        showToast(data.error || "Could not issue a new password.", "error");
        return;
      }
      setStaffLogin(data.staffLogin);
    } catch {
      showToast("Could not reach the server.", "error");
    }
  }

  async function issuePin(delegate: Delegate): Promise<string | null> {
    try {
      const response = await fetch(`/api/admin/delegates/${delegate.id}/pin`, {
        method: "POST",
      });
      const data = (await response.json()) as { pin?: string; error?: string };
      if (!response.ok || !data.pin) {
        showToast(data.error || "Could not issue a new PIN.", "error");
        return null;
      }
      return data.pin;
    } catch {
      showToast("Could not reach the server.", "error");
      return null;
    }
  }

  // PINs are stored hashed, so "copy credentials" issues a fresh PIN.
  async function copyCredentials(delegate: Delegate) {
    if (
      !window.confirm(
        `Issue a new PIN for ${delegate.full_name}? Their current PIN will stop working.`,
      )
    ) {
      return;
    }
    const pin = await issuePin(delegate);
    if (!pin) return;
    const text = `${delegate.full_name} — ${delegate.delegate_code}\nPIN: ${pin}\nPortal: ${window.location.origin}/portal/login`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(`New PIN ${pin} — credentials copied.`);
    } catch {
      showToast(`New PIN: ${pin}`);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="eyebrow">Registration</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            People
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            {counts.total} delegates ({counts.residential} residential,{" "}
            {counts.nonResidential} non-residential) · {counts.byType.EB} EB · {counts.byType.OC} OC ·{" "}
            {counts.byType.VOLUNTEER} volunteers
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setImportOpen(true)} className="btn-secondary btn-sm">
            <Upload className="h-3.5 w-3.5" />
            Import CSV
          </button>
          <a href="/api/admin/export?type=delegates" className="btn-secondary btn-sm">
            <Download className="h-3.5 w-3.5" />
            Export
          </a>
          <button type="button" onClick={openCreate} className="btn-primary btn-sm">
            <Plus className="h-3.5 w-3.5" />
            Add person
          </button>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {(["", ...PERSON_TYPES] as const).map((type) => (
          <button
            key={type || "ALL"}
            type="button"
            aria-pressed={typeFilter === type}
            onClick={() => setTypeFilter(type)}
            className={`rounded-full border px-3.5 py-1.5 text-[12px] font-semibold transition ${
              typeFilter === type
                ? "border-frost bg-frost text-[#0A0B0E]"
                : "border-line bg-surface text-muted hover:bg-mist"
            }`}
          >
            {type ? PERSON_SHORT[type] : "Everyone"} · {type ? counts.byType[type] : counts.people}
          </button>
        ))}
      </div>

      <div className="card p-3">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <div className="relative flex-1 xl:min-w-[260px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" />
            <input
              className="input pl-10"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, ID, school or portfolio…"
              aria-label="Search people"
            />
            {loading && (
              <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-faint" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:flex">
            <select
              className="select xl:w-auto xl:max-w-[180px]"
              value={committeeFilter}
              onChange={(event) => setCommitteeFilter(event.target.value)}
            >
              <option value="">All committees</option>
              {committeeNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <select
              className="select xl:w-auto xl:max-w-[180px]"
              value={packageFilter}
              onChange={(event) => setPackageFilter(event.target.value)}
            >
              <option value="">All packages</option>
              <option value="RESIDENTIAL">Residential</option>
              <option value="NON_RESIDENTIAL">Non-residential</option>
            </select>
            <select
              className="select xl:w-auto xl:max-w-[180px]"
              value={paymentFilter}
              onChange={(event) => setPaymentFilter(event.target.value)}
            >
              <option value="">Payment: any</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIAL">Partial / pending</option>
              <option value="PAID">Paid</option>
            </select>
            <select
              className="select xl:w-auto xl:max-w-[180px]"
              value={hostelFilter}
              onChange={(event) => setHostelFilter(event.target.value)}
            >
              <option value="">Hostel: any</option>
              <option value="IN">Inside</option>
              <option value="OUT">Outside</option>
            </select>
          </div>
        </div>
      </div>

      {/* Desktop table */}
      <div className="card hidden overflow-hidden lg:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px]">
            <thead className="bg-mist/60">
              <tr>
                <th className="table-head">Name</th>
                <th className="table-head">Committee / team</th>
                <th className="table-head">Package</th>
                <th className="table-head">Attendance</th>
                <th className="table-head">Email</th>
                <th className="table-head text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {delegates.map((delegate) => (
                <tr key={delegate.id} className="group transition hover:bg-mist/40">
                  <td className="table-cell">
                    <button
                      type="button"
                      onClick={() => openEdit(delegate)}
                      className="text-left"
                    >
                      <p className="font-semibold text-primary">
                        {delegate.full_name}
                        <RoleTag person={delegate} />
                      </p>
                      <p className="mt-0.5 text-[11px] text-subtle">
                        {delegate.delegate_code} · {delegate.school || "—"}
                      </p>
                    </button>
                  </td>
                  <td className="table-cell">
                    <p className="max-w-[220px] truncate text-[12.5px] font-medium text-primary">
                      {delegate.committee}
                    </p>
                    <p className="text-[11px] text-subtle">{delegate.portfolio}</p>
                  </td>
                  <td className="table-cell">
                    <span
                      className={`pill ${
                        delegate.package_type === "RESIDENTIAL"
                          ? "bg-emerald-brand/10 text-emerald-300"
                          : "bg-white/[0.05] text-cyan-brand"
                      }`}
                    >
                      {delegate.package_type === "RESIDENTIAL"
                        ? `Res · ${delegate.room_number || "—"}`
                        : "Non-res"}
                    </span>
                    <p className="mt-1 text-[10.5px] text-subtle">
                      {DIETARY_LABELS[delegate.dietary]}
                    </p>
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        {[1, 2, 3].map((day) => (
                          <span
                            key={day}
                            className={`grid h-5 w-5 place-items-center rounded-full text-[9px] font-bold ${
                              (delegate.days_list ?? "").split(",").includes(String(day))
                                ? "bg-emerald-brand text-white"
                                : "bg-mist text-subtle"
                            }`}
                          >
                            {day}
                          </span>
                        ))}
                      </div>
                      <span className="whitespace-nowrap text-[11px] text-subtle">
                        {delegate.meals_redeemed}/{delegate.meals_total} meals
                      </span>
                    </div>
                  </td>
                  <td className="table-cell">
                    {delegate.email_sent ? (
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-400">
                        <Check className="h-3.5 w-3.5" /> Sent
                      </span>
                    ) : (
                      <span className="whitespace-nowrap text-[11.5px] text-subtle">Not sent</span>
                    )}
                  </td>
                  <td className="table-cell">
                    <div className="flex items-center justify-end gap-1">
                      <a
                        href={`/admin/emails?delegate=${delegate.id}`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-mist hover:text-primary"
                        title="Email"
                      >
                        <Mail className="h-3.5 w-3.5" />
                      </a>
                      <a
                        href={`/api/passes/${delegate.delegate_code}?download=1`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-mist hover:text-primary"
                        title="Download gate pass"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openEdit(delegate)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-mist hover:text-primary"
                        title="Edit"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(delegate)}
                        className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-alert/10 hover:text-alert"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {delegates.length === 0 && (
          <div className="px-6 py-16 text-center">
            <Users className="mx-auto h-7 w-7 text-faint" />
            <p className="mt-3 text-[13.5px] font-semibold text-secondary">
              Nobody matches these filters
            </p>
            <p className="mt-1 text-[12px] text-subtle">
              Clear the search or add a person to get started.
            </p>
          </div>
        )}
      </div>

      {/* Mobile cards */}
      <div className="space-y-2 lg:hidden">
        {delegates.map((delegate) => (
          <div key={delegate.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-primary">
                  {delegate.full_name}
                  <RoleTag person={delegate} />
                </p>
                <p className="mt-0.5 text-[11px] text-subtle">
                  {delegate.delegate_code} · {delegate.school || "—"}
                </p>
              </div>
              <span
                className={`pill shrink-0 ${
                  delegate.package_type === "RESIDENTIAL"
                    ? "bg-emerald-brand/10 text-emerald-300"
                    : "bg-white/[0.05] text-cyan-brand"
                }`}
              >
                {delegate.package_type === "RESIDENTIAL" ? "Res" : "Non-res"}
              </span>
            </div>
            <p className="mt-2 truncate text-[11.5px] text-muted">
              {[delegate.committee, delegate.portfolio].filter(Boolean).join(" · ")}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px] text-subtle">
              <span>
                {delegate.days_present}/3 days present · {delegate.meals_redeemed}/
                {delegate.meals_total} meals
              </span>
              {Boolean(delegate.email_sent) && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Check className="h-3 w-3" /> emailed
                </span>
              )}
            </div>
            <div className="mt-3 flex gap-1.5">
              <button
                type="button"
                onClick={() => openEdit(delegate)}
                className="btn-secondary btn-sm flex-1"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              <a
                href={`/api/passes/${delegate.delegate_code}?download=1`}
                className="btn-secondary btn-sm"
                aria-label="Download pass"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setDeleting(delegate)}
                className="btn btn-sm border border-line text-alert"
                aria-label="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        {delegates.length === 0 && (
          <div className="card px-6 py-12 text-center text-[12.5px] text-subtle">
            Nobody matches these filters.
          </div>
        )}
      </div>

      {/* Delegate form */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${PERSON_LABELS[form.person_type].toLowerCase()}` : "Add person"}
        subtitle={
          editing
            ? `${editing.delegate_code} · credentials are generated automatically`
            : "An ID, PIN, meal vouchers and gate pass are made when you save."
        }
        wide
        footer={
          <div className="flex items-center justify-between gap-3">
            {editing ? (
              <AutoSaveBadge status={autoSave.status} idleLabel="Changes save as you type" />
            ) : (
              <p className="hidden text-[10.5px] text-subtle sm:block">
                Saved as soon as you create it.
              </p>
            )}
            <div className="flex gap-2">
              {editing ? (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  onClick={() => {
                    autoSave.reset();
                    setFormOpen(false);
                  }}
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => setFormOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    form="delegate-form"
                    className="btn-primary btn-sm"
                    disabled={saving}
                  >
                    {saving ? "Saving…" : `Create ${PERSON_LABELS[form.person_type].toLowerCase()}`}
                  </button>
                </>
              )}
            </div>
          </div>
        }
      >
        <form id="delegate-form" onSubmit={save} className="space-y-5">
          {formError && (
            <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[12px] text-red-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {formError}
            </div>
          )}

          {editing && (
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-mist/40 p-3 sm:grid-cols-3">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-subtle">
                  ID
                </p>
                <p className="mt-0.5 font-mono text-[12px] font-bold text-primary">
                  {editing.delegate_code}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-subtle">
                  Login PIN
                </p>
                {revealedPin ? (
                  <p className="mt-0.5 font-mono text-[12px] font-bold tracking-[0.12em] text-primary">
                    {revealedPin}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="mt-0.5 text-[11.5px] font-semibold text-cyan-brand hover:underline"
                    onClick={async () => {
                      if (!window.confirm("Issue a new PIN? The current PIN will stop working.")) return;
                      const pin = await issuePin(editing);
                      if (pin) setRevealedPin(pin);
                    }}
                  >
                    Reset &amp; show new PIN
                  </button>
                )}
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-subtle">
                  Portal
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted">
                  /portal/login
                </p>
              </div>
            </div>
          )}
          {staffLogin && editing && <StaffLoginCard login={staffLogin} />}
          {editing?.staff_access && isMaster && (
            <button
              type="button"
              className="text-[11.5px] font-semibold text-cyan-brand hover:underline"
              onClick={() => void resetStaffPassword(editing)}
            >
              Reset &amp; show a new staff password
            </button>
          )}
          {editing?.person_type === "DELEGATE" && (
            <div className="rounded-xl border border-line p-3">
              <p className="mb-2 text-[9px] font-bold uppercase tracking-[0.12em] text-subtle">
                Payment
              </p>
              <PaymentControl
                key={editing.id}
                delegateId={editing.id}
                status={editing.payment_status ?? "UNPAID"}
                note={editing.payment_note ?? ""}
              />
            </div>
          )}

          <RoleFields
            values={form}
            committees={committees}
            isMaster={isMaster}
            onTypeChange={changeType}
            onChange={(patch, immediate) => updateFields(patch, immediate)}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="delegate-manager-1" className="label">Full name *</label>
              <input id="delegate-manager-1"
                className="input"
                value={form.full_name}
                onChange={(event) => update("full_name", event.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="delegate-manager-2" className="label">Email</label>
              <input id="delegate-manager-2"
                className="input"
                type="email"
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="delegate-manager-3" className="label">Phone</label>
              <input id="delegate-manager-3"
                className="input"
                value={form.phone}
                onChange={(event) => update("phone", event.target.value)}
                placeholder="+977 …"
              />
            </div>
            <div>
              <label htmlFor="delegate-manager-4" className="label">School</label>
              <input id="delegate-manager-4"
                className="input"
                value={form.school}
                onChange={(event) => update("school", event.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Package</label>
              <div className="inline-flex w-full rounded-xl border border-line bg-surface p-1">
                {(["RESIDENTIAL", "NON_RESIDENTIAL"] as PackageType[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => update("package_type", value, true)}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${
                      form.package_type === value
                        ? "bg-frost text-[#0A0B0E]"
                        : "text-muted hover:bg-mist"
                    }`}
                  >
                    {PACKAGE_LABELS[value]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="delegate-manager-7" className="label">Dietary</label>
              <select id="delegate-manager-7"
                className="select"
                value={form.dietary}
                onChange={(event) =>
                  update("dietary", event.target.value as DietaryType, true)
                }
              >
                <option value="VEG">Veg</option>
                <option value="NON_VEG">Non-Veg</option>
                <option value="OTHER">Other / Special</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="delegate-manager-8" className="label">Allergy / medical notes</label>
            <textarea id="delegate-manager-8"
              className="textarea min-h-[70px]"
              value={form.allergy_medical_notes}
              onChange={(event) =>
                update("allergy_medical_notes", event.target.value)
              }
              placeholder="Shown to catering scanners on every meal scan."
            />
          </div>

          {form.package_type === "RESIDENTIAL" && (
            <div className="rounded-xl border border-line bg-mist/30 p-3.5">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-subtle">
                Residential details
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="delegate-manager-9" className="label">Hostel wing</label>
                  <input id="delegate-manager-9"
                    className="input"
                    value={form.hostel_wing}
                    onChange={(event) => update("hostel_wing", event.target.value)}
                    placeholder="Annapurna Wing"
                  />
                </div>
                <div>
                  <label htmlFor="delegate-manager-10" className="label">Room number</label>
                  <input id="delegate-manager-10"
                    className="input"
                    value={form.room_number}
                    onChange={(event) => update("room_number", event.target.value)}
                    placeholder="A-101"
                  />
                </div>
                <div>
                  <label htmlFor="delegate-manager-11" className="label">Guardian contact</label>
                  <input id="delegate-manager-11"
                    className="input"
                    value={form.guardian_contact}
                    onChange={(event) =>
                      update("guardian_contact", event.target.value)
                    }
                    placeholder="+977 …"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="delegate-manager-12" className="label">Bus route (optional)</label>
            <input id="delegate-manager-12"
              className="input"
              value={form.bus_route}
              onChange={(event) => update("bus_route", event.target.value)}
              placeholder="Route A — Patan"
            />
          </div>
        </form>
      </Modal>

      {/* Created credentials */}
      <Modal
        open={Boolean(created)}
        onClose={() => setCreated(null)}
        title={created ? `${PERSON_LABELS[created.person_type]} added` : "Added"}
        subtitle="Share these details with them, or send the welcome email."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => created && copyCredentials(created)}
            >
              <ClipboardCopy className="h-3.5 w-3.5" /> Copy credentials
            </button>
            <a
              href={created ? `/admin/emails?delegate=${created.id}` : "/admin/emails"}
              className="btn-primary btn-sm"
            >
              <Mail className="h-3.5 w-3.5" /> Email pass
            </a>
          </div>
        }
      >
        {created && (
          <div className="space-y-3">
            <div className="rounded-xl bg-mist/50 p-4">
              <p className="text-[16px] font-bold text-primary">{created.full_name}</p>
              <p className="text-[11.5px] text-muted">
                {[created.committee, created.portfolio].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line p-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-subtle">
                  ID
                </p>
                <p className="mt-1 font-mono text-[14px] font-bold text-primary">
                  {created.delegate_code}
                </p>
              </div>
              <div className="rounded-xl border border-line p-3">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-subtle">
                  PIN
                </p>
                <p className="mt-1 font-mono text-[14px] font-bold tracking-[0.16em] text-primary">
                  {created.login_pin}
                </p>
              </div>
            </div>
            {staffLogin && <StaffLoginCard login={staffLogin} />}
            <p className="text-[11.5px] leading-5 text-muted">
              Meal vouchers were created automatically:{" "}
              {created.package_type === "RESIDENTIAL"
                ? "9 vouchers (breakfast, lunch, dinner × 3 days)."
                : "6 vouchers (breakfast and lunch × 3 days)."}{" "}
              The PNG gate pass is ready to download.
            </p>
          </div>
        )}
      </Modal>

      {/* Delete */}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title={deleting ? `Delete this ${PERSON_LABELS[deleting.person_type].toLowerCase()}?` : "Delete?"}
        message={
          deleting
            ? `${deleting.full_name} (${deleting.delegate_code}) will no longer be able to sign in or be scanned. You can bring them back, with their pass, PIN and history, from Recently deleted.`
            : ""
        }
        confirmLabel="Delete"
        danger
        busy={deleteBusy}
        onConfirm={remove}
      />

      {/* CSV import */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportResult(null);
          setImportFile(null);
        }}
        title="Import people from CSV"
        subtitle="Required: full_name, email, package_type. Add type (Delegate, EB, OC, Volunteer); delegates and EB also need a committee."
        wide
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href="/api/admin/delegates/template"
              className="text-[11.5px] font-semibold text-cyan-brand hover:underline"
            >
              Download CSV template
            </a>
            <button
              type="submit"
              form="csv-form"
              className="btn-primary btn-sm"
              disabled={importing || !importFile}
            >
              {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {importing ? "Importing…" : "Import"}
            </button>
          </div>
        }
      >
        <form id="csv-form" onSubmit={runImport} className="space-y-4">
          <div className="rounded-xl border border-dashed border-line bg-mist/30 px-4 py-8 text-center">
            <FileSpreadsheet className="mx-auto h-8 w-8 text-faint" />
            <p className="mt-2 text-[12.5px] font-semibold text-secondary">
              {importFile ? importFile.name : "Choose a .csv file"}
            </p>
            <p className="mt-1 text-[11px] text-subtle">
              Up to 500 people per file. IDs, PINs, tokens, vouchers and passes are generated
              automatically.
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => setImportFile(event.target.files?.[0] ?? null)}
              className="mx-auto mt-3 block max-w-xs text-[12px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-frost file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-[#0A0B0E]"
            />
          </div>

          {importResult && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-brand/30 bg-emerald-brand/10 px-3.5 py-2.5 text-[12px] font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                {importResult.created} {importResult.created === 1 ? "person" : "people"} imported successfully.
              </div>
              {importResult.failed.length > 0 && (
                <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.08] p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-amber-300">
                    {importResult.failed.length} row{importResult.failed.length === 1 ? "" : "s"} skipped
                  </p>
                  <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-[11px] text-amber-300">
                    {importResult.failed.map((row) => (
                      <li key={`${row.row}-${row.name}`}>
                        Row {row.row} · {row.name}: {row.error}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </form>
      </Modal>

      {toast && <Toast message={toast.message} kind={toast.kind} />}
    </div>
  );
}
