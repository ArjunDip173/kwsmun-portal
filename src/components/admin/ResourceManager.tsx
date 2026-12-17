"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Download,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { formatBytes } from "@/lib/format";
import { formatDateTime } from "@/lib/time";
import type { Resource } from "@/lib/types";

export function ResourceManager({ initial }: { initial: Resource[] }) {
  const [resources, setResources] = useState(initial);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Resource | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  async function upload(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!file) return setError("Choose a file to upload.");
    setBusy(true);
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("title", title.trim() || file.name);
      data.append("description", description.trim());
      data.append("category", category);
      const response = await fetch("/api/admin/resources", {
        method: "POST",
        body: data,
      });
      const payload = (await response.json()) as {
        resource?: Resource;
        error?: string;
      };
      if (!response.ok || !payload.resource) {
        setError(payload.error || "Upload failed.");
        return;
      }
      setResources((current) => [payload.resource!, ...current]);
      setOpen(false);
      setTitle("");
      setDescription("");
      setCategory("GENERAL");
      setFile(null);
      setFlash("Resource published.");
      window.setTimeout(() => setFlash(null), 3000);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      const response = await fetch(`/api/admin/resources/${deleting.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error || "Could not delete.");
        return;
      }
      setResources((current) => current.filter((item) => item.id !== deleting.id));
      setDeleting(null);
      setFlash("Resource removed.");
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
          <p className="eyebrow">Delegate preparation</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Resources
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Study guides, rules of procedure, maps and campus information.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className="btn-primary btn-sm self-start"
        >
          <Plus className="h-3.5 w-3.5" />
          Upload resource
        </button>
      </header>

      {flash && (
        <div className="rounded-xl border border-emerald-brand/30 bg-emerald-brand/10 px-4 py-2.5 text-[12px] font-semibold text-emerald-300">
          {flash}
        </div>
      )}
      {error && !open && (
        <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-4 py-2.5 text-[12px] text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="space-y-2">
        {resources.map((resource) => (
          <div
            key={resource.id}
            className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mist text-cyan-brand">
                <FileText className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-[13.5px] font-semibold text-primary">{resource.title}</p>
                  <span className="pill bg-mist text-muted">{resource.category}</span>
                </div>
                <p className="mt-0.5 text-[11.5px] leading-5 text-muted">
                  {resource.description || resource.file_name}
                </p>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.06em] text-subtle">
                  {resource.file_name} · {formatBytes(resource.size_bytes)} ·{" "}
                  {formatDateTime(resource.uploaded_at)}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <a href={`/api/resources/${resource.id}`} className="btn-secondary btn-sm">
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
              <button
                type="button"
                onClick={() => setDeleting(resource)}
                className="btn btn-sm border border-line text-alert hover:bg-alert/[0.06]"
                aria-label="Delete resource"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        {resources.length === 0 && (
          <div className="card px-6 py-16 text-center">
            <FileText className="mx-auto h-7 w-7 text-faint" />
            <p className="mt-3 text-[13.5px] font-semibold text-secondary">
              No resources uploaded
            </p>
            <p className="mt-1 text-[12px] text-subtle">
              Publish the first study guide or campus map.
            </p>
          </div>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Upload resource"
        subtitle="Files are stored locally in data/resources."
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              type="submit"
              form="resource-form"
              className="btn-primary btn-sm"
              disabled={busy}
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {busy ? "Uploading…" : "Publish"}
            </button>
          </div>
        }
      >
        <form id="resource-form" onSubmit={upload} className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[12px] text-red-300">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}
          <div>
            <label htmlFor="resource-manager-1" className="label">File *</label>
            <input id="resource-manager-1"
              type="file"
              required
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-dashed border-line bg-mist/30 px-3 py-4 text-[12px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-frost file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-[#0A0B0E]"
            />
            <p className="mt-1 text-[10.5px] text-subtle">Max 25 MB.</p>
          </div>
          <div>
            <label htmlFor="resource-manager-2" className="label">Title</label>
            <input id="resource-manager-2"
              className="input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Defaults to the file name"
            />
          </div>
          <div>
            <label htmlFor="resource-manager-3" className="label">Description</label>
            <textarea id="resource-manager-3"
              className="textarea min-h-[70px]"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What is this document for?"
            />
          </div>
          <div>
            <label htmlFor="resource-manager-4" className="label">Category</label>
            <select id="resource-manager-4"
              className="select"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="GENERAL">General</option>
              <option value="RULES">Rules of procedure</option>
              <option value="STUDY">Study guides</option>
              <option value="LOGISTICS">Logistics</option>
              <option value="MAPS">Maps</option>
            </select>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete resource?"
        message={
          deleting
            ? `Remove “${deleting.title}” and its stored file? Delegates will lose access immediately.`
            : ""
        }
        confirmLabel="Delete resource"
        danger
        busy={deleteBusy}
        onConfirm={remove}
      />
    </div>
  );
}
