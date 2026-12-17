import axios from 'axios';
import { logger } from '../utils/logger';
import { infoPool, syncVeicularToInfosinistros } from './syncToInfosinistrosService';
import { resolveCnpjRazaoSocial } from './cnpjService';
import { fipeGratisService } from './fipeGratisService';
import { sharedFetchBrasilCache, OrigemFonteFetchBrasil } from './sharedFetchBrasilCache.service';
import {
  buscarCodigoSusepPorCnpj,
  isCnaeSeguradoraNaoVida,
  isNomeSeguradora,
  resolverSeguradoraPorNome,
  formatarCnpj,
  mascararNomeSegurado,
  mascararDocumentoSegurado,
  parseDataFlexivel,
  calcularDataSinistro30DiasAntes
} from '../utils/susepHelper';

export interface ProprietarioCronologico {
  documento: string;
  nome: string | null;
  dataMovimentacao: Date | null;
  ano: number | null;
  uf: string | null;
  municipio: string | null;
  ordemOriginal: number;
}

export interface E24OcorrenciaSinistro {
  dadosEntidadeFiliada: {
    titulo: string;
    entidade: string;
    cnpj: string;
    codigoSusep: string;
  };
  dadosSinistro: {
    titulo: string;
    ramo: string;
    tipoSeguro: string;
    status: string;
    dataSinistro: string;
    cidadeUf: string;
  };
  dadosSegurado: {
    titulo: string;
    nomeCompleto: string;
    tipoDocumento: 'CPF' | 'CNPJ' | 'NÃO INFORMADO';
    documento: string;
  } | null;
  anoReferencia?: number | null;
}

export interface E24BdviiResult {
  placa: string;
  positivo: boolean;
  status: 'POSITIVO' | 'NEGATIVO';
  fonteHistorico: 'BASE_INTERNA_RENACRED' | 'API_HISTORICO_PROPRIETARIO' | 'FALLBACK_BASE_INTERNA';
  custoInternoTotal: number;
  mensagem: string;
  ocorrencias: E24OcorrenciaSinistro[];
  dadosEntidadeFiliada: E24OcorrenciaSinistro['dadosEntidadeFiliada'] | null;
  dadosSinistro: E24OcorrenciaSinistro['dadosSinistro'] | null;
  dadosSegurado: E24OcorrenciaSinistro['dadosSegurado'] | null;
  dadosVeiculo: {
    titulo: string;
    placa: string;
    chassi: string;
    renavam: string;
    marca: string;
    modelo: string;
    anoFabricacao: string;
    anoModelo: string;
    cor: string;
    fipe: string;
    valor: string;
  } | null;
  metadados: {
    consultadoEm: string;
  };
}

function criarErroFonteIndisponivel(): Error {
  const err: any = new Error(
    'A fonte de dados encontra-se temporariamente fora do ar. Nenhuma cobrança foi efetuada; por favor, tente novamente mais tarde.'
  );
  err.isProviderUnavailable = true;
  err.statusCode = 503;
  return err;
}

/**
 * Converte placa Mercosul <-> Antiga para busca abrangente na base interna (ex: AZZ2H58 <-> AZZ2758)
 */
function gerarVariacoesPlaca(placaLimpa: string): string[] {
  const variacoes = new Set<string>([placaLimpa]);
  if (placaLimpa.length !== 7) return Array.from(variacoes);

  const letraParaDigito: Record<string, string> = {
    A: '0', B: '1', C: '2', D: '3', E: '4',
    F: '5', G: '6', H: '7', I: '8', J: '9'
  };
  const digitoParaLetra: Record<string, string> = {
    '0': 'A', '1': 'B', '2': 'C', '3': 'D', '4': 'E',
    '5': 'F', '6': 'G', '7': 'H', '8': 'I', '9': 'J'
  };

  const quinto = placaLimpa[4];
  if (letraParaDigito[quinto]) {
    variacoes.add(placaLimpa.slice(0, 4) + letraParaDigito[quinto] + placaLimpa.slice(5));
  } else if (digitoParaLetra[quinto]) {
    variacoes.add(placaLimpa.slice(0, 4) + digitoParaLetra[quinto] + placaLimpa.slice(5));
  }

  return Array.from(variacoes);
}

/**
 * Mapeia uma linha da tabela interna historico_proprietarios para ProprietarioCronologico.
 * REGRA CRÍTICA: usa EXCLUSIVAMENTE `datamovimentacao` como data real de posse/transferência.
 * Nunca usa `datainclusao` (data de carga no banco) nem `datalicenciamento` como fallback,
 * evitando datas sintéticas recentes que corrompem a ordenação cronológica e o cálculo de 30 dias.
 */
