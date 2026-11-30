// Testes dos impedimentos da licença prêmio. Usa só dados inventados (nunca dados reais de servidores).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const A = require('../js/afastamentos.js');

const dt = (d, m, a) => ({ a, m, d });
const linha = (mat, tipo, ini, fim, sefip) => ({ Matricula: mat, Inicio: ini, Fim: fim, Afastamento: tipo, Afastamento_SEFIP: sefip || '' });

test('classificar: impede, depende, verificar e não impede', () => {
  assert.strictEqual(A.classificar('507 - LICENCA SEM VENCIMENTO').nivel, 'impede');
  assert.strictEqual(A.classificar('520 - LICENCA PARA TRATAR INTERESSE PARTICULAR').nivel, 'impede');
  assert.strictEqual(A.classificar('605 - LICENCA PARA ACOMPANHAMENTO CONJUGE').nivel, 'impede');
  assert.strictEqual(A.classificar('675 - SUSPENSÃO DISCIPLINAR').nivel, 'impede');
  assert.strictEqual(A.classificar('509 - LICENCA ACOMPANHAMENTO SAUDE FAMILIA').nivel, 'condicional');
  assert.strictEqual(A.classificar('516 - RESPONDENDO A PROCESSO ADM').nivel, 'impede');
  assert.strictEqual(A.classificar('602 - RECLUSAO COM ONUS').nivel, 'impede');
  assert.strictEqual(A.classificar('518 - CEDIDO PARA OUTRO ORGÃO COM ÔNUS PARA ÓRGÃO DE ORIGEM').nivel, 'verificar');
  ['508 - LICENCA MÉDICA - EFETIVOS', '512 - LICENCA MATERNIDADE -INSS', '614 - LICENCA LUTO',
    '502 - APOSENTADORIA', '639 - DISPENSA SEM JUSTA CAUSA', '629 - LICENCA PARA EXERCICIO DE MANDATO SINDICAL'].forEach(t => assert.strictEqual(A.classificar(t).nivel, '', t));
});

test('classificar: licença prêmio gozada é guardada para o saldo, mas não impede', () => {
  assert.strictEqual(A.classificar('513 - LICENCA PREMIO').nivel, 'premio');
});

test('classificar: tipo sem código usa palavras e o código SEFIP', () => {
  assert.strictEqual(A.classificar('LICENCA SEM VENCIMENTOS NOVA').nivel, 'impede');
  assert.strictEqual(A.classificar('', 'X - Licença sem vencimentos').nivel, 'impede');
  assert.strictEqual(A.classificar('', 'Y - Outros motivos de afastamento temporário').nivel, 'verificar');
  assert.strictEqual(A.classificar('', 'P1 - Afastamento temporário por motivo de doença').nivel, '');
});

test('indexar: só guarda o que pesa, pela matrícula de 9 dígitos, com datas em texto, serial do Excel ou 31/12/9999', () => {
  const idx = A.indexar([
    linha('000123456', '507 - LICENCA SEM VENCIMENTO', '03/02/2019', '02/05/2019'),
    linha(123456, '508 - LICENCA MÉDICA - EFETIVOS', '01/01/2020', '10/01/2020'),
    linha('123456', '605 - LICENCA PARA ACOMPANHAMENTO CONJUGE', 43800, '31/12/9999'),
    linha('999999999', '507 - LICENCA SEM VENCIMENTO', '', '01/01/2020')
  ]);
  assert.deepStrictEqual(Object.keys(idx), ['000123456']);
  assert.strictEqual(idx['000123456'].length, 2);
  assert.deepStrictEqual(idx['000123456'][1].inicio, dt(1, 12, 2019));
  assert.strictEqual(idx['000123456'][1].fim.a, 9999);
});

