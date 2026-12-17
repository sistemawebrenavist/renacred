import net from 'net';
import crypto from 'crypto';
import { logger } from '../utils/logger';

export type OrigemFonteFetchBrasil =
  | 'CACHE_COMPARTILHADO'
  | 'SINGLE_FLIGHT_REAPROVEITADO'
  | 'FONTE_EXTERNA';

export interface SharedFetchResult<T = any> {
  data: T;
  origemFonte: OrigemFonteFetchBrasil;
  custoOrigem: number;
  cacheKey: string;
}

const DEFAULT_TTL_SEC = parseInt(process.env.FETCHBRASIL_SHARED_CACHE_TTL_SEC || '86400', 10); // 24h padrão
const LOCK_TTL_MS = 30000; // 30s
const POLL_INTERVAL_MS = 150;
const MAX_WAIT_MS = 25000;

// Fallback em memória local (caso Redis não esteja disponível em dev/testes)
const localMemoryCache = new Map<string, { value: string; expiresAt: number }>();
const localInFlight = new Map<string, Promise<any>>();

function parseRedisUrl(): { host: string; port: number } {
  const urlStr = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  try {
    const parsed = new URL(urlStr);
    return {
      host: parsed.hostname || '127.0.0.1',
      port: parsed.port ? parseInt(parsed.port, 10) : 6379
    };
  } catch {
    return { host: '127.0.0.1', port: 6379 };
  }
}

/**
 * Codifica um comando Redis no protocolo RESP2 (zero dependências externas)
 */
function encodeRespCommand(args: string[]): Buffer {
  const chunks: Buffer[] = [Buffer.from(`*${args.length}\r\n`, 'utf8')];
  for (const arg of args) {
    const buf = Buffer.from(String(arg), 'utf8');
    chunks.push(Buffer.from(`$${buf.length}\r\n`, 'utf8'));
    chunks.push(buf);
    chunks.push(Buffer.from('\r\n', 'utf8'));
  }
  return Buffer.concat(chunks);
}

/**
 * Executa um comando único no Redis via socket TCP RESP2 com timeout curto (1.5s)
 */
function execRedisCommand(args: string[], timeoutMs = 1500): Promise<string | number | null> {
  const { host, port } = parseRedisUrl();

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let settled = false;
    let buffer = Buffer.alloc(0);

    const finish = (err: Error | null, val?: string | number | null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (err) reject(err);
      else resolve(val ?? null);
    };

    socket.setTimeout(timeoutMs);
    socket.on('timeout', () => finish(new Error('Redis TCP timeout')));
    socket.on('error', (err) => finish(err));

    socket.on('connect', () => {
      socket.write(encodeRespCommand(args));
    });

    socket.on('data', (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);
      const parsed = tryParseResp(buffer);
      if (parsed.done) {
        if (parsed.error) finish(new Error(parsed.error));
        else finish(null, parsed.value);
      }
    });
  });
}