export function mapearLinhaBaseInterna(
  row: any,
  idx: number,
  options?: { nowMs?: number; freshTtlMs?: number }
): { proprietario: ProprietarioCronologico | null; isFreshOnlineSync: boolean } {
  const nowMs = options?.nowMs ?? Date.now();
  const freshTtlMs =
    options?.freshTtlMs ?? parseInt(process.env.FETCHBRASIL_SHARED_CACHE_TTL_SEC || '86400', 10) * 1000;

  const dataMov = parseDataFlexivel(row.datamovimentacao);
  const fonteUpper = String(row.fonte || '').toUpperCase();
  const createdAtMs = row.createdat ? new Date(row.createdat).getTime() : 0;

  // Só considera sincronização online fresca se o registro recente possuir datamovimentacao real
  // (evita que registros parciais sem data, ex: E12/BIN, mascaram a ausência de histórico completo)
  const isFreshOnlineSync =
    dataMov !== null &&
    (fonteUpper === 'RENACRED' || fonteUpper === 'FETCHBRASIL_ONLINE') &&
    createdAtMs > 0 &&
    nowMs - createdAtMs <= freshTtlMs;

  const docDigits = String(row.cpfcnpj || '').replace(/\D/g, '');
  if (!docDigits || docDigits === '00000000000' || docDigits.length < 11) {
    return { proprietario: null, isFreshOnlineSync: false };
  }

  const ano = row.anopropriedade
    ? Number(row.anopropriedade)
    : (dataMov ? dataMov.getUTCFullYear() : null);

  const nomeRaw = row.nome ? String(row.nome).trim() : null;
  const nomeLimpo =
    nomeRaw &&
    nomeRaw.toUpperCase() !== 'PROPRIETARIO REGISTRADO' &&
    !nomeRaw.toUpperCase().includes('NAO INFORMAD')
      ? nomeRaw.toUpperCase()
      : null;

  return {
    proprietario: {
      documento: docDigits,
      nome: nomeLimpo,
      dataMovimentacao: dataMov,
      ano,
      uf: row.uf ? String(row.uf).trim().toUpperCase() : null,
      municipio: row.municipio ? String(row.municipio).trim().toUpperCase() : null,
      ordemOriginal: idx
    },
    isFreshOnlineSync
  };
}

/**
 * Busca registros na base interna historico_proprietarios (Custo R$ 0,00)
 */
async function consultarHistoricoBaseInterna(placaLimpa: string): Promise<{
  proprietarios: ProprietarioCronologico[];
  chassi: string | null;
  renavam: string | null;
  hasFreshOnlineSync: boolean;
} | null> {
  try {
    if (!infoPool || typeof infoPool.query !== 'function') return null;

    const variacoes = gerarVariacoesPlaca(placaLimpa);
    const placeholders = variacoes.map((_, i) => `$${i + 1}`).join(', ');
    const freshTtlMs = parseInt(process.env.FETCHBRASIL_SHARED_CACHE_TTL_SEC || '86400', 10) * 1000;
    const nowMs = Date.now();

    const query = `
      SELECT id, placa, placaantiga, chassi, renavam, cpfcnpj, tipodocumento, nome,
             uf, municipio, anopropriedade, datainclusao, datalicenciamento, datamovimentacao, fonte, createdat
      FROM historico_proprietarios
      WHERE placa IN (${placeholders})
         OR placaantiga IN (${placeholders})
      ORDER BY anopropriedade ASC NULLS LAST, datamovimentacao ASC NULLS LAST, createdat ASC
    `;

    const res = await infoPool.query(query, variacoes);
    if (!res.rows || res.rows.length === 0) return null;

    let chassi: string | null = null;
    let renavam: string | null = null;
    let hasFreshOnlineSync = false;
    const proprietarios: ProprietarioCronologico[] = [];

    res.rows.forEach((row: any, idx: number) => {
      if (!chassi && row.chassi && String(row.chassi).trim().length >= 10) {
        chassi = String(row.chassi).trim().toUpperCase();
      }
      if (!renavam && row.renavam && String(row.renavam).replace(/\D/g, '').length >= 8) {
        renavam = String(row.renavam).trim();
      }

      const mapped = mapearLinhaBaseInterna(row, idx, { nowMs, freshTtlMs });
      if (mapped.isFreshOnlineSync) {
        hasFreshOnlineSync = true;
      }
      if (mapped.proprietario) {
        proprietarios.push(mapped.proprietario);
      }
    });

    if (proprietarios.length === 0) return null;

    logger.info(
      `[E24 BDVII] Base interna encontrada para ${placaLimpa}: ${proprietarios.length} registros (freshOnlineSync=${hasFreshOnlineSync})`
    );
    return { proprietarios, chassi, renavam, hasFreshOnlineSync };
  } catch (err: any) {
    logger.warn(`[E24 BDVII] Erro ao consultar base interna historico_proprietarios para ${placaLimpa}: ${err.message}`);
    return null;
  }
}

/**
 * Consulta base interna de leilões (tabela leiloes) para fallback quando a API externa estiver fora do ar
 */
