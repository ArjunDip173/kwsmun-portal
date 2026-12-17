"use client";

import { reveal } from "@/lib/reveal";
import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  FileJson,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import { formatDateTime } from "@/lib/time";

type BackupRow = { name: string; size: number; modifiedAt: string; automatic?: boolean };

function humanSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BackupManager({
  initialBackups,
  initialDbSize,
  counts,
}: {
  initialBackups: BackupRow[];
  initialDbSize: number;
  counts: { delegates: number; attendance: number; meals: number; passes: number };
}) {
  const [backups, setBackups] = useState(initialBackups);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [passphrase, setPassphrase] = useState("");
  const [importPassphrase, setImportPassphrase] = useState("");
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

  async function refresh() {
    try {
      const response = await fetch("/api/admin/backups", { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as { backups: BackupRow[] };
        setBackups(data.backups);
      }
    } catch {
      /* ignore */
    }
  }

  async function createBackup() {
    setCreating(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/backups", { method: "POST" });
      const data = (await response.json()) as {
        backup?: { name: string; size: number; createdAt: string };
        error?: string;
      };
      if (!response.ok || !data.backup) {
        setMessage({ kind: "error", text: data.error || "Could not create a backup." });
        return;
      }
      setBackups((current) => [
        {
          name: data.backup!.name,
          size: data.backup!.size,
          modifiedAt: data.backup!.createdAt,
          automatic: false,
        },
        ...current,
      ]);
      setMessage({ kind: "ok", text: `Backup created: ${data.backup.name}` });
    } catch {
      setMessage({ kind: "error", text: "Could not reach the server." });
    } finally {
      setCreating(false);
    }
  }

  // Downloads are always sealed (AES-256-GCM) before they leave the server.
  async function sealedDownload(format: string, fileName?: string) {
    if (passphrase.length < 10) {
      setMessage({ kind: "error", text: "Enter a passphrase of at least 10 characters first." });
      document.getElementById("backup-passphrase")?.focus();
      return;
    }
    setMessage({ kind: "ok", text: "Preparing the encrypted file…" });
    try {
      const response = await fetch("/api/admin/backups/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format, file: fileName, passphrase }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        setMessage({ kind: "error", text: data.error || "Download failed." });
        return;
      }
      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") || "";
      const name = /filename="([^"]+)"/.exec(disposition)?.[1] || "kwsmun7-backup.kwsbak";
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Safari needs the URL to survive until the download has started.
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setMessage({ kind: "ok", text: `Encrypted download ready: ${name}. Keep the passphrase safe; it cannot be recovered.` });
    } catch {
      setMessage({ kind: "error", text: "Could not reach the server." });
    }
  }

  async function runImport(event: React.FormEvent) {
    event.preventDefault();
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    setMessage(null);
    try {
      const data = new FormData();
      data.append("file", file);
      data.append("mode", mode);
      if (importPassphrase) data.append("passphrase", importPassphrase);
      const response = await fetch("/api/admin/backups/import", {
        method: "POST",
        body: data,
      });
      const payload = (await response.json()) as {
        message?: string;
        error?: string;
        importedDelegates?: number;
        skippedDelegates?: number;
      };
      if (!response.ok) {
        setMessage({ kind: "error", text: payload.error || "Import failed." });
        return;
      }
      setImportResult(
        payload.message ||
          `Import complete. ${payload.importedDelegates ?? 0} delegates imported, ${payload.skippedDelegates ?? 0} skipped.`,
      );
      setMessage({ kind: "ok", text: "Database imported. Reloading…" });
      setTimeout(() => window.location.reload(), 1600);
    } catch {
      setMessage({ kind: "error", text: "Could not reach the server." });
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Portability & recovery</p>
          <h1 className="mt-1.5 text-[30px] font-extrabold tracking-[-0.035em] text-primary sm:text-[38px]">
            Data & backups
          </h1>
          <p className="mt-1 text-[13px] text-muted">
            Everything lives in ./data. Download a snapshot before moving the
            laptop or making big changes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void createBackup()}
          disabled={creating}
          className="btn-primary btn-sm self-start"
        >
          {creating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <DatabaseBackup className="h-3.5 w-3.5" />
          )}
          {creating ? "Creating…" : "Create backup now"}
        </button>
      </header>

      {message && (
        <div
          ref={reveal}
          key={message.text}
          style={{ scrollMarginTop: 84 }}
          className={`flex items-start gap-2 rounded-xl px-4 py-2.5 text-[12px] font-medium ${
            message.kind === "ok"
              ? "border border-emerald-brand/30 bg-emerald-brand/10 text-emerald-300"
              : "border border-alert/20 bg-alert/[0.06] text-red-300"
          }`}
        >
          {message.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: "Delegates", value: counts.delegates },
          { label: "Attendance rows", value: counts.attendance },
          { label: "Meal vouchers", value: counts.meals },
          { label: "Gate passes", value: counts.passes },
        ].map((card) => (
          <div key={card.label} className="card p-4">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-subtle">
              {card.label}
            </p>
            <p className="mt-1.5 text-[26px] font-extrabold leading-none tracking-tight text-primary">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
        <section className="card p-5">
          <h2 className="text-[17px] font-bold tracking-tight text-primary">
            Download & export
          </h2>
          <p className="mt-1 text-[11.5px] leading-5 text-muted">
            The Excel file is for reading and reports. The SQLite file is the
            complete system, and the JSON archive bundles every table and the PNG
            passes.
          </p>
          <a href="/api/admin/export/workbook" className="btn-primary mt-4 w-full justify-center">
            <FileSpreadsheet className="h-4 w-4" /> Download all event data (Excel)
          </a>
          <p className="mt-1.5 text-[10.5px] leading-4 text-subtle">
            People, attendance, meals, hostel, roll call and more, one sheet each.
            It is not encrypted and holds phone numbers and medical notes: keep it
            private.
          </p>
          <div className="mt-4">
            <label htmlFor="backup-passphrase" className="label">
              Passphrase for database downloads
            </label>
            <input
              id="backup-passphrase"
              type="password"
              className="input"
              value={passphrase}
              onChange={(event) => setPassphrase(event.target.value)}
              placeholder="At least 10 characters"
              autoComplete="new-password"
            />
            <p className="mt-1.5 text-[10.5px] leading-4 text-subtle">
              Backups contain phone numbers, guardian contacts and medical notes,
              so they download encrypted. The .kwsbak file cannot be opened
              without this passphrase, and it cannot be recovered.
            </p>
          </div>
          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={() => void sealedDownload("sqlite")}
              className="w-full text-left flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 transition hover:border-cyan-brand/50 hover:bg-mist/40"
            >
              <span className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy-950 text-cyan-brand">
                  <DatabaseBackup className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-primary">
                    Live database snapshot
                  </span>
                  <span className="block text-[10.5px] text-subtle">
                    kwsmun7.sqlite · {humanSize(initialDbSize)}
                  </span>
                </span>
              </span>
              <Download className="h-4 w-4 text-subtle" />
            </button>
            <button
              type="button"
              onClick={() => void sealedDownload("json")}
              className="w-full text-left flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 transition hover:border-cyan-brand/50 hover:bg-mist/40"
            >
              <span className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-mist text-cyan-brand">
                  <FileJson className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-primary">
                    Full JSON archive
                  </span>
                  <span className="block text-[10.5px] text-subtle">
                    All tables + base64 PNG passes
                  </span>
                </span>
              </span>
              <Download className="h-4 w-4 text-subtle" />
            </button>
            <a
              href="/api/admin/export?type=meals"
              className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 transition hover:border-cyan-brand/50 hover:bg-mist/40"
            >
              <span className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-mist text-cyan-brand">
                  <Download className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-primary">
                    Meal report (CSV)
                  </span>
                  <span className="block text-[10.5px] text-subtle">
                    Delegate and attendance CSVs are on their own pages
                  </span>
                </span>
              </span>
              <Download className="h-4 w-4 text-subtle" />
            </a>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="text-[17px] font-bold tracking-tight text-primary">
            Import a database
          </h2>
          <p className="mt-1 text-[11.5px] leading-5 text-muted">
            A safety backup is created automatically before anything is touched.
            Merge skips duplicate delegate codes; replace swaps the whole file.
          </p>
          <form onSubmit={runImport} className="mt-4 space-y-3">
            <div className="flex gap-1.5">
              {(["merge", "replace"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  className={`flex-1 rounded-xl border px-3 py-2 text-[11.5px] font-semibold capitalize transition ${
                    mode === value
                      ? "border-frost bg-frost text-[#0A0B0E]"
                      : "border-line bg-surface text-muted hover:bg-mist"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
            <input
              type="password"
              className="input"
              value={importPassphrase}
              onChange={(event) => setImportPassphrase(event.target.value)}
              placeholder="Passphrase (only for encrypted .kwsbak files)"
              autoComplete="off"
            />
            <input
              type="file"
              accept=".sqlite,.db,.kwsbak,application/vnd.sqlite3,application/octet-stream"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-dashed border-line bg-mist/30 px-3 py-4 text-[12px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-frost file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-[#0A0B0E]"
            />
            {mode === "replace" && (
              <p className="flex items-start gap-1.5 rounded-xl bg-amber-400/[0.08] px-3 py-2 text-[11px] leading-5 text-amber-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Replace overwrites the live database. You may need the imported
                Master Admin credentials to sign back in.
              </p>
            )}
            <button
              type="submit"
              disabled={!file || importing}
              className="btn-primary btn-sm w-full"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              {importing ? "Importing…" : `Import database (${mode})`}
            </button>
            {importResult && (
              <p className="rounded-xl bg-emerald-brand/10 px-3 py-2 text-[11.5px] leading-5 text-emerald-300">
                {importResult}
              </p>
            )}
          </form>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="eyebrow">Snapshots</p>
            <h2 className="mt-1 text-[18px] font-bold tracking-tight text-primary">
              Available backups
            </h2>
          </div>
          <button type="button" onClick={() => void refresh()} className="btn-ghost btn-sm">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
        <div className="divide-y divide-line">
          {backups.map((backup) => (
            <div key={backup.name} className="flex items-center justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-primary">
                  {backup.name}
                </p>
                <p className="text-[10.5px] text-subtle">
                  {humanSize(backup.size)} · {formatDateTime(backup.modifiedAt)}
                  {backup.automatic ? " · automatic" : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void sealedDownload("backup", backup.name)}
                className="btn-secondary btn-sm shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          ))}
          {backups.length === 0 && (
            <p className="px-5 py-12 text-center text-[12px] text-subtle">
              No backups yet. Create one before event day.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
