/* Cálculo de renda fixa: CDI, prefixado, IR e IOF.
   Estimativa, sem valor fiscal. Não consulta a rede. */
'use strict';

(function (root) {
  const IOF = [0, 96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3, 0];

  function diasCorridos(inicio, fim) {
    const a = Date.parse(inicio + 'T00:00:00Z');
    const b = Date.parse(fim + 'T00:00:00Z');
    if (!isFinite(a) || !isFinite(b) || b < a) return 0;
    return Math.round((b - a) / 86400000);
  }

  function aliquotaIr(dias) {
    if (dias <= 180) return 0.225;
    if (dias <= 360) return 0.20;
    if (dias <= 720) return 0.175;
    return 0.15;
  }

  function aliquotaIof(dias) {
    if (dias <= 0) return IOF[1] / 100;
    if (dias >= 30) return 0;
    return IOF[dias] / 100;
  }

  function lerTaxa(texto) {
    const s = String(texto || '').trim();
    let m = s.match(/^(\d+(?:[.,]\d+)?)\s*%\s*do\s*CDI$/i);
    if (m) return { tipo: 'cdi', pct: Number(m[1].replace(',', '.')) };
    m = s.match(/^(\d+(?:[.,]\d+)?)\s*%\s*a\.?\s*a\.?$/i);
    if (m) return { tipo: 'pre', pct: Number(m[1].replace(',', '.')) };
    return null;
  }

  function fatorPrefixado(pctAa, diasUteis) {
    if (!(diasUteis > 0)) return 1;
    return Math.pow(1 + pctAa / 100, diasUteis / 252);
  }

  // SGS 12 vem em % ao dia. 100% do CDI rende a taxa cheia; 90% rende 90% dela.
  function fatorCdi(pctDoCdi, taxasDiarias) {
    let f = 1;
    (taxasDiarias || []).forEach(v => {
      const r = Number(v);
      if (isFinite(r)) f *= 1 + (pctDoCdi / 100) * (r / 100);
    });
    return f;
  }

  function aliquotaEfetiva(tipo, inicio, em) {
    if (tipo !== 'CDB') return 0;
    const dias = diasCorridos(inicio, em);
    const iof = aliquotaIof(dias);
    const ir = aliquotaIr(dias);
    return iof + ir * (1 - iof);
  }

  function impostoCdb(bruto, principal, inicio, em) {
    const rendimento = Math.max(0, bruto - principal);
    const dias = diasCorridos(inicio, em);
    const iof = rendimento * aliquotaIof(dias);
    const ir = Math.max(0, rendimento - iof) * aliquotaIr(dias);
    return { rendimento, dias, iof, ir, liquido: bruto - iof - ir };
  }

  const api = { diasCorridos, aliquotaIr, aliquotaIof, aliquotaEfetiva, lerTaxa, fatorPrefixado, fatorCdi, impostoCdb };
  root.RfCalc = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