async function consultarLeiloesBaseInterna(placaLimpa: string): Promise<{
  ocorrencias: E24OcorrenciaSinistro[];
  chassi: string | null;
  renavam: string | null;
}> {
  try {
    if (!infoPool || typeof infoPool.query !== 'function') {
      return { ocorrencias: [], chassi: null, renavam: null };
    }

    const variacoes = gerarVariacoesPlaca(placaLimpa);
    const placeholders = variacoes.map((_, i) => `$${i + 1}`).join(', ');

    const res = await infoPool.query(
      `SELECT placa, chassi, renavam, comitente, seguradora, "dataLeilao", "dataInclusao", cidade, condicao, "tpMonta"
       FROM leiloes
       WHERE placa IN (${placeholders})
       ORDER BY "dataLeilao" ASC NULLS LAST, "createdAt" ASC`,
      variacoes
    );

    if (!res.rows || res.rows.length === 0) {
      return { ocorrencias: [], chassi: null, renavam: null };
    }

    let chassi: string | null = null;
    let renavam: string | null = null;
    const ocorrencias: E24OcorrenciaSinistro[] = [];

    for (const row of res.rows) {
      if (!chassi && row.chassi && String(row.chassi).trim().length >= 10) {
        chassi = String(row.chassi).trim().toUpperCase();
      }
      if (!renavam && row.renavam && String(row.renavam).replace(/\D/g, '').length >= 8) {
        renavam = String(row.renavam).trim();
      }

      const segRaw = row.seguradora ? String(row.seguradora).trim() : '';
      const comitenteRaw = row.comitente ? String(row.comitente).trim() : '';

      const resolvida =
        resolverSeguradoraPorNome(segRaw) ||
        resolverSeguradoraPorNome(comitenteRaw);

      if (!resolvida) continue;

      const dataLeilao = parseDataFlexivel(row.dataLeilao) || parseDataFlexivel(row.dataInclusao);
      const anoRef = dataLeilao ? dataLeilao.getUTCFullYear() : null;
      const cidadeStr = row.cidade ? String(row.cidade).trim().toUpperCase() : '';

      ocorrencias.push({
        dadosEntidadeFiliada: {
          titulo: 'Dados da Entidade Filiada',
          entidade: resolvida.razaoSocial,
          cnpj: resolvida.cnpj || '',
          codigoSusep: resolvida.codigoSusep || ''
        },
        dadosSinistro: {
          titulo: 'Dados do sinistro',
          ramo: 'Automóvel',
          tipoSeguro: 'Compreensivo',
          status: 'Sinistro Indenizado Integralmente',
          dataSinistro: '',
          cidadeUf: cidadeStr
        },
        dadosSegurado: null,
        anoReferencia: anoRef
      });
    }

    return { ocorrencias, chassi, renavam };
  } catch (err: any) {
    logger.warn(`[E24 BDVII] Erro ao consultar base interna leiloes para ${placaLimpa}: ${err.message}`);
    return { ocorrencias: [], chassi: null, renavam: null };
  }
}

/**
 * Consulta externa com Cache Compartilhado Redis + Single-Flight (E24 <-> P37 InfoSinistros)
 */
async function consultarHistoricoApiExterna(placaLimpa: string): Promise<{
  proprietarios: ProprietarioCronologico[];
  chassi: string | null;
  renavam: string | null;
  rawData: any;
  origemFonte: OrigemFonteFetchBrasil;
  custoOrigem: number;
}> {
  const apiUrl = process.env.FETCHBRASIL_API_URL || 'https://api.fetchbrasil.pro';
  const token = process.env.FETCHBRASIL_API_TOKEN || 'FB-2414-FE5E-D56B-F396';

  const sharedRes = await sharedFetchBrasilCache.getOrFetchHistoricoProprietario(
    placaLimpa,
    async () => {
      logger.info(`[E24 BDVII] Acionando API externa historico_proprietario para ${placaLimpa}...`);
      const response = await axios.get(apiUrl, {
        params: {
          token,
          api: 'historico_proprietario',
          query: placaLimpa
        },
        timeout: 25000
      });

      const data = response.data;
      if (!data || data.api_central?.success === false || data.success === false || data.error) {
        const errMsg =
          data?.message ||
          data?.api_central?.message ||
          data?.error ||
          data?.api_central?.error ||
          'Falha ao consultar histórico de proprietários.';
        throw new Error(errMsg);
      }
      return data;
    },
    { custoExterno: 0.17, produtoOrigem: 'E24' }
  );

  const rawData = sharedRes.data;

  // Sincronizar imediatamente na base interna para que próximas consultas tenham registro online fresco
  setImmediate(() => {
    syncVeicularToInfosinistros(placaLimpa, rawData, 'E24').catch((e) =>
      logger.warn(`[E24 BDVII] Erro na sincronização assíncrona de ${placaLimpa}: ${e.message}`)
    );
  });

  const histRaw = Array.isArray(rawData.historico) ? rawData.historico : [];
  const proprietarios: ProprietarioCronologico[] = [];

  histRaw.forEach((h: any, idx: number) => {
    const docDigits = String(h.documento || h.cpfcnpj || '').replace(/\D/g, '');
    if (!docDigits || docDigits.length < 11) return;

    const dataMov = parseDataFlexivel(h.data);
    const ano = dataMov ? dataMov.getUTCFullYear() : null;
    const nomeRaw = h.nome ? String(h.nome).trim().toUpperCase() : null;

    proprietarios.push({
      documento: docDigits,
      nome: nomeRaw || null,
      dataMovimentacao: dataMov,
      ano,
      uf: h.uf ? String(h.uf).trim().toUpperCase() : null,
      municipio: h.municipio ? String(h.municipio).trim().toUpperCase() : null,
      ordemOriginal: histRaw.length - idx
    });
  });

  return {
    proprietarios,
    chassi: rawData.chassi ? String(rawData.chassi).trim().toUpperCase() : null,
    renavam: rawData.renavam ? String(rawData.renavam).trim() : null,
    rawData,
    origemFonte: sharedRes.origemFonte,
    custoOrigem: sharedRes.custoOrigem
  };
}

