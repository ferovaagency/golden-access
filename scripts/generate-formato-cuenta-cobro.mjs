// Genera public/formatos/formato-cuenta-de-cobro.{doc,xls,pdf} con datos ficticios.
// Se corre a mano (node scripts/generate-formato-cuenta-cobro.mjs); los archivos van commiteados.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "formatos");
mkdirSync(OUT, { recursive: true });

const D = {
  ciudad: "Bogotá D.C.", fecha: "15 de enero de 2027", numero: "001",
  cliente: "Empresa Ejemplo S.A.S.", clienteNit: "NIT 900.000.000-0",
  nombre: "Laura Gómez Ejemplo", doc: "C.C. 1.000.000.000",
  valorLetras: "Un millón doscientos mil pesos colombianos", valor: "$1.200.000",
  concepto: "Diseño de identidad visual (logo y manual básico) entregado el 10 de enero de 2027",
  banco: "Banco Ejemplo, cuenta de ahorros No. 000-000000-00", tel: "300 000 0000", correo: "laura@ejemplo.co",
  decl: "Declaro bajo la gravedad de juramento que no soy responsable de IVA y que no estoy obligado(a) a expedir factura de venta, conforme a la normativa vigente.",
  aviso: "Formato de ejemplo con datos ficticios. Reemplaza los datos y confirma con tu contador si te aplica.",
};
const rows = [
  ["Cuenta de cobro No.", D.numero], ["Ciudad y fecha", `${D.ciudad}, ${D.fecha}`],
  ["Debe a", `${D.nombre} (${D.doc})`], ["Cliente", `${D.cliente} (${D.clienteNit})`],
  ["La suma de", `${D.valorLetras} (${D.valor})`], ["Por concepto de", D.concepto],
  ["Forma de pago", D.banco], ["Contacto", `${D.tel} · ${D.correo}`],
];
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// Word (HTML que Word abre como documento)
const body = rows.map(([k, v]) => `<tr><td style="border:1px solid #999;padding:6px;width:30%"><b>${esc(k)}</b></td><td style="border:1px solid #999;padding:6px">${esc(v)}</td></tr>`).join("");
writeFileSync(join(OUT, "formato-cuenta-de-cobro.doc"), `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Cuenta de cobro</title></head><body style="font-family:Arial,sans-serif"><h1 style="text-align:center">CUENTA DE COBRO</h1><table style="border-collapse:collapse;width:100%">${body}</table><p>${esc(D.decl)}</p><br><br><p>______________________________<br>${esc(D.nombre)}<br>${esc(D.doc)}</p><p style="font-size:9pt;color:#666">${esc(D.aviso)}</p></body></html>`);

// Excel (tabla HTML que Excel abre como hoja)
const xrows = rows.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("");
writeFileSync(join(OUT, "formato-cuenta-de-cobro.xls"), `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><tr><td colspan="2"><b>CUENTA DE COBRO</b></td></tr>${xrows}<tr><td><b>Declaración</b></td><td>${esc(D.decl)}</td></tr><tr><td><b>Nota</b></td><td>${esc(D.aviso)}</td></tr></table></body></html>`);

// PDF mínimo (Helvetica, WinAnsi)
const wrap = (t, n) => { const out = []; let l = ""; for (const w of t.split(" ")) { if ((l + " " + w).trim().length > n) { out.push(l); l = w; } else l = (l + " " + w).trim(); } if (l) out.push(l); return out; };
const lines = [["CUENTA DE COBRO", 18, true]];
for (const [k, v] of rows) { lines.push(["", 8]); lines.push([k, 10, true]); for (const l of wrap(v, 85)) lines.push([l, 11]); }
lines.push(["", 10]); for (const l of wrap(D.decl, 85)) lines.push([l, 10]);
lines.push(["", 30], ["______________________________", 11], [D.nombre, 11], [D.doc, 11], ["", 14]);
for (const l of wrap(D.aviso, 95)) lines.push([l, 8]);
let y = 780, content = "";
for (const [t, s, b] of lines) { y -= s + 5; if (t) content += `BT /${b ? "F2" : "F1"} ${s} Tf 56 ${y} Td (${Buffer.from(t, "latin1").toString("latin1").replace(/[\()]/g, "\$&")}) Tj ET\n`; }
const objs = [
  "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
  `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}endstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
];
let pdf = "%PDF-1.4\n"; const off = [];
objs.forEach((o, i) => { off.push(Buffer.byteLength(pdf, "latin1")); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
const xref = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
writeFileSync(join(OUT, "formato-cuenta-de-cobro.pdf"), Buffer.from(pdf, "latin1"));
console.log("formatos generados en", OUT);
