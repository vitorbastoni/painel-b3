#!/usr/bin/env node
/* Uso local, sem rede:
     node scripts/ler-extrato-rf.mjs fixtures/extrato-exemplo-ficticio.pdf
   O arquivo não é enviado a lugar nenhum. Agência e conta não são impressas. */
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
require(path.join(raiz, 'rf-calc.js'));
const RfExtrato = require(path.join(raiz, 'rf-extrato.js'));

const arquivo = process.argv[2];
if (!arquivo) {
  console.error('Informe o PDF: node scripts/ler-extrato-rf.mjs caminho/do/extrato.pdf');
  process.exit(1);
}
const buf = fs.readFileSync(arquivo);
const lido = await RfExtrato.lerExtrato(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
console.log('Posição em', lido.posicaoEm);
lido.grupos.forEach(g => {
  console.log(g.produto, 'bruto', g.brutoTotal, 'líquido', g.liquidoTotal, 'linhas', g.linhas.length);
  g.linhas.forEach(l => {
    console.log(' ', l.nota, l.tipo, l.taxaTexto, 'bruto', l.bruto, 'líquido', l.liquido, 'principal', Number(l.principal.toFixed(2)));
  });
});
if (lido.avisos.length) {
  console.log('Avisos:');
  lido.avisos.forEach(a => console.log(' -', a));
} else {
  console.log('Somas dos grupos conferem.');
}
