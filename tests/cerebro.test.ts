import assert from 'node:assert/strict';
import {
  capacidadCerebro, construirInicio, detectarSensible, enlacesEntrantes, enlacesRotos, extraerEnlaces, fragmentar,
  leerRespuestaIA, mencionaPrecio, resolverContradiccion, resumenRevision, revisarAntesDeIA, seccionPorDefecto,
} from '../supabase/functions/_shared/cerebro';

// --- enlaces [[ ]] ---
assert.deepEqual(extraerEnlaces('Ver [[Productos y precios]] y [[Cliente: Acme|Acme]]; otra vez [[productos y PRECIOS]].'), ['Productos y precios', 'Cliente: Acme']);
assert.deepEqual(extraerEnlaces('sin enlaces [ni] [[]]'), []);
const frag = fragmentar('Hola [[Empresa|la empresa]] fin');
assert.equal(frag.length, 3);
assert.deepEqual(frag[1], { tipo: 'enlace', titulo: 'Empresa', texto: 'la empresa' });

const notas = [
  { id: 'a', title: 'Empresa', content: 'Vendemos SEO. Ver [[Productos y precios]].', seccion: 'Empresa', updated_at: '2026-12-01' },
  { id: 'b', title: 'Productos y precios', content: 'SEO técnico: USD 500.', seccion: 'Productos y precios', updated_at: '2026-12-02' },
  { id: 'c', title: 'Decisión: no reembolsos', content: 'Según [[Empresa]] y [[Nota que no existe]].', tipo: 'Decisión', updated_at: '2026-12-03' },
  { id: 'd', title: 'Vieja', content: 'x', estado: 'Archivado', seccion: 'Empresa' },
];
const entrantes = enlacesEntrantes(notas);
assert.deepEqual(entrantes.get('b')?.map((n) => n.id), ['a']);
assert.deepEqual(entrantes.get('a')?.map((n) => n.id), ['c']);
assert.deepEqual(enlacesRotos(notas), [{ desde: 'Decisión: no reembolsos', titulo: 'Nota que no existe' }]);

const inicio = construirInicio(notas);
assert.equal(inicio.length, 6);
assert.deepEqual(inicio.find((s) => s.seccion === 'Empresa')?.notas.map((n) => n.id), ['a'], 'archivadas fuera del Inicio');
assert.deepEqual(inicio.find((s) => s.seccion === 'Decisiones')?.notas.map((n) => n.id), ['c'], 'sin sección: la deduce del tipo');

// --- sección por defecto ---
assert.equal(seccionPorDefecto({ source: 'auto:cliente:1' }), 'Clientes');
assert.equal(seccionPorDefecto({ tipo: 'Proceso' }), 'Procesos');
assert.equal(seccionPorDefecto({ area: 'Ventas' }), 'Productos y precios');
assert.equal(seccionPorDefecto({}), 'Empresa');

// --- nada sensible ---
assert.equal(detectarSensible('La contraseña: Hunter2!'), 'una contraseña o clave de acceso');
assert.equal(detectarSensible('Tarjeta 4111 1111 1111 1111 para pagos'), 'un número de tarjeta');
assert.equal(detectarSensible('api_key = abcdEFGH12345678xyz'), 'una llave o token de acceso');
assert.equal(detectarSensible('cuenta de ahorros Bancolombia 12345678901'), 'un número de cuenta bancaria');
assert.equal(detectarSensible('Cédula 1020304050'), 'un número de documento de identidad');
assert.equal(detectarSensible('NIT 901234567-1, teléfono 3001234567, precio USD 500'), null, 'NIT, teléfono y precio no son sensibles');
assert.equal(detectarSensible('Pedido 1234567890123 de la tienda'), null, 'una cifra larga que no pasa Luhn no es tarjeta');

// --- precios ---
assert.ok(mencionaPrecio('El plan cuesta USD 20 al mes'));
assert.ok(mencionaPrecio('Tarifa: 150.000 pesos'));
assert.ok(mencionaPrecio('$500 por auditoría'));
assert.ok(!mencionaPrecio('Tenemos 20 clientes activos'));

