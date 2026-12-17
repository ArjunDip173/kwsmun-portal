"use client";

import { useCallback, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Megaphone, RefreshCw, Users } from "lucide-react";
import {
  CONFERENCE_DAYS,
  ROLL_CALL_LABELS,
  ROLL_CALL_SESSIONS,
  ROLL_CALL_STATUSES,
  type RollCallStatus,
} from "@/lib/constants";
import type { CommitteeMember } from "@/lib/committee";

const SHORT: Record<RollCallStatus, string> = { PRESENT: "P", PRESENT_VOTING: "P&V", ABSENT: "A" };
const TONES: Record<RollCallStatus, string> = {
  PRESENT: "border-emerald-brand bg-emerald-brand text-white",
  PRESENT_VOTING: "border-cyan-brand bg-cyan-brand text-[#0A0B0E]",
  ABSENT: "border-alert bg-alert text-white",
};

export function CommitteeRoom({
  initialDay,
  initialMembers,
  initialNotice,
}: {
  initialDay: number;
  initialMembers: CommitteeMember[];
  initialNotice: string;
}) {
  const [day, setDay] = useState(initialDay);
  const [session, setSession] = useState(1);
  const [members, setMembers] = useState(initialMembers);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState(initialNotice);
  const [posted, setPosted] = useState(initialNotice);
  const [noticeState, setNoticeState] = useState<string | null>(null);
  // Answers can arrive out of order when the Chair switches quickly.
  const latest = useRef(0);

  const load = useCallback(async (nextDay: number, nextSession: number) => {
    const ticket = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/portal/committee?day=${nextDay}&session=${nextSession}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as { members?: CommitteeMember[]; error?: string };
      if (ticket !== latest.current) return;
      if (!response.ok || !data.members) setError(data.error || "Could not load the committee.");
      else setMembers(data.members);
    } catch {
      if (ticket === latest.current) setError("Could not reach the server. Check the Wi-Fi.");
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, []);

  function choose(nextDay: number, nextSession: number) {
    setDay(nextDay);
    setSession(nextSession);
    // Never show one session's marks under another's heading.
    setMembers((current) => current.map((member) => ({ ...member, status: null })));
    void load(nextDay, nextSession);
  }

  async function mark(marks: Array<{ delegateId: number; status: RollCallStatus }>) {
    if (!marks.length) return;
    setError(null);
    const next = new Map(marks.map((item) => [item.delegateId, item.status]));
    setMembers((current) =>
      current.map((member) => (next.has(member.id) ? { ...member, status: next.get(member.id)! } : member)),
    );
    let problem: string | null = null;
    try {
      const response = await fetch("/api/portal/committee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ day, session, marks }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        problem = data.error || "Not saved.";
      }
    } catch {
      problem = "Not saved: the server could not be reached.";
    }
    if (problem) {
      // Show what the server really holds, then say what went wrong.
      await load(day, session);
      setError(problem);
    }
  }

  async function postNotice(message: string) {
    setNoticeState("Saving…");
    try {
      const response = await fetch("/api/portal/committee/notice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notice: message }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) return setNoticeState(data.error || "Could not post the notice.");
      setPosted(message.trim());
      setNotice(message);
      setNoticeState(message.trim() ? "Posted. Your delegates can see it now." : "Notice removed.");
    } catch {
      setNoticeState("Could not reach the server.");
    }
  }

  const count = (status: RollCallStatus) => members.filter((member) => member.status === status).length;
  const total = members.length;
  const present = count("PRESENT") + count("PRESENT_VOTING");
  const simple = total ? Math.floor(total / 2) + 1 : 0;
  const twoThirds = total ? Math.ceil((2 * total) / 3) : 0;
  const waiting = members.filter((member) => member.checked_in_at && !member.status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Conference day"
          className="select w-auto"
          value={day}
          onChange={(event) => choose(Number(event.target.value), session)}
        >
          {CONFERENCE_DAYS.map((item) => (
            <option key={item.day} value={item.day}>
              Day {item.day} · {item.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Committee session"
          className="select w-auto"
          value={session}
          onChange={(event) => choose(day, Number(event.target.value))}
        >
          {ROLL_CALL_SESSIONS.map((value) => (
            <option key={value} value={value}>
              Session {value}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary btn-sm" onClick={() => void load(day, session)}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-alert/20 bg-alert/[0.06] px-3.5 py-2.5 text-[12px] text-red-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { label: "Delegates", value: total },
          { label: "At the venue", value: members.filter((member) => member.checked_in_at).length },
          { label: "In session", value: present },
          { label: "Voting", value: count("PRESENT_VOTING") },
        ].map((card) => (
          <div key={card.label} className="card p-3.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-subtle">{card.label}</p>
            <p className="mt-1 text-[24px] font-extrabold leading-none text-primary">{card.value}</p>
          </div>
        ))}
      </div>
      <p className="text-[12px] text-muted">
        Quorum needs {simple} (simple majority); two-thirds is {twoThirds}.{" "}
        {total > 0 && (
          <span className={present >= simple ? "font-semibold text-emerald-300" : "font-semibold text-amber-300"}>
            {present >= twoThirds ? "Two-thirds present." : present >= simple ? "Quorum met." : "No quorum yet."}
          </span>
        )}
      </p>

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="text-[15px] font-bold text-primary">Roll call</h2>
          {waiting.length > 0 && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => void mark(waiting.map((member) => ({ delegateId: member.id, status: "PRESENT" })))}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Mark {waiting.length} at the venue present
            </button>
          )}
        </div>
        <ul className="divide-y divide-line">
          {members.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-[180px]">
                <p className="truncate text-[13px] font-semibold text-primary">
                  {member.portfolio || member.full_name}
                </p>
                <p className="truncate text-[11px] text-subtle">
                  {member.portfolio ? `${member.full_name} · ` : ""}
                  {member.school || member.delegate_code}
                  {member.checked_in_at ? "" : " · not at the venue"}
                </p>
              </div>
              <div className="flex gap-1" role="group" aria-label={`Roll call for ${member.full_name}`}>
                {ROLL_CALL_STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={member.status === status}
                    title={ROLL_CALL_LABELS[status]}
                    onClick={() => void mark([{ delegateId: member.id, status }])}
                    className={`min-w-[44px] rounded-lg border px-2.5 py-2 text-[12px] font-bold ${
                      member.status === status ? TONES[status] : "border-line text-muted hover:bg-mist"
                    }`}
                  >
                    {SHORT[status]}
                  </button>
                ))}
              </div>
            </li>
          ))}
          {total === 0 && (
            <li className="px-4 py-10 text-center text-[12px] text-subtle">
              <Users className="mx-auto mb-2 h-6 w-6 text-faint" />
              No delegates are assigned to your committee yet.
            </li>
          )}
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="flex items-center gap-2 text-[15px] font-bold text-primary">
          <Megaphone className="h-4 w-4 text-cyan-brand" /> Committee notice
        </h2>
        <p className="mt-1 text-[11.5px] text-muted">
          Shown on the home screen of every delegate in your committee.
        </p>
        <textarea
          aria-label="Committee notice"
          className="textarea mt-2.5 min-h-[90px]"
          maxLength={500}
          value={notice}
          onChange={(event) => {
            setNotice(event.target.value);
            setNoticeState(null);
          }}
          placeholder="e.g. Position papers are due before Session 2."
        />
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={!notice.trim() || notice.trim() === posted}
            onClick={() => void postNotice(notice)}
          >
            Post notice
          </button>
          {posted && (
            <button type="button" className="btn-secondary btn-sm" onClick={() => void postNotice("")}>
              Remove notice
            </button>
          )}
          {noticeState && <span className="text-[11.5px] text-muted">{noticeState}</span>}
        </div>
      </section>
    </div>
  );
}