test('analisar: impedimento dentro do decênio reinicia a contagem e gera a observação', () => {
  const idx = A.indexar([linha('1', '507 - LICENCA SEM VENCIMENTO', '03/02/2019', '02/05/2019')]);
  const r = A.analisar(idx['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(r.impedem.length, 1);
  assert.deepStrictEqual(r.reinicio, dt(2, 5, 2019));
  assert.deepStrictEqual(r.completa, dt(2, 5, 2029));
  assert.match(r.observacao, /decênio 2014\/2024/);
  assert.match(r.observacao, /impedimento por licença sem vencimentos \(03\/02\/2019 a 02\/05\/2019\)/);
  assert.match(r.observacao, /a partir de 02\/05\/2019, completando-se em 02\/05\/2029/);
});

test('analisar: afastamento fora do decênio ou que não impede não gera nada', () => {
  const idx = A.indexar([linha('1', '507 - LICENCA SEM VENCIMENTO', '03/02/2010', '02/05/2010'), linha('1', '507 - LICENCA SEM VENCIMENTO', '03/02/2025', '02/05/2025')]);
  const r = A.analisar(idx['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(r.impedem.length, 0);
  assert.strictEqual(r.observacao, '');
  assert.strictEqual(A.analisar([], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026)).impedem.length, 0);
});

test('analisar: doença em pessoa da família só impede se passar de 30 dias (registros seguidos são somados)', () => {
  const curto = A.indexar([linha('1', '509 - LICENCA ACOMPANHAMENTO SAUDE FAMILIA', '01/03/2018', '30/03/2018')]);
  assert.strictEqual(A.analisar(curto['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026)).impedem.length, 0);
  const longo = A.indexar([linha('1', '509 - LICENCA ACOMPANHAMENTO SAUDE FAMILIA', '01/03/2018', '20/03/2018'), linha('1', '509 - LICENCA ACOMPANHAMENTO SAUDE FAMILIA', '21/03/2018', '20/04/2018')]);
  const r = A.analisar(longo['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(r.impedem.length, 1);
  assert.strictEqual(r.impedem[0].dias, 51);
});

test('analisar: afastamento em andamento (31/12/9999) não reinicia o decênio ainda', () => {
  const idx = A.indexar([linha('1', '605 - LICENCA PARA ACOMPANHAMENTO CONJUGE', '01/06/2023', '31/12/9999')]);
  const r = A.analisar(idx['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(r.emCurso, true);
  assert.strictEqual(r.reinicio, null);
  assert.match(r.observacao, /desde 01\/06\/2023/);
  assert.match(r.observacao, /impede a contagem de novo decênio por ora/);
});

test('analisar: inquérito e reclusão só valem em andamento (qualquer época do decênio); o que já terminou não conta', () => {
  const andamento = A.indexar([linha('1', '516 - RESPONDENDO A PROCESSO ADM', '01/06/2020', '31/12/9999'), linha('1', '602 - RECLUSAO COM ONUS', '01/01/2025', '31/12/9999')]);
  const r = A.analisar(andamento['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(r.bloqueio, true);
  assert.strictEqual(r.emCurso, false);
  assert.strictEqual(r.reinicio, null);
  assert.match(r.observacao, /impedimentos por inquérito administrativo \(desde 01\/06\/2020\) e reclusão \(desde 01\/01\/2025\), o que impede a concessão e o gozo da licença prêmio enquanto perdurar\./);
  const terminado = A.indexar([linha('1', '516 - RESPONDENDO A PROCESSO ADM', '01/06/2020', '01/06/2021'), linha('1', '602 - RECLUSAO COM ONUS', '01/01/2016', '01/02/2016')]);
  const t = A.analisar(terminado['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(t.impedem.length, 0);
  assert.strictEqual(t.bloqueio, false);
  assert.strictEqual(t.observacao, '');
  // junto com licença já encerrada: reinício pela licença + bloqueio pelo inquérito
  const misto = A.indexar([linha('1', '507 - LICENCA SEM VENCIMENTO', '03/02/2019', '02/05/2019'), linha('1', '516 - RESPONDENDO A PROCESSO ADM', '01/06/2025', '31/12/9999')]);
  const m = A.analisar(misto['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.deepStrictEqual(m.reinicio, dt(2, 5, 2019));
  assert.strictEqual(m.bloqueio, true);
  assert.match(m.observacao, /completando-se em 02\/05\/2029, e impede a concessão e o gozo da licença prêmio enquanto perdurar/);
});

test('analisar: o que é "verificar" vai só para os avisos; decênio ainda não completo é avisado; sem admissão ou decênio devolve null', () => {
  const idx = A.indexar([linha('1', '518 - CEDIDO PARA OUTRO ORGÃO COM ÔNUS PARA ÓRGÃO DE ORIGEM', '01/06/2020', '01/06/2021')]);
  const r = A.analisar(idx['000000001'], dt(15, 6, 2004), '2014/2024', dt(1, 3, 2026));
  assert.strictEqual(r.impedem.length, 0);
  assert.strictEqual(r.verificar.length, 1);
  assert.strictEqual(r.observacao, '');
  assert.ok(A.avisos(r).some(t => /Confira: cedido para outro órgão/.test(t)));
  const futuro = A.analisar([], dt(15, 6, 2004), '2024/2034', dt(1, 3, 2026));
  assert.strictEqual(futuro.incompleto, true);
  assert.ok(A.avisos(futuro).some(t => /só se completa em 15\/06\/2034/.test(t)));
  assert.strictEqual(A.analisar([], null, '2014/2024'), null);
  assert.strictEqual(A.analisar([], dt(15, 6, 2004), '2013/____'), null);
});

// ---------- situação da licença prêmio (decênios, saldo e direito) ----------
const premio = (mat, ini, fim) => linha(mat, '513 - LICENCA PREMIO', ini, fim);

test('situacao: decênios completos pela admissão, gozo em meses (dias ÷ 30) e saldo', () => {
  const idx = A.indexar([premio('1', '01/03/2015', '28/08/2015'), premio('1', '01/02/2017', '30/03/2017')]);   // 180 dias (6 meses) + 58 dias
  const r = A.situacao(idx['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.deepStrictEqual(r.decenios.map(d => d.texto), ['2004/2014', '2014/2024', '2024/2034']);
  assert.deepStrictEqual(r.decenios.map(d => d.completo), [true, true, false]);
  assert.deepStrictEqual(r.decenios.map(d => d.gozouMeses), [6, 2, 0]);   // 238 dias: 180 no mais antigo, 58 (≈2 meses) no seguinte
  assert.strictEqual(r.decenios[0].saldoMeses, 0);
  assert.strictEqual(r.decenios[1].saldoMeses, 4);
  assert.strictEqual(r.sugerido, '2014/2024');
  assert.strictEqual(r.tem, true);
});

test('situacao: 179 dias contam como 6 meses (decênio esgotado)', () => {
  const idx = A.indexar([premio('1', '19/02/2018', '16/08/2018')]);   // 179 dias corridos, inclusive
  const r = A.situacao(idx['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.strictEqual(r.decenios[0].gozouMeses, 6);
  assert.strictEqual(r.sugerido, '2014/2024');
});

test('situacao: decênio desconsiderado sai da conta e o gozo vai para o seguinte', () => {
  const idx = A.indexar([premio('1', '01/03/2015', '28/08/2015')]);   // 180 dias
  const normal = A.situacao(idx['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.deepStrictEqual(normal.decenios.map(d => d.gozouMeses), [6, 0, 0]);
  assert.strictEqual(normal.sugerido, '2014/2024');
  const sem = A.situacao(idx['000000001'], dt(1, 3, 2004), dt(1, 3, 2026), ['2004/2014']);
  assert.strictEqual(sem.decenios[0].desconsiderado, true);
  assert.deepStrictEqual(sem.decenios.map(d => d.gozouMeses), [0, 6, 0]);   // o gozo passou para o decênio seguinte
  assert.strictEqual(sem.sugerido, null);
  assert.strictEqual(sem.tem, false);
  const dois = A.situacao([], dt(1, 3, 2004), dt(1, 3, 2026), ['2004/2014']);
  assert.strictEqual(dois.sugerido, '2014/2024');
});

test('situacao: sem decênio completo ou com tudo gozado, não tem direito', () => {
  const novo = A.situacao([], dt(1, 3, 2020), dt(1, 3, 2026));
  assert.strictEqual(novo.tem, false);
  assert.strictEqual(novo.sugerido, null);
  assert.strictEqual(novo.decenios[0].completo, false);
  const tudo = A.indexar([premio('1', '01/01/2016', '29/06/2016'), premio('1', '01/01/2019', '29/06/2019')]);
  const r = A.situacao(tudo['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.strictEqual(r.tem, false);
  assert.deepStrictEqual(r.decenios.slice(0, 2).map(d => d.saldoMeses), [0, 0]);
});

test('situacao: impedimento encerrado recomeça o decênio no último dia dele', () => {
  const idx = A.indexar([linha('1', '507 - LICENCA SEM VENCIMENTO', '01/06/2010', '30/11/2010')]);
  const r = A.situacao(idx['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.deepStrictEqual(r.decenios.map(d => d.texto), ['2010/2020', '2020/2030']);
  assert.deepStrictEqual(r.decenios.map(d => d.completo), [true, false]);
  assert.deepStrictEqual(r.reinicios[0].data, dt(30, 11, 2010));
  assert.strictEqual(r.sugerido, '2010/2020');
});

test('situacao: inquérito em andamento bloqueia (sem sugestão); licença em andamento impede novo decênio; sem admissão devolve null', () => {
  const inq = A.indexar([linha('1', '516 - RESPONDENDO A PROCESSO ADM', '01/06/2025', '31/12/9999')]);
  const b = A.situacao(inq['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.strictEqual(b.bloqueio, true);
  assert.strictEqual(b.tem, false);
  assert.strictEqual(b.sugerido, null);
  const lic = A.indexar([linha('1', '605 - LICENCA PARA ACOMPANHAMENTO CONJUGE', '01/06/2015', '31/12/9999')]);
  const l = A.situacao(lic['000000001'], dt(1, 3, 2004), dt(1, 3, 2026));
  assert.strictEqual(l.impedimentoEmCurso, true);
  assert.deepStrictEqual(l.decenios.map(d => d.texto), ['2004/2014']);
  assert.strictEqual(A.situacao([], null), null);
});

// ---------- o processo do SEI vale mais que a planilha ----------
test('deFicha: usa os decênios da Ficha do processo (ciclo ajustado), com gozo e saldo informados', () => {
  const r = A.deFicha([{ ini: 1993, fim: 2003, gozou: 1 }, { ini: 2003, fim: 2013, gozou: 0 }, { ini: 2013, fim: 2023, gozou: 0 }]);
  assert.deepStrictEqual(r.decenios.map(d => d.texto), ['1993/2003', '2003/2013', '2013/2023']);
  assert.deepStrictEqual(r.decenios.map(d => d.saldoMeses), [5, 6, 6]);
  assert.strictEqual(r.sugerido, '1993/2003');
  assert.strictEqual(r.tem, true);
  assert.strictEqual(r.fonte, 'sei');
  const sem = A.deFicha([{ ini: 1993, fim: 2003, gozou: 1 }, { ini: 2003, fim: 2013, gozou: 6 }], ['1993/2003']);
  assert.strictEqual(sem.sugerido, null);
  assert.strictEqual(sem.tem, false);
  assert.strictEqual(sem.decenios[0].desconsiderado, true);
});

test('aplicarInquerito: a Ficha diz "NÃO RESPONDE" -> tira o 516 da planilha; diz que responde -> bloqueia mesmo sem registro', () => {
  const hoje = dt(1, 3, 2026);
  const idx = A.indexar([linha('1', '516 - RESPONDENDO A PROCESSO ADM', '01/06/2025', '31/12/9999')]);
  assert.strictEqual(A.bloqueioAtivo(idx['000000001'], hoje), true);
  assert.strictEqual(A.bloqueioAtivo(A.aplicarInquerito(idx['000000001'], 'nao', hoje), hoje), false);
  assert.strictEqual(A.bloqueioAtivo(A.aplicarInquerito(idx['000000001'], null, hoje), hoje), true);   // a Ficha não fala: vale a planilha
  assert.strictEqual(A.bloqueioAtivo(A.aplicarInquerito([], 'sim', hoje), hoje), true);
});
