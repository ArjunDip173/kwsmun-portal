/** Passwords that guessing programs try first, including ones about this event. */
const COMMON = new Set([
  "kwsmun7master", "kwsmun2026!", "kwsmun7password", "kwsmun12345", "kwsmunadmin",
  "password123", "password1234", "password12345", "passw0rd123", "p@ssword123",
  "1234567890", "12345678910", "0123456789", "qwertyuiop", "qwerty12345", "1q2w3e4r5t",
  "iloveyou123", "letmein1234", "welcome123", "welcome1234", "admin12345", "adminadmin",
  "kathmandu123", "nepal123456", "secretariat", "secretariat1",
]);

export function weakPasswordReason(password: string, username: string): string | null {
  const lower = password.toLowerCase();
  const name = username.trim().toLowerCase();
  if (
    COMMON.has(lower) ||
    (name.length >= 3 && lower.includes(name)) ||
    /^(.)\1+$/.test(password) ||
    /^\d+$/.test(password)
  ) {
    return "That password is too easy to guess. Pick something longer or less obvious.";
  }
  return null;
}
