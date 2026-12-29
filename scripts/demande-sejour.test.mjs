// node --test scripts/demande-sejour.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './demande-sejour.js';

const { nuitsPrises, verifier, choisir, nuitsEntre } = globalThis.demandeSejour;
const AJD = '2026-12-29';
const prises = nuitsPrises([{ start: '2027-02-07', end: '2027-02-13' }, { start: '2027-02-13', end: '2027-02-20' }]);
const v = (a, d) => verifier(a, d, prises, AJD);

test('le jour de départ d un séjour est libre pour une arrivée, et inversement', () => {
    assert.equal(v('2027-02-20', '2027-02-22'), null);
    assert.equal(v('2027-02-05', '2027-02-07'), null);
    assert.equal(v('2027-02-05', '2027-02-08'), 'ds_err_occupe');
    assert.equal(v('2027-02-13', '2027-02-22'), 'ds_err_occupe');
    assert.equal(v('2027-02-05', '2027-02-25'), 'ds_err_occupe');
});

test('dates manquantes, passées, inversées ou trop courtes', () => {
    assert.equal(v(null, null), 'ds_err_dates');
    assert.equal(v('2027-01-10', null), 'ds_err_dates');
    assert.equal(v('2026-12-28', '2027-01-02'), 'ds_err_passe');
    assert.equal(v('2027-01-10', '2027-01-09'), 'ds_err_ordre');
    assert.equal(v('2027-01-10', '2027-01-11'), 'ds_err_min');
});

test('le passage à l heure d été ne change pas le nombre de nuits', () => {
    assert.equal(nuitsEntre('2027-03-26', '2027-03-30'), 4);
    assert.equal(nuitsPrises([{ start: '2027-03-26', end: '2027-03-30' }]).size, 4);
});

test('clics : arrivée, départ, puis nouvelle sélection', () => {
    const clic = (c, j) => choisir(c, j, prises, AJD);
    let r = clic({ arrivee: null, depart: null }, '2027-02-04');
    assert.deepEqual(r, { choix: { arrivee: '2027-02-04', depart: null }, erreur: null });
    assert.equal(clic(r.choix, '2027-02-05').erreur, 'ds_err_min');
    assert.equal(clic(r.choix, '2027-02-09').erreur, 'ds_err_occupe');
    assert.deepEqual(clic(r.choix, '2027-02-20').choix, { arrivee: '2027-02-20', depart: null });
    assert.deepEqual(clic(r.choix, '2027-02-02').choix, { arrivee: '2027-02-02', depart: null });
    r = clic(r.choix, '2027-02-07');
    assert.deepEqual(r, { choix: { arrivee: '2027-02-04', depart: '2027-02-07' }, erreur: null });
    assert.deepEqual(clic(r.choix, '2027-03-01').choix, { arrivee: '2027-03-01', depart: null });
    assert.equal(clic(r.choix, '2027-02-10').erreur, 'ds_err_occupe');
});
