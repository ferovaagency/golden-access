// Texto de un archivo que sube quien busca profesionales (el puesto o el perfil que necesita).
// TXT/MD se leen tal cual; PDF con pdf.js, cargado solo cuando hace falta (no pesa en la app).
// El archivo no sale del navegador: solo se envía el texto al buscador.

export const MAX_ARCHIVO_BYTES = 5_000_000;

export async function textoDeArchivo(file: File): Promise<string> {
  if (file.size > MAX_ARCHIVO_BYTES) throw new Error('El archivo pesa más de 5 MB.');
  const nombre = file.name.toLowerCase();
  if (file.type === 'application/pdf' || nombre.endsWith('.pdf')) return textoDePdf(file);
  if (file.type.startsWith('text/') || /\.(txt|md|csv)$/.test(nombre)) return (await file.text()).slice(0, 20000);
  throw new Error('Sube un PDF o un archivo de texto (.txt). Si es Word, guárdalo como PDF.');
}

async function textoDePdf(file: File): Promise<string> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const partes: string[] = [];
  for (let i = 1; i <= Math.min(doc.numPages, 10); i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    partes.push(content.items.map((it) => ('str' in it ? it.str : '')).join(' '));
  }
  const texto = partes.join('\n').replace(/[ \t]+/g, ' ').trim();
  if (!texto) throw new Error('No pude leer texto en ese PDF (puede ser una imagen escaneada). Copia y pega el texto.');
  return texto.slice(0, 20000);
}