/**
 * Quando a fonte oficial externa (E2 / historico_proprietario) retorna registros,
 * usa a timeline externa como autoritativa (preservando ordem e datas reais) e apenas
 * enriquece campos textuais faltantes (nome/município/UF) a partir da base interna,
 * sem injetar linhas nem datas legadas/parciais da base interna.
 */
export function mesclarHistoricoComFonteOficial(
  baseInterna: ProprietarioCronologico[],
  externo: ProprietarioCronologico[]
): ProprietarioCronologico[] {
  if (!externo || externo.length === 0) {
    return baseInterna;
  }

  const metadadosInternos = new Map<string, { nome: string | null; municipio: string | null; uf: string | null }>();
  for (const item of baseInterna) {
    const atual = metadadosInternos.get(item.documento) || { nome: null, municipio: null, uf: null };
    if (!atual.nome && item.nome) atual.nome = item.nome;
    if (!atual.municipio && item.municipio) atual.municipio = item.municipio;
    if (!atual.uf && item.uf) atual.uf = item.uf;
    metadadosInternos.set(item.documento, atual);
  }

  return externo.map((item) => {
    const meta = metadadosInternos.get(item.documento);
    return {
      ...item,
      nome: item.nome || meta?.nome || null,
      municipio: item.municipio || meta?.municipio || null,
      uf: item.uf || meta?.uf || null
    };
  });
}

/**
 * Avalia se um positivo detectado na base interna está incompleto e exige consulta à fonte oficial (E2).
 * Exige dataMovimentacao real tanto na seguradora quanto no proprietário imediatamente anterior
 * (garantindo ordenação cronológica confiável e evitando deslocamento do segurado).
 */
export function isPositivoIncompletoNaBase(
  timeline: ProprietarioCronologico[],
  deteccoes: Array<{ seguradoraIdx: number }>
): boolean {
  return (
    deteccoes.length > 0 &&
    deteccoes.some((d) => {
      const segProp = timeline[d.seguradoraIdx];
      const antProp = d.seguradoraIdx > 0 ? timeline[d.seguradoraIdx - 1] : null;
      return (
        !antProp ||
        !segProp.dataMovimentacao ||
        !antProp.dataMovimentacao ||
        (!antProp.municipio && !antProp.uf)
      );
    })
  );
}

/**
 * Ordena cronologicamente (do mais antigo para o mais recente) e unifica posses consecutivas do mesmo documento.
 * Preserva posses distintas da mesma seguradora em anos/eventos separados (quando houve outro proprietário entre elas).
 */
export function construirLinhaDoTempoCronologica(lista: ProprietarioCronologico[]): ProprietarioCronologico[] {
  const docsComDataExata = new Set<string>();
  const melhoresDadosPorDoc = new Map<string, { nome: string | null; municipio: string | null; uf: string | null }>();

  for (const item of lista) {
    if (item.dataMovimentacao) {
      docsComDataExata.add(item.documento);
    }
    const atual = melhoresDadosPorDoc.get(item.documento) || { nome: null, municipio: null, uf: null };
    if (!atual.nome && item.nome) atual.nome = item.nome;
    if (!atual.municipio && item.municipio) atual.municipio = item.municipio;
    if (!atual.uf && item.uf) atual.uf = item.uf;
    melhoresDadosPorDoc.set(item.documento, atual);
  }

  const filtrada = lista
    .filter((item) => item.dataMovimentacao !== null || !docsComDataExata.has(item.documento))
    .map((item) => {
      const melhor = melhoresDadosPorDoc.get(item.documento);
      return {
        ...item,
        nome: item.nome || melhor?.nome || null,
        municipio: item.municipio || melhor?.municipio || null,
        uf: item.uf || melhor?.uf || null
      };
    });

  const ordenada = [...filtrada].sort((a, b) => {
    const timeA = a.dataMovimentacao
      ? a.dataMovimentacao.getTime()
      : (a.ano ? Date.UTC(a.ano, 0, 1) : 0);
    const timeB = b.dataMovimentacao
      ? b.dataMovimentacao.getTime()
      : (b.ano ? Date.UTC(b.ano, 0, 1) : 0);

    if (timeA !== timeB) return timeA - timeB;
    return a.ordemOriginal - b.ordemOriginal;
  });

  const consolidada: ProprietarioCronologico[] = [];
  for (const item of ordenada) {
    const ultimo = consolidada[consolidada.length - 1];
    if (ultimo && ultimo.documento === item.documento) {
      // Se ambos têm datas reais separadas por mais de 18 meses, trata como novo sinistro em ano diferente
      const diffMeses =
        ultimo.dataMovimentacao && item.dataMovimentacao
          ? Math.abs(item.dataMovimentacao.getTime() - ultimo.dataMovimentacao.getTime()) / (1000 * 60 * 60 * 24 * 30)
          : 0;
      if (diffMeses > 18) {
        consolidada.push({ ...item });
      } else {
        if (!ultimo.dataMovimentacao && item.dataMovimentacao) {
          ultimo.dataMovimentacao = item.dataMovimentacao;
        } else if (ultimo.dataMovimentacao && item.dataMovimentacao && item.dataMovimentacao < ultimo.dataMovimentacao) {
          ultimo.dataMovimentacao = item.dataMovimentacao;
        }
        if (!ultimo.ano && item.ano) ultimo.ano = item.ano;
        if (!ultimo.nome && item.nome) ultimo.nome = item.nome;
        if (!ultimo.municipio && item.municipio) ultimo.municipio = item.municipio;
        if (!ultimo.uf && item.uf) ultimo.uf = item.uf;
      }
    } else {
      consolidada.push({ ...item });
    }
  }

  return consolidada;
}

