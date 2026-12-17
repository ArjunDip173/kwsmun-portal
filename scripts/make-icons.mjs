// Generates the PWA icons in public/icons (run once: node scripts/make-icons.mjs).
import sharp from "sharp";
import fs from "node:fs";

fs.mkdirSync("public/icons", { recursive: true });
const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="#0B1B3F"/>
  <text x="256" y="300" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="210" fill="#FFFFFF">K<tspan fill="#22D3EE">7</tspan></text>
  <text x="256" y="384" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="46" letter-spacing="10" fill="#9FB3D1">KWSMUN</text>
</svg>`;
for (const size of [192, 512]) {
  await sharp(Buffer.from(svg(size))).png().toFile(`public/icons/icon-${size}.png`);
}
await sharp(Buffer.from(svg(180))).png().toFile("public/icons/apple-touch-icon.png");
console.log("icons written");
