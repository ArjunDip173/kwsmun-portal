import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-primary">
          That page does not exist
        </h1>
        <p className="mt-2 text-[13px] text-muted">
          The link may be old, or the address was typed differently.
        </p>
        <Link href="/" className="btn-primary mt-6 inline-flex">
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
