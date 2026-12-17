import assert from 'assert';
import {
  FetchBrasilService,
  isFetchBrasilApiCentralFailure,
  isFetchBrasilNotFound,
  extractFetchBrasilMessage,
  hasValidProprietariosData,
} from '../src/services/fetchbrasil.service';
import { sharedFetchBrasilCache } from '../src/services/sharedFetchBrasilCache.service';

async function runTests() {
  console.log('================================================================');
  console.log('🧪 TESTES UNITÁRIOS: api_central.success=false & E2 Indisponível');
  console.log('================================================================\n');

  // 1. Testes dos helpers puros
  const e8FailurePayload = {
    placa: 'TCS4C05',
    placa_consultada: 'TCS4C05',
    multas: [],
    api_central: {
      success: false,
      api_utilizada: 'renainf_multas',
      parametro_utilizado: 'placa',
      query_fornecida: 'TCS4C05',
      timestamp: '2026-12-16 12:44:58',
      error: 'not_found',
      message: 'Não foi possível concluir a consulta para a placa informada.',
    },
  };

  assert.strictEqual(isFetchBrasilApiCentralFailure(e8FailurePayload), true, 'Deve detectar api_central.success === false');
  assert.strictEqual(isFetchBrasilNotFound(e8FailurePayload, 200), false, 'api_central.success === false NUNCA deve ser classificado como NotFound legítimo');
  assert.strictEqual(
    extractFetchBrasilMessage(e8FailurePayload),
    'Não foi possível concluir a consulta para a placa informada.',
    'Deve extrair api_central.message'
  );
  console.log('✅ Teste 1: Helpers detectam api_central.success=false e impedem falso NotFound.');

  const e8LegitZeroFines = {
    placa: 'TCS4C05',
    placa_consultada: 'TCS4C05',
    multas: [],
    api_central: {
      success: true,
      api_utilizada: 'renainf_multas',
    },
  };

  assert.strictEqual(isFetchBrasilApiCentralFailure(e8LegitZeroFines), false, 'api_central.success === true não é falha');
  console.log('✅ Teste 2: Helpers reconhecem api_central.success=true com 0 multas como sucesso legítimo.');

  assert.strictEqual(hasValidProprietariosData({ historico: [], total: 0 }, 'historico_proprietario'), false, 'E2 com historico vazio é inválido');
  assert.strictEqual(
    hasValidProprietariosData({ ocorrencias: [{ desc_intencao_venda: 'CANCELADA' }] }, 'renavam_historico_atpve'),
    false,
    'E2 ATPV-e apenas com ocorrências canceladas é inválido'
  );
  assert.strictEqual(
    hasValidProprietariosData(
      { historico: [{ documento: '123.456.789-00', nome: 'JOAO', data: '01/01/2024', hora: '10:00:00' }] },
      'historico_proprietario'
    ),
    true,
    'E2 com proprietário real é válido'
  );
  console.log('✅ Teste 3: hasValidProprietariosData diferencia E2 vazio de E2 com proprietários.');

  // 2. Teste E8 (renainf_multas) com api_central.success === false -> DEVE lançar erro 503
  {
    const svc = new FetchBrasilService();
    (svc as any).client = {
      get: async () => ({ status: 200, data: e8FailurePayload }),
    };

    let threw = false;
    let thrownErr: any = null;
    try {
      await svc.consultarProdutoComContingencia('E8', 'TCS4C05');
    } catch (err: any) {
      threw = true;
      thrownErr = err;
    }

    assert.strictEqual(threw, true, 'E8 com api_central.success=false deve lançar erro');
    assert.strictEqual(thrownErr?.isProviderUnavailable, true, 'Erro deve ser marcado como isProviderUnavailable=true');
    assert.strictEqual(thrownErr?.statusCode, 503, 'Erro deve ter statusCode=503');
    console.log('✅ Teste 4: E8 com api_central.success=false lança erro 503 (fora do ar, sem tarifar).');
  }

  // 3. Teste E8 (renainf_multas) legítimo (api_central.success === true, multas: []) -> DEVE retornar sucesso
  {
    const svc = new FetchBrasilService();
    (svc as any).client = {
      get: async () => ({ status: 200, data: e8LegitZeroFines }),
    };

    const res = await svc.consultarProdutoComContingencia('E8', 'TCS4C05');
    assert.strictEqual(res.normalized.totalRegistros, 0, 'Deve retornar 0 multas');
    assert.strictEqual(res.providerUsed, 'renainf_multas');
    console.log('✅ Teste 5: E8 legítimo (api_central.success=true, 0 multas) retorna sucesso normalmente.');
  }

  // 4. Teste E2: todas as 3 APIs retornam vazio ou api_central.success=false -> DEVE tentar todas e lançar 503
  {
    sharedFetchBrasilCache.clearLocalCacheForTests();
    const svc = new FetchBrasilService();
    (svc as any).buscarE2BaseInterna = async () => null;

    const calledEndpoints: string[] = [];
    (svc as any).client = {
      get: async (_url: string, opts: any) => {
        const apiKey = `${opts.params.api}${opts.params.combaseem ? ':' + opts.params.combaseem : ''}`;
        calledEndpoints.push(apiKey);
        if (apiKey === 'historico_proprietario') {
          return { status: 200, data: { historico: [], total: 0, api_central: { success: true } } };
        }
        if (apiKey === 'historico_proprietario:gravame') {
          return { status: 200, data: { historico: [], api_central: { success: false, error: 'not_found' } } };
        }
        return { status: 200, data: { ocorrencias: [], api_central: { success: true } } };
      },
    };

    let threw = false;
    let thrownErr: any = null;
    try {
      await svc.consultarProdutoComContingencia('E2', 'GHG7A79');
    } catch (err: any) {
      threw = true;
      thrownErr = err;
    }

    assert.strictEqual(threw, true, 'E2 sem proprietários em todas as APIs deve lançar erro');
    assert.strictEqual(thrownErr?.isProviderUnavailable, true, 'Erro E2 deve ser isProviderUnavailable=true');
    assert.strictEqual(thrownErr?.statusCode, 503, 'Erro E2 deve ter statusCode=503');
    assert.deepStrictEqual(
      calledEndpoints,
      ['historico_proprietario', 'historico_proprietario:gravame', 'renavam_historico_atpve'],
      'Deve percorrer todas as 3 APIs antes de declarar indisponível'
    );
    console.log('✅ Teste 6: E2 percorre todas as 3 APIs e lança erro 503 quando nenhuma encontra proprietários.');
  }

  // 5. Teste E2: 1ª API vazia/falha, 2ª API (gravame) encontra proprietário -> DEVE retornar sucesso via contingência
  {
    sharedFetchBrasilCache.clearLocalCacheForTests();
    const svc = new FetchBrasilService();
    (svc as any).buscarE2BaseInterna = async () => null;

    (svc as any).client = {
      get: async (_url: string, opts: any) => {
        const apiKey = `${opts.params.api}${opts.params.combaseem ? ':' + opts.params.combaseem : ''}`;
        if (apiKey === 'historico_proprietario') {
          return { status: 200, data: { historico: [], api_central: { success: false, error: 'not_found' } } };
        }
        return {
          status: 200,
          data: {
            success: true,
            placa: 'GHG7A49',
            total: 1,
            proprietario_atual: {
              nome: 'MARIA SILVA',
              documento: '111.222.333-44',
              tipo: 'Pessoa fisica',
              evento: 'GRAVAME',
              uf: 'SP',
              municipio: 'SAO PAULO',
            },
            historico: [
              {
                ordem: 1,
                documento: '111.222.333-44',
                tipo: 'Pessoa fisica',
                nome: 'MARIA SILVA',
                data: '10/05/2023',
                hora: '12:00:00',
                uf: 'SP',
                municipio: 'SAO PAULO',
                evento: 'GRAVAME',
                atual: true,
              },
            ],
            api_central: { success: true },
          },
        };
      },
    };

    const res = await svc.consultarProdutoComContingencia('E2', 'GHG7A49');
    assert.strictEqual(res.providerUsed, 'historico_proprietario:gravame', 'Deve usar contingência gravame');
    assert.strictEqual(res.normalized.totalRegistros, 1, 'Deve retornar 1 proprietário');
    console.log('✅ Teste 7: E2 faz fallback automático quando primário falha e retorna sucesso via contingência.');
  }

  // 6. Teste E2 (caso real STT7C77): total=0, historico=[], mas proprietario_atual preenchido -> DEVE retornar totalRegistros=1 e cachear
  {
    sharedFetchBrasilCache.clearLocalCacheForTests();
    const svc = new FetchBrasilService();
    (svc as any).buscarE2BaseInterna = async () => null;

    let externalCalls = 0;
    (svc as any).client = {
      get: async (_url: string, opts: any) => {
        externalCalls += 1;
        const apiKey = `${opts.params.api}${opts.params.combaseem ? ':' + opts.params.combaseem : ''}`;
        if (apiKey === 'historico_proprietario') {
          const err: any = new Error('Request failed with status code 503');
          err.response = { status: 503, data: { message: 'Historico de proprietarios indisponivel no momento' } };
          throw err;
        }
        return {
          status: 200,
          data: {
            placa: 'STT7C77',
            total: 0,
            message: null,
            renavam: '01373385747',
            success: true,
            historico: [],
            consulta_em: '2026-12-17T15:06:12-03:00',
            proprietario_atual: {
              uf: null,
              nome: 'DUO SP COMERCIO DE VEICULOS LTDA',
              tipo: 'Pessoa juridica',
              evento: null,
              documento: '38.052.083/0001-35',
              municipio: null,
            },
          },
        };
      },
    };

    const res1 = await svc.consultarProdutoComContingencia('E2', 'STT7C77');
    assert.strictEqual(res1.normalized.totalRegistros, 1, 'Deve contar proprietario_atual como totalRegistros=1');
    assert.strictEqual(
      res1.normalized.dados.proprietario_atual.nome,
      'DUO SP COMERCIO DE VEICULOS LTDA',
      'Deve preservar proprietario_atual'
    );
    const callsAfterFirst = externalCalls;

    // Segunda chamada imediata deve bater no cache em memória (0 chamadas externas extras)
    const res2 = await svc.consultarProdutoComContingencia('E2', 'STT7C77');
    assert.strictEqual(res2.processingTimeMs, 0, 'Segunda chamada deve responder em 0ms via cache');
    assert.strictEqual(externalCalls, callsAfterFirst, 'Segunda chamada não deve acionar FetchBrasil novamente');
    console.log('✅ Teste 8: Caso STT7C77 (historico=[], proprietario_atual preenchido) retorna sucesso (totalRegistros=1) e ativa cache.');
  }

  console.log('\n🎉 TODOS OS 8 TESTES UNITÁRIOS PASSARAM COM SUCESSO!');
}

runTests().catch((err) => {
  console.error('❌ FALHA NOS TESTES:', err);
  process.exit(1);
});