interface SeguradoraDetectada {
  seguradoraIdx: number;
  razaoSocial: string;
  codigoSusep: string | null;
  cnae: string | null;
}

/**
 * Varre TODA a linha do tempo cronológica buscando TODAS as ocorrências de Seguradora Não-Vida
 * (suporta múltiplos sinistros de perda total em anos diferentes)
 */
async function detectarTodasSeguradorasNaTimeline(timeline: ProprietarioCronologico[]): Promise<SeguradoraDetectada[]> {
  const encontradas: SeguradoraDetectada[] = [];

  for (let i = 0; i < timeline.length; i++) {
    const prop = timeline[i];
    if (prop.documento.length !== 14) continue;

    const codigoSusep = buscarCodigoSusepPorCnpj(prop.documento);
    const cnpjInfo = await resolveCnpjRazaoSocial(prop.documento);
    const razaoResolvida = cnpjInfo.razaoSocial || prop.nome;

    const isCnaeSeg = isCnaeSeguradoraNaoVida(cnpjInfo.cnae, cnpjInfo.cnaeDescricao);
    const isSusepSeg = codigoSusep !== null;
    const isNomeSeg = isNomeSeguradora(razaoResolvida);

    if (isCnaeSeg || isSusepSeg || isNomeSeg) {
      encontradas.push({
        seguradoraIdx: i,
        razaoSocial: razaoResolvida || prop.nome || 'SEGURADORA IDENTIFICADA',
        codigoSusep,
        cnae: cnpjInfo.cnae || null
      });
    }
  }

  return encontradas;
}

/**
 * Busca nome/cidade de um CPF/CNPJ no banco local caso venha nulo na API externa
 */
async function resolverDadosTitularFallback(docDigits: string): Promise<{
  nome: string | null;
  municipio: string | null;
  uf: string | null;
}> {
  if (docDigits.length === 14) {
    const cnpjInfo = await resolveCnpjRazaoSocial(docDigits);
    if (cnpjInfo.razaoSocial) {
      return { nome: cnpjInfo.razaoSocial, municipio: null, uf: null };
    }
  }

  try {
    if (infoPool && typeof infoPool.query === 'function') {
      const res = await infoPool.query(
        `SELECT nome, municipio, uf FROM historico_proprietarios
         WHERE cpfcnpj = $1
           AND nome IS NOT NULL
           AND nome != ''
           AND nome != 'PROPRIETARIO REGISTRADO'
           AND nome NOT ILIKE '%NAO INFORMADO%'
         ORDER BY createdat DESC
         LIMIT 1`,
        [docDigits]
      );
      if (res.rows.length > 0) {
        return {
          nome: res.rows[0].nome ? String(res.rows[0].nome).trim().toUpperCase() : null,
          municipio: res.rows[0].municipio ? String(res.rows[0].municipio).trim().toUpperCase() : null,
          uf: res.rows[0].uf ? String(res.rows[0].uf).trim().toUpperCase() : null
        };
      }
    }
  } catch (err: any) {
    logger.warn(`[E24 BDVII] Fallback de nome para documento ${docDigits} falhou: ${err.message}`);
  }

  return { nome: null, municipio: null, uf: null };
}

/**
 * Monta um objeto de ocorrência de sinistro a partir de uma detecção na timeline
 */
