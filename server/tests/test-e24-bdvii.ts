import assert from 'assert';
import {
  buscarCodigoSusepPorCnpj,
  isCnaeSeguradoraNaoVida,
  isNomeSeguradora,
  mascararNomeSegurado,
  mascararDocumentoSegurado,
  calcularDataSinistro30DiasAntes,
  formatarCnpj,
  getTotalSeguradorasSusep
} from '../src/utils/susepHelper';
import { normalizeE1, normalizeE3, normalizeE5, normalizeE24 } from '../src/services/productNormalizers';
import { isFetchBrasilNotFound } from '../src/services/fetchbrasil.service';
import { sharedFetchBrasilCache } from '../src/services/sharedFetchBrasilCache.service';
import {
  mapearLinhaBaseInterna,
  construirLinhaDoTempoCronologica,
  mesclarHistoricoComFonteOficial,
  isPositivoIncompletoNaBase,
  ProprietarioCronologico
} from '../src/services/e24Service';
import { parseDataFlexivel } from '../src/utils/susepHelper';

async function runTests() {
  console.log('=== TESTES UNITÁRIOS PRODUTO E24 (BDVII) ===');

  // 1. Validar carregamento da tabela SUSEP
  const totalSusep = getTotalSeguradorasSusep();
  console.log(`1. Total de seguradoras SUSEP indexadas: ${totalSusep}`);
  assert(totalSusep > 150, 'Tabela SUSEP deve possuir mais de 150 registros');

  // 2. Validar busca SUSEP por CNPJ exato e por raiz (Filial -> Matriz)
  const susepZurichMatriz = buscarCodigoSusepPorCnpj('17197385000121');
  const susepZurichFilial = buscarCodigoSusepPorCnpj('17.197.385/0078-00'); // Filial real do caso AZZ2H58
  assert.strictEqual(susepZurichMatriz, '05495', 'Matriz Zurich deve retornar SUSEP 05495');
  assert.strictEqual(susepZurichFilial, '05495', 'Filial Zurich (0078-00) deve resolver pela raiz para SUSEP 05495');
  console.log('2. Cruzamento SUSEP Matriz & Filial (Zurich 05495): OK');

  // 3. Validar gatilho CNAE e Nome Seguradora (com proteção anti-corretora)
  assert.strictEqual(isCnaeSeguradoraNaoVida('6512-0/00'), true);
  assert.strictEqual(isCnaeSeguradoraNaoVida('6512000'), true);
  assert.strictEqual(isCnaeSeguradoraNaoVida('4511-1/01'), false);
  assert.strictEqual(isNomeSeguradora('ZURICH MINAS BRASIL SEGUROS S.A.'), true);
  assert.strictEqual(isNomeSeguradora('SILVA CORRETORA DE SEGUROS LTDA'), false, 'Corretora NÃO pode positivar BDVII');
  console.log('3. Gatilhos CNAE 6512-0/00 e Anti-Corretora: OK');

  // 4. Validar Data do Sinistro (30 dias antes da posse da seguradora)
  const dataSinistro = calcularDataSinistro30DiasAntes('09/05/2017');
  assert.strictEqual(dataSinistro, '09/04/2017', '30 dias antes de 09/05/2017 deve ser 09/04/2017');
  console.log(`4. Cálculo Data do Sinistro (09/05/2017 - 30d = ${dataSinistro}): OK`);

  // 5. Validar Máscaras LGPD do Segurado (Bloco 03)
  const nomeMask = mascararNomeSegurado('LILIAN DINIS MARTINS DURANTE');
  assert.strictEqual(nomeMask, 'LILIAN ***** ******* *******');
  const docPf = mascararDocumentoSegurado('246.887.718-78');
  assert.strictEqual(docPf.tipoDocumento, 'CPF');
  assert.strictEqual(docPf.documentoMascarado, '246.***.***-**');
  const docPj = mascararDocumentoSegurado('12345678000190');
  assert.strictEqual(docPj.tipoDocumento, 'CNPJ');
  assert.strictEqual(docPj.documentoMascarado, '12.345.678/0001-90');
  console.log(`5. Máscaras LGPD (${nomeMask} | ${docPf.documentoMascarado} | ${docPj.documentoMascarado}): OK`);

  // 6. Validar Normalizer E24 com cenário completo AZZ2H58
  const normalized = normalizeE24({
    placa: 'AZZ2H58',
    positivo: true,
    status: 'POSITIVO',
    mensagem: 'Consta registro de Sinistro com Indenização Integral (BDVII).',
    dadosEntidadeFiliada: {
      titulo: 'Dados da Entidade Filiada',
      entidade: 'ZURICH MINAS BRASIL SEGUROS S.A.',
      cnpj: formatarCnpj('17197385007800'),
      codigoSusep: '05495'
    },
    dadosSinistro: {
      titulo: 'Dados do sinistro',
      ramo: 'Automóvel',
      tipoSeguro: 'Compreensivo',
      status: 'Sinistro Indenizado Integralmente',
      dataSinistro: '09/04/2017',
      cidadeUf: 'CURITIBA / PR'
    },
    dadosSegurado: {
      titulo: 'Dados do Segurado',
      nomeCompleto: nomeMask,
      tipoDocumento: docPf.tipoDocumento,
      documento: docPf.documentoMascarado
    },
    dadosVeiculo: {
      titulo: 'Dados do Veículo',
      placa: 'AZZ2H58',
      chassi: '3GNCJ8EW8FL180529',
      renavam: '01065445676',
      marca: 'CHEV',
      modelo: 'TRACKER LTZ AT',
      anoFabricacao: '2015',
      anoModelo: '2015',
      cor: 'PRETA',
      fipe: '004444-0',
      valor: 'R$ 68.900,00'
    }
  }, 'AZZ2H58');

  assert.strictEqual(normalized.totalRegistros, 1);
  assert.strictEqual(normalized.dados.mensagem, 'Consta registro de Sinistro com Indenização Integral (BDVII).');
  assert.strictEqual(normalized.dados.dados_entidade_filiada.titulo, 'Dados da Entidade Filiada');
  assert.strictEqual(normalized.dados.dados_entidade_filiada.codigo_susep, '05495');
  assert.strictEqual(normalized.dados.dados_sinistro.titulo, 'Dados do sinistro');
  assert.strictEqual(normalized.dados.dados_sinistro.data_sinistro, '09/04/2017');
  assert.strictEqual((normalized.dados.dados_sinistro as any).data_posse_seguradora, undefined);
  assert.strictEqual(normalized.dados.dados_segurado.titulo, 'Dados do Segurado');
  assert.strictEqual(normalized.dados.dados_segurado.documento, '246.***.***-**');
  assert.strictEqual(normalized.dados.dados_veiculo.titulo, 'Dados do Veículo');
  assert.strictEqual((normalized.dados.metadados as any).total_proprietarios_analisados, undefined);
  console.log('6. Normalizer E24 (Sem palavra bloco, títulos exatos e sem campos proibidos): OK');

  // 7. Validar resposta NEGATIVA (NÃO deve exibir dados_veiculo)
  const normNeg = normalizeE24({
    placa: 'IZP0F21',
    positivo: false,
    status: 'NEGATIVO',
    mensagem: 'Nenhum registro de sinistro com indenização integral (BDVII) localizado.'
  }, 'IZP0F21');
  assert.strictEqual(normNeg.totalRegistros, 0);
  assert.strictEqual(normNeg.dados.positivo, false);
  assert.strictEqual((normNeg.dados as any).dados_veiculo, undefined, 'Resposta negativa NÃO pode conter dados_veiculo');
  console.log('7. Resposta NEGATIVA sem dados_veiculo: OK');

  // 8. Validar Fallback sem segurado + Múltiplos registros
  const normMulti = normalizeE24({
    placa: 'ABC1D23',
    positivo: true,
    status: 'POSITIVO',
    ocorrencias: [
      {
        dadosEntidadeFiliada: { titulo: 'Dados da Entidade Filiada', entidade: 'PORTO SEGURO', cnpj: '61.198.164/0001-60', codigoSusep: '05886' },
        dadosSinistro: { titulo: 'Dados do sinistro', ramo: 'Automóvel', tipoSeguro: 'Compreensivo', status: 'Sinistro Indenizado Integralmente', dataSinistro: '', cidadeUf: '' },
        dadosSegurado: null
      },
      {
        dadosEntidadeFiliada: { titulo: 'Dados da Entidade Filiada', entidade: 'BRADESCO SEGUROS', cnpj: '92.682.038/0001-00', codigoSusep: '05312' },
        dadosSinistro: { titulo: 'Dados do sinistro', ramo: 'Automóvel', tipoSeguro: 'Compreensivo', status: 'Sinistro Indenizado Integralmente', dataSinistro: '10/03/2024', cidadeUf: 'SAO PAULO / SP' },
        dadosSegurado: null
      }
    ],
    dadosVeiculo: { titulo: 'Dados do Veículo', placa: 'ABC1D23', chassi: '-', renavam: '-', marca: 'VW', modelo: 'GOL', anoFabricacao: '2020', anoModelo: '2021', cor: 'BRANCA', fipe: '-', valor: '-' }
  }, 'ABC1D23');
  assert.strictEqual(normMulti.totalRegistros, 2);
  assert.strictEqual(normMulti.dados.ocorrencias.length, 2);
  assert.strictEqual(normMulti.dados.dados_segurado, undefined, 'Fallback sem segurado deve omitir dados_segurado');
  console.log('8. Fallback sem segurado + Múltiplos registros: OK');

  // 9. Validar isFetchBrasilNotFound (E17 "Nenhum dado encontrado para esse nome." e E3 "Nenhum veículo encontrado")
  assert.strictEqual(isFetchBrasilNotFound({ error: 'Nenhum dado encontrado para esse nome.' }), true);
  assert.strictEqual(isFetchBrasilNotFound({ error: 'Nenhum veículo encontrado para o CPF informado.' }), true);
  assert.strictEqual(isFetchBrasilNotFound({ error: 'resolve_failed', message: 'Falha ao comunicar' }), false);
  console.log('9. isFetchBrasilNotFound (E17/E3 vs erro técnico): OK');

  // 10. Validar ordenação cronológica E1 (mais recente primeiro)
  const normE1 = normalizeE1({
    declaracoes: [
      { numDeclaracao: '1', dataLavratura: '13/07/2000' },
      { numDeclaracao: '2', dataLavratura: '11/05/2007' },
      { numDeclaracao: '3', dataLavratura: '20/01/2003' }
    ]
  });
  assert.strictEqual(normE1.dados.declaracoes[0].dataLavratura, '11/05/2007');
  assert.strictEqual(normE1.dados.declaracoes[1].dataLavratura, '20/01/2003');
  assert.strictEqual(normE1.dados.declaracoes[2].dataLavratura, '13/07/2000');
  console.log('10. Ordenação cronológica E1 (decrescente): OK');

  // 11. Validar E3 negativo estruturado e E5 Nada Consta explícito
  const normE3 = normalizeE3({ documento: '12345678901', veiculos: [] });
  assert.strictEqual(normE3.dados.status, 'NADA_CONSTA');
  assert.strictEqual(normE3.dados.quantidade_veiculos, 0);
  const normE5 = normalizeE5({ placa: 'FJK5E07', ocorrencias: [] });
  assert.strictEqual(normE5.dados.status, 'NADA_CONSTA');
  assert.strictEqual(normE5.dados.consta_roubo_furto, false);
  assert(String(normE5.dados.mensagem).includes('Nenhuma ocorrência'));
  console.log('11. E3 negativo + E5 Nada Consta explícito: OK');

  // 12. Validar Single-Flight (2 chamadas simultâneas para mesma placa disparam 1 única chamada à fonte)
  sharedFetchBrasilCache.clearLocalCacheForTests();
  let fetchCount = 0;
  const fakeFetcher = async () => {
    fetchCount++;
    await new Promise((r) => setTimeout(r, 80));
    return { success: true, placa: 'TST9A99', historico: [] };
  };
  const [r1, r2] = await Promise.all([
    sharedFetchBrasilCache.getOrFetchHistoricoProprietario('TST-9A99', fakeFetcher, { produtoOrigem: 'E24' }),
    sharedFetchBrasilCache.getOrFetchHistoricoProprietario('tst9a99', fakeFetcher, { produtoOrigem: 'P37' })
  ]);
  assert.strictEqual(fetchCount, 1, 'Chamadas simultâneas devem executar fetcher apenas 1 vez');
  assert.strictEqual(r1.custoOrigem + r2.custoOrigem, 0.17, 'Custo total na origem deve ser 1x R$ 0,17');
  console.log(`12. Single-Flight Simultâneo (${r1.origemFonte} + ${r2.origemFonte}, fetchCount=${fetchCount}): OK`);

  // 13. Regressão AVY4C31: datainclusao/datalicenciamento NUNCA podem substituir datamovimentacao
  const nowMs = new Date('2026-12-05T21:41:04.859Z').getTime();
  const mappedHdiSemDataMov = mapearLinhaBaseInterna(
    {
      cpfcnpj: '29980158001471',
      nome: 'HDI SEGUROS S.A.',
      datamovimentacao: null,
      datainclusao: '2026-12-05T10:00:00.000Z',
      datalicenciamento: '2026-11-01',
      anopropriedade: 2018,
      uf: 'PR',
      municipio: 'CURITIBA',
      fonte: 'RENACRED',
      createdat: '2026-12-05T10:00:00.000Z'
    },
    0,
    { nowMs, freshTtlMs: 86400 * 1000 }
  );
  assert.strictEqual(mappedHdiSemDataMov.proprietario?.dataMovimentacao, null, 'datainclusao não pode virar dataMovimentacao');
  assert.strictEqual(mappedHdiSemDataMov.isFreshOnlineSync, false, 'Registro sem datamovimentacao não pode contar como freshOnlineSync');

  const mappedFelipe = mapearLinhaBaseInterna(
    {
      cpfcnpj: '29063292000193',
      nome: 'FELIPE ALVES COSTA',
      datamovimentacao: '2020-06-15',
      anopropriedade: 2020,
      uf: 'SP',
      municipio: 'SAO PAULO',
      fonte: 'RENACRED',
      createdat: '2026-12-05T10:00:00.000Z'
    },
    1,
    { nowMs, freshTtlMs: 86400 * 1000 }
  );
  assert.strictEqual(mappedFelipe.isFreshOnlineSync, true, 'Registro recente com datamovimentacao válida conta como freshOnlineSync');

  const baseInternaIncompleta = [mappedHdiSemDataMov.proprietario!, mappedFelipe.proprietario!];
  const timelineIncompleta = construirLinhaDoTempoCronologica(baseInternaIncompleta);
  const idxHdiIncompleta = timelineIncompleta.findIndex((p) => p.documento === '29980158001471');
  assert.strictEqual(
    isPositivoIncompletoNaBase(timelineIncompleta, [{ seguradoraIdx: idxHdiIncompleta }]),
    true,
    'HDI sem datamovimentacao deve marcar positivoIncompletoNaBase=true para acionar fonte E2'
  );
  console.log('13. Regressão AVY4C31 (ignora datainclusao + exige consulta E2 quando datamovimentacao é nula): OK');

  // 14. Regressão AVY4C31: mesclagem com fonte oficial E2 preserva 28/02/2018 -> 29/01/2018 e segurado MAUROSEG (PATO BRANCO / PR)
  const historicoOficialE2: ProprietarioCronologico[] = [
    {
      documento: '08411207000160',
      nome: 'M. L. MATIAS ENGENHARIA E PROMOCAO DE VENDAS LTDA',
      dataMovimentacao: parseDataFlexivel('14/09/2012'),
      ano: 2012,
      uf: 'PR',
      municipio: 'PINHAIS',
      ordemOriginal: 5
    },
    {
      documento: '07450626000149',
      nome: 'AGVEL COMERCIO DE VEICULOS LTDA',
      dataMovimentacao: parseDataFlexivel('05/10/2016'),
      ano: 2016,
      uf: 'PR',
      municipio: 'PATO BRANCO',
      ordemOriginal: 4
    },
    {
      documento: '02953142000107',
      nome: 'MAUROSEG CORRETORA DE SEGUROS SOCIEDADE SIMPLES LTDA',
      dataMovimentacao: parseDataFlexivel('24/03/2017'),
      ano: 2017,
      uf: 'PR',
      municipio: 'PATO BRANCO',
      ordemOriginal: 3
    },
    {
      documento: '29980158001471',
      nome: 'HDI SEGUROS S.A.',
      dataMovimentacao: parseDataFlexivel('28/02/2018'),
      ano: 2018,
      uf: 'PR',
      municipio: 'CURITIBA',
      ordemOriginal: 2
    },
    {
      documento: '29063292000193',
      nome: 'FELIPE ALVES COSTA',
      dataMovimentacao: parseDataFlexivel('15/06/2020'),
      ano: 2020,
      uf: 'SP',
      municipio: 'SAO PAULO',
      ordemOriginal: 1
    }
  ];

  const mesclado = mesclarHistoricoComFonteOficial(baseInternaIncompleta, historicoOficialE2);
  const timelineOficial = construirLinhaDoTempoCronologica(mesclado);
  const hdis = timelineOficial
    .map((p, idx) => ({ p, idx }))
    .filter(({ p }) => p.documento === '29980158001471');

  assert.strictEqual(hdis.length, 1, 'Não pode duplicar ocorrência da HDI ao mesclar com base interna');
  const hdiIdx = hdis[0].idx;
  const seguradoAnterior = timelineOficial[hdiIdx - 1];
  const dataSinistroAvy = calcularDataSinistro30DiasAntes(timelineOficial[hdiIdx].dataMovimentacao);

  assert.strictEqual(dataSinistroAvy, '29/01/2018', '30 dias antes de 28/02/2018 deve ser 29/01/2018');
  assert.strictEqual(seguradoAnterior.documento, '02953142000107', 'Segurado anterior deve ser MAUROSEG, nunca FELIPE ALVES COSTA');
  assert.strictEqual(seguradoAnterior.municipio, 'PATO BRANCO');
  assert.strictEqual(seguradoAnterior.uf, 'PR');
  assert.strictEqual(
    isPositivoIncompletoNaBase(timelineOficial, [{ seguradoraIdx: hdiIdx }]),
    false,
    'Timeline completa com datamovimentacao real deve ser aceita sem re-consulta'
  );
  console.log(`14. Regressão AVY4C31 (HDI 28/02/2018 -> Sinistro ${dataSinistroAvy} | Segurado ${seguradoAnterior.nome} | ${seguradoAnterior.municipio}/${seguradoAnterior.uf}): OK`);

  console.log('\n✅ TODOS OS TESTES E24 BDVII PASSARAM COM SUCESSO!');
}

runTests().catch((err) => {
  console.error('❌ FALHA NOS TESTES E24:', err);
  process.exit(1);
});
