// Copies the PDF reader's own files into public/pdf, so the admin loads them from our site.
import { cpSync, mkdirSync, rmSync } from "node:fs";
const from = "node_modules/pdfjs-dist", to = "public/pdf";
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
cpSync(`${from}/legacy/build/pdf.worker.min.mjs`, `${to}/worker.mjs`);
for (const dir of ["standard_fonts", "wasm", "iccs"]) cpSync(`${from}/${dir}`, `${to}/${dir}`, { recursive: true });
