/* Lê o PDF "EXTRATO DE POSIÇÃO DE RENDA FIXA" no próprio aparelho.
   Não envia o arquivo e não devolve agência nem conta. */
'use strict';

(function (root) {
  function fail(msg) { throw new Error(msg); }

  async function inflate(bytes) {
    if (typeof process !== 'undefined' && process.versions && process.versions.node) {
      const zlib = require('zlib');
      return new Uint8Array(zlib.inflateSync(Buffer.from(bytes)));
    }
    if (typeof DecompressionStream !== 'function') fail('Este navegador não consegue abrir o PDF.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function latin1(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }

  function decodePdfString(lit) {
    let out = '';
    for (let i = 0; i < lit.length; i++) {
      if (lit[i] !== '\\') { out += lit[i]; continue; }
      const n = lit[i + 1];
      if (n === 'n') { out += '\n'; i++; }
      else if (n === 'r') { out += '\r'; i++; }
      else if (n === 't') { out += '\t'; i++; }
      else if (n === 'b') { out += '\b'; i++; }
      else if (n === 'f') { out += '\f'; i++; }
      else if (n === '(' || n === ')' || n === '\\') { out += n; i++; }
      else if (n >= '0' && n <= '7') {
        let oct = n;
        if (lit[i + 2] >= '0' && lit[i + 2] <= '7') oct += lit[++i + 1];
        if (lit[i + 2] >= '0' && lit[i + 2] <= '7') oct += lit[++i + 1];
        out += String.fromCharCode(parseInt(oct, 8));
        i++;
      } else { out += n || ''; i++; }
    }
    return out;
  }

  function itensDoFluxo(texto) {
    const itens = [];
    const re = /1 0 0 1 ([0-9.]+) ([0-9.]+) Tm/g;
    let m;
    const marcas = [];
    while ((m = re.exec(texto))) marcas.push({ x: Number(m[1]), y: Number(m[2]), at: m.index + m[0].length });
    marcas.forEach((marca, i) => {
      const fim = i + 1 < marcas.length ? marcas[i + 1].at : texto.length;
      const trecho = texto.slice(marca.at, fim);
      const tj = /\((?:\\.|[^\\)])*\)\s*Tj/g;
      let t;
      while ((t = tj.exec(trecho))) {
        const lit = t[0].slice(1, t[0].lastIndexOf(')'));
        const s = decodePdfString(lit).trim();
        if (s) itens.push({ x: marca.x, y: marca.y, text: s });
      }
    });
    return itens;
  }

  async function fluxos(buffer) {
    const bytes = new Uint8Array(buffer);
    const raw = latin1(bytes);
    const saida = [];
    const re = /(\d+) 0 obj([\s\S]*?)endobj/g;
    let m;
    while ((m = re.exec(raw))) {
      const corpo = m[2];
      if (corpo.indexOf('/FlateDecode') < 0 || corpo.indexOf('stream') < 0) continue;
      const lenM = corpo.match(/\/Length\s+(\d+)/);
      const st = corpo.indexOf('stream');
      let inicio = st + 6;
      if (corpo[inicio] === '\r') inicio++;
      if (corpo[inicio] === '\n') inicio++;
      const tam = lenM ? Number(lenM[1]) : 0;
      if (!tam) continue;
      const fatia = bytes.subarray(m.index + m[0].indexOf('stream') + 6, m.index + m[0].indexOf('stream') + 6 + tam + 2);
      // Recorta pelo Length a partir do byte logo após "stream" e a quebra de linha.
      const abs = raw.indexOf('stream', m.index) + 6;
      let off = abs;
      if (bytes[off] === 13) off++;
      if (bytes[off] === 10) off++;
      try {
        const inflado = await inflate(bytes.subarray(off, off + tam));
        const txt = latin1(inflado);
        if (txt.indexOf('Tj') >= 0) saida.push(txt); // uma página de texto
        // A ordem dos objetos acompanha as páginas neste extrato.
      } catch (e) { /* imagem ou fluxo que não é texto */ }
    }
    return saida;
  }

  function dataIso(texto) {
    const s = String(texto || '').trim();
    let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return m[3] + '-' + m[2] + '-' + m[1];
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? s : null;
  }

  function dinheiro(texto) {
    const s = String(texto || '').trim();
    if (!s || s === '-' || s === '—') return 0;
    const n = Number(s.replace(/R\$\s?/g, '').replace(/\./g, '').replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function linhasDe(itens) {
    const ordenados = itens.slice().sort((a, b) => b.y - a.y || a.x - b.x);
    const linhas = [];
    ordenados.forEach(item => {
      const ult = linhas[linhas.length - 1];
      if (ult && Math.abs(ult.y - item.y) <= 2.2) ult.itens.push(item);
      else linhas.push({ y: item.y, itens: [item] });
    });
    linhas.forEach(l => l.itens.sort((a, b) => a.x - b.x));
    return linhas;
  }

  const COLUNAS = [
    ['nota', 40], ['inicio', 78], ['venc', 118], ['aplicado', 165], ['tipo', 205],
    ['taxa', 250], ['rend', 295], ['retirada', 338], ['desconto', 378],
    ['bruto', 418], ['prev', 468], ['liquido', 510], ['ir', 548]
  ];

  function coluna(x) {
    let melhor = COLUNAS[0][0], dist = 1e9;
    COLUNAS.forEach(c => {
      const d = Math.abs(c[1] - x);
      if (d < dist) { dist = d; melhor = c[0]; }
    });
    return melhor;
  }

  function principalRemanescente(linha, posicaoEm) {
    if (!(linha.retirada > 0)) return linha.aplicado;
    const efetiva = (root.RfCalc && root.RfCalc.aliquotaEfetiva)
      ? root.RfCalc.aliquotaEfetiva(linha.tipo, linha.inicio, posicaoEm || linha.inicio)
      : 0;
    if (efetiva > 0 && linha.previsao > 0) return Math.max(0, linha.bruto - linha.previsao / efetiva);
    const pelasContas = linha.aplicado + (linha.rendimento || 0) - linha.retirada - (linha.desconto || 0);
    if (pelasContas > 0 && Math.abs(pelasContas - linha.bruto) < Math.max(50, linha.bruto * 0.2)) return pelasContas;
    if (linha.rendimento > 0 && linha.bruto - linha.rendimento > 0) return linha.bruto - linha.rendimento;
    return Math.max(0, linha.aplicado - linha.retirada);
  }

  function lerItens(itens) {
    const uteis = itens.filter(it => !/^(Página \d|SAC:|Ouvidoria:)/.test(it.text));
    const linhas = linhasDe(uteis);
    let posicaoEm = null;
    const grupos = [];
    let grupo = null;
    const avisos = [];
    linhas.forEach(linha => {
      const texto = linha.itens.map(i => i.text).join(' ');
      const pos = texto.match(/Posição em:\s*(\d{2}\/\d{2}\/\d{4})/);
      if (pos) posicaoEm = dataIso(pos[1]);
      if (/^Valor Bruto Total:/.test(texto) || linha.itens.some(i => i.text === 'Valor Bruto Total:')) {
        if (!grupo) return;
        const vals = linha.itens.filter(i => /^R\$/.test(i.text)).map(i => dinheiro(i.text));
        grupo.brutoTotal = vals[0];
        grupo.liquidoTotal = vals[1];
        return;
      }
      if (linha.itens.some(i => i.text === 'Valor Aplicado Total:')) {
        if (!grupo) return;
        const val = linha.itens.find(i => /^R\$/.test(i.text));
        grupo.aplicadoTotal = val ? dinheiro(val.text) : null;
        return;
      }
      if (/Agência:|Conta:/.test(texto)) return;
      const so = linha.itens.length === 1 ? linha.itens[0].text : '';
      if (so && /^(CDB|LCI|LCA)\b/.test(so)) {
        grupo = { produto: so, linhas: [], brutoTotal: null, liquidoTotal: null, aplicadoTotal: null };
        grupos.push(grupo);
        return;
      }
      const nota = linha.itens.find(i => /^\d{5,}$/.test(i.text));
      const temData = linha.itens.some(i => dataIso(i.text));
      if (!nota || !temData || !grupo) return;
      const cel = {};
      linha.itens.forEach(i => { cel[coluna(i.x)] = i.text; });
      const taxa = (root.RfCalc || {}).lerTaxa ? root.RfCalc.lerTaxa(cel.taxa) : null;
      const reg = {
        nota: cel.nota,
        inicio: dataIso(cel.inicio),
        vencimento: dataIso(cel.venc),
        aplicado: dinheiro(cel.aplicado),
        tipo: String(cel.tipo || '').toUpperCase(),
        taxaTexto: cel.taxa || '',
        taxa,
        rendimento: dinheiro(cel.rend),
        retirada: dinheiro(cel.retirada),
        desconto: dinheiro(cel.desconto),
        bruto: dinheiro(cel.bruto),
        previsao: dinheiro(cel.prev),
        liquido: dinheiro(cel.liquido),
        ir: cel.ir || ''
      };
      if (!reg.inicio || !reg.vencimento || reg.aplicado == null || reg.bruto == null || reg.liquido == null) {
        avisos.push('Linha da nota ' + (reg.nota || '?') + ' veio incompleta.');
        return;
      }
      if (!taxa) {
        avisos.push('Nota ' + reg.nota + ' ficou de fora: taxa não suportada (' + reg.taxaTexto + ').');
        return;
      }
      if (!/^(CDB|LCI|LCA)$/.test(reg.tipo)) {
        avisos.push('Nota ' + reg.nota + ' ficou de fora: tipo não suportado (' + reg.tipo + ').');
        return;
      }
      reg.principal = principalRemanescente(reg, posicaoEm);
      grupo.linhas.push(reg);
    });
    if (!posicaoEm) fail('Não achei a data "Posição em" deste extrato.');
    const comLinhas = grupos.filter(g => g.linhas.length);
    grupos.length = 0;
    comLinhas.forEach(g => grupos.push(g));
    if (!grupos.length) fail('Não achei aplicações neste extrato.');
    grupos.forEach(g => {
      const bruto = g.linhas.reduce((s, l) => s + l.bruto, 0);
      const liquido = g.linhas.reduce((s, l) => s + l.liquido, 0);
      if (g.brutoTotal != null && Math.abs(bruto - g.brutoTotal) > 0.05) {
        avisos.push(g.produto + ': a soma do bruto (' + bruto.toFixed(2) + ') difere do total do grupo (' + g.brutoTotal.toFixed(2) + ').');
      }
      if (g.liquidoTotal != null && Math.abs(liquido - g.liquidoTotal) > 0.05) {
        avisos.push(g.produto + ': a soma do líquido difere do total do grupo.');
      }
    });
    return { posicaoEm, grupos, avisos };
  }

  async function lerExtrato(buffer) {
    const partes = await fluxos(buffer);
    if (!partes.length) fail('Não reconheci este PDF como extrato de renda fixa.');
    const itens = [];
    partes.forEach((txt, pagina) => itensDoFluxo(txt).forEach(it => itens.push({ x: it.x, y: it.y - pagina * 2000, text: it.text })));
    const junto = itens.map(i => i.text).join(' ');
    if (junto.indexOf('EXTRATO DE POSIÇÃO DE RENDA FIXA') < 0) fail('Este PDF não é o extrato de posição de renda fixa.');
    return lerItens(itens);
  }

  const api = { lerExtrato, lerItens, itensDoFluxo, principalRemanescente };
  root.RfExtrato = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