async function montarOcorrenciaDaTimeline(
  timeline: ProprietarioCronologico[],
  det: SeguradoraDetectada,
  isModoFallback: boolean
): Promise<E24OcorrenciaSinistro> {
  const seguradoraProp = timeline[det.seguradoraIdx];
  const seguradoProp = det.seguradoraIdx > 0 ? timeline[det.seguradoraIdx - 1] : null;

  let seguradoNomeRaw = seguradoProp?.nome || null;
  let seguradoMunicipio = seguradoProp?.municipio || null;
  let seguradoUf = seguradoProp?.uf || null;

  if (seguradoProp && (!seguradoNomeRaw || !seguradoMunicipio)) {
    const fb = await resolverDadosTitularFallback(seguradoProp.documento);
    if (!seguradoNomeRaw && fb.nome) seguradoNomeRaw = fb.nome;
    if (!seguradoMunicipio && fb.municipio) seguradoMunicipio = fb.municipio;
    if (!seguradoUf && fb.uf) seguradoUf = fb.uf;
  }

  // Data do Sinistro: exatamente 30 dias antes da posse real da seguradora; sem dataMovimentacao real, deixar vazio ""
  const dataSinistroCalculada = seguradoraProp.dataMovimentacao
    ? calcularDataSinistro30DiasAntes(seguradoraProp.dataMovimentacao) || ''
    : '';

  // Cidade/UF extraída do proprietário imediatamente anterior; se inexistente, deixar vazio ""
  const cidadeUfFinal =
    seguradoMunicipio && seguradoUf
      ? `${seguradoMunicipio} / ${seguradoUf}`
      : seguradoMunicipio || seguradoUf || '';

  // Dados do Segurado: omitir (null) se não houver titular anterior válido
  let dadosSegurado: E24OcorrenciaSinistro['dadosSegurado'] = null;
  if (seguradoProp && seguradoProp.documento) {
    const { tipoDocumento, documentoMascarado } = mascararDocumentoSegurado(seguradoProp.documento);
    const nomeSeguradoFinal =
      tipoDocumento === 'CNPJ'
        ? (seguradoNomeRaw ? seguradoNomeRaw.toUpperCase() : '')
        : (seguradoNomeRaw ? mascararNomeSegurado(seguradoNomeRaw) : '');

    if (tipoDocumento !== 'NÃO INFORMADO' || nomeSeguradoFinal) {
      dadosSegurado = {
        titulo: 'Dados do Segurado',
        nomeCompleto: nomeSeguradoFinal || 'NÃO INFORMADO',
        tipoDocumento,
        documento: documentoMascarado
      };
    }
  }

  return {
    dadosEntidadeFiliada: {
      titulo: 'Dados da Entidade Filiada',
      entidade: det.razaoSocial,
      cnpj: formatarCnpj(seguradoraProp.documento),
      codigoSusep: det.codigoSusep || ''
    },
    dadosSinistro: {
      titulo: 'Dados do sinistro',
      ramo: 'Automóvel',
      tipoSeguro: 'Compreensivo',
      status: 'Sinistro Indenizado Integralmente',
      dataSinistro: dataSinistroCalculada,
      cidadeUf: cidadeUfFinal
    },
    dadosSegurado,
    anoReferencia: seguradoraProp.dataMovimentacao
      ? seguradoraProp.dataMovimentacao.getUTCFullYear()
      : seguradoraProp.ano
  };
}

/**
 * Busca dados completos do veículo combinando WDAPI + veiculos_base_bin + FIPE Gratuita
 * (Executado SOMENTE quando o resultado E24 for POSITIVO)
 */
async function consultarDadosVeiculo(
  placaLimpa: string,
  chassiHistorico: string | null,
  renavamHistorico: string | null
): Promise<NonNullable<E24BdviiResult['dadosVeiculo']>> {
  const wdapiUrl = process.env.WDAPI_URL || 'https://wdapi.com.br/placas';
  const wdapiToken = process.env.WDAPI_TOKEN || 'bede21d087b405a03f93106179672969';

  const [wdapiRes, binRes] = await Promise.allSettled([
    axios.get(`${wdapiUrl}/${placaLimpa}/${wdapiToken}`, { timeout: 8000 }).then((r) => r.data),
    (async () => {
      if (!infoPool || typeof infoPool.query !== 'function') return null;
      const variacoes = gerarVariacoesPlaca(placaLimpa);
      const placeholders = variacoes.map((_, i) => `$${i + 1}`).join(', ');
      const dbRes = await infoPool.query(
        `SELECT chassi, renavam, "anoFabricacao", "anoModelo", "ufPlaca", "cdCorVeiculo"
         FROM veiculos_base_bin
         WHERE placa IN (${placeholders})
         ORDER BY "updatedAt" DESC NULLS LAST
         LIMIT 1`,
        variacoes
      );
      return dbRes.rows?.[0] || null;
    })()
  ]);

  const wd = wdapiRes.status === 'fulfilled' && wdapiRes.value ? wdapiRes.value : {};
  const extra = wd.extra || {};
  const bin = binRes.status === 'fulfilled' && binRes.value ? binRes.value : {};

  const chassiWd = extra.chassi && !String(extra.chassi).includes('*') ? String(extra.chassi).trim().toUpperCase() : null;
  const chassi = chassiHistorico || bin.chassi || chassiWd || (wd.chassi ? String(wd.chassi).trim().toUpperCase() : '-');
  const renavam = renavamHistorico || bin.renavam || (extra.renavam ? String(extra.renavam).trim() : null) || '-';
  const marca = String(wd.MARCA || wd.marca || '-').trim().toUpperCase();
  const modelo = String(wd.MODELO || wd.modelo || extra.modelo || '-').trim().toUpperCase();
  const anoFabricacao = String(extra.ano_fabricacao || wd.ano || bin.anoFabricacao || '-').trim();
  const anoModelo = String(extra.ano_modelo || wd.anoModelo || bin.anoModelo || '-').trim();
  const cor = String(wd.cor || '-').trim().toUpperCase();

  let codigoFipe = String(wd.fipe?.dados?.[0]?.codigo_fipe || '').trim();
  let valorFipe = String(wd.fipe?.dados?.[0]?.texto_valor || '').trim();

  if (!valorFipe && marca !== '-' && modelo !== '-') {
    try {
      const modeloFipeAlvo = String(wd.fipe?.dados?.[0]?.texto_modelo || modelo).trim();
      const fipeResult = await fipeGratisService.consultarFipe({
        marca,
        modelo: modeloFipeAlvo,
        marcaModelo: wd.marcaModelo || `${marca}/${modeloFipeAlvo}`,
        anoModelo,
        anoFabricacao,
        tipoVeiculo: extra.tipo_veiculo
      });
      if (fipeResult && fipeResult.sucesso) {
        if (!codigoFipe && fipeResult.codigoFipe && fipeResult.codigoFipe !== '-') {
          codigoFipe = fipeResult.codigoFipe;
        }
        if (fipeResult.valor) {
          valorFipe = fipeResult.valor;
        }
      }
    } catch (err: any) {
      logger.warn(`[E24 BDVII] Falha ao enriquecer valor FIPE para ${placaLimpa}: ${err.message}`);
    }
  }

  return {
    titulo: 'Dados do Veículo',
    placa: placaLimpa,
    chassi: chassi || '-',
    renavam: renavam || '-',
    marca: marca || '-',
    modelo: modelo || '-',
    anoFabricacao: anoFabricacao || '-',
    anoModelo: anoModelo || '-',
    cor: cor || '-',
    fipe: codigoFipe || 'NÃO INFORMADO',
    valor: valorFipe || 'NÃO INFORMADO'
  };
}

