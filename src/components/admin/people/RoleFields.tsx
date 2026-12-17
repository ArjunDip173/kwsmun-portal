"use client";

import type { Committee } from "@/lib/types";
import {
  EB_POSITIONS,
  PERSON_LABELS,
  PERSON_TYPES,
  STAFF_ACCESS,
  STAFF_ACCESS_LABELS,
  TEAM_NAMES,
  type PersonType,
  type StaffAccess,
} from "@/lib/constants";

export type RoleValues = {
  person_type: PersonType;
  committee: string;
  portfolio: string;
  staff_access: StaffAccess;
};

/**
 * The part of the person form that depends on who they are: delegates and the
 * Executive Board pick a committee from the list; OC members and volunteers
 * have a job title and, if needed, a staff login.
 */
export function RoleFields({
  values,
  committees,
  isMaster,
  onTypeChange,
  onChange,
}: {
  values: RoleValues;
  committees: Committee[];
  isMaster: boolean;
  onTypeChange: (type: PersonType) => void;
  onChange: (patch: Partial<RoleValues>, immediate?: boolean) => void;
}) {
  const team = TEAM_NAMES[values.person_type];
  const isBoard = values.person_type === "EB";
  // The Executive Board only chairs committees that are running.
  const choices = committees.filter(
    (committee) => !isBoard || committee.is_active || committee.name === values.committee,
  );

  return (
    <div className="space-y-3">
      <div>
        <p className="label">Role *</p>
        <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-line bg-surface p-1 sm:grid-cols-4">
          {PERSON_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={values.person_type === type}
              onClick={() => onTypeChange(type)}
              className={`rounded-lg px-2 py-1.5 text-[12px] font-semibold transition ${
                values.person_type === type ? "bg-frost text-[#0A0B0E]" : "text-muted hover:bg-mist"
              }`}
            >
              {PERSON_LABELS[type]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {team ? (
          <>
            <div>
              <label htmlFor="person-job" className="label">Job in the team</label>
              <input
                id="person-job"
                className="input"
                value={values.portfolio}
                onChange={(event) => onChange({ portfolio: event.target.value })}
                placeholder={values.person_type === "OC" ? "e.g. Logistics Head" : "e.g. Runner"}
              />
            </div>
            <div>
              <label htmlFor="person-staff" className="label">Staff login</label>
              <select
                id="person-staff"
                className="select"
                value={values.staff_access}
                disabled={!isMaster}
                onChange={(event) => onChange({ staff_access: event.target.value as StaffAccess }, true)}
              >
                {STAFF_ACCESS.map((access) => (
                  <option key={access || "none"} value={access}>
                    {STAFF_ACCESS_LABELS[access]}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10.5px] text-subtle">
                {isMaster
                  ? "Lets them run a scanner or the Secretariat console."
                  : "Only a Master Admin can change this."}
              </p>
            </div>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="person-committee" className="label">Committee *</label>
              <select
                id="person-committee"
                className="select"
                value={values.committee}
                onChange={(event) => onChange({ committee: event.target.value }, true)}
              >
                <option value="">Choose committee</option>
                {choices.map((committee) => (
                  <option key={committee.id} value={committee.name}>
                    {committee.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10.5px] text-subtle">
                Add or rename committees in{" "}
                <a href="/admin/settings" className="underline underline-offset-2 hover:text-primary">
                  Settings
                </a>
                .
              </p>
            </div>
            {isBoard ? (
              <div>
                <label htmlFor="person-position" className="label">Position *</label>
                <select
                  id="person-position"
                  className="select"
                  value={values.portfolio}
                  onChange={(event) => onChange({ portfolio: event.target.value }, true)}
                >
                  <option value="">Choose position</option>
                  {EB_POSITIONS.map((position) => (
                    <option key={position} value={position}>
                      {position}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="person-portfolio" className="label">Portfolio / country</label>
                <input
                  id="person-portfolio"
                  className="input"
                  value={values.portfolio}
                  onChange={(event) => onChange({ portfolio: event.target.value })}
                  placeholder="e.g. France"
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
