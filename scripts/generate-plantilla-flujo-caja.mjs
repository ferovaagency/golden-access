// Genera public/formatos/plantilla-flujo-de-caja-proyectado.pdf (ejemplo con datos ficticios).
// El .xlsx (con fórmulas) viene de la nube (COLA-228) y va commiteado. Correr a mano: node scripts/generate-plantilla-flujo-caja.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "formatos");
mkdirSync(OUT, { recursive: true });
const meses = [["Mayo", 2100000, 6000000, 4750000], ["Junio", 3350000, 2500000, 4550000], ["Julio", 1300000, 4000000, 4450000], ["Agosto", 850000, 7000000, 5050000]];
const f = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const lines = [["Flujo de caja proyectado - ejemplo", 16, true], ["Datos ficticios de una disenadora independiente, en pesos colombianos.", 10], ["", 8],
  ["Mes        Saldo inicial     Entradas       Salidas      Saldo final", 10, true]];
for (const [m, i, e, s] of meses) lines.push([`${m.padEnd(10)} ${f(i).padStart(12)}  ${f(e).padStart(12)}  ${f(s).padStart(12)}  ${f(i + e - s).padStart(12)}`, 10]);
lines.push(["", 10], ["Saldo final = saldo inicial + entradas - salidas", 11, true], ["El saldo final de un mes es el saldo inicial del siguiente.", 10], ["", 10],
  ["Julio termina con solo 850.000: si un cliente se atrasa ese mes, puede faltar para los pagos.", 10], ["", 10],
  ["Para la version con formulas, descarga el Excel en one.ferova.com.co/recursos/plantilla-flujo-de-caja", 9],
  ["Guia general; para impuestos y obligaciones consulta con tu contador.", 8]);
let y = 780, content = "";
for (const [t, s, b] of lines) { y -= s + 6; if (t) content += `BT /${b ? "F2" : "F1"} ${s} Tf 56 ${y} Td (${t.replace(/[\\()]/g, "\\$&")}) Tj ET\n`; }
const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
  `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}endstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>"];
let pdf = "%PDF-1.4\n"; const off = [];
objs.forEach((o, i) => { off.push(Buffer.byteLength(pdf, "latin1")); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
const xref = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
writeFileSync(join(OUT, "plantilla-flujo-de-caja-proyectado.pdf"), Buffer.from(pdf, "latin1"));
console.log("PDF generado en", OUT);
