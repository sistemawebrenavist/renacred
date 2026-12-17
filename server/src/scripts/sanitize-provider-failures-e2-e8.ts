import path from 'path';
import dotenv from 'dotenv';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

import { prisma } from '../config/database';
import { billingService } from '../services/billing.service';
import { TransactionType, QueryStatus } from '@prisma/client';

/**
 * Script de Auditoria e Saneamento de Extratos / Faturas (Falhas de Provedor api_central.success=false, E2 vazio e E8 zerado)
 *
 * Uso:
 *   npx tsx src/scripts/sanitize-provider-failures-e2-e8.ts --dry-run
 *   npx tsx src/scripts/sanitize-provider-failures-e2-e8.ts --dry-run --from=2026-12-16 --product=E2,E8
 *   npx tsx src/scripts/sanitize-provider-failures-e2-e8.ts --from=2026-12-16 --product=E8 --company=DATACUBE
 *   npx tsx src/scripts/sanitize-provider-failures-e2-e8.ts --product=E2 --company="REDE CREDAUTO"
 */

function parseArg(prefix: string): string | undefined {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : undefined;
}

function parseDateArg(raw?: string, endOfDay = false): Date | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}-03:00`);
  }
  const d = new Date(trimmed);
  return isNaN(d.getTime()) ? undefined : d;
}

function extractProductCode(q: any): string {
  const reqData: any = q.requestData || {};
  const raw = String(reqData.product || reqData.productCode || '').trim().toUpperCase();
  if (raw === 'HISTORICO_PROPRIETARIO' || raw === 'PROPRIETARIOS') return 'E2';
  if (raw === 'RENAINF_MULTAS' || raw === 'MULTAS') return 'E8';
  return raw || 'N/A';
}

function classifyFailureReason(q: any, productCode: string, targetProducts: Set<string>): string | null {
  const resData: any = q.resultData || {};

  // 1. Falha explícita no padrão novo ou legado da FetchBrasil
  if (resData?.api_central?.success === false) {
    return `api_central.success=false (${resData.api_central?.error || resData.api_central?.message || 'falha interna'})`;
  }
  if (resData?.success === false) {
    return `success=false (${resData.error || resData.message || 'falha técnica'})`;
  }
  if (resData?.error === 'resolve_failed' || resData?.erro === 'resolve_failed') {
    return 'resolve_failed';
  }

  // 2. Produto E2: 0 proprietários encontrados (não deve ser tarifado)
  if (productCode === 'E2' && (targetProducts.has('ALL') || targetProducts.has('E2'))) {
    const historico = Array.isArray(resData?.historico) ? resData.historico : [];
    const hasPropAtual = Boolean(
      resData?.proprietario_atual &&
        (resData.proprietario_atual.documento || resData.proprietario_atual.nome)
    );
    if ((q.totalDeclaracoes || 0) === 0 || (historico.length === 0 && !hasPropAtual)) {
      return 'E2 sem proprietários localizados (0 registros)';
    }
  }

  // 3. Produto E8: multas zeradas durante janela de indisponibilidade/restrição de horário
  if (productCode === 'E8' && (targetProducts.has('ALL') || targetProducts.has('E8'))) {
    const multas = Array.isArray(resData?.multas) ? resData.multas : [];
    const totalMultas = typeof resData?.total_multas === 'number' ? resData.total_multas : multas.length;
    if ((q.totalDeclaracoes || 0) === 0 && totalMultas === 0 && multas.length === 0) {
      return 'E8 com 0 multas na janela auditada (api_central.success=false / indisponibilidade)';
    }
  }

  return null;
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  const fromArg = parseArg('--from=');
  const toArg = parseArg('--to=');
  const productArg = parseArg('--product=') || 'E2,E8';
  const companyArg = parseArg('--company=');

  const fromDate = parseDateArg(fromArg, false);
  const toDate = parseDateArg(toArg, true);
  const targetProducts = new Set(
    productArg
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
  );

  console.log('========================================================================');
  console.log('🔍 AUDITORIA E SANEAMENTO DE EXTRATOS — FALHAS DE PROVEDOR (E2 / E8)');
  console.log(`Modo:       ${isDryRun ? 'DRY-RUN (Simulação — sem alterações no banco)' : 'EXECUÇÃO REAL'}`);
  console.log(`Produtos:   ${Array.from(targetProducts).join(', ')}`);
  console.log(`Período:    ${fromDate ? fromDate.toISOString() : 'Início'} -> ${toDate ? toDate.toISOString() : 'Agora'}`);
  console.log(`Empresa:    ${companyArg || 'Todas'}`);
  console.log('========================================================================\n');

  const whereClause: any = {
    status: QueryStatus.COMPLETED,
    cost: { gt: 0 },
  };

  if (fromDate || toDate) {
    whereClause.createdAt = {};
    if (fromDate) whereClause.createdAt.gte = fromDate;
    if (toDate) whereClause.createdAt.lte = toDate;
  }

  if (companyArg) {
    const cleanDoc = companyArg.replace(/\D/g, '');
    const matchedCompanies = await prisma.company.findMany({
      where: {
        OR: [
          { id: companyArg },
          ...(cleanDoc ? [{ cnpjCpf: { contains: cleanDoc } }] : []),
          { razaoSocial: { contains: companyArg, mode: 'insensitive' } },
          { nomeFantasia: { contains: companyArg, mode: 'insensitive' } },
        ],
      },
      select: { id: true, razaoSocial: true, cnpjCpf: true },
    });

    if (matchedCompanies.length === 0) {
      console.log(`⚠️ Nenhuma empresa encontrada para o filtro "${companyArg}".`);
      return;
    }

    whereClause.companyId = { in: matchedCompanies.map((c) => c.id) };
    console.log(
      `Empresas filtradas: ${matchedCompanies.map((c) => `${c.razaoSocial} (${c.cnpjCpf})`).join(', ')}\n`
    );
  }

  const queries = await prisma.query.findMany({
    where: whereClause,
    include: {
      company: {
        select: {
          id: true,
          razaoSocial: true,
          cnpjCpf: true,
          accountType: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  console.log(`Total de consultas COMPLETED com custo > 0 avaliadas: ${queries.length}`);

  const toSanitize: Array<{ query: (typeof queries)[number]; productCode: string; reason: string }> = [];

  for (const q of queries) {
    const productCode = extractProductCode(q);
    if (!targetProducts.has('ALL') && !targetProducts.has(productCode)) {
      continue;
    }
    const reason = classifyFailureReason(q, productCode, targetProducts);
    if (reason) {
      toSanitize.push({ query: q, productCode, reason });
    }
  }

  console.log(`Consultas identificadas para estorno/saneamento: ${toSanitize.length}\n`);

  if (toSanitize.length === 0) {
    console.log('✅ Nenhuma consulta inconsistente encontrada para os filtros informados.');
    return;
  }

  const summaryByCompany = new Map<
    string,
    { razaoSocial: string; cnpjCpf: string; accountType: string; count: number; totalRefunded: number }
  >();

  for (const item of toSanitize) {
    const { query: q, productCode, reason } = item;
    const costNum = Number(q.cost || 0);
    const comp = q.company;

    console.log(
      `📌 [${isDryRun ? 'SIMULAÇÃO' : 'ESTORNAR'}] ${q.createdAt.toISOString()} | ${productCode} | ${q.identifier} | R$ ${costNum.toFixed(2)} | ${comp?.razaoSocial || q.companyId} | ${reason}`
    );

    const agg = summaryByCompany.get(q.companyId) || {
      razaoSocial: comp?.razaoSocial || q.companyId,
      cnpjCpf: comp?.cnpjCpf || '-',
      accountType: comp?.accountType || '-',
      count: 0,
      totalRefunded: 0,
    };
    agg.count += 1;
    agg.totalRefunded += costNum;
    summaryByCompany.set(q.companyId, agg);

    if (!isDryRun) {
      await prisma.$transaction(async (tx) => {
        await tx.query.update({
          where: { id: q.id },
          data: {
            status: QueryStatus.ERROR,
            cost: 0,
            errorData: {
              message: 'A fonte de dados encontra-se temporariamente fora do ar. Nenhuma cobrança foi efetuada.',
              sanitizedAt: new Date().toISOString(),
              sanitizedReason: reason,
              previousCost: costNum,
            },
          },
        });

        if (comp && comp.accountType === 'PRE_PAID' && costNum > 0) {
          const freshCompany = await tx.company.findUnique({
            where: { id: comp.id },
            select: { creditsBalance: true },
          });
          const newBal = Number(freshCompany?.creditsBalance || 0) + costNum;

          await tx.company.update({
            where: { id: comp.id },
            data: { creditsBalance: newBal },
          });

          await tx.creditTransaction.create({
            data: {
              companyId: comp.id,
              type: TransactionType.MANUAL_ADJUSTMENT,
              amount: costNum,
              balance: newBal,
              description: `Estorno pericial — fonte indisponível (${productCode} - ${q.identifier})`,
              relatedQueryId: q.id,
            },
          });
        }
      });
    }
  }

  console.log('\n========================================================================');
  console.log('📊 RESUMO POR EMPRESA:');
  let grandTotalCount = 0;
  let grandTotalRefunded = 0;

  for (const [compId, info] of summaryByCompany.entries()) {
    grandTotalCount += info.count;
    grandTotalRefunded += info.totalRefunded;
    console.log(
      `  • ${info.razaoSocial} (${info.cnpjCpf}) [${info.accountType}]: ${info.count} consulta(s) | Estorno: R$ ${info.totalRefunded.toFixed(2)}`
    );

    if (!isDryRun && info.accountType === 'POST_PAID') {
      try {
        const res = await billingService.recalculateOpenInvoice(compId);
        if (res) {
          console.log(
            `    ✅ Fatura aberta ${res.invoiceId} recalculada: R$ ${res.previousAmount.toFixed(2)} -> R$ ${res.totalAmount.toFixed(2)}`
          );
        }
      } catch (err: any) {
        console.error(`    ❌ Erro ao recalcular fatura da empresa ${compId}: ${err.message}`);
      }
    }
  }

  console.log('------------------------------------------------------------------------');
  console.log(`Total geral saneado: ${grandTotalCount} consulta(s) | R$ ${grandTotalRefunded.toFixed(2)}`);
  console.log(`Modo: ${isDryRun ? 'DRY-RUN CONCLUÍDO (nenhum dado modificado)' : 'SANEAMENTO APLICADO COM SUCESSO'}`);
  console.log('========================================================================\n');
}

main()
  .catch((e) => {
    console.error('Erro fatal na execução do saneamento:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
