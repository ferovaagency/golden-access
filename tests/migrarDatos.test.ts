import assert from 'node:assert/strict';
import { parseClientesCsv, parseServiciosCsv } from '../src/lib/csvImportExport';
import { plantillaDesdeValores } from '../src/lib/sheets/plantillaSheets';

// 1) CSV de la plantilla guardado SIN borrar el ejemplo ni la ayuda: sólo entran los datos reales.
const csvClientesSucio = [
  'id,nombre,tipo,declarante,activo,notas',
  ',Acme S.A.S.,Nacional,TRUE,TRUE,Contacto: Ana',
  ',Panadería Luz,Nacional,TRUE,TRUE,',
  '',
  'Qué va en cada columna:',
  'id,Déjalo vacío: se genera solo.',
  'nombre,Obligatorio. El nombre con el que lo reconoces.',
].join('\n');
const cli = parseClientesCsv(csvClientesSucio, []);
assert.deepEqual(cli.map((c) => c.nombre), ['Panadería Luz']);

const csvServiciosSucio = [
  'id,nombre,costo_unitario,margen_objetivo_pct,precio_habitual,precio_habitual_moneda',
  ',"Monitor 24""",320000,35,450000,COP',
  ',Asesoría,200.000,40,350.000,COP',
  '',
  'Qué va en cada columna:',
  'costo_unitario,Obligatorio.',
].join('\n');
const srv = parseServiciosCsv(csvServiciosSucio, []);
assert.deepEqual(srv.map((s) => [s.nombre, s.costo_unitario]), [['Asesoría', 200000]]);

// 2) Google Sheets: gviz devuelve la PRIMERA pestaña cuando la pedida no existe.
// Si falta "Productos y servicios" y llegan los clientes en su lugar, no se cargan como productos.
const cabCli = ['id', 'nombre', 'tipo', 'declarante', 'activo', 'notas'];
const filasCli = [cabCli, ['', 'Panadería Luz', 'Nacional', 'TRUE', 'TRUE', '']];
const r1 = plantillaDesdeValores({ Clientes: filasCli, 'Productos y servicios': filasCli });
assert.ok(r1.clientesCsv);
assert.equal(r1.serviciosCsv, null);
assert.equal(r1.avisos.length, 1);
assert.deepEqual(parseClientesCsv(r1.clientesCsv!, []).map((c) => c.nombre), ['Panadería Luz']);

// Si la hoja trae la pestaña Instrucciones primero y ninguna de las dos existe, no se carga nada.
const instrucciones = [['Plantilla de carga inicial de Ferova One'], ['Cómo usarla:']];
const r2 = plantillaDesdeValores({ Clientes: instrucciones, 'Productos y servicios': instrucciones });
assert.equal(r2.clientesCsv, null);
assert.equal(r2.serviciosCsv, null);

// Las dos pestañas bien: comas y comillas dentro de una celda sobreviven el paso a CSV.
const filasSrv = [
  ['id', 'nombre', 'costo_unitario', 'margen_objetivo_pct', 'precio_habitual', 'precio_habitual_moneda'],
  ['', 'Diseño, logo y "marca"', '300000', '35', '900000', 'COP'],
];
const r3 = plantillaDesdeValores({ Clientes: filasCli, 'Productos y servicios': filasSrv });
assert.equal(r3.avisos.length, 0);
assert.deepEqual(parseServiciosCsv(r3.serviciosCsv!, []).map((s) => [s.nombre, s.costo_unitario]), [['Diseño, logo y "marca"', 300000]]);

console.log('Migrar mis datos: plantilla limpia, pestañas validadas y CSV desde Sheets verificados.');
