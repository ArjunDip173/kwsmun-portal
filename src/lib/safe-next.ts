/**
 * A "return to" path taken from the address bar is only followed if it stays on
 * this site. Checking for a leading slash is not enough: browsers read
 * "/\other.example" and "/<tab>/other.example" as another website.
 * Returns the cleaned path, or null if it should be ignored.
 */
export function safeNext(value: string | null | undefined, prefix = "/"): string | null {
  if (!value || !value.startsWith("/")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
  const base = "http://portal.invalid";
  try {
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return null;
    if (!url.pathname.startsWith(prefix)) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