class E24Service {
  /**
   * Executa a análise completa do produto E24 - BDVII (Base de Dados de Veículos Indenizados Integralmente)
   */
  public async executarConsultaE24(placaInput: string): Promise<E24BdviiResult> {
    const placaLimpa = String(placaInput || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!placaLimpa || placaLimpa.length < 7) {
      throw new Error('Placa inválida. Informe uma placa no formato AAA0000 ou AAA0A00.');
    }

    let fonteHistorico: E24BdviiResult['fonteHistorico'] = 'BASE_INTERNA_RENACRED';
    let custoInternoTotal = 0;
    let chassiHistorico: string | null = null;
    let renavamHistorico: string | null = null;
    let proprietariosBrutos: ProprietarioCronologico[] = [];
    let apiExternaFalhou = false;

    // 1. FLUXO PRINCIPAL: Verificar primeiro na base interna
    const interno = await consultarHistoricoBaseInterna(placaLimpa);
    const hasFreshOnlineSync = Boolean(interno?.hasFreshOnlineSync);

    if (interno && interno.proprietarios.length > 0) {
      proprietariosBrutos = interno.proprietarios;
      chassiHistorico = interno.chassi;
      renavamHistorico = interno.renavam;
      fonteHistorico = 'BASE_INTERNA_RENACRED';
      custoInternoTotal = 0;
    }

    // 2. Avaliar suficiência da base interna:
    // - Se já POSITIVOU seguradora com dados completos (data exata + segurado + cidade/UF): reaproveita direto (R$ 0,00)
    // - Se NÃO positivou: SÓ aceita negativo direto da base interna se houver sincronização online recente (dentro do TTL).
    //   Caso contrário (ex: apenas registro legado DETRAN_HISTORICO de 2020 como QJO8915/IZA4A49/AHF5406), DEVE consultar a API externa!
    let timeline = construirLinhaDoTempoCronologica(proprietariosBrutos);
    let deteccoes = await detectarTodasSeguradorasNaTimeline(timeline);

    const positivoIncompletoNaBase = isPositivoIncompletoNaBase(timeline, deteccoes);

    const precisaConsultarFonteExterna =
      proprietariosBrutos.length === 0 ||
      positivoIncompletoNaBase ||
      (deteccoes.length === 0 && !hasFreshOnlineSync);

    if (precisaConsultarFonteExterna) {
      logger.info(
        `[E24 BDVII] Consultando fonte online (com cache compartilhado Redis/single-flight) para ${placaLimpa} (interno=${proprietariosBrutos.length}, deteccoes=${deteccoes.length}, freshOnlineSync=${hasFreshOnlineSync}, incompleto=${positivoIncompletoNaBase})`
      );
      try {
        const externo = await consultarHistoricoApiExterna(placaLimpa);
        proprietariosBrutos = mesclarHistoricoComFonteOficial(proprietariosBrutos, externo.proprietarios);
        if (!chassiHistorico && externo.chassi) chassiHistorico = externo.chassi;
        if (!renavamHistorico && externo.renavam) renavamHistorico = externo.renavam;
        fonteHistorico = externo.origemFonte === 'FONTE_EXTERNA' ? 'API_HISTORICO_PROPRIETARIO' : 'BASE_INTERNA_RENACRED';
        custoInternoTotal = externo.custoOrigem;

        timeline = construirLinhaDoTempoCronologica(proprietariosBrutos);
        deteccoes = await detectarTodasSeguradorasNaTimeline(timeline);
      } catch (errExt: any) {
        logger.warn(`[E24 BDVII] API externa indisponível/falhou para ${placaLimpa}: ${errExt.message}`);
        apiExternaFalhou = true;
      }
    }

    // 3. FALLBACK: Se a API externa falhou, consultar simultaneamente leiloes + historico_proprietarios
    let ocorrencias: E24OcorrenciaSinistro[] = [];

    if (apiExternaFalhou) {
      fonteHistorico = 'FALLBACK_BASE_INTERNA';
      custoInternoTotal = 0;

      const [leiloesRes, propRes] = await Promise.all([
        consultarLeiloesBaseInterna(placaLimpa),
        proprietariosBrutos.length > 0
          ? Promise.resolve({ proprietarios: proprietariosBrutos, chassi: chassiHistorico, renavam: renavamHistorico })
          : consultarHistoricoBaseInterna(placaLimpa)
      ]);

      if (!chassiHistorico && leiloesRes.chassi) chassiHistorico = leiloesRes.chassi;
      if (!renavamHistorico && leiloesRes.renavam) renavamHistorico = leiloesRes.renavam;
      if (propRes && propRes.proprietarios.length > 0) {
        if (!chassiHistorico && propRes.chassi) chassiHistorico = propRes.chassi;
        if (!renavamHistorico && propRes.renavam) renavamHistorico = propRes.renavam;
        timeline = construirLinhaDoTempoCronologica(propRes.proprietarios);
        deteccoes = await detectarTodasSeguradorasNaTimeline(timeline);
      }

      // Montar ocorrências vindas de proprietários (em modo fallback: sem inventar data/cidade/segurado)
      for (const det of deteccoes) {
        ocorrencias.push(await montarOcorrenciaDaTimeline(timeline, det, true));
      }

      // Adicionar ocorrências vindas da base interna de leilões (preservando múltiplos anos distintos!)
      for (const ocLeilao of leiloesRes.ocorrencias) {
        const jaExisteMesmoAnoMesmaSeg = ocorrencias.some((o) => {
          const mesmoCnpj =
            o.dadosEntidadeFiliada.cnpj &&
            ocLeilao.dadosEntidadeFiliada.cnpj &&
            o.dadosEntidadeFiliada.cnpj.slice(0, 10) === ocLeilao.dadosEntidadeFiliada.cnpj.slice(0, 10);
          const mesmoAno = o.anoReferencia && ocLeilao.anoReferencia && o.anoReferencia === ocLeilao.anoReferencia;
          return mesmoCnpj && mesmoAno;
        });
        if (!jaExisteMesmoAnoMesmaSeg) {
          ocorrencias.push(ocLeilao);
        }
      }

      // REGRA 3: API fora do ar E sem dados na base interna -> NÃO tarifar e avisar cliente!
      if (ocorrencias.length === 0) {
        logger.error(`[E24 BDVII] API externa fora do ar e nenhum registro encontrado nas bases internas para ${placaLimpa}. Cancelando tarifação.`);
        throw criarErroFonteIndisponivel();
      }
    } else {
      // Fluxo normal: montar todas as ocorrências detectadas na timeline
      for (const det of deteccoes) {
        ocorrencias.push(await montarOcorrenciaDaTimeline(timeline, det, false));
      }
    }

    // 4. Caso NEGATIVO (API respondeu normalmente ou base interna completa sem seguradora)
    // REGRA: Não precisa mostrar os dados do veículo quando a resposta for negativa!
    if (ocorrencias.length === 0) {
      return {
        placa: placaLimpa,
        positivo: false,
        status: 'NEGATIVO',
        fonteHistorico,
        custoInternoTotal,
        mensagem: 'Nenhum registro de sinistro com indenização integral (BDVII) localizado.',
        ocorrencias: [],
        dadosEntidadeFiliada: null,
        dadosSinistro: null,
        dadosSegurado: null,
        dadosVeiculo: null,
        metadados: {
          consultadoEm: new Date().toISOString()
        }
      };
    }

    // 5. Caso POSITIVO: Consultar Dados do Veículo e retornar todas as ocorrências
    const dadosVeiculo = await consultarDadosVeiculo(placaLimpa, chassiHistorico, renavamHistorico);
    const principal = ocorrencias[0];

    logger.info(
      `[E24 BDVII] POSITIVO para ${placaLimpa}: ${ocorrencias.length} ocorrência(s) | Fonte=${fonteHistorico} | Custo=R$ ${custoInternoTotal.toFixed(2)}`
    );

    return {
      placa: placaLimpa,
      positivo: true,
      status: 'POSITIVO',
      fonteHistorico,
      custoInternoTotal,
      mensagem: 'Consta registro de Sinistro com Indenização Integral (BDVII).',
      ocorrencias,
      dadosEntidadeFiliada: principal.dadosEntidadeFiliada,
      dadosSinistro: principal.dadosSinistro,
      dadosSegurado: principal.dadosSegurado,
      dadosVeiculo,
      metadados: {
        consultadoEm: new Date().toISOString()
      }
    };
  }
}

export const e24Service = new E24Service();
