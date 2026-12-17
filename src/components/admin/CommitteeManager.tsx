"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { AutoSaveBadge } from "@/components/ui/AutoSaveBadge";
import { useAutoSave } from "@/lib/useAutoSave";
import type { Committee } from "@/lib/types";

export function CommitteeManager({
  initialCommittees,
}: {
  initialCommittees: Committee[];
}) {
  const [committees, setCommittees] = useState(initialCommittees);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Committee | null>(null);
  const [name, setName] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Committee | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const autoSave = useAutoSave();

  function openCreate() {
    autoSave.reset();
    setEditing(null);
    setName("");
    setActive(true);
    setError(null);
    setFormOpen(true);
  }

  function openEdit(committee: Committee) {
    autoSave.reset();
    setEditing(committee);
    setName(committee.name);
    setActive(committee.is_active === 1);
    setError(null);
    setFormOpen(true);
  }

  function persistEdit(nextName: string, nextActive: boolean, delay = 400) {
    if (!editing) return;
    const targetId = editing.id;
    if (nextName.trim().length < 2) {
      setError("Enter a committee name.");
      autoSave.cancel();
      return;
    }
    setError(null);
    autoSave.schedule(async () => {
      const response = await fetch(`/api/admin/committees/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nextName.trim(),
          is_active: nextActive ? 1 : 0,
        }),
      });
      const data = (await response.json()) as {
        committee?: Committee;
        error?: string;
      };
      if (!response.ok || !data.committee) {
        const message = data.error || "Could not save the committee.";
        setError(message);
        return message;
      }
      setEditing((current) => (current?.id === data.committee!.id ? data.committee! : current));
      setCommittees((current) =>
        current.map((item) =>
          item.id === data.committee!.id ? data.committee! : item,
        ),
      );
      return null;
    }, delay);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter a committee name.");
    setSaving(true);
    try {
      const response = await fetch(
        editing ? `/api/admin/committees/${editing.id}` : "/api/admin/committees",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            is_active: active ? 1 : 0,
          }),
        },
      );
      const data = (await response.json()) as {
        committee?: Committee;
        error?: string;
      };
      if (!response.ok || !data.committee) {
        setError(data.error || "Could not save the committee.");
        return;
      }
      setCommittees((current) =>
        editing
          ? current.map((item) =>
              item.id === data.committee!.id ? data.committee! : item,
            )
          : [...current, data.committee!],
      );
      setFormOpen(false);
      setFlash(editing ? "Committee updated everywhere." : "Committee added.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(committee: Committee) {
    try {
      const response = await fetch(`/api/admin/committees/${committee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: committee.name,
          is_active: committee.is_active === 1 ? 0 : 1,
        }),
      });
      const data = (await response.json()) as {
        committee?: Committee;
        error?: string;
      };
      if (!response.ok || !data.committee) {
        setError(data.error || "Could not update the committee.");
        return;
      }
      setCommittees((current) =>
        current.map((item) =>
          item.id === data.committee!.id ? data.committee! : item,
        ),
      );
    } catch {
      setError("Could not reach the server.");
    }
  }

  async function clearNotice(committee: Committee) {
    if (!window.confirm(`Remove the notice posted for ${committee.name}?`)) return;
    try {
      const response = await fetch(`/api/admin/committees/${committee.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: committee.name, clear_notice: true }),
      });
      const data = (await response.json()) as { committee?: Committee; error?: string };
      if (!response.ok || !data.committee) {
        setError(data.error || "Could not remove the notice.");
        return;
      }
      setCommittees((current) =>
        current.map((item) => (item.id === data.committee!.id ? data.committee! : item)),
      );
    } catch {
      setError("Could not reach the server.");
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/admin/committees/${deleting.id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Could not delete the committee.");
        setDeleting(null);
        return;
      }
      setCommittees((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      setFlash("Committee deleted.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Conference structure</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Committees
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Renaming a committee automatically moves everyone in it.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary btn-sm self-start">
          <Plus className="h-3.5 w-3.5" />
          Add committee
        </button>
      </header>

      {flash && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-brand/30 bg-emerald-brand/10 px-4 py-2.5 text-[12px] font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {flash}
        </div>
      )}
      {error && !formOpen && (
        <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-4 py-2.5 text-[12px] text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {committees.map((committee) => (
          <div key={committee.id} className="card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mist text-cyan-brand">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold leading-5 text-primary">
                    {committee.name}
                  </p>
                  <p className="mt-1 text-[10.5px] text-subtle">
                    Order {committee.sort_order} ·{" "}
                    {committee.is_active === 1 ? "Active" : "Hidden"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-0.5">
                <button
                  type="button"
                  onClick={() => openEdit(committee)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-mist hover:text-primary"
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(committee)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-subtle hover:bg-alert/10 hover:text-alert"
                  title="Delete"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {committee.notice && (
              <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.08] p-2.5">
                <p className="break-words text-[11.5px] leading-5 text-primary">{committee.notice}</p>
                <p className="mt-1 text-[10px] text-subtle">
                  {committee.notice_by} ·{" "}
                  <button type="button" className="underline hover:text-primary" onClick={() => void clearNotice(committee)}>
                    Remove
                  </button>
                </p>
              </div>
            )}
            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => void toggle(committee)}
                className={`pill ${
                  committee.is_active === 1
                    ? "bg-emerald-brand/10 text-emerald-300"
                    : "bg-mist text-muted"
                }`}
              >
                {committee.is_active === 1 ? (
                  <Check className="h-3 w-3" />
                ) : null}
                {committee.is_active === 1 ? "Visible" : "Hidden"}
              </button>
              <button
                type="button"
                onClick={() => openEdit(committee)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-brand"
              >
                Edit <Pencil className="h-3 w-3" />
              </button>
            </div>
          </div>
        ))}
        {committees.length === 0 && (
          <div className="card px-6 py-14 text-center sm:col-span-2 xl:col-span-3">
            <Users className="mx-auto h-7 w-7 text-faint" />
            <p className="mt-3 text-[13.5px] font-semibold text-secondary">
              No committees yet
            </p>
            <p className="mt-1 text-[12px] text-subtle">
              Add your first committee to start assigning delegates.
            </p>
          </div>
        )}
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? "Edit committee" : "Add committee"}
        subtitle="Delegates assigned to a renamed committee move with it."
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
                    form="committee-form"
                    className="btn-primary btn-sm"
                    disabled={saving}
                  >
                    {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    {saving ? "Saving…" : "Add committee"}
                  </button>
                </>
              )}
            </div>
          </div>
        }
      >
        <form id="committee-form" onSubmit={save} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[12px] text-red-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}
          <div>
            <label htmlFor="committee-manager-1" className="label">Committee name *</label>
            <input id="committee-manager-1"
              className="input"
              value={name}
              onChange={(event) => {
                const next = event.target.value;
                setName(next);
                if (editing) persistEdit(next, active, 400);
              }}
              placeholder="e.g. United Nations Security Council (UNSC)"
              required
            />
          </div>
          <label className="flex items-center justify-between rounded-xl border border-line px-3.5 py-3">
            <span className="text-[13px] font-medium text-primary">
              Show on the public site
            </span>
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => {
                const next = event.target.checked;
                setActive(next);
                if (editing) persistEdit(name, next, 0);
              }}
              className="h-4 w-4 rounded"
            />
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete committee?"
        message={
          deleting
            ? `Delete “${deleting.name}”? Committees with delegates assigned cannot be deleted until those delegates are moved.`
            : ""
        }
        confirmLabel="Delete committee"
        danger
        busy={deleteBusy}
        onConfirm={remove}
      />
    </div>
  );
}
