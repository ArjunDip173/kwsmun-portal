import { PERSON_SHORT, type PersonType } from "@/lib/constants";

/** Marks anyone who is not a delegate: "Chair", "OC", "Volunteer". */
export function RoleTag({ person }: { person: { person_type?: PersonType; portfolio?: string } }) {
  if (!person.person_type || person.person_type === "DELEGATE") return null;
  return (
    <span className="pill ml-1.5 whitespace-nowrap bg-cyan-pale align-middle text-cyan-brand">
      {person.person_type === "EB" ? person.portfolio || "EB" : PERSON_SHORT[person.person_type]}
    </span>
  );
}