function tryParseResp(buf: Buffer): { done: boolean; value?: string | number | null; error?: string } {
  if (buf.length < 3) return { done: false };
  const prefix = String.fromCharCode(buf[0]);
  const crlfIdx = buf.indexOf('\r\n');
  if (crlfIdx === -1) return { done: false };

  const header = buf.slice(1, crlfIdx).toString('utf8');

  if (prefix === '+') {
    return { done: true, value: header };
  }
  if (prefix === '-') {
    return { done: true, error: header };
  }
  if (prefix === ':') {
    return { done: true, value: parseInt(header, 10) };
  }
  if (prefix === '$') {
    const len = parseInt(header, 10);
    if (len === -1) return { done: true, value: null };
    const totalNeeded = crlfIdx + 2 + len + 2;
    if (buf.length < totalNeeded) return { done: false };
    const payload = buf.slice(crlfIdx + 2, crlfIdx + 2 + len).toString('utf8');
    return { done: true, value: payload };
  }

  return { done: true, value: null };
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Normaliza identificador veicular (placa sem espaços/hífens em maiúscula, chassi ou renavam)
 */
export function normalizarChaveVeiculo(identificador: string): string {
  return String(identificador || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase().trim();
}

/**
 * Serviço de Cache Compartilhado + Single-Flight Distribuído (Redis)
 * Compartilhado entre Renacred (E24 / E2) e InfoSinistros (P37) para a fonte FetchBrasil `historico_proprietario`.
 */
class SharedFetchBrasilCacheService {
  private buildCacheKey(_fonte: string, veiculoNormalizado: string): string {
    // Chave canônica unificada com InfoSinistros P37 (fetchbrasil-api.service.ts)
    return `fetchbrasil:proprietarios:${veiculoNormalizado}`;
  }

  private buildLockKey(cacheKey: string): string {
    return `lock:${cacheKey}`;
  }

  private async redisGet(key: string): Promise<{ available: boolean; value: string | null }> {
    try {
      const val = await execRedisCommand(['GET', key]);
      return { available: true, value: typeof val === 'string' ? val : null };
    } catch {
      return { available: false, value: null };
    }
  }

  private async redisSetEx(key: string, ttlSec: number, value: string): Promise<boolean> {
    try {
      await execRedisCommand(['SET', key, value, 'EX', String(ttlSec)]);
      return true;
    } catch {
      return false;
    }
  }

  private async redisAcquireLock(lockKey: string, ownerId: string, ttlMs: number): Promise<{ available: boolean; acquired: boolean }> {
    try {
      const res = await execRedisCommand(['SET', lockKey, ownerId, 'NX', 'PX', String(ttlMs)]);
      return { available: true, acquired: res === 'OK' };
    } catch {
      return { available: false, acquired: false };
    }
  }

  private async redisReleaseLock(lockKey: string): Promise<void> {
    try {
      await execRedisCommand(['DEL', lockKey]);
    } catch {
      // ignora erro ao liberar lock (expira via PX)
    }
  }

  /**
   * Executa consulta com Cache Compartilhado + Single-Flight (Lock distribuído Redis + fallback RAM local).
   * Evita chamadas duplicadas na FetchBrasil quando E24 (Renacred) e P37 (InfoSinistros) são acionados
   * simultaneamente ou em sequência para a mesma placa.
   */
  public async getOrFetchHistoricoProprietario<T = any>(
    placa: string,
    fetcher: () => Promise<T>,
    options?: { ttlSeconds?: number; custoExterno?: number; produtoOrigem?: string }
  ): Promise<SharedFetchResult<T>> {
    const veiculoNorm = normalizarChaveVeiculo(placa);
    const cacheKey = this.buildCacheKey('historico_proprietario', veiculoNorm);
    const lockKey = this.buildLockKey(cacheKey);
    const ttlSec = options?.ttlSeconds ?? DEFAULT_TTL_SEC;
    const custoExterno = options?.custoExterno ?? 0.17;
    const tag = options?.produtoOrigem || 'E24';

    // 1. Tentar leitura direta no Redis compartilhado
    const redisHit = await this.redisGet(cacheKey);
    if (redisHit.available && redisHit.value) {
      try {
        const parsed = JSON.parse(redisHit.value) as T;
        logger.info(`[SHARED CACHE HIT] [${tag}] Reaproveitado payload bruto Redis para ${veiculoNorm} (key=${cacheKey}, custo origem=R$ 0,00)`);
        return {
          data: parsed,
          origemFonte: 'CACHE_COMPARTILHADO',
          custoOrigem: 0,
          cacheKey
        };
      } catch {
        // payload corrompido, segue para fetch
      }
    }

    // 2. Se Redis está disponível, usar Lock Distribuído (Single-Flight entre containers Renacred <-> InfoSinistros)
    if (redisHit.available) {
      const ownerId = `${tag}_${process.pid}_${crypto.randomBytes(4).toString('hex')}`;
      const lockRes = await this.redisAcquireLock(lockKey, ownerId, LOCK_TTL_MS);

      if (lockRes.available && !lockRes.acquired) {
        // Outra requisição (E24 ou P37) já está consultando a FetchBrasil para esta placa! Aguardar resultado.
        logger.info(`[SINGLE-FLIGHT WAIT] [${tag}] Lock ativo para ${veiculoNorm}. Aguardando retorno compartilhado no Redis...`);
        const waitStart = Date.now();
        while (Date.now() - waitStart < MAX_WAIT_MS) {
          await sleep(POLL_INTERVAL_MS);
          const polled = await this.redisGet(cacheKey);
          if (polled.value) {
            try {
              const parsed = JSON.parse(polled.value) as T;
              logger.info(`[SINGLE-FLIGHT HIT] [${tag}] Reaproveitado retorno simultâneo para ${veiculoNorm} em ${Date.now() - waitStart}ms (custo origem=R$ 0,00)`);
              return {
                data: parsed,
                origemFonte: 'SINGLE_FLIGHT_REAPROVEITADO',
                custoOrigem: 0,
                cacheKey
              };
            } catch {
              break;
            }
          }
          // Se o lock sumiu sem popular o cache (a outra chamada falhou), tentar assumir
          const lockCheck = await this.redisGet(lockKey);
          if (!lockCheck.value) {
            break;
          }
        }
      }

      // Adquiriu o lock (ou o outro falhou): buscar na fonte externa e salvar no Redis compartilhado
      try {
        // Double-check cache antes de chamar a fonte externa
        const doubleCheck = await this.redisGet(cacheKey);
        if (doubleCheck.value) {
          const parsed = JSON.parse(doubleCheck.value) as T;
          return {
            data: parsed,
            origemFonte: 'CACHE_COMPARTILHADO',
            custoOrigem: 0,
            cacheKey
          };
        }

        const freshData = await fetcher();
        const isFailedPayload =
          !freshData ||
          typeof freshData !== 'object' ||
          (freshData as any).api_central?.success === false ||
          (freshData as any).success === false;
        if (!isFailedPayload) {
          await this.redisSetEx(cacheKey, ttlSec, JSON.stringify(freshData));
          localMemoryCache.set(cacheKey, { value: JSON.stringify(freshData), expiresAt: Date.now() + ttlSec * 1000 });
          logger.info(`[SHARED CACHE STORE] [${tag}] Payload bruto salvo no Redis para ${veiculoNorm} (TTL=${ttlSec}s, custo origem=R$ ${custoExterno.toFixed(2)})`);
        } else {
          logger.warn(`[SHARED CACHE SKIP] [${tag}] Payload com falha (success=false) NÃO salvo no Redis para ${veiculoNorm}`);
        }
        return {
          data: freshData,
          origemFonte: 'FONTE_EXTERNA',
          custoOrigem: custoExterno,
          cacheKey
        };
      } finally {
        await this.redisReleaseLock(lockKey);
      }
    }

    // 3. Fallback local em RAM (single-flight intra-processo quando Redis indisponível)
    const memEntry = localMemoryCache.get(cacheKey);
    if (memEntry && memEntry.expiresAt > Date.now()) {
      return {
        data: JSON.parse(memEntry.value) as T,
        origemFonte: 'CACHE_COMPARTILHADO',
        custoOrigem: 0,
        cacheKey
      };
    }

    const existingPromise = localInFlight.get(cacheKey);
    if (existingPromise) {
      const data = await existingPromise;
      return {
        data,
        origemFonte: 'SINGLE_FLIGHT_REAPROVEITADO',
        custoOrigem: 0,
        cacheKey
      };
    }

    const fetchPromise = fetcher();
    localInFlight.set(cacheKey, fetchPromise);
    try {
      const freshData = await fetchPromise;
      const isFailedPayload =
        !freshData ||
        typeof freshData !== 'object' ||
        (freshData as any).api_central?.success === false ||
        (freshData as any).success === false;
      if (!isFailedPayload) {
        localMemoryCache.set(cacheKey, { value: JSON.stringify(freshData), expiresAt: Date.now() + ttlSec * 1000 });
      }
      return {
        data: freshData,
        origemFonte: 'FONTE_EXTERNA',
        custoOrigem: custoExterno,
        cacheKey
      };
    } finally {
      localInFlight.delete(cacheKey);
    }
  }

  public clearLocalCacheForTests(): void {
    localMemoryCache.clear();
    localInFlight.clear();
  }
}

export const sharedFetchBrasilCache = new SharedFetchBrasilCacheService();