// --- revisión antes de la IA ---
assert.equal(revisarAntesDeIA({ titulo: 'Acme', contenido: 'Acme renovó en diciembre.', fuente: 'Correo del 12-dic' }, null).accion, 'aplicar');
assert.equal(revisarAntesDeIA({ titulo: 'Acme', contenido: 'Acme renovó.', fuente: '' }, null).accion, 'requiere_decision', 'sin fuente no se aplica sola');
assert.equal(revisarAntesDeIA({ titulo: 'Acme', contenido: 'Acme renovó.', es_del_dueno: true }, null).accion, 'aplicar', 'lo del dueño no necesita fuente');
assert.equal(revisarAntesDeIA({ titulo: 'Acme', contenido: 'Le cobramos USD 300', fuente: 'Factura' }, null).accion, 'requiere_decision', 'precio fuera de la nota de precios');
assert.equal(revisarAntesDeIA({ titulo: 'Productos y precios', contenido: 'SEO: USD 300', fuente: 'Lista de precios 2027' }, null).accion, 'aplicar');
assert.equal(revisarAntesDeIA({ titulo: 'Acceso', contenido: 'password: abc123', fuente: 'x' }, null).accion, 'rechazar');

// --- gana lo más reciente del dueño ---
const contradiccion = { accion: 'requiere_decision' as const, motivo: 'Dice lo contrario' };
assert.equal(resolverContradiccion({ titulo: 't', contenido: 'c', created_at: '2026-12-10T00:00:00Z' }, { title: 't', content: 'x', editada_por_dueno_at: '2026-12-11T00:00:00Z' }, contradiccion).accion, 'rechazar');
assert.equal(resolverContradiccion({ titulo: 't', contenido: 'c', created_at: '2026-12-12T00:00:00Z' }, { title: 't', content: 'x', editada_por_dueno_at: '2026-12-11T00:00:00Z' }, contradiccion).accion, 'requiere_decision');
assert.equal(resolverContradiccion({ titulo: 't', contenido: 'c', es_del_dueno: true }, { title: 't', content: 'x' }, contradiccion).accion, 'aplicar');

// --- respuesta de la IA ---
const respaldo = { titulo: 'Acme', seccion: 'Clientes' as const, contenido: 'orig' };
assert.deepEqual(leerRespuestaIA('```json\n{"accion":"aplicar","titulo":"Cliente: Acme","seccion":"Clientes","contenido":"nuevo","motivo":"ok"}\n```', respaldo),
  { accion: 'aplicar', titulo: 'Cliente: Acme', seccion: 'Clientes', contenido: 'nuevo', motivo: 'ok' });
assert.equal(leerRespuestaIA('{"accion":"borrar todo"}', respaldo), null);
assert.equal(leerRespuestaIA('no es json', respaldo), null);
assert.equal(leerRespuestaIA('{"accion":"aplicar","seccion":"Inventada"}', respaldo)?.seccion, 'Clientes');

// --- planes (reparto aprobado el 18-dic) ---
assert.deepEqual(capacidadCerebro('free'), { revisionNocturna: false, historial: false, todosLosModulos: false });
assert.deepEqual(capacidadCerebro('medio'), { revisionNocturna: true, historial: false, todosLosModulos: false });
assert.deepEqual(capacidadCerebro('pro'), { revisionNocturna: true, historial: true, todosLosModulos: true });
assert.deepEqual(capacidadCerebro('free', true), { revisionNocturna: true, historial: true, todosLosModulos: true });

assert.equal(resumenRevision({ aplicadas: 3, requiere_decision: 1, rechazadas: 0 }), '3 aplicadas, 1 por decidir');
assert.equal(resumenRevision({ aplicadas: 0, requiere_decision: 0, rechazadas: 0 }), 'Sin cambios');

console.log('cerebro: enlaces, reglas, revisión y planes ok');
