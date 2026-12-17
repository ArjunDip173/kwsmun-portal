import fs from "node:fs";
import path from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The public certificate of the local certificate authority (never the key).
 * Installing it once on a phone makes the HTTPS warning go away.
 */
export async function GET() {
  const file = path.join(process.cwd(), "data", "certs", "ca.crt.pem");
  if (!fs.existsSync(file)) {
    return new Response("Secure mode is not enabled on this server.", {
      status: 404,
    });
  }
  const pem = fs.readFileSync(file);
  // Android and iOS want DER (.crt/.cer); convert the PEM body.
  const der = Buffer.from(
    pem.toString("utf8").replace(/-----[A-Z ]+-----|\s+/g, ""),
    "base64",
  );
  return new Response(der, {
    headers: {
      "Content-Type": "application/x-x509-ca-cert",
      "Content-Disposition": 'attachment; filename="KWSMUN-local-CA.crt"',
      "Cache-Control": "no-store",
    },
  });
}
