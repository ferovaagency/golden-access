import assert from 'node:assert/strict';
import { anioParametrosVigente, parametrosLegalesVigentes } from '../src/lib/parametrosLegales';
import { configLegalDelPais, parametrosDelPais } from '../src/lib/parametrosPaises';

// El cambio de año es a las 00:01 de Colombia (05:01 UTC del 1 de enero).
assert.equal(anioParametrosVigente(new Date('2027-01-01T05:00:59Z')), 2026);
assert.equal(anioParametrosVigente(new Date('2027-01-01T05:01:00Z')), 2027);
assert.equal(parametrosLegalesVigentes(new Date('2026-12-31T23:00:00Z')).uvt, 52374);
assert.equal(parametrosLegalesVigentes(new Date('2027-01-01T05:01:00Z')).uvt, 55673);
assert.equal(parametrosLegalesVigentes(new Date('2027-01-01T05:01:00Z')).smmlv, 1927746);

// Fuera de Colombia nunca se usan valores colombianos; lo que no hay queda en 0 y se pide verificar.
const mx = parametrosDelPais('MX', new Date('2027-01-02T12:00:00Z'));
assert.equal(mx.valores.smmlv, 10588.65);
assert.equal(mx.valores.tope_responsable_iva_uvt, 0);
assert.equal(mx.verificar, true);
const otro = configLegalDelPais('ZZ', new Date('2027-01-02T12:00:00Z'));
assert.equal(otro.uvt, 0);
assert.equal(otro.smmlv, 0);
assert.equal(otro.trm, 0);
const co = parametrosDelPais('CO', new Date('2026-06-01T12:00:00Z'));
assert.equal(co.valores.tope_responsable_iva_uvt, 3500);
assert.equal(co.verificar, false);
console.log('parametrosLegales: ok');
