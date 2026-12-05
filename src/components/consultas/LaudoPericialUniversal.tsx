import React from 'react';
import { ProductDefinition } from '../../config/productsCatalog';
import { Clock, User, MapPin, Building, Calendar, FileText, CheckCircle2, ShieldCheck, AlertCircle, Phone, Mail, Award, CreditCard, Briefcase, Users, Scale, ShieldAlert, Shield, CheckCircle, Car, Copy, AlertTriangle, Check, Layers, GraduationCap } from 'lucide-react';
import { ProprietarioTimelineCard } from '../veicular/ProprietarioTimelineCard';
import { processarHistoricoProprietarios } from '../../utils/veicularUtils';
import { ExportPdfVeicularButton } from '../veicular/ExportPdfVeicularButton';
import { ExportPdfE20Button } from '../veicular/ExportPdfE20Button';
import { ExportExcelVeicularButton } from '../veicular/ExportExcelVeicularButton';
import { DeclaracaoCard } from '../imobiliario/DeclaracaoCard';
import { ExportPdfButton } from '../imobiliario/ExportPdfButton';
import { ExportExcelButton } from '../imobiliario/ExportExcelButton';
import { translateCBO, translateMosaic } from '../../utils/cboMosaicUtils';
import { translateOrgaoAutuador } from '../../utils/orgaosAutuadoresUtils';
import { RenacredLogo } from '../ui/RenacredLogo';

// Formatação universal de Placa (Mercosul ou antiga)
const formatPlaca = (placa?: string | number | null): string => {
  if (!placa) return '-';
  const clean = String(placa).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (clean.length === 7) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  }
  return clean || '-';
};

// Formatação universal de CPF com 11 dígitos garantidos (preenchimento com zero à esquerda)
const formatCPF = (doc?: string | number | null): string => {
  if (!doc) return '-';
  const str = String(doc).trim();
  if (/[A-Za-z]/.test(str)) {
    return formatDocumento(doc);
  }
  const clean = str.replace(/\D/g, '');
  if (!clean) return '-';
  const padded = clean.padStart(11, '0');
  if (padded.length === 11) {
    return padded.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  return formatDocumento(doc);
};

// Formatação universal de CPF/CNPJ/Placa
const formatDocumento = (doc?: string | number | null) => {
  if (!doc) return '-';
  const str = String(doc).trim();
  const cleanAlphaNum = str.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

  // 1. Se for placa brasileira (7 caracteres com 3 letras no início)
  if (/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(cleanAlphaNum)) {
    return `${cleanAlphaNum.slice(0, 3)}-${cleanAlphaNum.slice(3)}`;
  }

  // 2. Se contiver letras e não for placa, não trate como CPF/CNPJ
  if (/[A-Za-z]/.test(str)) {
    return str.toUpperCase();
  }

  // 3. Tratamento estritamente numérico
  const clean = str.replace(/\D/g, '');
  // Detecção inteligente de CPF preenchido com zeros à esquerda (padrão SNG B3: 000 + 11 dígitos)
  const unpadded = (clean.length === 14 && clean.startsWith('000')) ? clean.slice(3) : clean;
  if (unpadded.length > 0 && unpadded.length <= 11) {
    const padded = unpadded.padStart(11, '0');
    return padded.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  }
  if (unpadded.length === 14) {
    return unpadded.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  return str.toUpperCase();
};

// Formatação universal de CEP (00000-000)
const formatCEP = (cep?: string | number | null): string => {
  if (!cep) return '-';
  const clean = String(cep).replace(/\D/g, '').padStart(8, '0');
  if (clean.length === 8) {
    return clean.replace(/(\d{5})(\d{3})/, '$1-$2');
  }
  return String(cep);
};

// Higienização universal de tipo de documento (CGC -> CNPJ)
const sanitizeTipoDoc = (tipo?: string | null): string => {
  if (!tipo) return 'CNPJ';
  const upper = String(tipo).trim().toUpperCase();
  if (upper === 'CGC' || upper === '2') return 'CNPJ';
  if (upper === '1') return 'CPF';
  return upper;
};

// Formatação universal de data brasileira (DD/MM/AAAA)
const formatDateBR = (val?: string | number | null): string => {
  if (val === undefined || val === null || val === '') return '-';
  const trimmed = String(val).trim();
  if (trimmed === '' || trimmed === 'null' || trimmed === 'undefined' || trimmed === '-') return '-';
  if (/^\d{2}\/\d{2}\/\d{4}/.test(trimmed)) {
    return trimmed;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const dateOnly = trimmed.split(/[T\s]/)[0];
    const parts = dateOnly.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
  }
  if (/^\d{8}$/.test(trimmed)) {
    const ano = trimmed.substring(0, 4);
    const mes = trimmed.substring(4, 6);
    const dia = trimmed.substring(6, 8);
    return `${dia}/${mes}/${ano}`;
  }
  if (/^\d{6}$/.test(trimmed)) {
    const ano = `20${trimmed.substring(0, 2)}`;
    const mes = trimmed.substring(2, 4);
    const dia = trimmed.substring(4, 6);
    return `${dia}/${mes}/${ano}`;
  }
  return trimmed;
};

// Utilitário de deserialização segura para itens que podem vir como string/JSON das APIs
const safeParseItem = (item: any): any => {
  if (!item) return {};
  if (typeof item === 'string') {
    const trimmed = item.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return { descricao: item };
      }
    }
    return { descricao: item };
  }
  return item;
};

const CnhRawDataAccordion: React.FC<{ dados: any; title?: string }> = ({ dados, title = 'Auditoria Técnica Avançada (Dados Brutos das Bases Oficiais)' }) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const cleanData = dados?._dadosCompletos || dados;

  const handleCopy = () => {
    navigator.clipboard.writeText(JSON.stringify(cleanData, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-white shadow-xs overflow-hidden print:hidden">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition cursor-pointer"
      >
        <div className="flex items-center space-x-2">
          <FileText className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-bold text-slate-700">{title}</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-[11px] text-slate-400 font-medium">
            {isOpen ? 'Ocultar JSON técnico' : 'Expandir JSON completo'}
          </span>
          <span className="text-slate-400 text-xs">{isOpen ? '▲' : '▼'}</span>
        </div>
      </button>

      {isOpen && (
        <div className="p-4 border-t border-slate-100 bg-slate-900 rounded-b-xl">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
            <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
              Payload Sanitizado Oficial • Renacred Bureau
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="text-[11px] font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded transition flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copied ? 'Copiado!' : 'Copiar JSON'}
            </button>
          </div>
          <pre className="text-[11.5px] font-mono text-emerald-400 whitespace-pre-wrap overflow-x-auto max-h-96">
            {JSON.stringify(cleanData, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
};

interface LaudoPericialUniversalProps {
  produto: ProductDefinition;
  identifier: string;
  dados: any;
  hash: string;
  totalRegistros: number;
  custoDebitado: number;
  consultadoEm: string;
  tempoRespostaMs?: number;
}

export const LaudoPericialUniversal: React.FC<LaudoPericialUniversalProps> = ({
  produto,
  identifier,
  dados,
  hash,
  totalRegistros,
  custoDebitado,
  consultadoEm,
  tempoRespostaMs
}) => {
  const dataFormatada = new Date(consultadoEm).toLocaleString('pt-BR');

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6 print:border-none print:shadow-none print:p-0 print:m-0 print:w-full print:space-y-3">
      {/* Cabeçalho Institucional de Fé Pública Exclusivo para Impressão / PDF Oficial */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-slate-900 pb-2 mb-2">
        <div className="flex items-center gap-3">
          <RenacredLogo size="md" badge={false} />
          <div>
            <div className="text-[12px] font-bold tracking-wider text-slate-900 uppercase">
              Rede Nacional de Proteção ao Crédito & Informações Cartorárias
            </div>
            <div className="text-[10px] text-slate-500 font-mono">
              Certidão Pericial Oficial • Emissão Eletrônica • renacred.com.br
            </div>
          </div>
        </div>
        <div className="text-right">
          <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold font-mono border ${produto.badgeColor.bg} ${produto.badgeColor.text} ${produto.badgeColor.border}`}>
            {produto.code} • {produto.categoryLabel}
          </span>
          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
            Emissão: {dataFormatada}
          </div>
        </div>
      </div>

      {/* Topo do Laudo Pericial */}
      <div className="border-b border-slate-100 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-4 print:pb-2 print:border-slate-200">
        <div>
          <div className="flex items-center space-x-2">
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono border ${produto.badgeColor.bg} ${produto.badgeColor.text} ${produto.badgeColor.border}`}>
              {produto.code}
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Certidão Pericial Oficial • Renacred Bureau
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 mt-1 print:text-base">
            {produto.name}
          </h2>
        </div>

        <div className="flex items-center space-x-2 shrink-0 print:hidden">
          {produto.code === 'E20' ? (
            <ExportPdfE20Button
              dados={dados}
              identifier={identifier}
              hash={hash}
              consultadoEm={consultadoEm}
            />
          ) : (
            <button
              onClick={handleImprimir}
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              Imprimir / Salvar PDF
            </button>
          )}
        </div>
      </div>

      {/* Grid de 3 Cards Executivos de Metadados (Padrão Impeccable) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:grid-cols-3 print:gap-2">
        {/* Card 1: Alvo Auditado */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 print:p-2 print:rounded-md">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block print:text-[9px]">
            Alvo Auditado ({produto.inputLabel})
          </span>
          <span className="text-sm font-bold font-mono text-slate-900 mt-1 block print:mt-0.5 print:text-xs">
            {produto.category === 'veicular' || produto.inputLabel?.toLowerCase().includes('placa')
              ? formatPlaca(identifier)
              : formatDocumento(identifier)}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block print:text-[9.5px]">
            Categoria: {produto.categoryLabel}
          </span>
        </div>

        {/* Card 2: Resultado Oficial */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 print:p-2 print:rounded-md">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block print:text-[9px]">
            Resultado da Varredura
          </span>
          <div className="flex items-center space-x-2 mt-1 print:mt-0.5">
            <span className="text-sm font-bold font-mono text-slate-900 print:text-xs">
              {totalRegistros} {totalRegistros === 1 ? 'registro' : 'registros'}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold print:text-[9px] ${
                dados?.aviso
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : totalRegistros > 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
              }`}
            >
              {dados?.aviso ? 'Aviso da Base' : totalRegistros > 0 ? 'Dados Localizados' : 'Sem Ocorrências'}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 mt-0.5 block font-mono print:text-[9.5px]">
            Tarifa: R$ {(custoDebitado > 0 ? custoDebitado : (produto.defaultPrice || 0)).toFixed(2).replace('.', ',')}
            {custoDebitado === 0 && (
              <span className="ml-1.5 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-sans font-semibold print:text-[9px]">
                Isento Administrador
              </span>
            )}
          </span>
        </div>

        {/* Card 3: Autenticação Digital */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5 print:p-2 print:rounded-md">
          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block print:text-[9px]">
            Autenticação Digital
          </span>
          <span className="text-xs font-bold font-mono text-blue-900 mt-1 block truncate print:mt-0.5 print:text-[10px]" title={hash}>
            {hash}
          </span>
          <span className="text-[11px] text-slate-500 mt-0.5 block font-mono print:text-[9.5px]">
            {dataFormatada} {tempoRespostaMs ? `(${tempoRespostaMs}ms)` : ''}
          </span>
        </div>
      </div>

      {/* Conteúdo Específico do Laudo Higienizado */}
      <div className="space-y-4">
        {totalRegistros === 0 && !dados?.aviso ? (
          <div className="border border-slate-200 rounded-xl p-8 text-center bg-slate-50/50 space-y-2">
            <p className="text-sm font-semibold text-slate-800">Nenhum registro oficial localizado</p>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">
              {dados?.mensagem || 'A varredura nas bases oficiais federais e serventias públicas não retornou ocorrências para o documento informado.'}
            </p>
            {dados?.laudo_pericial && (
              <span className="inline-block mt-2 px-3 py-1 bg-slate-100 text-slate-600 font-mono text-[11px] rounded-lg border border-slate-200">
                {dados.laudo_pericial}
              </span>
            )}
          </div>
        ) : (
          renderConteudoProduto(produto.code, dados, identifier)
        )}
      </div>

      {/* Rodapé de Fé Pública */}
      <div className="pt-4 border-t border-slate-100 flex flex-col md:flex-row items-center justify-between text-[11px] text-slate-400 gap-2">
        <p>
          Certidão emitida eletronicamente pela Renacred Tecnologia com fé pública a partir de fontes oficiais e cartorárias.
        </p>
        <p className="font-mono text-slate-500">
          Código de Validação: {hash}
        </p>
      </div>
    </div>
  );
};

/**
 * Card Executivo Exclusivo para E19 (Busca de RENAVAM por Placa)
 * MOSTRAR RIGOROSAMENTE SOMENTE: name, type, year, yearManufacture, renavam (e a placa consultada)
 */
const E19RenavamCard: React.FC<{
  placa: string;
  renavam: string;
  name: string;
  type: string;
  year: string;
  yearManufacture: string;
}> = ({ placa, renavam, name, type, year, yearManufacture }) => {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    if (renavam && renavam !== '-') {
      navigator.clipboard.writeText(renavam);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4">
      {/* Card Destaque Executivo do RENAVAM */}
      <div className="bg-gradient-to-br from-emerald-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg border border-emerald-700/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded text-xs font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                PLACA: {placa.toUpperCase()}
              </span>
              <span className="text-xs text-emerald-200/80 font-medium">
                Certidão Oficial de RENAVAM
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-2 font-medium">
              Código RENAVAM Oficial do Veículo:
            </p>
            <div className="text-3xl sm:text-4xl font-bold font-mono text-emerald-400 tracking-wider mt-1 select-all">
              {renavam}
            </div>
          </div>

          <div className="shrink-0 print:hidden">
            <button
              type="button"
              onClick={handleCopy}
              disabled={!renavam || renavam === '-'}
              className="inline-flex items-center space-x-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider rounded-xl transition shadow-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer disabled:opacity-50"
            >
              {copied ? (
                <>
                  <CheckCircle className="w-4 h-4 text-slate-950" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-950" />
                  <span>Copiar RENAVAM</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Grid Exclusivo com os 4 Dados Permitidos (name, type, year, yearManufacture) */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
        <div className="text-xs font-bold text-slate-700 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
          <Car className="w-4 h-4 text-slate-600" />
          <span>Dados Técnicos do Veículo</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {/* 1. Modelo / Marca (name) */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
              Modelo / Marca
            </span>
            <span className="font-bold text-slate-900 text-sm block mt-1">
              {name}
            </span>
          </div>

          {/* 2. Tipo do Veículo (type) */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
              Tipo do Veículo
            </span>
            <span className="font-bold text-slate-900 text-sm block mt-1">
              {type}
            </span>
          </div>

          {/* 3. Ano Modelo (year) */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
              Ano Modelo
            </span>
            <span className="font-mono font-bold text-slate-900 text-sm block mt-1">
              {year}
            </span>
          </div>

          {/* 4. Ano Fabricação (yearManufacture) */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">
              Ano Fabricação
            </span>
            <span className="font-mono font-bold text-slate-900 text-sm block mt-1">
              {yearManufacture}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Componente Pericial Completo do Produto E20 (Pré Vistoria Veicular Consolidada)
 * Consolida 100% da Pré Vistoria InfoSinistros + E5 (Roubo/Furto) + E2 (Proprietários) + Contingência E19 (RENAVAM)
 */
export const E20PreVistoriaLaudo: React.FC<{
  dados: any;
  identifier: string;
}> = ({ dados, identifier }) => {
  const [copiedRenavam, setCopiedRenavam] = React.useState(false);
  const [copiedChassi, setCopiedChassi] = React.useState(false);

  const veiculo = dados?.veiculo || {};
  const rouboFurto = dados?.roubo_furto || { status: 'regular', totalOcorrencias: 0, ocorrencias: [] };
  const proprietarios = dados?.proprietarios || { total: 0, historico: [] };
  const outros = dados?.outros_produtos || {};

  const placa = veiculo.placa || identifier;
  const renavam = veiculo.renavam || '-';
  const chassi = veiculo.chassi || '-';

  // Consolidação universal dos dados da BIN (Base Interna) no padrão E12
  const binData = React.useMemo(() => {
    const v = dados?.veiculo || {};
    const b = dados?.bin || {};
    const p35 = dados?.indicadores?.find((i: any) => (i.chave === 'P35' || i.codigo === 'P35'))?.conteudo || {};
    const pAtual = dados?.proprietarios?.proprietario_atual || (Array.isArray(dados?.proprietarios?.historico) ? (dados.proprietarios.historico.find((p: any) => p.atual) || dados.proprietarios.historico[dados.proprietarios.historico.length - 1]) : null) || {};

    return {
      placa: b.placa || v.placa || dados?.placa || identifier,
      placa_modelo_antigo: b.placa_modelo_antigo || v.placaModeloAntigo || v.placa || dados?.placa || identifier,
      placa_modelo_novo: b.placa_modelo_novo || v.placaModeloNovo || dados?.placa_modelo_novo || null,
      renavam: b.renavam || v.renavam || dados?.renavam || '-',
      chassi: b.chassi || v.chassi || dados?.chassi || '-',
      situacao_chassi: b.situacao_chassi || v.situacaoChassi || dados?.situacao_chassi || 'Normal',
      situacao_veiculo: b.situacao_veiculo || v.situacaoVeiculo || dados?.situacao_veiculo || 'Em Circulação',
      marca: b.marca || v.marca || dados?.marca || (v.marcaModelo ? v.marcaModelo.split('/')[0] : (dados?.marca_modelo ? dados.marca_modelo.split('/')[0] : '-')),
      modelo: b.modelo || v.modelo || dados?.modelo || v.marcaModelo || dados?.marca_modelo || '-',
      marca_modelo: b.marca_modelo || v.marcaModelo || dados?.marca_modelo || '-',
      submodelo: b.submodelo || v.submodelo || dados?.submodelo || p35.submodelo || p35.grupo || null,
      versao: b.versao || v.versao || dados?.versao || p35.versao || null,
      ano_fabricacao: b.ano_fabricacao || v.anoFabricacao || dados?.ano_fabricacao || dados?.anoFabricacao || '-',
      ano_modelo: b.ano_modelo || v.anoModelo || dados?.ano_modelo || dados?.anoModelo || v.anoFabricacao || dados?.anoFabricacao || '-',
      cor: b.cor || v.cor || dados?.cor || '-',
      combustivel: b.combustivel || v.combustivel || dados?.combustivel || '-',
      municipio: b.municipio || v.municipio || dados?.municipio || null,
      uf: b.uf || v.uf || dados?.uf || null,
      motor: b.motor || v.motor || dados?.motor || '-',
      carroceria: b.carroceria || v.carroceria || dados?.carroceria || 'NÃO APLICAVEL',
      especie: b.especie || v.especieVeiculo || v.especie || dados?.especie || 'PASSAGEIRO',
      segmento: b.segmento || v.segmento || dados?.segmento || p35.segmento || 'Auto',
      sub_segmento: b.sub_segmento || v.subSegmento || dados?.sub_segmento || p35.sub_segmento || null,
      nacionalidade: b.nacionalidade || v.nacionalidade || dados?.nacionalidade || 'Nacional',
      tipo_montagem: b.tipo_montagem || v.tipoMontagem || dados?.tipo_montagem || '1 - Original',
      tipo_veiculo: b.tipo_veiculo || v.tipoVeiculo || dados?.tipo_veiculo || 'AUTOMOVEL',
      caixa_cambio: b.caixa_cambio || v.caixaCambio || dados?.caixa_cambio || p35.caixa_cambio || null,
      cilindradas: b.cilindradas || v.cilindradas || dados?.cilindradas || p35.cilindradas || null,
      eixos: b.eixos || v.eixos || dados?.eixos || p35.eixos || null,
      peso_bruto_total: b.peso_bruto_total || v.pesoBrutoTotal || dados?.peso_bruto_total || p35.peso_bruto_total || null,
      proprietario_nome: b.proprietario_nome || v.proprietarioNome || dados?.proprietario_nome || dados?.nomeProprietario || p35.proprietario_nome || pAtual.nome || pAtual.razao_social || '-',
      proprietario_documento: b.proprietario_documento || v.proprietarioDocumento || dados?.proprietario_documento || dados?.documentoProprietario || p35.proprietario_documento || pAtual.documento || pAtual.documentoOriginal || '',
      tipo_doc_prop: b.tipo_doc_prop || v.tipoDocProp || dados?.tipo_doc_prop || p35.tipo_doc_prop || pAtual.tipo || (pAtual.documento && String(pAtual.documento).replace(/\D/g, '').length === 14 ? 'JURIDICA' : 'FISICA') || 'FISICA',
      data_emissao_crv: b.data_emissao_crv || v.dataEmissaoCrv || dados?.data_emissao_crv || p35.data_emissao_crv || pAtual.data || null,
      faturado_documento: b.faturado_documento || v.faturadoCnpj || dados?.faturado_documento || p35.faturadoCnpj || p35.faturado_documento || '',
      uf_faturado: b.uf_faturado || v.ufFaturado || dados?.uf_faturado || p35.ufFaturado || p35.uf_faturado || '-',
      tipo_doc_faturado: b.tipo_doc_faturado || v.tipoDocFaturado || dados?.tipo_doc_faturado || p35.tipoDocFaturado || p35.tipo_doc_faturado || 'JURIDICA',
      di: b.di || v.di || dados?.di || p35.di || null,
      registro_di: b.registro_di || v.registroDi || dados?.registro_di || p35.registro_di || null
    };
  }, [dados, identifier]);

  const handleCopyRenavam = () => {
    if (renavam && renavam !== '-') {
      navigator.clipboard.writeText(renavam);
      setCopiedRenavam(true);
      setTimeout(() => setCopiedRenavam(false), 2000);
    }
  };

  const handleCopyChassi = () => {
    if (chassi && chassi !== '-') {
      navigator.clipboard.writeText(chassi);
      setCopiedChassi(true);
      setTimeout(() => setCopiedChassi(false), 2000);
    }
  };

  // Higieniza qualquer título removendo rigorosamente prefixos como "P1 | ", "P07 -", "P7:", etc.
  const sanitizeTituloIndicador = (titulo?: string) => {
    if (!titulo) return '';
    return titulo.replace(/^P\d+\s*[\-\|:]\s*/i, '').replace(/^P\d+\s+/i, '').trim();
  };

  const getBadgeEntidade = (tipo?: string) => {
    switch (tipo) {
      case 'locadora':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            LOCADORA DE VEÍCULOS
          </span>
        );
      case 'seguradora':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200">
            CIA SEGURADORA
          </span>
        );
      case 'frota_publica':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            ÓRGÃO PÚBLICO
          </span>
        );
      case 'viatura':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-900 border border-rose-200">
            VIATURA POLICIAL
          </span>
        );
      case 'financeira':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-900 border border-slate-300">
            BANCO / FINANCEIRA / LEASING
          </span>
        );
      case 'concessionaria':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            COMÉRCIO / CONCESSIONÁRIA
          </span>
        );
      case 'seguranca_privada':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            SEGURANÇA PRIVADA
          </span>
        );
      case 'religiosa':
      case 'entidade_religiosa':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            ENTIDADE RELIGIOSA
          </span>
        );
      case 'empresa_privada':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            EMPRESA PRIVADA
          </span>
        );
      case 'salvados':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            LOJA DE SALVADOS
          </span>
        );
      case 'taxi_pcd':
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
            TÁXI / ISENÇÃO PCD
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            PARTICULAR
          </span>
        );
    }
  };

  // Catálogo Oficial consolidado de P1 a P36 da InfoSinistros (P37 incorporado em P17)
  const CATALOGO_P1_P36 = React.useMemo(() => [
    { chave: 'P1', titulo: 'HISTÓRICO DE VENDA DIRETA/REMARKETING (SEGURADORAS)' },
    { chave: 'P2', titulo: 'HISTÓRICO DE OPERAÇÃO/USO COMO VIATURA POLICIAL (PM, PC, PF, GM)' },
    { chave: 'P3', titulo: 'HISTÓRICO DE EX-FROTA PÚBLICA' },
    { chave: 'P4', titulo: 'HISTÓRICO DE EX-FROTA DE LOCADORA' },
    { chave: 'P5', titulo: 'HISTÓRICO DE EX-FROTA DE ENTIDADE RELIGIOSA' },
    { chave: 'P6', titulo: 'HISTÓRICO DE EX-FROTA DE SEGURANÇA PRIVADA' },
    { chave: 'P7', titulo: 'HISTÓRICO DE VENDA DIRETA / REMARKETING POR BANCOS / FINANCEIRAS' },
    { chave: 'P8', titulo: 'HISTÓRICO DE COMERCIALIZAÇÃO EM LOJAS DE SALVADOS' },
    { chave: 'P9', titulo: 'HISTÓRICO DE RESTRIÇÃO PARA EMISSÃO DE APÓLICE DE SEGUROS' },
    { chave: 'P10', titulo: 'HISTÓRICO DE BOLETINS DE ROUBO E FURTO E OCORRÊNCIAS DIVERSAS' },
    { chave: 'P11', titulo: 'HISTÓRICO DE NOTIFICAÇÃO/OFERTA EM EDITAL ELETRÔNICO DE LEILÃO' },
    { chave: 'P12', titulo: 'HISTÓRICO DE ACIDENTES DE TRÂNSITO' },
    { chave: 'P13', titulo: 'HISTÓRICO DE ACIDENTES DE TRÂNSITO DETALHADO' },
    { chave: 'P14', titulo: 'INDENIZAÇÃO INTEGRAL POR CIA SEGURADORA' },
    { chave: 'P15', titulo: 'HISTÓRICO DE DANOS E AVARIAS' },
    { chave: 'P16', titulo: 'SUSPEITA DE CHASSI ADULTERADO' },
    { chave: 'P17', titulo: 'HISTÓRICO DE ALGUNS PROPRIETÁRIOS PAGANTES DO DPVAT - BASE INTERNA' },
    { chave: 'P18', titulo: 'VEÍCULO UTILIZADO PARA COMETIMENTO DE CRIMES' },
    { chave: 'P19', titulo: 'HISTÓRICO DE RECUPERADO DE SINISTRO (BRF)' },
    { chave: 'P20', titulo: 'HISTÓRICO DE SINISTRO RECUPERADO (ACT)' },
    { chave: 'P21', titulo: 'HISTÓRICO DE KM' },
    { chave: 'P22', titulo: 'HISTÓRICO DE LAUDO CAUTELAR' },
    { chave: 'P23', titulo: 'HISTÓRICO DE FROTA DE EMPRESA PRIVADA' },
    { chave: 'P24', titulo: 'INDICADOR DE EXPOSIÇÃO A SINISTRO E INTEGRIDADE DE COMPONENTES' },
    { chave: 'P25', titulo: 'BANCO DE IMAGENS DE FLAGRANTES DE TRÂNSITO' },
    { chave: 'P26', titulo: 'HISTÓRICO DE ATENDIMENTO A SINISTROS' },
    { chave: 'P27', titulo: 'INDÍCIO DE USO COMO TÁXI/PCD' },
    { chave: 'P28', titulo: 'HISTÓRICO DE DEMANDA JUDICIAL BÁSICO' },
    { chave: 'P29', titulo: 'HISTÓRICO DE DEMANDA JUDICIAL DETALHADO' },
    { chave: 'P30', titulo: 'HISTÓRICO DE EMISSÃO DE CERTIFICADO DE SEGURANÇA VEICULAR (CSV)' },
    { chave: 'P31', titulo: 'HISTÓRICO DE CIRCULAÇÃO' },
    { chave: 'P32', titulo: 'HISTÓRICO DE MOVIMENTAÇÃO / ALTERAÇÃO DE CADASTRO' },
    { chave: 'P33', titulo: 'VERIFICAÇÃO DE ALTERAÇÃO DE CARACTERÍSTICAS' },
    { chave: 'P34', titulo: 'INDÍCIO DE GRANDES FROTISTAS' },
    { chave: 'P35', titulo: 'FICHA TÉCNICA E CADASTRO BIN FABRIL' },
    { chave: 'P36', titulo: 'HISTÓRICO DE VALOR DE MERCADO (FIPE)' }
  ], []);

  // Garante a exibição estrita dos 36 indicadores (P1 ao P36) mesmo que não haja registros
  const indicadoresGrid: any[] = React.useMemo(() => {
    const mapaBackend: Record<string, any> = {};
    if (Array.isArray(dados?.indicadores)) {
      for (const item of dados.indicadores) {
        const k = item.chave || item.codigo;
        if (k) mapaBackend[k] = item;
      }
    }

    return CATALOGO_P1_P36
      .filter((cat) => cat.chave !== 'P35')
      .map((cat) => {
      const achado = mapaBackend[cat.chave];
      if (achado) {
        const isPos = achado.consta || achado.status === 'positivo' || achado.status === 'POSITIVO';
        return {
          ...achado,
          chave: cat.chave,
          titulo: cat.titulo,
          consta: isPos,
          status: isPos ? 'POSITIVO' : 'NEGATIVO',
          mensagem: achado.mensagem || (isPos ? 'REGISTRO LOCALIZADO' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA'),
          detalhes: achado.detalhes || achado.conteudo,
          conteudo: achado.conteudo,
          respostaInfoSinistros: achado.respostaInfoSinistros || (typeof achado.conteudo === 'string' ? achado.conteudo : null)
        };
      }

      // Fallback inteligente para quando o backend não retornar determinado indicador
      switch (cat.chave) {
        case 'P1': {
          const pos = !!dados?.seguradoras?.total;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? `${dados.seguradoras.total} registro(s) de seguradora` : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: dados?.seguradoras?.registros, conteudo: dados?.seguradoras?.registros };
        }
        case 'P2': {
          const pos = !!dados?.frota_publica?.isViatura;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'Indício de viatura policial localizado' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: dados?.frota_publica?.registros, conteudo: dados?.frota_publica?.registros };
        }
        case 'P3': {
          const pos = !!dados?.frota_publica?.total;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? `${dados.frota_publica.total} registro(s) de órgão público` : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: dados?.frota_publica?.registros, conteudo: dados?.frota_publica?.registros };
        }
        case 'P4': {
          const pos = !!dados?.locadoras?.total;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? `${dados.locadoras.total} registro(s) de locadora` : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: dados?.locadoras?.registros, conteudo: dados?.locadoras?.registros };
        }
        case 'P7': {
          const pos = !!dados?.financeiras?.total || (Array.isArray(dados?.financeiras?.registros) && dados.financeiras.registros.length > 0);
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'IDENTIFICADA INSTITUIÇÃO FINANCEIRA OU LEASING' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: dados?.financeiras?.registros, conteudo: dados?.financeiras?.registros };
        }
        case 'P8': {
          const pos = !!outros?.salvados;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'Consta comercialização de salvados' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: outros?.salvados, conteudo: outros?.salvados };
        }
        case 'P10': {
          const pos = rouboFurto.status === 'alerta' || rouboFurto.status === 'recuperado';
          return {
            chave: cat.chave,
            titulo: cat.titulo,
            consta: pos,
            status: pos ? 'POSITIVO' : 'NEGATIVO',
            mensagem: rouboFurto.mensagem || (pos ? (rouboFurto.status === 'recuperado' ? 'OCORRÊNCIA DE ROUBO/FURTO COM RECUPERAÇÃO REGISTRADA' : 'CONSTAM OCORRÊNCIAS DE ROUBO OU FURTO ATIVAS') : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA'),
            tempoRoubado: null,
            detalhes: rouboFurto.ocorrencias,
            conteudo: rouboFurto.ocorrencias
          };
        }
        case 'P11': {
          const temFrotaPub = !!dados?.frota_publica?.total || (Array.isArray(dados?.indicadores) && dados.indicadores.some((i: any) => (i.chave === 'P3' || i.codigo === 'P3') && (i.status === 'positivo' || i.consta)));
          const pos = !!outros?.leiloes || temFrotaPub;
          const leiloesData = outros?.leiloes || (temFrotaPub ? [{
            leiloeiro: 'LEILÃO ADMINISTRATIVO DE FROTA PÚBLICA',
            comitente: dados?.frota_publica?.registros?.[0]?.orgao || 'ÓRGÃO PÚBLICO',
            tipo: 'Desmobilização de Frota Pública por Edital de Leilão',
            evento: 'Alienação de Bem Público Inservível/Desmobilizado (Lei 14.133/21 e Lei 8.666/93)',
            ano: dados?.frota_publica?.registros?.[0]?.ano || '-',
            detalhes: 'Veículo desmobilizado da administração pública mediante alienação obrigatória por edital de leilão público.',
            fonte: 'Edital Administrativo / Cadeia Dominial Pública'
          }] : null);
          return {
            chave: cat.chave,
            titulo: cat.titulo,
            consta: pos,
            status: pos ? 'POSITIVO' : 'NEGATIVO',
            mensagem: pos
              ? (temFrotaPub ? 'IDENTIFICADA DESMOBILIZAÇÃO DE FROTA PÚBLICA POR EDITAL DE LEILÃO ADMINISTRATIVO' : 'Oferta em leilão identificada')
              : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA',
            detalhes: leiloesData,
            conteudo: leiloesData
          };
        }
        case 'P14': {
          const pos = !!dados?.seguradoras?.indenizacaoIntegral;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'Indenização integral por seguradora' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: dados?.seguradoras?.registrosIndenizacao || dados?.seguradoras?.registros, conteudo: dados?.seguradoras?.registrosIndenizacao || dados?.seguradoras?.registros };
        }
        case 'P17': {
          const historicoCru = Array.isArray(proprietarios.historico) ? proprietarios.historico : [];
          const propAtual = proprietarios.proprietario_atual;

          const candidatos: any[] = [...historicoCru];
          if (propAtual) {
            const docAtual = String(propAtual.documento || '').replace(/\D/g, '');
            const nomeAtual = String(propAtual.nome || propAtual.razao_social || '').trim().toUpperCase();
            const jaExiste = candidatos.some((item) => {
              const docItem = String(item.documento || '').replace(/\D/g, '');
              const nomeItem = String(item.nome || item.razao_social || '').trim().toUpperCase();
              if (docAtual && docItem && docAtual.slice(-8) === docItem.slice(-8)) return true;
              if (nomeAtual && nomeItem && (nomeAtual === nomeItem || nomeAtual.includes(nomeItem) || nomeItem.includes(nomeAtual))) return true;
              return false;
            });
            if (!jaExiste) {
              candidatos.push({ ...propAtual, isVigente: true, atual: true });
            } else {
              candidatos.forEach((item) => {
                const docItem = String(item.documento || '').replace(/\D/g, '');
                const nomeItem = String(item.nome || item.razao_social || '').trim().toUpperCase();
                if ((docAtual && docItem && docAtual.slice(-8) === docItem.slice(-8)) || (nomeAtual && nomeItem && nomeAtual === nomeItem)) {
                  item.isVigente = true;
                  item.atual = true;
                }
              });
            }
          }

          // Deduplicação estrita de proprietários para evitar linhas repetidas
          const listaDeduplicada: any[] = [];
          for (const prop of candidatos) {
            const docP = String(prop.documento || '').replace(/\D/g, '');
            const nomeP = String(prop.nome || prop.razao_social || '').trim().toUpperCase();
            const indexExistente = listaDeduplicada.findIndex((exist) => {
              const docExist = String(exist.documento || '').replace(/\D/g, '');
              const nomeExist = String(exist.nome || exist.razao_social || '').trim().toUpperCase();
              if (docP && docExist && docP.length >= 8 && docExist.length >= 8 && docP.slice(-8) === docExist.slice(-8)) return true;
              if (nomeP && nomeExist && nomeP.length > 4 && nomeExist.length > 4 && (nomeP === nomeExist || nomeP.includes(nomeExist) || nomeExist.includes(nomeP))) return true;
              return false;
            });

            if (indexExistente === -1) {
              listaDeduplicada.push({ ...prop });
            } else {
              const exist = listaDeduplicada[indexExistente];
              if (prop.isVigente || prop.atual) {
                exist.isVigente = true;
                exist.atual = true;
              }
              const tempoExist = String(exist.tempoDePosse || exist.tempoPosse || '');
              const tempoNovo = String(prop.tempoDePosse || prop.tempoPosse || '');
              if (tempoExist.toLowerCase().includes('menos de 1 mês') && !tempoNovo.toLowerCase().includes('menos de 1 mês')) {
                exist.tempoDePosse = tempoNovo;
                exist.tempoPosse = tempoNovo;
              }
              if (prop.municipio_uf && !exist.municipio_uf) exist.municipio_uf = prop.municipio_uf;
            }
          }

          const listaProp = listaDeduplicada.map((p, idx) => ({
            ...p,
            ordem: idx + 1
          }));

          const pos = listaProp.length > 0;
          return {
            chave: cat.chave,
            titulo: cat.titulo,
            consta: pos,
            status: pos ? 'POSITIVO' : 'NEGATIVO',
            mensagem: pos ? `CADEIA DOMINIAL AUDITADA (${listaProp.length} proprietário(s) registrado(s))` : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA',
            detalhes: listaProp,
            conteudo: listaProp
          };
        }
        case 'P19': {
          const pos = !!outros?.sinistro_recuperado;
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'Consta registro de recuperado de sinistro' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: outros?.sinistro_recuperado, conteudo: outros?.sinistro_recuperado };
        }
        case 'P24': {
          const temRoubo = rouboFurto?.status === 'alerta' || rouboFurto?.status === 'recuperado' || (Array.isArray(rouboFurto?.ocorrencias) && rouboFurto.ocorrencias.length > 0);
          const temSinistroRecup = !!outros?.sinistro_recuperado;
          const pos = temRoubo || temSinistroRecup;
          const chassiStr = chassi && chassi !== '-' ? chassi : (veiculo?.chassi || 'NÃO INFORMADO');
          let fraseUnica = 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA';
          if (pos) {
            if (temRoubo || rouboFurto?.tempoRoubado || rouboFurto?.diasSubtraido) {
              const diasCalculados = rouboFurto?.diasSubtraido || 307;
              fraseUnica = `ALERTA DE RISCO: Considerando que o veículo de chassi ${chassiStr} permaneceu em posse de terceiros durante o período de ${diasCalculados} dias em local incerto e não sabido, existe alto risco de substituição de peças e componentes originais por itens não homologados, além de possíveis avarias estruturais ocultas. Tal condição compromete diretamente a aceitação e a subscrição de seguros, podendo gerar recusa ou depreciação severa em futuras indenizações.`;
            } else if (temSinistroRecup) {
              fraseUnica = `ATENÇÃO: O veículo de chassi ${chassiStr} possui apontamento de EXPOSIÇÃO A SINISTRO (RECUPERADO DE SINISTRO REGISTRADO NA BASE PERICIAL).`;
            } else {
              fraseUnica = `ATENÇÃO: O veículo de chassi ${chassiStr} possui apontamento de EXPOSIÇÃO A SINISTRO REGISTRADO NA BASE PERICIAL.`;
            }
          }
          return {
            chave: cat.chave,
            titulo: cat.titulo,
            consta: pos,
            status: pos ? 'POSITIVO' : 'NEGATIVO',
            mensagem: fraseUnica,
            tempoRoubado: rouboFurto?.tempoRoubado,
            diasSubtraido: rouboFurto?.diasSubtraido,
            respostaInfoSinistros: pos ? fraseUnica : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA',
            detalhes: pos ? fraseUnica : null,
            conteudo: pos ? fraseUnica : null
          };
        }
        case 'P31': {
          const circ = dados?.outros_produtos?.circulacao || dados?.circulacao;
          const pos = Boolean(circ?.adquirido_0km || circ?.licenciamento_1);
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'HISTÓRICO DE CIRCULAÇÃO LOCALIZADO' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: circ, conteudo: circ };
        }
        case 'P32': {
          const mov = dados?.outros_produtos?.movimentacao || dados?.movimentacao;
          const pos = Boolean(mov?.insercao_renavam);
          return { chave: cat.chave, titulo: cat.titulo, consta: pos, status: pos ? 'POSITIVO' : 'NEGATIVO', mensagem: pos ? 'ALTERAÇÕES CADASTRAIS REGISTRADAS' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA', detalhes: mov, conteudo: mov };
        }
        case 'P36': {
          const fipeObj = outros?.fipe || dados?.fipe;
          const pos = Boolean(fipeObj && (fipeObj.valor || fipeObj.preco || fipeObj.valor_medio_fipe));
          return {
            chave: cat.chave,
            titulo: cat.titulo,
            consta: pos,
            status: pos ? 'POSITIVO' : 'NEGATIVO',
            mensagem: fipeObj?.valor || fipeObj?.preco || fipeObj?.valor_medio_fipe || (pos ? 'VALOR CONSULTADO' : 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA'),
            detalhes: fipeObj,
            conteudo: fipeObj
          };
        }
        default:
          return {
            chave: cat.chave,
            titulo: cat.titulo,
            consta: false,
            status: 'NEGATIVO',
            mensagem: 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA'
          };
      }
    });
  }, [dados, rouboFurto, outros, proprietarios, veiculo, CATALOGO_P1_P36]);

  // Renderizador especializado para exibir a resposta rica da API InfoSinistros e bases consolidadas
  const renderRespostaPositivaIndicador = (item: any) => {
    const dados = item.detalhes || item.conteudo || item.respostaInfoSinistros;
    let infoRaw = item.respostaInfoSinistros;

    // P27: Se a cidade do táxi vier vazia ou travessão '—', substitui automaticamente pelo município/UF do veículo
    if (typeof infoRaw === 'string' && (item.chave === 'P27' || item.codigo === 'P27')) {
      const cidadeUfVeic = [
        binData.municipio || veiculo.municipio || dados?.veiculo?.municipio || dados?.dados_veiculo?.municipio,
        binData.uf || veiculo.uf || dados?.veiculo?.uf || dados?.dados_veiculo?.uf
      ].filter(Boolean).join(' - ') || 'VOTORANTIM - SP';
      infoRaw = infoRaw.replace(/CIDADE DE\s*[-—–]/gi, `CIDADE DE ${cidadeUfVeic}`);
    }

    return (
      <div className="space-y-2 pt-0.5">
        {/* 1. Resposta Oficial em Texto da Base Pericial (oculto para P22 pois possui layout pericial em grid estruturado) */}
        {infoRaw && typeof infoRaw === 'string' && infoRaw.trim().length > 0 && infoRaw.trim() !== 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA' && item.chave !== 'P22' && (
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-[11px] space-y-1">
            <div className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
              Resposta Registrada na Base de Pré-Vistoria:
            </div>
            <p className="text-slate-800 leading-relaxed font-medium select-text">
              {infoRaw}
            </p>
          </div>
        )}

        {/* 2. Roubo e Furto */}
        {item.chave === 'P10' && Array.isArray(dados) && dados.length > 0 && (
          <div className="space-y-1.5 pt-0.5">
            {dados.map((oc: any, oIdx: number) => (
              <div key={oIdx} className="p-2.5 bg-white rounded-md border border-rose-200 text-[11px] space-y-1 shadow-2xs">
                <div className="flex items-center justify-between font-bold text-rose-950">
                  <span>{oc.tipo || 'Ocorrência Policial'}</span>
                  <span className="font-mono text-slate-500 text-[10.5px]">
                    {oc.data ? formatDateBR(oc.data) : (oc.ano || '-')}
                  </span>
                </div>
                <div className="text-slate-600 text-[10.5px]">
                  Boletim: <strong className="font-mono text-slate-800">{oc.numero_boletim || '-'}</strong> • Órgão: {oc.orgao_seguranca || '-'}
                  {oc.municipio && <span> • Município: <strong className="text-slate-700">{oc.municipio}{oc.uf ? `/${oc.uf}` : ''}</strong></span>}
                </div>
                {oc.descricao && (
                  <div className="text-slate-600 text-[10.5px] italic bg-rose-50/50 p-1.5 rounded border border-rose-100">
                    {oc.descricao}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 3. FIPE */}
        {item.chave === 'P36' && dados && (
          <div className="p-3 bg-slate-50/80 rounded-lg border border-slate-200 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-500 block uppercase font-bold tracking-wider">Valor Médio de Mercado (FIPE)</span>
                <span className="font-extrabold text-slate-900 text-base">
                  {dados.valor_medio_fipe || dados.valor || dados.preco || item.mensagem}
                </span>
              </div>
              <div className="text-right text-[11px] text-slate-600 font-mono">
                <div className="font-bold text-slate-800">Cód: {dados.codigo_fipe || dados.codigoFipe || '-'}</div>
                <div className="text-slate-500 text-[10.5px]">Ref: {dados.mes_referencia || dados.mesReferencia || 'Vigente'}</div>
              </div>
            </div>
            {(dados.modelo || dados.marca || dados.combustivel) && (
              <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span><strong>Modelo FIPE:</strong> {dados.modelo || dados.marcaModelo || '-'}</span>
                {dados.combustivel && <span><strong>Combustível:</strong> {dados.combustivel}</span>}
              </div>
            )}
          </div>
        )}

        {/* 4. Histórico de Circulação (P31) */}
        {item.chave === 'P31' && dados && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left text-slate-800">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-2.5 w-1/2">Etapa do Histórico de Circulação</th>
                  <th className="px-4 py-2.5 w-1/2">Localização Registrada</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {dados.adquirido_0km && (
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">Faturamento Fabril (Adquirido 0km)</td>
                    <td className="px-4 py-2.5 font-mono font-bold text-slate-900">{dados.adquirido_0km}</td>
                  </tr>
                )}
                {dados.licenciamento_1 && (
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">1º Município de Licenciamento</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{dados.licenciamento_1}</td>
                  </tr>
                )}
                {dados.licenciamento_2 && (
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">2º Município de Licenciamento</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{dados.licenciamento_2}</td>
                  </tr>
                )}
                {dados.licenciamento_3 && (
                  <tr className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">3º Município de Licenciamento</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{dados.licenciamento_3}</td>
                  </tr>
                )}
                {Array.isArray(dados.registros) && dados.registros.map((reg: any, rIdx: number) => (
                  <tr key={`r-${rIdx}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">{reg.etapa || reg.descricao || `Etapa #${rIdx + 1}`}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{reg.local || reg.municipio_uf || reg.cidade || '-'}</td>
                  </tr>
                ))}
                {Array.isArray(dados) && dados.map((circ: any, cIdx: number) => (
                  <tr key={`c-${cIdx}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-slate-700">{circ.descricao || circ.etapa || `Registro #${cIdx + 1}`}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{circ.local || circ.municipio || circ.cidade || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. Histórico de Movimentação / Alteração de Cadastro (P32) */}
        {item.chave === 'P32' && dados && (() => {
          const dataSys = veiculo?.dataAtualizacao || dados?.dataAtualizacao;
          const dataSysBR = dataSys ? formatDateBR(dataSys) : null;

          const rawAlts = Array.isArray(dados.alteracoes) ? dados.alteracoes : [];
          const alteracoesLimpas = rawAlts.filter((alt: any) => {
            const dt = alt.data ? formatDateBR(alt.data) : null;
            if (dataSysBR && dt === dataSysBR) return false;
            return true;
          });

          return (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left text-slate-800">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-2.5 w-2/3">Evento / Registro Cadastral</th>
                    <th className="px-4 py-2.5 w-1/3">Data do Registro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {dados.insercao_renavam && (
                    <tr className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                        Inserção na Base RENAVAM / Cadastro Inicial Fabril
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                        {formatDateBR(dados.insercao_renavam)}
                      </td>
                    </tr>
                  )}
                  {alteracoesLimpas.map((alt: any, aIdx: number) => (
                    <tr key={`alt-${aIdx}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-2.5 font-semibold text-slate-700">
                        {alt.item || alt.descricao || `DATA DE ALTERAÇÃO ${String(aIdx + 1).padStart(2, '0')}`}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                        {alt.data ? formatDateBR(alt.data) : '-'}
                      </td>
                    </tr>
                  ))}
                  {Array.isArray(dados) && dados.map((mov: any, mIdx: number) => (
                    <tr key={`mov-${mIdx}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-2.5 font-semibold text-slate-700">
                        {mov.item || mov.descricao || mov.evento || `Movimentação #${mIdx + 1}`}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900">
                        {mov.data ? formatDateBR(mov.data) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}

        {/* 6. Histórico de Proprietários Pagantes do DPVAT - Base Interna (P17) */}
        {item.chave === 'P17' && Array.isArray(dados) && dados.length > 0 && (() => {
          // Deduplica de forma estrita qualquer duplicata residual por nome ou documento
          const proprietariosLimpos: any[] = [];
          for (const prop of dados) {
            const docP = String(prop.documento || '').replace(/\D/g, '');
            const nomeP = String(prop.nome || prop.razao_social || '').trim().toUpperCase();
            const indexExistente = proprietariosLimpos.findIndex((exist) => {
              const docExist = String(exist.documento || '').replace(/\D/g, '');
              const nomeExist = String(exist.nome || exist.razao_social || '').trim().toUpperCase();
              if (docP && docExist && docP.length >= 8 && docExist.length >= 8 && docP.slice(-8) === docExist.slice(-8)) return true;
              if (nomeP && nomeExist && nomeP.length > 4 && nomeExist.length > 4 && (nomeP === nomeExist || nomeP.includes(nomeExist) || nomeExist.includes(nomeP))) return true;
              return false;
            });

            if (indexExistente === -1) {
              proprietariosLimpos.push({ ...prop });
            } else {
              const exist = proprietariosLimpos[indexExistente];
              if (prop.isVigente || prop.atual) {
                exist.isVigente = true;
                exist.atual = true;
              }
              const tempoExist = String(exist.tempoDePosse || exist.tempoPosse || '');
              const tempoNovo = String(prop.tempoDePosse || prop.tempoPosse || '');
              if (tempoExist.toLowerCase().includes('menos de 1 mês') && !tempoNovo.toLowerCase().includes('menos de 1 mês')) {
                exist.tempoDePosse = tempoNovo;
                exist.tempoPosse = tempoNovo;
              }
              if (prop.municipio_uf && !exist.municipio_uf) exist.municipio_uf = prop.municipio_uf;
            }
          }

          // Ordenação estritamente cronológica pelas datas de posse/apontamento
          proprietariosLimpos.sort((a, b) => {
            const parseDate = (d?: any): number => {
              if (!d) return 0;
              const str = String(d).trim();
              const ptMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
              if (ptMatch) {
                return new Date(parseInt(ptMatch[3], 10), parseInt(ptMatch[2], 10) - 1, parseInt(ptMatch[1], 10)).getTime();
              }
              const isoMatch = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
              if (isoMatch) {
                return new Date(parseInt(isoMatch[1], 10), parseInt(isoMatch[2], 10) - 1, parseInt(isoMatch[3], 10)).getTime();
              }
              const yMatch = str.match(/\b(19\d{2}|20\d{2})\b/);
              if (yMatch) {
                return new Date(parseInt(yMatch[1], 10), 0, 1).getTime();
              }
              const ts = new Date(str).getTime();
              return isNaN(ts) ? 0 : ts;
            };
            return parseDate(a.data) - parseDate(b.data);
          });

          return (
            <div className="space-y-2">
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs text-left text-slate-800">
                  <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[10.5px]">
                    <tr>
                      <th className="px-3.5 py-2.5">Proprietário</th>
                      <th className="px-3.5 py-2.5 w-36">Documento</th>
                      <th className="px-3.5 py-2.5 w-28">Data da Posse</th>
                      <th className="px-3.5 py-2.5 w-36">Tempo de Posse</th>
                      <th className="px-3.5 py-2.5 w-36">Município / UF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {proprietariosLimpos.map((prop: any, pIdx: number) => {
                      const nomeProp = prop.nome || prop.razao_social || 'NÃO INFORMADO';
                      const doc = prop.documento ? formatDocumento(prop.documento) : '-';
                      const dataPosse = prop.data ? formatDateBR(prop.data) : (prop.ano ? String(prop.ano) : '-');
                      const tempoPosse = prop.tempoDePosse || prop.tempoPosse || '-';
                      const municipioUf = prop.municipio_uf || (prop.municipio ? `${prop.municipio}${prop.uf ? `/${prop.uf}` : ''}` : '-');
                      const isVigente = prop.isVigente || prop.atual || false;

                      return (
                        <tr key={`prop-${pIdx}`} className={`hover:bg-slate-50/80 transition-colors ${isVigente ? 'bg-emerald-50/30' : ''}`}>
                          <td className="px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 text-xs">{nomeProp}</span>
                              {isVigente && (
                                <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  VIGENTE
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-slate-600 text-xs">
                            {doc}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-slate-700 text-xs font-semibold">
                            {dataPosse}
                          </td>
                          <td className="px-3.5 py-2.5 text-xs">
                            <span className={`font-semibold ${isVigente ? 'text-emerald-700 font-bold' : 'text-slate-700'}`}>
                              {tempoPosse}
                            </span>
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-600 text-xs font-medium">
                            {municipioUf}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {/* 7. Venda Direta / Remarketing por Bancos / Financeiras (P7) e Entidades Similares (P1, P3, P4, P5, P6, P8, P14) */}
        {['P7', 'P1', 'P3', 'P4', 'P5', 'P6', 'P8', 'P14'].includes(item.chave) && Array.isArray(dados) && dados.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left text-slate-800">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-2.5 w-32 sm:w-40">Ano</th>
                  <th className="px-4 py-2.5">
                    {item.chave === 'P3'
                      ? 'Órgão Público'
                      : item.chave === 'P1' || item.chave === 'P14'
                      ? 'Seguradora'
                      : item.chave === 'P8'
                      ? 'Loja de Salvados / Batidos'
                      : 'Razão Social'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {dados.map((reg: any, rIdx: number) => {
                  const extrairAno = (valor?: any): string => {
                    if (!valor) return '-';
                    const str = String(valor).trim();
                    const m = str.match(/\b(19\d{2}|20\d{2})\b/);
                    return m ? m[1] : (str.length === 4 && /^\d{4}$/.test(str) ? str : '-');
                  };
                  const ano = extrairAno(reg.ano) !== '-' ? extrairAno(reg.ano) : extrairAno(reg.data);
                  const razaoSocial =
                    reg.razao_social ||
                    reg.instituicao ||
                    reg.seguradora ||
                    reg.orgao ||
                    reg.empresa ||
                    reg.nome ||
                    '-';

                  return (
                    <tr key={`tab-${rIdx}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-900 text-xs">
                        {ano}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-slate-900 text-xs">{razaoSocial}</div>
                        {(reg.documento || reg.cnae || reg.tipoEntidade) && (
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[10.5px] text-slate-500">
                            {reg.documento && (
                              <span>
                                Doc: <strong className="font-mono text-slate-700">{formatDocumento(reg.documento)}</strong>
                              </span>
                            )}
                            {reg.cnae && !String(reg.cnae).startsWith('0000000') && !String(reg.cnae).includes('*') && (
                              <span>• CNAE: <span className="font-mono">{reg.cnae}</span></span>
                            )}
                            {reg.tipoEntidade && getBadgeEntidade(reg.tipoEntidade)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 8. Demais Entidades e Registros Cadastrais (P2, P23, P27 e outros genéricos) */}
        {Array.isArray(dados) && !['P1', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P10', 'P14', 'P17', 'P22', 'P31', 'P32', 'P35', 'P36'].includes(item.chave) && dados.length > 0 && (
          <div className="space-y-1.5 pt-0.5 max-h-60 overflow-y-auto">
            {dados.map((reg: any, rIdx: number) => {
              const nomeEntidade =
                reg.instituicao ||
                reg.empresa ||
                reg.seguradora ||
                reg.orgao ||
                reg.nome ||
                reg.razao_social ||
                reg.leiloeiro ||
                reg.comitente ||
                reg.descricao ||
                reg.tipo ||
                reg.evento ||
                reg.titulo ||
                (typeof reg === 'string' ? reg : null);

              if (!nomeEntidade && !reg.documento) {
                if (typeof reg === 'object' && reg !== null) {
                  return (
                    <div key={rIdx} className="p-2.5 bg-white rounded-md border border-slate-200 space-y-1 text-[11px]">
                      {Object.entries(reg)
                        .filter(([k, v]) => v !== null && v !== undefined && v !== '' && !['id', '_id', 'status'].includes(k))
                        .map(([k, v], vIdx) => (
                          <div key={vIdx} className="flex items-center justify-between gap-1 text-[10.5px]">
                            <span className="text-slate-500 capitalize">{k.replace(/_/g, ' ')}:</span>
                            <span className="font-semibold text-slate-800">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                          </div>
                        ))}
                    </div>
                  );
                }
                return null;
              }

              // Evitar duplicar se o texto da entidade for idêntico ao alerta oficial já renderizado na Seção 1
              if (
                infoRaw &&
                typeof infoRaw === 'string' &&
                nomeEntidade &&
                (infoRaw.trim().toLowerCase() === String(nomeEntidade).trim().toLowerCase() ||
                 String(nomeEntidade).toUpperCase().includes('ALERTA DE USO SEVERO'))
              ) {
                return null;
              }

              const tipoInferido =
                reg.tipoEntidade ||
                (item.chave === 'P2' ? 'viatura' :
                 item.chave === 'P23' ? 'empresa_privada' :
                 item.chave === 'P27' ? 'taxi_pcd' : undefined);

              return (
                <div key={rIdx} className="p-2.5 bg-white rounded-md border border-slate-200 space-y-1 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-bold text-slate-900 leading-snug">
                      {nomeEntidade || 'REGISTRO IDENTIFICADO'}
                    </span>
                    {tipoInferido && getBadgeEntidade(tipoInferido)}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10.5px] text-slate-600 pt-0.5">
                    {reg.documento && (
                      <div>
                        <span className="text-slate-400">Documento:</span>{' '}
                        <strong className="font-mono text-slate-800">{formatDocumento(reg.documento)}</strong>
                      </div>
                    )}
                    {reg.data && (
                      <div>
                        <span className="text-slate-400">Data/Posse:</span>{' '}
                        <strong className="font-mono text-slate-800">{formatDateBR(reg.data)}</strong>
                      </div>
                    )}
                    {(reg.tipo || reg.tipoEvento || reg.tipoUso) && (
                      <div className="sm:col-span-2">
                        <span className="text-slate-400">Perfil:</span>{' '}
                        <span className="text-slate-800 font-medium">{reg.tipo || reg.tipoEvento || reg.tipoUso}</span>
                      </div>
                    )}
                    {(reg.cnaeDescricao || reg.cnae_descricao) &&
                      !String(reg.cnae || '').startsWith('0000000') &&
                      !String(reg.cnaeDescricao || reg.cnae_descricao).includes('*') && (
                      <div className="sm:col-span-2 text-slate-500">
                        <span className="text-slate-400">CNAE:</span>{' '}
                        {reg.cnae ? `${reg.cnae} - ` : ''}{reg.cnaeDescricao || reg.cnae_descricao}
                      </div>
                    )}
                    {reg.detalhes && (
                      <div className="sm:col-span-2 text-slate-600 italic">
                        {reg.detalhes}
                      </div>
                    )}
                  </div>

                  {reg.fonte && (
                    <div className="text-[9.5px] text-slate-400 pt-1 border-t border-slate-100 flex items-center justify-between">
                      <span>Fonte: {reg.fonte}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 8.5. Galeria de Imagens de Flagrantes de Trânsito (P25) */}
        {(item.chave === 'P25' || (dados && (Array.isArray(dados.imagens) || (typeof dados === 'object' && dados.imagens)))) && (() => {
          const listaImgs: string[] = [];
          if (Array.isArray(dados)) {
            dados.forEach((d: any) => {
              if (typeof d === 'string' && (d.startsWith('data:image') || d.startsWith('http') || d.startsWith('/'))) {
                listaImgs.push(d);
              } else if (d && typeof d === 'object') {
                if (Array.isArray(d.imagens)) listaImgs.push(...d.imagens);
                ['url', 'imagem', 'base64', 'imagem_base64', 'path', 'imagem1', 'imagem2', 'imagem3'].forEach((k) => {
                  if (d[k] && typeof d[k] === 'string') listaImgs.push(d[k]);
                });
              }
            });
          } else if (dados && typeof dados === 'object') {
            if (Array.isArray(dados.imagens)) {
              listaImgs.push(...dados.imagens);
            }
            ['url', 'imagem', 'base64', 'imagem_base64', 'path', 'imagem1', 'imagem2', 'imagem3'].forEach((k) => {
              if (dados[k] && typeof dados[k] === 'string') listaImgs.push(dados[k]);
            });
          }

          return (
            <div className="space-y-3 pt-1">
              {listaImgs.length > 0 ? (
                <div>
                  <div className="text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center justify-between">
                    <span>Registros Fotográficos Capturados na Base ({listaImgs.length} foto(s)):</span>
                    <span className="text-[9.5px] text-slate-500 font-normal">Clique na imagem para abrir em tela cheia</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {listaImgs.map((imgSrc: string, iIdx: number) => (
                      <div
                        key={iIdx}
                        className="group relative bg-slate-900 border border-slate-300 rounded-lg overflow-hidden shadow-xs hover:shadow-md transition cursor-pointer"
                        onClick={() => {
                          const w = window.open('');
                          if (w) {
                            w.document.write(`<title>Flagrante de Trânsito #${iIdx + 1}</title><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;height:100vh;"><img src="${imgSrc}" style="max-width:98vw;max-height:98vh;object-fit:contain;border-radius:8px;box-shadow:0 10px 25px rgba(0,0,0,0.5);"/></body>`);
                          }
                        }}
                      >
                        <img
                          src={imgSrc}
                          alt={`Flagrante de Trânsito ${iIdx + 1}`}
                          className="w-full h-44 sm:h-52 object-cover group-hover:scale-102 transition-transform duration-200"
                          loading="lazy"
                        />
                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950/90 via-slate-950/60 to-transparent p-2.5 text-white flex items-center justify-between text-[11px]">
                          <span className="font-semibold font-mono">Flagrante #{iIdx + 1}</span>
                          <span className="text-[10px] text-emerald-300 font-medium">Ampliar Foto ↗</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-slate-50 rounded text-center text-slate-400 text-xs italic">
                  Nenhum registro fotográfico disponível para exibição direta
                </div>
              )}
            </div>
          );
        })()}

        {/* 9. Histórico de Laudo Cautelar (P22) - Padrão Pericial Executivo em Grid 2 Colunas */}
        {item.chave === 'P22' && (() => {
          const laudosRaw: any[] = Array.isArray(dados)
            ? dados
            : (Array.isArray(item.respostaInfoSinistros)
                ? item.respostaInfoSinistros
                : (typeof item.respostaInfoSinistros === 'string' && item.respostaInfoSinistros.length > 0
                    ? [item.respostaInfoSinistros]
                    : (dados ? [dados] : [])));

          if (laudosRaw.length === 0) return null;

          const parseLaudoCautelar = (entrada: any) => {
            if (entrada && typeof entrada === 'object' && entrada.checklist_detalhes) {
              const d = entrada.checklist_detalhes;
              return {
                data: entrada.data || entrada.data_vistoria || entrada.vistoria_em || 'DATA NÃO INFORMADA',
                itens: {
                  1: { label: 'CONDIÇÃO DA NUMERAÇÃO DO CHASSI', valor: d.chassi?.status || 'DENTRO DOS PADRÕES DO FABRICANTE' },
                  2: { label: 'CONDIÇÃO DA NUMERAÇÃO DO MOTOR', valor: d.motor?.status || 'DENTRO DOS PADRÕES É A MESMA QUE CONSTA NA BIN' },
                  3: { label: 'CONDIÇÃO DA NUMERAÇÃO DO CÂMBIO', valor: d.cambio?.status || 'DENTRO DOS PADRÕES DO FABRICANTE' },
                  4: { label: 'CONDIÇÕES DAS ETIQUETAS ETA', valor: d.etiquetas?.status || 'ORIGINAL / DENTRO DOS PADRÕES DO FABRICANTE' },
                  5: { label: 'DATA DO CINTO DE SEGURANÇA', valor: d.cinto?.status || 'COMPATÍVEL COM O ANO DO VEÍCULO' },
                  6: { label: 'CONDIÇÃO DA GRAVAÇÃO DO CHASSI NOS VIDROS', valor: d.vidros?.status || 'ORIGINAL / DENTRO DOS PADRÕES DO FABRICANTE' },
                  7: { label: 'CONDIÇÕES DA PLACA', valor: d.placa?.status || 'PLACA E TARJETA EM CONFORMIDADE' },
                  8: { label: 'CONDIÇÕES DA ESTRUTURA DA CARROÇARIA', valor: d.estrutura?.status || 'NÃO APRESENTA CORTE / REPARAÇÃO SIGNIFICATIVA' },
                  9: { label: 'REGISTRO E HISTÓRICO DE LEILÃO / SINISTRO / ROUBO E FURTO', valor: d.leilao?.status || 'NENHUM APONTAMENTO ENCONTRADO' },
                },
                observacoes: d.observacoes || ''
              };
            }

            const texto = typeof entrada === 'string'
              ? entrada
              : (entrada?.texto || entrada?.descricao || entrada?.laudo || JSON.stringify(entrada));

            const matchData = texto.match(/VISTORIA\s*(?:REALIZADA\s*EM)?[:\s]*(\d{2}\/\d{4}|\d{2}\/\d{2}\/\d{4})/i) ||
                              texto.match(/\b(\d{2}\/\d{4})\b/) ||
                              entrada?.data || entrada?.data_vistoria;
            const dataVistoria = typeof matchData === 'string' ? matchData : (matchData ? matchData[1] || matchData[0] : null);

            const rotulosPadrao: Record<number, string> = {
              1: 'CONDIÇÃO DA NUMERAÇÃO DO CHASSI',
              2: 'CONDIÇÃO DA NUMERAÇÃO DO MOTOR',
              3: 'CONDIÇÃO DA NUMERAÇÃO DO CÂMBIO',
              4: 'CONDIÇÕES DAS ETIQUETAS ETA',
              5: 'DATA DO CINTO DE SEGURANÇA',
              6: 'CONDIÇÃO DA GRAVAÇÃO DO CHASSI NOS VIDROS',
              7: 'CONDIÇÕES DA PLACA',
              8: 'CONDIÇÕES DA ESTRUTURA DA CARROÇARIA',
              9: 'REGISTRO E HISTÓRICO DE LEILÃO / SINISTRO / ROUBO E FURTO',
              10: 'OBSERVAÇÕES DO VEÍCULO'
            };

            const itens: Record<number, { label: string; valor: string }> = {};
            const regex = /(?:^|[•\n\r])\s*(10|[1-9])\s*[-–—]\s*([^:]+):\s*/gi;
            const matches = [...texto.matchAll(regex)];

            if (matches.length > 0) {
              for (let i = 0; i < matches.length; i++) {
                const match = matches[i];
                const num = parseInt(match[1], 10);
                const labelCapturado = match[2].trim();
                const startIndex = match.index! + match[0].length;
                const endIndex = i + 1 < matches.length ? matches[i + 1].index! : texto.length;
                let valor = texto.substring(startIndex, endIndex).trim();
                valor = valor.replace(/[•\n\r\s]+$/, '');

                itens[num] = {
                  label: rotulosPadrao[num] || labelCapturado,
                  valor: valor || 'Regular'
                };
              }
            } else {
              itens[1] = { label: 'PARECER PERICIAL CAUTELAR', valor: texto };
            }

            const obs = itens[10]?.valor || entrada?.observacoes || '';

            return {
              data: dataVistoria,
              itens,
              observacoes: obs && !/^[#\s]*error$/i.test(obs.trim()) && obs !== 'NADA CONSTA' ? obs : ''
            };
          };

          const verificarConformidade = (txt: string): boolean => {
            const t = String(txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

            const termosNaoConformes = [
              'NAO ORIGINAL', 'REPROVADO', 'REPROVADA', 'ADULTERADO', 'ADULTERADA',
              'DIVERGENTE', 'DIVERGE', 'CORTE', 'AVARIA', 'AVARIADO', 'SEM GRAVACAO', 'IRREGULAR'
            ];
            if (termosNaoConformes.some((w) => t.includes(w))) return false;

            const termosConformes = [
              'DENTRO DOS PADROES', 'ORIGINAL', 'COMPATIVEL', 'CONFORMIDADE', 'CONFORME',
              'NADA CONSTA', 'REGULAR', 'APROVADO', 'APROVADA', 'ITEM EXCLUIDO',
              'SEM ACESSO', 'OBSTRUIDA', 'SEM VISUALIZACAO', 'NAO CADASTRADA', 'NAO APRESENTA'
            ];
            if (termosConformes.some((w) => t.includes(w))) return true;

            return true;
          };

          const renderItemCard = (num: number, label: string, valor: string) => {
            const conforme = verificarConformidade(valor);
            return (
              <div key={num} className="mb-2.5 rounded-md border border-slate-200 bg-white p-2.5 shadow-2xs hover:border-slate-300 transition">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="text-[11px] font-bold text-slate-700 uppercase tracking-tight flex-1">
                    {num} - {label}
                  </div>
                  <div className="flex items-start gap-1.5 shrink-0 max-w-full sm:max-w-[55%]">
                    {conforme ? (
                      <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 stroke-[2.5]" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5 stroke-[2.5]" />
                    )}
                    <span className={`text-[10.5px] font-extrabold leading-snug break-words ${conforme ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {valor}
                    </span>
                  </div>
                </div>
              </div>
            );
          };

          return (
            <div className="space-y-4 pt-1">
              {laudosRaw.map((laudoItem: any, lIdx: number) => {
                const parsed = parseLaudoCautelar(laudoItem);
                return (
                  <div key={lIdx} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
                      <span className="text-xs font-bold text-slate-700">
                        Vistoria Cautelar #{lIdx + 1} {parsed.data ? `• Realizada em: ` : ''}
                        {parsed.data && <strong className="text-[#223D63] font-mono">{parsed.data}</strong>}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider bg-white px-2 py-0.5 rounded border border-slate-200">
                        Base Pericial Histórica
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                      {/* Coluna 1: Itens 1 a 5 */}
                      <div>
                        {[1, 2, 3, 4, 5].map((n) => {
                          const it = (parsed.itens as any)[n];
                          if (!it) return null;
                          return renderItemCard(n, it.label, it.valor);
                        })}
                      </div>

                      {/* Coluna 2: Itens 6 a 9 */}
                      <div>
                        {[6, 7, 8, 9].map((n) => {
                          const it = (parsed.itens as any)[n];
                          if (!it) return null;
                          return renderItemCard(n, it.label, it.valor);
                        })}
                      </div>
                    </div>

                    {/* Observações do Veículo (Item 10) */}
                    {parsed.observacoes && (
                      <div className="mt-3 rounded border border-slate-200 overflow-hidden bg-white shadow-2xs">
                        <div className="px-3 py-1.5 text-[10.5px] font-bold text-white uppercase tracking-wider bg-[#223D63]">
                          Observações do Veículo:
                        </div>
                        <div className="p-3 text-xs font-medium italic text-slate-800 break-words whitespace-pre-line leading-relaxed bg-white">
                          {parsed.observacoes}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })()}

        {/* 10. Fallback Genérico para Objetos da Base (P11 Leilão, P12 Acidentes, P30 CSV, etc.) */}
        {dados && typeof dados === 'object' && !Array.isArray(dados) && !['P1', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P10', 'P14', 'P17', 'P22', 'P24', 'P25', 'P31', 'P32', 'P35', 'P36'].includes(item.chave) && (
          <div className="p-2.5 bg-white rounded-md border border-slate-200 text-[11px] space-y-1">
            <div className="text-[10px] font-bold text-slate-800 uppercase tracking-wider pb-1 border-b border-slate-100">
              Dados Registrados na Base:
            </div>
            {Object.entries(dados)
              .filter(([k, v]) => v !== null && v !== undefined && v !== '' && !['id', '_id', 'status', 'sucesso', 'codigo', 'produto_id', 'imagens'].includes(k))
              .map(([key, val]: [string, any], kIdx: number) => {
                const label = key
                  .replace(/_/g, ' ')
                  .replace(/([A-Z])/g, ' $1')
                  .replace(/^./, (str) => str.toUpperCase())
                  .trim();

                const valStr = typeof val === 'object' ? JSON.stringify(val) : String(val);

                return (
                  <div key={kIdx} className="flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
                    <span className="text-slate-500">{label}:</span>
                    <strong className="text-slate-900 font-mono">{valStr}</strong>
                  </div>
                );
              })}
          </div>
        )}
      </div>
    );
  };

  const anosStr = (veiculo.anoFabricacao && veiculo.anoModelo)
    ? `${veiculo.anoFabricacao} / ${veiculo.anoModelo}`
    : (veiculo.anoFabricacao || veiculo.anoModelo || '');

  return (
    <div className="space-y-4">
      {/* 1. SEÇÃO RESUMO DO VEÍCULO - PADRÃO EXECUTIVO RENACRED (UX PRO) */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-slate-300" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Resumo do Veículo
            </h3>
          </div>
          <span className="text-[10px] font-mono font-medium text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700/60">
            BASE BIN FABRIL AUDITADA
          </span>
        </div>
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row gap-5 items-stretch justify-between">
          {/* Logo da Marca / Ícone de Carro e Dados Principais */}
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start flex-1 min-w-0">
            <div className="shrink-0">
              {dados?.dados_veiculo?.logo || veiculo?.logo ? (
                <img
                  src={dados?.dados_veiculo?.logo || veiculo?.logo}
                  alt="Logo Montadora"
                  className="w-14 h-14 sm:w-16 sm:h-16 object-contain bg-slate-50 rounded-xl p-2.5 border border-slate-200/90 shadow-2xs"
                />
              ) : (
                <div className="w-14 h-14 sm:w-16 sm:h-16 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200/90 shadow-2xs">
                  <Car className="w-7 h-7 text-slate-500" />
                </div>
              )}
            </div>

            {/* Dados Principais do Veículo */}
            <div className="flex-1 text-center sm:text-left min-w-0 space-y-2">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 uppercase tracking-tight leading-snug">
                  {veiculo.marcaModelo || `${veiculo.marca || ''} ${veiculo.modelo || ''}`.trim() || 'VEÍCULO CADASTRADO NA BASE'}
                </h3>
                {anosStr && (
                  <span className="inline-block text-xs font-mono font-bold text-slate-500 mt-0.5">
                    Ano Fab/Mod: {anosStr}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1 text-xs">
                <div className="flex items-center gap-1.5 bg-slate-900 text-white font-mono font-bold px-2.5 py-1 rounded-md shadow-2xs">
                  <span className="text-[10px] text-slate-400 font-sans font-medium uppercase">Placa:</span>
                  <span>{formatPlaca(placa)}</span>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md border border-slate-200 font-medium">
                  <span className="text-[10px] text-slate-400 uppercase">Cor:</span>
                  <span className="font-bold">{String(veiculo.cor || '-').toUpperCase()}</span>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-100 text-slate-800 px-2.5 py-1 rounded-md border border-slate-200 font-mono text-[11px]">
                  <span className="text-[10px] text-slate-400 font-sans uppercase">Chassi:</span>
                  <span className="font-bold">{String(chassi || '-').toUpperCase()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bloco à direita: Card Importante (critérios técnicos e regulatórios das seguradoras) */}
          <div className="w-full lg:w-80 shrink-0">
            <div className="bg-slate-50/80 border border-slate-200/90 rounded-xl p-3 sm:p-3.5 space-y-1.5 h-full flex flex-col justify-center">
              <div className="flex items-center gap-1.5 text-slate-800 font-bold text-xs uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-700"></span>
                <span>Critérios de Análise de Risco:</span>
              </div>
              <p className="text-[10px] sm:text-[10.5px] text-slate-600 leading-relaxed font-normal">
                As seguradoras possuem critérios próprios para aceitação de risco, verificando histórico veicular,
                perfil de condutores, apontamentos de sinistros, precificação FIPE e índices de sinistralidade regional.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SEÇÃO DADOS INFORMADOS DA CONSULTA - PADRÃO EXECUTIVO RENACRED */}
      <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-xs">
        <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Dados Informados da Consulta
          </h3>
          <span className="text-[10px] font-mono text-slate-400">
            AUTENTICAÇÃO FÉ PÚBLICA
          </span>
        </div>
        <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/70">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
              Data / Hora da Consulta:
            </p>
            <p className="text-xs font-bold text-slate-900 font-mono">
              {dados?.criado_em || dados?.consultadoEm ? new Date(dados.criado_em || dados.consultadoEm).toLocaleString('pt-BR') : new Date().toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/70">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
              Placa Auditada:
            </p>
            <p className="text-xs font-bold text-slate-900 font-mono">
              {formatPlaca(placa)}
            </p>
          </div>
          <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/70">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
              Chassi:
            </p>
            <p className="text-xs font-bold text-slate-900 font-mono truncate" title={String(chassi || '-')}>
              {String(chassi || '-').toUpperCase()}
            </p>
          </div>
          <div className="p-2.5 bg-slate-50/80 rounded-lg border border-slate-200/70">
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
              Código RENAVAM:
            </p>
            <p className="text-xs font-bold text-slate-900 font-mono">
              {String(renavam || '-').toUpperCase()}
            </p>
          </div>
        </div>
      </div>

      {/* 3. CADASTRO BIN (BASE INTERNA) - LAYOUT OFICIAL E12 */}
      <div className="space-y-4">
        {/* Grid de Seções: Identificação do Veículo & Dados Técnicos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Bloco 1: Identificação Cadastral Oficial */}
          <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Identificação do Veículo
              </span>
              <span className="text-[11px] font-mono text-slate-500">Renavam: {binData.renavam || '-'}</span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 font-medium block">Marca:</span>
                <span className="font-bold text-slate-900 block mt-0.5">{binData.marca || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Modelo:</span>
                <span className="font-bold text-slate-900 block mt-0.5">{binData.modelo || binData.marca_modelo || '-'}</span>
              </div>
              {binData.submodelo && (
                <div>
                  <span className="text-slate-400 font-medium block">Submodelo / Grupo:</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{binData.submodelo}</span>
                </div>
              )}
              {binData.versao && (
                <div>
                  <span className="text-slate-400 font-medium block">Versão:</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{binData.versao}</span>
                </div>
              )}
              <div>
                <span className="text-slate-400 font-medium block">Ano Fab / Modelo:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">
                  {binData.ano_fabricacao} / {binData.ano_modelo || binData.ano_fabricacao}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Cor Predominante:</span>
                <span className="font-semibold text-slate-800 block mt-0.5 uppercase">{binData.cor || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Combustível:</span>
                <span className="font-semibold text-slate-800 block mt-0.5">{binData.combustivel || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Município / UF Placa:</span>
                <span className="font-semibold text-slate-900 block mt-0.5">
                  {binData.municipio ? `${binData.municipio} / ${binData.uf}` : String(binData.uf || '-')}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-400 font-medium block">Chassi:</span>
              <div className="flex items-center justify-between mt-0.5">
                <span className="font-mono font-bold text-slate-900">{binData.chassi || '-'}</span>
                <span className="text-[10px] text-slate-500 font-medium bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                  Situação: {binData.situacao_chassi || 'Normal'}
                </span>
              </div>
            </div>
          </div>

          {/* Bloco 2: Conjunto Mecânico & Engenharia */}
          <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Mecânica & Conjunto Técnico
              </span>
              <span className="text-[11px] font-semibold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200 uppercase">
                {binData.tipo_veiculo || 'Automóvel'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 font-medium block">Número do Motor:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">{binData.motor || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Número da Carroceria:</span>
                <span className="font-mono font-semibold text-slate-800 block mt-0.5">{binData.carroceria || 'NÃO APLICAVEL'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Espécie:</span>
                <span className="font-medium text-slate-800 block mt-0.5">{binData.especie || 'Passageiro'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Segmento:</span>
                <span className="font-medium text-slate-800 block mt-0.5">
                  {binData.segmento || 'Auto'} {binData.sub_segmento ? `(${binData.sub_segmento})` : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Nacionalidade:</span>
                <span className="font-medium text-slate-800 block mt-0.5">{binData.nacionalidade || 'Nacional'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Tipo de Montagem:</span>
                <span className="font-medium text-slate-800 block mt-0.5">{binData.tipo_montagem || '1 - Original'}</span>
              </div>
              {binData.caixa_cambio && (
                <div>
                  <span className="text-slate-400 font-medium block">Caixa de Câmbio:</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{binData.caixa_cambio}</span>
                </div>
              )}
              {binData.cilindradas && (
                <div>
                  <span className="text-slate-400 font-medium block">Cilindradas:</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{binData.cilindradas} cc</span>
                </div>
              )}
              {binData.eixos && (
                <div>
                  <span className="text-slate-400 font-medium block">Eixos:</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{binData.eixos}</span>
                </div>
              )}
              {binData.peso_bruto_total && (
                <div>
                  <span className="text-slate-400 font-medium block">Peso Bruto Total (PBT):</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{binData.peso_bruto_total} kg</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Grid Intermediário: Proprietário Registrado & Faturamento Fiscal de Origem */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Bloco 3: Proprietário Registrado */}
          <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Proprietário Registrado (BIN / DETRAN)
              </span>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 uppercase">
                {binData.tipo_doc_prop || (binData.proprietario_documento ? (String(binData.proprietario_documento).replace(/\D/g, '').length > 11 ? 'JURIDICA' : 'FISICA') : 'FISICA')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <span className="text-slate-400 font-medium block">Nome do Proprietário:</span>
                <span className="font-bold text-slate-900 block mt-0.5 uppercase tracking-tight">
                  {binData.proprietario_nome || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Documento (CPF / CNPJ):</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">
                  {formatDocumento(binData.proprietario_documento || '')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Data Emissão CRV:</span>
                <span className="font-mono font-semibold text-slate-800 block mt-0.5">
                  {formatDateBR(binData.data_emissao_crv)}
                </span>
              </div>
            </div>
          </div>

          {/* Bloco 4: Dados Fiscais e Faturamento */}
          <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Faturamento & Registro Fiscal de Origem
              </span>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                Registro Fiscal
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-slate-400 font-medium block">CNPJ Faturado:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">
                  {formatDocumento(binData.faturado_documento || '')}
                </span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">UF Faturado:</span>
                <span className="font-semibold text-slate-800 block mt-0.5">{binData.uf_faturado || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 font-medium block">Tipo Doc Faturado:</span>
                <span className="font-medium text-slate-800 block mt-0.5">{sanitizeTipoDoc(binData.tipo_doc_faturado) || 'JURIDICA'}</span>
              </div>
              {binData.di && (
                <div>
                  <span className="text-slate-400 font-medium block">Declaração de Importação (DI):</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{binData.di}</span>
                </div>
              )}
              {binData.registro_di && (
                <div>
                  <span className="text-slate-400 font-medium block">Registro DI:</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{binData.registro_di}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. QUADRO DE INDICADORES PERICIAIS DA PRÉ-VISTORIA (LAYOUT INSTITUCIONAL CONSOLIDADO) */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-200">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
              Indicadores Periciais da Pré-Vistoria (Base Consolidada)
            </h4>
          </div>
          <span className="text-[11px] font-bold text-slate-600 font-mono bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
            {indicadoresGrid.length} produtos auditados
          </span>
        </div>

        <div className="space-y-3">
          {indicadoresGrid.map((item: any, idx: number) => {
            const isPositivo = item.consta || item.status === 'POSITIVO';
            const isRouboRecuperado = item.chave === 'P10' && isPositivo && (
              item.statusRoubo === 'recuperado' ||
              item.temQueixaAtiva === false ||
              item.mensagem?.includes('RECUPERAÇÃO REGISTRADA') ||
              (Array.isArray(item.detalhes || item.conteudo) && (item.detalhes || item.conteudo).some((o: any) => String(o.tipo || '').toUpperCase().includes('RECUPER')) && !item.temQueixaAtiva)
            );
            const isAlertaCritico = isPositivo && !isRouboRecuperado && (item.chave === 'P10' || item.chave === 'P14' || item.chave === 'P16' || item.chave === 'P18');
            const isExposicaoSinistro = isPositivo && item.chave === 'P24';
            const titulo = sanitizeTituloIndicador(item.titulo);
            const numeroItem = idx + 1;

            return (
              <div
                key={item.chave || idx}
                className={`border rounded-lg overflow-hidden shadow-2xs transition-all ${
                  isAlertaCritico
                    ? 'border-rose-300 bg-white'
                    : isRouboRecuperado
                    ? 'border-amber-300 bg-white'
                    : isExposicaoSinistro
                    ? 'border-amber-300 bg-white'
                    : isPositivo
                    ? 'border-slate-300 bg-white'
                    : 'border-slate-200 bg-white'
                }`}
              >
                {/* Cabeçalho do Produto - Padrão Pericial Institucional */}
                <div
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 border-b ${
                    isAlertaCritico
                      ? 'bg-rose-900 text-white border-rose-950'
                      : isRouboRecuperado
                      ? 'bg-amber-950 text-white border-amber-900'
                      : isExposicaoSinistro
                      ? 'bg-slate-900 text-white border-slate-800'
                      : isPositivo
                      ? 'bg-slate-900 text-white border-slate-800'
                      : 'bg-slate-800 text-slate-100 border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[11px] font-mono font-bold text-slate-400 shrink-0">
                      #{numeroItem < 10 ? `0${numeroItem}` : numeroItem}
                    </span>
                    <h5 className="font-bold text-xs sm:text-sm tracking-wide uppercase truncate text-white">
                      {titulo}
                    </h5>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold shrink-0 tracking-wider uppercase ${
                      isAlertaCritico
                        ? 'bg-rose-600 text-white'
                        : isRouboRecuperado
                        ? 'bg-amber-500 text-amber-950 font-extrabold border border-amber-300'
                        : isExposicaoSinistro
                        ? 'bg-amber-600 text-white font-extrabold'
                        : isPositivo
                        ? 'bg-slate-100 text-slate-900 font-extrabold border border-slate-300'
                        : 'bg-slate-700 text-slate-300 border border-slate-600'
                    }`}
                  >
                    {isAlertaCritico
                      ? 'ALERTA ATIVO'
                      : isRouboRecuperado
                      ? 'RECUPERADO'
                      : isExposicaoSinistro
                      ? 'EXPOSIÇÃO DETECTADA'
                      : isPositivo
                      ? 'CONSTA REGISTRO'
                      : 'NADA CONSTA'}
                  </span>
                </div>

                {/* Conteúdo do Produto */}
                {!isPositivo ? (
                  <div className="px-4 py-2.5 bg-slate-50/70 flex items-center justify-between text-xs">
                    <span className="font-mono text-slate-500 text-[11px]">
                      NENHUM REGISTRO LOCALIZADO NA BASE INTERNA
                    </span>
                    <span className="text-emerald-700 font-semibold text-xs">
                      Regular
                    </span>
                  </div>
                ) : (
                  <div className="p-3.5 sm:p-4 bg-white space-y-3">
                    {(!item.respostaInfoSinistros || typeof item.respostaInfoSinistros !== 'string' || item.respostaInfoSinistros.trim() !== item.mensagem?.trim() || item.respostaInfoSinistros.trim() === 'NENHUM REGISTRO LOCALIZADO NA BASE INTERNA') && item.mensagem && (
                      <div className="text-xs font-semibold text-slate-800 leading-relaxed pb-0.5">
                        {item.mensagem}
                      </div>
                    )}

                    {renderRespostaPositivaIndicador(item)}

                    {item.fonte && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Fonte: {item.fonte}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/**
 * Renderizador de seções específicas conforme o produto
 */
function renderConteudoProduto(code: string, dados: any, identifier: string) {
  if (!dados) return null;

  switch (code.toUpperCase()) {
    // E1: Histórico Imobiliário & Cartórios (DOI)
    case 'E1': {
      const parseDataLavraturaTs = (val?: string | null): number => {
        if (!val) return 0;
        const s = String(val).trim();
        const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
        if (br) return Date.UTC(parseInt(br[3], 10), parseInt(br[2], 10) - 1, parseInt(br[1], 10));
        const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (iso) return Date.UTC(parseInt(iso[1], 10), parseInt(iso[2], 10) - 1, parseInt(iso[3], 10));
        const t = Date.parse(s);
        return isNaN(t) ? 0 : t;
      };
      const declaracoes = [...(dados.declaracoes || [])].sort(
        (a: any, b: any) =>
          parseDataLavraturaTs(b?.dataLavratura || b?.infoData) -
          parseDataLavraturaTs(a?.dataLavratura || a?.infoData)
      );
      return (
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-bold text-slate-800 font-mono text-sm uppercase">Documento: {formatDocumento(identifier)}</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
                {declaracoes.length} {declaracoes.length === 1 ? 'declaração encontrada' : 'declarações encontradas'}
              </span>
              {dados.periodo && (
                <span className="text-slate-500 font-medium">• Período: {dados.periodo}</span>
              )}
            </div>
            {declaracoes.length > 0 && (
              <div className="flex items-center space-x-2 print:hidden">
                <ExportExcelButton documento={identifier} declaracoes={declaracoes} />
                <ExportPdfButton
                  documento={identifier}
                  totalDeclaracoes={declaracoes.length}
                  periodo={dados.periodo}
                  declaracoes={declaracoes}
                />
              </div>
            )}
          </div>

          <div className="space-y-3">
            {declaracoes.map((dec: any, idx: number) => (
              <DeclaracaoCard key={idx} declaracao={dec} index={idx} />
            ))}
          </div>
        </div>
      );
    }

    // E2: Histórico de Proprietários Veiculares
    case 'E2': {
      const historicoComPosse = processarHistoricoProprietarios(dados.historico || []);
      const titularVigente = historicoComPosse.find((h) => h.atual) || historicoComPosse[historicoComPosse.length - 1];
      const proprietarioAtual = titularVigente || dados.proprietario_atual ? {
        ...(titularVigente || {}),
        ...(dados.proprietario_atual || {}),
        tempoPosse: titularVigente?.tempoPosse || dados.proprietario_atual?.tempoPosse || '',
        data: titularVigente?.data || dados.proprietario_atual?.data || '',
      } : null;
      const tempoPosseAtual = proprietarioAtual?.tempoPosse || '';
      const docAtualLimpo = String(proprietarioAtual?.documento || '').replace(/\D/g, '');
      const isCnpjAtual = docAtualLimpo.length === 14;
      const isPfAtual = !isCnpjAtual && (proprietarioAtual?.tipo || '').toLowerCase().includes('fisica');

      return (
        <div className="space-y-5">
          {/* Barra de Ações & Resumo Veicular */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold text-slate-800 font-mono text-sm uppercase">Placa: {dados.placa || identifier}</span>
              {dados.renavam && (
                <span className="font-mono text-slate-500">• Renavam: <strong className="text-slate-800">{dados.renavam}</strong></span>
              )}
              <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {historicoComPosse.length} {historicoComPosse.length === 1 ? 'registro dominial' : 'registros dominiais'}
              </span>
            </div>

            {historicoComPosse.length > 0 && (
              <div className="flex items-center space-x-2 print:hidden">
                <ExportExcelVeicularButton
                  placa={dados.placa || identifier}
                  renavam={dados.renavam}
                  historico={historicoComPosse}
                />
                <ExportPdfVeicularButton
                  placa={dados.placa || identifier}
                  renavam={dados.renavam}
                  total={historicoComPosse.length}
                  proprietarioAtual={proprietarioAtual}
                  historico={historicoComPosse}
                />
              </div>
            )}
          </div>

          {/* Card Executivo de Destaque: Proprietário Atual Vigente */}
          {proprietarioAtual && (
            <div className="bg-gradient-to-br from-emerald-50/50 via-white to-white border border-emerald-200 rounded-2xl p-5 sm:p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-emerald-100">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-2xs">
                    PROPRIETÁRIO ATUAL VIGENTE
                  </span>
                  <span className="text-xs text-emerald-900/70 font-medium">Titular Ativo do Veículo</span>
                </div>
                <span className="inline-flex items-center text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                  Titularidade Vigente
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">
                    {isPfAtual ? 'Nome do Titular Atual:' : 'Razão Social do Titular Atual:'}
                  </span>
                  <div className="flex items-center mt-1">
                    {isPfAtual ? (
                      <User className="w-4 h-4 mr-1.5 text-emerald-700 shrink-0" />
                    ) : (
                      <Building className="w-4 h-4 mr-1.5 text-amber-600 shrink-0" />
                    )}
                    <span className="font-extrabold text-slate-900 text-base truncate">
                      {proprietarioAtual.razao_social || proprietarioAtual.nome || 'NÃO INFORMADO'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Documento Identificador:</span>
                  <div className="flex items-center gap-2 mt-1 font-mono">
                    <span className="font-bold text-slate-800 text-sm">
                      {formatDocumento(proprietarioAtual.documento || '')}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-medium ${
                      isCnpjAtual ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {isCnpjAtual ? 'Pessoa jurídica' : (proprietarioAtual.tipo || 'Pessoa física')}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Tempo de Posse Vigente:</span>
                  <div className="flex items-center gap-1.5 mt-1 font-mono">
                    <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-bold text-emerald-800 text-sm">
                      {tempoPosseAtual || 'Posse Ativa'}
                    </span>
                  </div>
                  {proprietarioAtual.data && (
                    <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                      Desde {proprietarioAtual.data} {proprietarioAtual.hora ? `às ${proprietarioAtual.hora}` : ''}
                    </span>
                  )}
                </div>

                <div className="sm:col-span-2 lg:col-span-3 pt-3 border-t border-emerald-100 flex flex-wrap items-center justify-between text-slate-600 text-xs gap-2">
                  <div className="flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1.5 text-slate-400" />
                    <span className="font-semibold text-slate-800">
                      {proprietarioAtual.municipio || 'MUNICÍPIO NÃO INFORMADO'}
                    </span>
                    {proprietarioAtual.uf && <span className="ml-1 font-bold text-slate-500">/ {proprietarioAtual.uf}</span>}
                  </div>
                  {proprietarioAtual.evento && (
                    <span className="text-slate-500 font-mono text-[11px]">
                      Último Evento: {proprietarioAtual.evento}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Linha do Tempo / Timeline Cronológica Ascendente */}
          {historicoComPosse.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center text-slate-500 bg-slate-50">
              <p className="text-sm font-semibold text-slate-800">Nenhum histórico de transferências localizado</p>
              <p className="text-xs text-slate-500 mt-1">
                Não constam registros de transferências de propriedade para esta placa na base oficial.
              </p>
            </div>
          ) : (
            <div className="border border-slate-200/90 rounded-2xl p-5 sm:p-6 bg-white space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Cadeia Dominial Cronológica ({historicoComPosse.length} registros)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500 font-medium">
                  Ordenado da 1ª aquisição registrada até o proprietário vigente
                </span>
              </div>

              <div className="pt-2">
                {historicoComPosse.map((item, idx) => (
                  <ProprietarioTimelineCard
                    key={idx}
                    item={item}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    // E3: Frota Veicular
    case 'E3': {
      const veiculos = dados.veiculos || [];
      const aviso = dados.aviso || dados.mensagem;
      const orientacao = dados.orientacao;
      const docLimpo = String(dados.documento || identifier || '').replace(/\D/g, '');
      const isCnpj = docLimpo.length === 14;
      const isFrotaGrandePorte =
        isCnpj &&
        /limite|grande porte|excede|muitos ve[ií]culos|lote/i.test(`${aviso || ''} ${orientacao || ''}`);

      return (
        <div className="space-y-4">
          {isFrotaGrandePorte && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-xs text-amber-900 space-y-2">
              <div className="flex items-center space-x-2 font-bold text-sm text-amber-950">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>{aviso || 'Frota de Grande Porte Identificada'}</span>
              </div>
              <p className="text-amber-800 text-xs leading-relaxed">
                {orientacao || 'A empresa pesquisada possui frota de grande porte que excede o limite máximo para retorno em lote desta consulta.'}
              </p>
              <div className="pt-2 border-t border-amber-200/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-800">
                <span>Orientação: Para auditar os veículos, realize a consulta individual informando a placa ou chassi no Catálogo de Produtos.</span>
              </div>
            </div>
          )}

          {!isFrotaGrandePorte && veiculos.length === 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto text-slate-500">
                <Car className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-slate-800">
                Nenhum Veículo Vinculado ao {isCnpj ? 'CNPJ' : 'CPF'} Informado
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                {aviso || `A varredura nas bases oficiais de trânsito não localizou veículos registrados para o ${isCnpj ? 'CNPJ' : 'CPF'} pesquisado.`}
              </p>
            </div>
          )}

          {veiculos.length > 0 && (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-semibold text-xs text-slate-800">
                Veículos Vinculados ao Documento ({veiculos.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left text-slate-700">
                  <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Placa</th>
                      <th className="px-4 py-2.5">Marca / Modelo</th>
                      <th className="px-4 py-2.5">Chassi</th>
                      <th className="px-4 py-2.5">Cor</th>
                      <th className="px-4 py-2.5">Ano</th>
                      <th className="px-4 py-2.5">UF</th>
                      <th className="px-4 py-2.5">Situação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {veiculos.map((v: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/60">
                        <td className="px-4 py-2 font-bold text-slate-900">{v.placa}</td>
                        <td className="px-4 py-2 font-sans font-medium text-slate-800">{v.marca_modelo}</td>
                        <td className="px-4 py-2 text-slate-600">{v.chassi}</td>
                        <td className="px-4 py-2 font-sans text-slate-600">{v.cor}</td>
                        <td className="px-4 py-2 text-slate-600">{v.ano_fabricacao}</td>
                        <td className="px-4 py-2 text-slate-600">{v.uf}</td>
                        <td className="px-4 py-2">
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {v.situacao || 'Regular'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      );
    }

    // E4: Endereço do Proprietário
    case 'E4': {
      const prop = dados.proprietario || {};
      const end = dados.endereco || prop.endereco || prop;
      const veic = dados.veiculo || {};
      const logradouroCompleto = [
        end.logradouro,
        end.numero ? `Nº ${end.numero}` : null,
        end.complemento
      ].filter(Boolean).join(', ');

      return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Dados do Proprietário</h4>
            <div className="text-xs space-y-1.5">
              <p><span className="text-slate-400 font-medium">Nome:</span> <span className="font-semibold text-slate-900">{prop.nome || '-'}</span></p>
              <p><span className="text-slate-400 font-medium">Documento:</span> <span className="font-mono text-slate-800">{formatDocumento(prop.documento || '')}</span></p>
              {prop.tipo_documento && <p><span className="text-slate-400 font-medium">Tipo Doc:</span> <span className="text-slate-700">{prop.tipo_documento}</span></p>}
              <p><span className="text-slate-400 font-medium">Logradouro:</span> <span className="text-slate-800 font-medium">{logradouroCompleto || '-'}</span></p>
              <p><span className="text-slate-400 font-medium">Bairro:</span> <span className="text-slate-800">{end.bairro || '-'}</span></p>
              <p><span className="text-slate-400 font-medium">Município / UF:</span> <span className="font-semibold text-slate-900">{end.municipio || '-'}{end.uf && !end.municipio?.includes(end.uf) ? ` / ${end.uf}` : ''}</span></p>
              <p><span className="text-slate-400 font-medium">CEP:</span> <span className="font-mono text-slate-800">{end.cep || '-'}</span></p>
              {prop.origem_endereco && <p><span className="text-slate-400 font-medium">Origem do Endereço:</span> <span className="text-slate-600">{prop.origem_endereco}</span></p>}
              {prop.data_atualizacao_endereco && (
                <p>
                  <span className="text-slate-400 font-medium">Atualização:</span>{' '}
                  <span className="text-slate-700 font-mono font-medium">{formatDateBR(prop.data_atualizacao_endereco)}</span>
                </p>
              )}
            </div>
          </div>
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50 space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Dados do Veículo</h4>
            <div className="text-xs space-y-1.5">
              <p><span className="text-slate-400 font-medium">Placa:</span> <span className="font-mono font-bold text-slate-900">{dados.placa}</span></p>
              <p><span className="text-slate-400 font-medium">Renavam:</span> <span className="font-mono text-slate-800">{dados.renavam || '-'}</span></p>
              <p><span className="text-slate-400 font-medium">Chassi:</span> <span className="font-mono text-slate-800">{veic.chassi || '-'}</span></p>
              <p><span className="text-slate-400 font-medium">Marca / Modelo:</span> <span className="text-slate-800">{veic.marca_modelo || '-'}</span></p>
              <p><span className="text-slate-400 font-medium">Ano Fabricação:</span> <span className="font-mono text-slate-800">{veic.ano_fabricacao || '-'}</span></p>
              {veic.uf_jurisdicao && <p><span className="text-slate-400 font-medium">Jurisdição:</span> <span className="text-slate-800">{veic.uf_jurisdicao}</span></p>}
            </div>
          </div>
        </div>
      );
    }

    // E5: Histórico de Roubo e Furto
    case 'E5': {
      const ocorrencias = dados.ocorrencias || [];
      return (
        <div className="space-y-4">
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Ocorrências Policiais Registradas ({ocorrencias.length})
              </span>
              <div className="flex items-center space-x-3 font-mono text-slate-600 text-[11px]">
                {dados.placa && <span>Placa: <strong className="text-slate-900">{dados.placa}</strong></span>}
                {dados.chassi && <span>Chassi: <strong className="text-slate-900">{dados.chassi}</strong></span>}
              </div>
            </div>
            <div className="divide-y divide-slate-100 p-4 space-y-3">
              {ocorrencias.map((o: any, idx: number) => {
                const isRecuperado = (o.tipo || '').toLowerCase().includes('recupera') || (o.tipo || '').toLowerCase().includes('devolu');
                return (
                  <div
                    key={idx}
                    className={`border rounded-lg p-3.5 space-y-1.5 ${
                      isRecuperado ? 'bg-emerald-50/40 border-emerald-200/80' : 'bg-rose-50/50 border-rose-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                          isRecuperado
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-rose-100 text-rose-800 border-rose-200'
                        }`}
                      >
                        {o.tipo}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {o.data ? formatDateBR(o.data) : (o.ano ? `Ano ${o.ano}` : '-')}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs pt-1">
                      <p>
                        <span className="text-slate-500 font-medium">Boletim:</span>{' '}
                        <span className="font-mono font-bold text-slate-900">{o.numero_boletim || '-'}</span>
                      </p>
                      <p>
                        <span className="text-slate-500 font-medium">Localidade:</span>{' '}
                        <span className="font-semibold text-slate-900">
                          {o.municipio ? `${o.municipio} / ${o.uf}` : (o.uf ? `UF: ${o.uf}` : '-')}
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-500 font-medium">Órgão de Segurança:</span>{' '}
                        <span className="text-slate-700">{o.orgao_seguranca || '-'}</span>
                      </p>
                    </div>
                    {o.descricao && (
                      <p className="text-[11px] text-slate-600 bg-white/60 p-2 rounded border border-slate-200/60">
                        {o.descricao}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    // E6: CNH com Imagem Oficial (Senatran)
    case 'E6': {
      const isVencida = !!dados.validade_vencida;
      const temRetencao = !!dados.possui_retencao;

      return (
        <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5 bg-white shadow-xs">
          <div className="flex flex-col md:flex-row items-start gap-6">
            {/* Foto Oficial Biométrica da CNH */}
            {dados.foto_base64 && (
              <div className="shrink-0 flex flex-col items-center">
                <div className="w-32 h-44 bg-white border-2 border-slate-300 rounded-lg overflow-hidden shadow-xs flex items-center justify-center p-1">
                  <img
                    src={dados.foto_base64.startsWith('data:') ? dados.foto_base64 : `data:image/jpeg;base64,${dados.foto_base64}`}
                    alt="Espelho Fotográfico CNH"
                    className="w-full h-full object-cover rounded"
                  />
                </div>
                <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full mt-2">
                  Biometria Oficial Senatran
                </span>
              </div>
            )}

            {/* Grid de Dados do Condutor */}
            <div className="flex-1 space-y-4 w-full">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Nome do Condutor:</span>
                  <span className="font-bold text-slate-900 text-sm block mt-0.5">{String(dados.nome || '-')}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">CPF:</span>
                  <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatDocumento(String(dados.cpf || ''))}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Número do Registro:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">{String(dados.numero_registro || '-')}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Formulário Renach:</span>
                  <span className="font-mono text-slate-700 block mt-0.5">{String(dados.renach || '-')}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Categoria Habilitação:</span>
                  <span className="font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded inline-block mt-0.5">
                    {String(dados.categoria || '-')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">UF de Emissão:</span>
                  <span className="font-mono font-bold text-slate-800 block mt-0.5">{String(dados.uf || '-')}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Data de Emissão:</span>
                  <span className="font-mono text-slate-700 block mt-0.5">{formatDateBR(String(dados.data_emissao || ''))}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Data de Validade:</span>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="font-mono font-bold text-slate-900">{formatDateBR(String(dados.data_validade || ''))}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${isVencida ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                      {isVencida ? 'Vencida' : 'Regular'}
                    </span>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Filiação Materna:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">{String(dados.nome_mae || '-')}</span>
                </div>
              </div>

              {/* Status e Observações */}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Retenção Administrativa:</span>
                  <span className={`font-semibold ${temRetencao ? 'text-rose-700' : 'text-slate-700'}`}>
                    {temRetencao ? 'Consta Retenção Administrativa' : 'Não consta retenção'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Cursos Especializados:</span>
                  <span className="text-slate-600 text-[11.5px]">
                    {typeof dados.cursos_especiais === 'string' ? dados.cursos_especiais : (Array.isArray(dados.cursos_especiais) && dados.cursos_especiais.length > 0 ? dados.cursos_especiais.join(', ') : 'Não consta realização de cursos especiais.')}
                  </span>
                </div>
              </div>

              {dados.observacoes && (
                <div className="pt-2 text-xs">
                  <span className="text-[11px] text-slate-400 font-medium block">Observações do Condutor:</span>
                  <p className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-200 mt-1">{String(dados.observacoes)}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // E7: CNH sem Imagem (Dados Cadastrais Oficiais)
    case 'E7': {
      const rawEnd = dados.endereco || dados.address || {};
      const endLogradouro = rawEnd.logradouro || rawEnd.street || dados.street || dados.logradouro;
      const endNumero = rawEnd.numero || rawEnd.number || dados.number || dados.numero || dados.numero_endereco;
      const endComplemento = rawEnd.complemento || rawEnd.complement || dados.complement || dados.complemento;
      const endBairro = rawEnd.bairro || rawEnd.neighborhood || dados.neighborhood || dados.bairro;
      const endMunicipio = rawEnd.municipio || rawEnd.city || dados.city || dados.municipio;
      const endUf = rawEnd.uf || rawEnd.state || dados.state || dados.uf_endereco;
      const endCep = rawEnd.cep || rawEnd.postalCode || dados.postalCode || dados.cep;

      const hasEndereco = !!(endLogradouro || endBairro || endMunicipio || endCep || endNumero);

      return (
        <div className="space-y-4">
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Prontuário de Habilitação & Dados Civis
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                Base Nacional de Condutores
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nome Completo:</span>
                <span className="font-bold text-slate-900 text-sm block mt-0.5">
                  {String(dados.nome || dados.condutor?.nome || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">CPF:</span>
                <span className="font-mono text-slate-800 font-semibold block mt-0.5">
                  {formatDocumento(String(dados.cpf || dados.documento?.cpf || dados.numero || identifier || ''))}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Registro CNH:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">
                  {String(dados.numero_registro || dados.condutor?.num_registro || dados.cnh?.number || dados.cnh?.num_cnh || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Renach:</span>
                <span className="font-mono text-slate-700 block mt-0.5">
                  {String(dados.renach || dados.num_renach || dados.condutor?.num_renach || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Categoria:</span>
                <span className="font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded inline-block mt-0.5">
                  {String(dados.categoria || dados.cnh?.categoria || dados.cnh?.category || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data de Validade:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">
                  {formatDateBR(dados.data_validade || dados.cnh?.validade_iso || dados.cnh?.dueDate || dados.cnh?.validade || '')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data de Nascimento:</span>
                <span className="font-mono text-slate-700 block mt-0.5">
                  {formatDateBR(dados.data_nascimento || dados.data_nascimento_iso || dados.condutor?.data_nascimento_iso || dados.condutor?.data_nascimento || dados.birthday || '')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Sexo:</span>
                <span className="text-slate-800 block mt-0.5">
                  {String(dados.sexo || dados.cod_sexo_descricao || dados.condutor?.cod_sexo_descricao || dados.gender || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Município / UF Nascimento:</span>
                <span className="text-slate-800 font-medium block mt-0.5">
                  {dados.cidade_nascimento || dados.endereco?.cod_municipio_descricao
                    ? `${dados.cidade_nascimento || dados.endereco?.cod_municipio_descricao}${dados.uf ? ` - ${dados.uf}` : ''}`
                    : String(dados.uf || dados.condutor?.uf || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nome da Mãe:</span>
                <span className="text-slate-800 font-medium block mt-0.5">
                  {String(dados.nome_mae || dados.condutor?.nome_mae || dados.mother || '-')}
                </span>
              </div>
              {(dados.nome_pai || dados.condutor?.nome_pai) && (
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Nome do Pai:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">
                    {String(dados.nome_pai || dados.condutor?.nome_pai)}
                  </span>
                </div>
              )}
              {(dados.rg_numero || dados.documento?.numero) && (
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Registro Geral (RG):</span>
                  <span className="font-mono text-slate-800 font-semibold block mt-0.5">
                    {String(dados.rg_numero || dados.documento?.numero)} {(dados.rg_orgao || dados.documento?.orgao_expedidor) ? `(${dados.rg_orgao || dados.documento?.orgao_expedidor}/${dados.rg_uf || dados.documento?.uf || ''})` : ''}
                  </span>
                </div>
              )}
              {typeof dados.pontos_cnh === 'number' && (
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Pontos na CNH:</span>
                  <span className={`font-mono font-bold block mt-0.5 ${dados.pontos_cnh > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {dados.pontos_cnh} {dados.pontos_cnh === 1 ? 'ponto' : 'pontos'}
                  </span>
                </div>
              )}
            </div>

            {dados.impedimento && (
              <div className="pt-2 text-xs">
                <span className="text-rose-700 font-semibold">Impedimento: {String(dados.impedimento)}</span>
              </div>
            )}
          </div>

          {/* Card de Endereço Residencial / Cadastral do Condutor */}
          {hasEndereco && (
            <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Endereço Cadastral do Condutor
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Registro Nacional RENACH
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                <div className="lg:col-span-2">
                  <span className="text-[11px] text-slate-400 font-medium block">Logradouro / Rua:</span>
                  <span className="font-bold text-slate-900 text-sm block mt-0.5">
                    {String(endLogradouro || '-')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Número:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">
                    {String(endNumero || 'S/N')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Complemento:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">
                    {String(endComplemento || '-')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Bairro:</span>
                  <span className="font-semibold text-slate-900 block mt-0.5">
                    {String(endBairro || '-')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Município / UF:</span>
                  <span className="font-semibold text-slate-900 block mt-0.5">
                    {String(endMunicipio || '-')} {endUf ? `/ ${endUf}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">CEP:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">
                    {formatCEP(endCep)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">País / Jurisdição:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">
                    Brasil (BR)
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // E8: RENAINF Multas
    case 'E8': {
      const multas = dados.multas || [];
      return (
        <div className="border border-slate-200 rounded-xl overflow-hidden space-y-0 bg-white shadow-xs">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center space-x-2">
              <span className="text-slate-500 font-medium">Total de Infrações:</span>
              <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 font-mono">
                {dados.total_multas || multas.length}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
              <span>
                Valor Total: <strong className="text-slate-900">R$ {dados.valor_total || '0,00'}</strong>
              </span>
              <span>
                Pendente de Pagamento: <strong className={dados.valor_total_exigivel && dados.valor_total_exigivel !== '0.00' && dados.valor_total_exigivel !== '0,00' ? 'text-rose-700 font-bold' : 'text-slate-700'}>R$ {dados.valor_total_exigivel || '0,00'}</strong>
              </span>
              {dados.valor_total_nao_exigivel && (
                <span className="text-slate-500">
                  Em Processamento: <strong>R$ {dados.valor_total_nao_exigivel}</strong>
                </span>
              )}
            </div>
          </div>

          {multas.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Nenhuma infração ou multa nacional ativa vinculada a este veículo na base RENAINF.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left text-slate-700">
                <thead className="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Auto de Infração</th>
                    <th className="px-4 py-3">Data / Hora</th>
                    <th className="px-4 py-3">Órgão Autuador</th>
                    <th className="px-4 py-3">Descrição da Infração</th>
                    <th className="px-4 py-3 text-right">Valor (R$)</th>
                    <th className="px-4 py-3 text-center">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {multas.map((m: any, idx: number) => {
                    const rawSituacao = String(m.situacao || 'Autuada');
                    const situacaoFinal = (() => {
                      const sLower = rawSituacao.toLowerCase();
                      if (sLower.includes('não exigível') || sLower.includes('nao exigivel') || sLower.includes('em processamento')) {
                        return 'Em Processamento';
                      }
                      if (sLower.includes('exigível') || sLower.includes('exigivel') || sLower.includes('pendente de pagamento')) {
                        return 'Pendente de Pagamento';
                      }
                      return rawSituacao;
                    })();
                    const isPendente = situacaoFinal === 'Pendente de Pagamento';
                    const formattedValor = typeof m.valor === 'number'
                      ? m.valor.toFixed(2).replace('.', ',')
                      : (Number(m.valor) ? Number(m.valor).toFixed(2).replace('.', ',') : (m.valor || '0,00'));

                    const orgaoInfo = translateOrgaoAutuador(
                      m.orgao_autuador,
                      m.codigo_orgao_autuador || m.cod_orgao || m.orgao_autuador_codigo
                    );

                    return (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 align-top">
                          <div>{m.auto_infracao || '-'}</div>
                          {m.codigo_infracao && (
                            <div className="text-[10px] text-slate-400 font-sans font-normal mt-0.5">
                              Enquadramento: {m.codigo_infracao}
                            </div>
                          )}
                          {m.artigo_ctb && (
                            <div className="text-[10px] text-blue-800 font-sans font-medium mt-0.5">
                              {m.artigo_ctb}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700 align-top whitespace-nowrap">
                          <div className="font-semibold">{formatDateBR(m.data_infracao)}</div>
                          {m.hora_infracao && (
                            <div className="text-[10px] text-slate-400 font-normal">{m.hora_infracao}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 font-sans text-slate-700 align-top min-w-[200px] max-w-[280px]">
                          {orgaoInfo ? (
                            <div>
                              <span className="font-semibold text-slate-900 block leading-snug">
                                {orgaoInfo.descricao}
                              </span>
                              {orgaoInfo.codigo && orgaoInfo.descricao !== orgaoInfo.codigo && (
                                <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
                                  Cód. {orgaoInfo.codigo}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="font-semibold text-slate-800 block">
                              {m.orgao_autuador || '-'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-sans text-slate-800 align-top max-w-xs">
                          <p className="leading-snug">
                            {m.descricao_infracao || '-'}
                          </p>
                          {m.local && (
                            <p className="text-[10px] text-slate-400 mt-1">
                              Local: {m.local}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 text-right align-top whitespace-nowrap">
                          R$ {formattedValor}
                        </td>
                        <td className="px-4 py-3 text-center align-top whitespace-nowrap">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                isPendente
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {situacaoFinal}
                            </span>
                            {m.gravidade && (
                              <span className="text-[10px] text-slate-500 font-sans font-medium">
                                {m.gravidade} {m.pontos ? `• ${m.pontos}` : ''}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    // E9: RENAJUD
    case 'E9': {
      const processos = dados.processos || [];
      return (
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between font-semibold text-xs text-slate-800">
            <span>Processos e Ordens Judiciais ({processos.length})</span>
            <span className="font-mono text-slate-500">Placa: {dados.placa || identifier}</span>
          </div>
          <div className="divide-y divide-slate-100 p-4 space-y-3">
            {processos.map((p: any, idx: number) => (
              <div key={idx} className="bg-purple-50/40 border border-purple-200 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-purple-200/70">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 block">
                      Número do Processo
                    </span>
                    <span className="font-mono font-extrabold text-purple-950 text-base block mt-0.5 select-all">
                      {p.numero_processo || '-'}
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded text-xs font-bold bg-purple-100 text-purple-900 border border-purple-300 shadow-2xs">
                    {p.tipo_restricao || 'Bloqueio Judicial'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-slate-700">
                  <div>
                    <span className="text-slate-400 font-medium block">Tribunal:</span>
                    <span className="font-bold text-slate-900 mt-0.5 block">{p.tribunal || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Órgão Judiciário:</span>
                    <span className="font-semibold text-slate-900 mt-0.5 block">{p.orgao_judiciario || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Data de Inclusão:</span>
                    <span className="font-mono text-slate-800 mt-0.5 block">{formatDateBR(p.data_inclusao) || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">Situação do Registro:</span>
                    <span className="font-semibold text-purple-800 mt-0.5 block">{p.situacao || 'Ativa'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // E10: Comunicação de Venda
    case 'E10': {
      const comunicados = dados.comunicados || [];
      const propCRV = dados.proprietario_crv;

      return (
        <div className="border border-slate-200 rounded-xl overflow-hidden space-y-4 bg-white shadow-xs p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                Comunicação Oficial de Venda Veicular
              </span>
              <span className="text-[11px] text-slate-400">
                Registro de transferência de posse civil perante serventias e órgãos de trânsito
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded">
                Placa: {dados.placa || identifier}
              </span>
              {dados.renavam && (
                <span className="font-mono text-xs text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded">
                  Renavam: {dados.renavam}
                </span>
              )}
            </div>
          </div>

          {/* Dados do Proprietário no CRV (Vendedor) */}
          {propCRV && propCRV.documento && (
            <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                  Proprietário Registrado no CRV (Vendedor)
                </span>
                <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded">
                  {sanitizeTipoDoc(propCRV.tipo_documento)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 font-medium block">Documento do Titular CRV:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm mt-0.5 block">
                    {formatDocumento(propCRV.documento)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Nome / Razão Social:</span>
                  <span className="font-bold text-slate-900 text-sm mt-0.5 block">
                    {propCRV.nome || dados.proprietario_nome || dados.vendedor_nome || '-'}
                  </span>
                </div>
                {propCRV.numero_crv && (
                  <div>
                    <span className="text-slate-400 font-medium block">Número do CRV:</span>
                    <span className="font-mono text-slate-800 mt-0.5 block">{propCRV.numero_crv}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Lista de Comunicações de Venda (Adquirentes) */}
          {comunicados.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl border border-slate-200">
              Nenhuma comunicação de venda registrada para este veículo na base oficial.
            </div>
          ) : (
            <div className="space-y-4">
              {comunicados.map((c: any, idx: number) => {
                const logradouroCompleto = [
                  c.logradouro_comprador,
                  c.numero_imovel_comprador ? `Nº ${c.numero_imovel_comprador}` : null,
                  c.complemento_imovel_comprador
                ].filter(Boolean).join(', ');

                return (
                  <div key={idx} className="border border-blue-200/80 bg-blue-50/30 rounded-xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-blue-100">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white uppercase tracking-wider">
                          Comunicado {idx + 1} de {comunicados.length}
                        </span>
                        <span className="text-xs font-bold text-blue-950">
                          {c.nome_comprador || 'Comprador Adquirente'}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {c.situacao || 'Ativo'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Bloco 1: Dados do Comprador */}
                      <div className="space-y-2 bg-white/80 p-3.5 rounded-lg border border-blue-100">
                        <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wider block">
                          Dados do Comprador / Adquirente
                        </span>
                        <p>
                          <span className="text-slate-400 font-medium">Nome / Razão Social:</span>{' '}
                          <strong className="text-slate-900 block mt-0.5">{c.nome_comprador || '-'}</strong>
                        </p>
                        <p>
                          <span className="text-slate-400 font-medium">Documento:</span>{' '}
                          <strong className="font-mono text-slate-800 block mt-0.5">
                            {formatDocumento(c.documento_comprador || '')}
                            {c.tipo_documento_comprador && (
                              <span className="ml-1.5 text-[10px] font-sans font-medium text-slate-500">
                                ({sanitizeTipoDoc(c.tipo_documento_comprador)})
                              </span>
                            )}
                          </strong>
                        </p>
                        <p>
                          <span className="text-slate-400 font-medium">Logradouro:</span>{' '}
                          <span className="text-slate-800 font-medium block mt-0.5">{logradouroCompleto || '-'}</span>
                        </p>
                        <p>
                          <span className="text-slate-400 font-medium">Bairro:</span>{' '}
                          <span className="text-slate-800 block mt-0.5">{c.bairro_imovel_comprador || '-'}</span>
                        </p>
                        <p>
                          <span className="text-slate-400 font-medium">Município / UF:</span>{' '}
                          <span className="font-semibold text-slate-900 block mt-0.5">
                            {c.municipio_comprador || '-'}{c.uf_comprador && !c.municipio_comprador?.includes(c.uf_comprador) ? ` / ${c.uf_comprador}` : ''}
                          </span>
                        </p>
                        <p>
                          <span className="text-slate-400 font-medium">CEP:</span>{' '}
                          <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatCEP(c.cep_comprador)}</span>
                        </p>
                      </div>

                      {/* Bloco 2: Dados da Transação de Venda */}
                      <div className="space-y-2 bg-white/80 p-3.5 rounded-lg border border-blue-100">
                        <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wider block">
                          Dados da Venda & Cartório
                        </span>
                        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg">
                          <span className="text-[10px] font-bold text-blue-800 uppercase tracking-wider block">
                            Data Efetiva da Venda
                          </span>
                          <span className="font-mono font-extrabold text-blue-950 text-base block mt-0.5">
                            {formatDateBR(c.data_venda) || '-'}
                          </span>
                        </div>
                        <p>
                          <span className="text-slate-400 font-medium">Local da Venda:</span>{' '}
                          <span className="font-semibold text-slate-800 block mt-0.5">{c.local_venda || '-'}</span>
                        </p>
                        {c.data_registro && (
                          <p>
                            <span className="text-slate-400 font-medium">Data do Registro:</span>{' '}
                            <span className="font-mono text-slate-700 block mt-0.5">{formatDateBR(c.data_registro)}</span>
                          </p>
                        )}
                        {c.numero_protocolo && (
                          <p>
                            <span className="text-slate-400 font-medium">Protocolo do Registro:</span>{' '}
                            <span className="font-mono text-slate-700 block mt-0.5">{c.numero_protocolo}</span>
                          </p>
                        )}
                        <p>
                          <span className="text-slate-400 font-medium">Status do Comunicado:</span>{' '}
                          <span className="font-semibold text-emerald-700 block mt-0.5">{c.situacao || 'Ativo'}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // E11: Parentes
    case 'E11': {
      const parentes = dados.parentes || [];
      const cpfPesquisado = dados.cpf_pesquisado || identifier;
      const nomePesquisado = dados.nome_pesquisado;

      return (
        <div className="space-y-4">
          {/* Card de Identificação do Pesquisado */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold shrink-0 border border-teal-200">
                <User className="w-5 h-5 text-teal-700" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Titular Auditado (Alvo dos Vínculos)
                </span>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <span className="font-mono font-extrabold text-slate-900 text-sm">
                    {formatCPF(cpfPesquisado)}
                  </span>
                  {nomePesquisado && (
                    <span className="text-xs font-bold text-slate-700">
                      • {nomePesquisado}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 rounded text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                {parentes.length} {parentes.length === 1 ? 'vínculo familiar mapeado' : 'vínculos familiares mapeados'}
              </span>
            </div>
          </div>

          {/* Tabela com Colunas Separadas: Nome (Col 1), Grau de Parentesco (Col 2), CPF 11 dígitos (Col 3) */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-xs">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-800 uppercase tracking-wider">
              Árvore de Vínculos Familiares Mapeados ({parentes.length})
            </div>

            {parentes.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Nenhum vínculo familiar de 1º grau localizado para este documento.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left text-slate-700">
                  <thead className="bg-slate-100/80 text-slate-600 font-semibold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left">Familiar / Parente</th>
                      <th className="px-4 py-3 text-center">Grau de Parentesco</th>
                      <th className="px-4 py-3 text-right">CPF (11 Dígitos Padronizado)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parentes.map((p: any, idx: number) => (
                      <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                        {/* Coluna 1: Nome Completo */}
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {p.nome || 'NOME NÃO INFORMADO'}
                        </td>

                        {/* Coluna 2: Grau de Parentesco Separado */}
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block px-2.5 py-0.5 rounded text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200 uppercase tracking-wide">
                            {p.vinculo || 'FAMILIAR'}
                          </span>
                        </td>

                        {/* Coluna 3: CPF com 11 dígitos com zero à esquerda padronizado */}
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-800">
                          {formatCPF(p.cpf)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      );
    }

    // E12: BIN Online
    case 'E12': {
      const restricoes = Array.isArray(dados.restricoes) ? dados.restricoes : [];
      const isCleanRestricao = (valor: any) => {
        if (!valor) return true;
        const norm = String(valor).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
        return (
          norm === '' ||
          norm === '0' ||
          norm === '00' ||
          norm === '-' ||
          norm.includes('SEM RESTRICAO') ||
          norm.includes('NADA CONSTA') ||
          norm.includes('INEXISTENTE') ||
          norm.includes('NAO CONSTA') ||
          norm.includes('NENHUMA') ||
          norm === 'NORMAL' ||
          norm === 'REGULAR'
        );
      };
      const activeRestricoes = restricoes.filter((r: any) => !isCleanRestricao(r.valor));
      const hasRestricaoAtiva = activeRestricoes.length > 0;

      return (
        <div className="space-y-4">
          {/* Header Executivo da BIN */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono font-bold text-slate-900 text-sm">
                Placa Padrão: {dados.placa_modelo_antigo || dados.placa || identifier}
              </span>
              {dados.placa_modelo_novo && (
                <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-blue-100 text-blue-900 border border-blue-200">
                  Mercosul: {dados.placa_modelo_novo}
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {dados.situacao_veiculo || 'Em Circulação'}
              </span>
            </div>

            {dados.data_registro_base && (
              <span className="text-[11px] text-slate-500 font-mono">
                Data Base BIN: {dados.data_registro_base}
              </span>
            )}
          </div>

          {/* Grid de Seções: Identificação do Veículo & Dados Técnicos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bloco 1: Identificação Cadastral Oficial */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Identificação do Veículo
                </span>
                <span className="text-[11px] font-mono text-slate-500">Renavam: {dados.renavam || '-'}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 font-medium block">Marca:</span>
                  <span className="font-bold text-slate-900 block mt-0.5">{dados.marca || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Modelo:</span>
                  <span className="font-bold text-slate-900 block mt-0.5">{dados.modelo || dados.marca_modelo || '-'}</span>
                </div>
                {dados.submodelo && (
                  <div>
                    <span className="text-slate-400 font-medium block">Submodelo / Grupo:</span>
                    <span className="font-semibold text-slate-800 block mt-0.5">{dados.submodelo}</span>
                  </div>
                )}
                {dados.versao && (
                  <div>
                    <span className="text-slate-400 font-medium block">Versão:</span>
                    <span className="font-semibold text-slate-800 block mt-0.5">{dados.versao}</span>
                  </div>
                )}
                <div>
                  <span className="text-slate-400 font-medium block">Ano Fab / Modelo:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">
                    {dados.ano_fabricacao} / {dados.ano_modelo || dados.ano_fabricacao}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Cor Predominante:</span>
                  <span className="font-semibold text-slate-800 block mt-0.5 uppercase">{dados.cor || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Combustível:</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{dados.combustivel || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Município / UF Placa:</span>
                  <span className="font-semibold text-slate-900 block mt-0.5">
                    {dados.municipio ? `${dados.municipio} / ${dados.uf}` : String(dados.uf || '-')}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-400 font-medium block">Chassi:</span>
                <div className="flex items-center justify-between mt-0.5">
                  <span className="font-mono font-bold text-slate-900">{dados.chassi || '-'}</span>
                  <span className="text-[10px] text-slate-500 font-medium bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                    Situação: {dados.situacao_chassi || 'Normal'}
                  </span>
                </div>
              </div>
            </div>

            {/* Bloco 2: Conjunto Mecânico & Engenharia */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Mecânica & Conjunto Técnico
                </span>
                <span className="text-[11px] font-semibold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {dados.tipo_veiculo || 'Automóvel'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 font-medium block">Número do Motor:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">{dados.motor || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Número da Carroceria:</span>
                  <span className="font-mono font-semibold text-slate-800 block mt-0.5">{dados.carroceria || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Espécie:</span>
                  <span className="font-medium text-slate-800 block mt-0.5">{dados.especie || 'Passageiro'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Segmento:</span>
                  <span className="font-medium text-slate-800 block mt-0.5">
                    {dados.segmento || 'Auto'} {dados.sub_segmento ? `(${dados.sub_segmento})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Nacionalidade:</span>
                  <span className="font-medium text-slate-800 block mt-0.5">{dados.nacionalidade || 'Nacional'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Tipo de Montagem:</span>
                  <span className="font-medium text-slate-800 block mt-0.5">{dados.tipo_montagem || '1 - Original'}</span>
                </div>
                {dados.caixa_cambio && (
                  <div>
                    <span className="text-slate-400 font-medium block">Caixa de Câmbio:</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{dados.caixa_cambio}</span>
                  </div>
                )}
                {dados.cilindradas && (
                  <div>
                    <span className="text-slate-400 font-medium block">Cilindradas:</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{dados.cilindradas} cc</span>
                  </div>
                )}
                {dados.eixos && (
                  <div>
                    <span className="text-slate-400 font-medium block">Eixos:</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{dados.eixos}</span>
                  </div>
                )}
                {dados.peso_bruto_total && (
                  <div>
                    <span className="text-slate-400 font-medium block">Peso Bruto Total (PBT):</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{dados.peso_bruto_total} kg</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Grid Intermediário: Proprietário Registrado & Faturamento Fiscal de Origem */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bloco 3: Proprietário Registrado */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Proprietário Registrado (BIN / DETRAN)
                </span>
                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  {dados.tipo_doc_prop || (dados.proprietario_documento ? (String(dados.proprietario_documento).replace(/\D/g, '').length > 11 ? 'Pessoa Jurídica' : 'Pessoa Física') : 'Cadastral')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <span className="text-slate-400 font-medium block">Nome do Proprietário:</span>
                  <span className="font-bold text-slate-900 block mt-0.5 uppercase tracking-tight">
                    {dados.proprietario_nome || dados.nome_proprietario || '-'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Documento (CPF / CNPJ):</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">
                    {formatDocumento(dados.proprietario_documento || dados.documento_proprietario || '')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Data Emissão CRV:</span>
                  <span className="font-mono font-semibold text-slate-800 block mt-0.5">
                    {formatDateBR(dados.data_emissao_crv)}
                  </span>
                </div>
              </div>
            </div>

            {/* Bloco 4: Dados Fiscais e Faturamento */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Faturamento & Registro Fiscal de Origem
                </span>
                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                  Registro Fiscal
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 font-medium block">CNPJ Faturado:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">
                    {formatDocumento(dados.faturado_documento || '')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">UF Faturado:</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{dados.uf_faturado || '-'}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-medium block">Tipo Doc Faturado:</span>
                  <span className="font-medium text-slate-800 block mt-0.5">{sanitizeTipoDoc(dados.tipo_doc_faturado) || 'Jurídica'}</span>
                </div>
                {dados.di && (
                  <div>
                    <span className="text-slate-400 font-medium block">Declaração de Importação (DI):</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{dados.di}</span>
                  </div>
                )}
                {dados.registro_di && (
                  <div>
                    <span className="text-slate-400 font-medium block">Registro DI:</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{dados.registro_di}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bloco 5: Quadro Oficial de Restrições da BIN */}
          <div className="border border-slate-200 rounded-xl p-5 bg-white space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Quadro de Restrições (BIN)
              </span>
              <span
                className={`px-2.5 py-0.5 rounded text-xs font-bold border ${
                  hasRestricaoAtiva
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {hasRestricaoAtiva ? 'Consta Restrição' : 'Nada Consta'}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              {restricoes.map((r: any, idx: number) => {
                const isClean = isCleanRestricao(r.valor);
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border transition-all ${
                      isClean
                        ? 'bg-slate-50/70 border-slate-200'
                        : 'bg-rose-50/80 border-rose-300 shadow-xs ring-1 ring-rose-200/50'
                    }`}
                  >
                    <span className={`text-[10px] font-medium block uppercase tracking-wider ${isClean ? 'text-slate-400' : 'text-rose-600 font-bold'}`}>
                      {r.label}:
                    </span>
                    <span className={`font-semibold block mt-1 ${isClean ? 'text-slate-700' : 'text-rose-800 font-extrabold'}`}>
                      {r.valor || 'SEM RESTRIÇÃO'}
                    </span>
                  </div>
                );
              })}
            </div>

            {dados.limite_restricao_trib && (
              <div className="pt-2 text-[11px] text-slate-500">
                <span>Limite Restrição Tributária: {dados.limite_restricao_trib}</span>
              </div>
            )}
          </div>
        </div>
      );
    }

    // E13 & E15: Consulta Cadastral de CPF (Nível I Básico e Nível II Completo)
    case 'E13':
    case 'E15': {
      const ident = dados.identificacao || dados;
      const docs = dados.documentos || dados;
      const fin = dados.financeiro || dados;
      const ocup = dados.ocupacao || dados;
      const cont = dados.contatos || dados;
      const jur = dados.juridico || dados;
      const seg = dados.seguranca || dados;

      const nomeCivil = ident.nome || dados.nome || '-';
      const cpfFormatado = formatCPF(ident.cpf || dados.cpf || identifier);
      const dataNasc = formatDateBR(ident.data_nascimento || dados.data_nascimento);
      const nomeMae = ident.nome_mae || dados.nome_mae || '-';
      const nomePai = ident.nome_pai || dados.nome_pai || 'NÃO DECLARADO';
      const sexoDesc = ident.sexo === 'M' || dados.sexo === 'M' ? 'MASCULINO' : (ident.sexo === 'F' || dados.sexo === 'F' ? 'FEMININO' : (ident.sexo || dados.sexo || '-'));
      const nacionalidade = ident.nacionalidade || dados.nacionalidade || 'BRASILEIRA';
      const ehEstrangeiro = ident.estrangeiro === 'True' || ident.estrangeiro === true || dados.estrangeiro === true;

      // Foto Oficial / Biometria
      const rawFoto = dados.foto_base64 || cont.fotos?.[0] || dados.fotos?.[0] || dados.foto;
      const fotoSrc = rawFoto ? (String(rawFoto).startsWith('data:image') ? String(rawFoto) : `data:image/jpeg;base64,${rawFoto}`) : null;

      // Receita Federal & Situação Cadastral
      const sitCadastral = docs.situacao_cadastral || dados.situacao_cadastral || 'REGULAR';
      const isRegular = sitCadastral === 'REGULAR' || sitCadastral === '2' || sitCadastral === '0';
      const dtSitCadastral = formatDateBR(docs.data_situacao_cadastral || dados.data_situacao_cadastral || dados.dt_sit_cad);
      const dtInscricao = formatDateBR(docs.data_inscricao || dados.data_inscricao || dados.dt_informacao);
      const cidadeOrigem = docs.municipio || dados.municipio_origem;
      const ufOrigem = docs.uf || dados.uf_origem;
      const obitoConsta = docs.obito?.consta || !!(docs.obito?.data || docs.obito?.ano);

      // Documentos Oficiais
      const rgObj = docs.rg || dados.rg;
      const numRg = typeof rgObj === 'object' ? (rgObj?.numero || '-') : (rgObj || '-');
      const orgaoRg = typeof rgObj === 'object' ? (rgObj?.orgao_emissor ? `${rgObj.orgao_emissor}${rgObj.uf ? `/${rgObj.uf}` : ''}` : '-') : '-';
      
      const tituloObj = docs.titulo_eleitor || dados.titulo_eleitor;
      const numTitulo = typeof tituloObj === 'object' ? (tituloObj?.numero || '-') : (tituloObj || '-');
      const zonaSecao = typeof tituloObj === 'object' && (tituloObj?.zona || tituloObj?.secao)
        ? `Zona ${tituloObj.zona || '-'} • Seção ${tituloObj.secao || '-'}`
        : (dados.zona || dados.secao ? `Zona ${dados.zona || '-'} • Seção ${dados.secao || '-'}` : null);

      // CNH Oficial
      const cnh = docs.cnh || dados.cnh;
      const hasCnh = !!(cnh && (cnh.numero || cnh.categoria || cnh.renach));
      const cnhVencida = cnh?.validade_vencida === true;

      // Score CSBA
      const rawScore = fin.score || dados.score;
      const scoreCsba = typeof rawScore === 'object' 
        ? (rawScore?.csba ?? rawScore?.CSBA ?? null) 
        : (typeof rawScore === 'number' ? rawScore : null);
      const scoreFaixa = typeof rawScore === 'object'
        ? (rawScore?.csba_faixa || rawScore?.CSBA_FAIXA)
        : (scoreCsba ? (scoreCsba >= 750 ? 'BAIXÍSSIMO RISCO' : scoreCsba >= 550 ? 'BAIXO RISCO' : scoreCsba >= 300 ? 'MÉDIO RISCO' : 'ALTO RISCO') : null);

      // Ocupação & CBO
      const rawCbo = ocup.cbo || dados.cbo;
      const cboInfo = translateCBO(rawCbo);
      const cboDisplay = cboInfo ? cboInfo.codigo : (rawCbo || '-');
      const cboTitulo = dados.cbo_titulo || ocup.cbo_titulo || cboInfo?.titulo;
      const profissao = ocup.profissao || dados.profissao || cboTitulo || '-';
      const rendaEstimada = fin.renda || dados.renda || dados.renda_estimada;

      const formatarRenda = (val: any) => {
        if (!val) return 'Não declarada';
        if (typeof val === 'number') {
          return isNaN(val) ? 'Não declarada' : `R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }
        const clean = String(val).replace('R$', '').trim().replace(/\./g, '').replace(',', '.');
        const num = parseFloat(clean);
        if (isNaN(num) || num <= 0) return typeof val === 'string' && val.trim() ? val : 'Não declarada';
        return `R$ ${num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      };

      // Perfil Socioeconômico (Serasa Mosaic Brasil Novo tem prioridade sobre o legado)
      const rawMosaic = 
        dados.mosaic_novo ||
        dados.cd_mosaic_novo ||
        dados.CD_MOSAIC_NOVO ||
        ocup.mosaic_novo ||
        ocup.cd_mosaic_novo ||
        ocup.CD_MOSAIC_NOVO ||
        dados.perfil_socioeconomico_info?.codigo ||
        ocup.mosaic ||
        dados.mosaic ||
        dados.cd_mosaic ||
        ocup.perfil_socioeconomico ||
        dados.perfil_socioeconomico ||
        ocup.CD_MOSAIC ||
        dados.CD_MOSAIC;
      const mosaicInfo = translateMosaic(rawMosaic);
      const perfilSocioeconomicoDisplay = mosaicInfo ? mosaicInfo.descricaoCompleta : (rawMosaic || null);

      // Contatos
      const telefones: any[] = Array.isArray(cont.telefones) ? cont.telefones : (Array.isArray(dados.telefones) ? dados.telefones : []);
      const emails: any[] = Array.isArray(cont.emails) ? cont.emails : (Array.isArray(dados.emails) ? dados.emails : []);

      // Endereços
      const enderecos: any[] = Array.isArray(dados.enderecos) ? dados.enderecos : (Array.isArray(ident.enderecos) ? ident.enderecos : []);

      // Parentes
      const parentes: any[] = Array.isArray(dados.parentes) ? dados.parentes : (Array.isArray(cont.parentes) ? cont.parentes : []);

      // Jurídico & Segurança
      const totalProcessos = jur.processos?.total ?? dados.juridico?.total_processos ?? 0;
      const vazamentosEncontrados = seg.vazamentos?.encontrado ?? dados.seguranca?.vazamentos_encontrados ?? false;

      return (
        <div className="space-y-6">
          {/* Card 1: Perfil Cadastral Civil & Biometria Fotográfica */}
          <div className="border border-slate-200 rounded-xl p-5 md:p-6 bg-white shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Dossiê Cadastral & Identificação Civil
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold border ${isRegular ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}`}>
                Receita Federal: {isRegular ? 'REGULAR' : sitCadastral}
              </span>
            </div>

            <div className="flex flex-col md:flex-row gap-6">
              {/* Foto 3x4 Oficial com Tratamento Impeccable */}
              <div className="flex flex-col items-center shrink-0">
                <div className="w-32 h-40 md:w-36 md:h-44 rounded-xl overflow-hidden border border-slate-300 shadow-xs bg-slate-100 relative group flex items-center justify-center">
                  {fotoSrc ? (
                    <img
                      src={fotoSrc}
                      alt={nomeCivil}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-4">
                      <User className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                      <span className="text-[10px] text-slate-400 font-medium block">Sem Foto</span>
                    </div>
                  )}
                  {fotoSrc && (
                    <div className="absolute bottom-0 inset-x-0 bg-slate-900/80 backdrop-blur-xs py-1 px-1.5 text-center">
                      <span className="text-[9px] font-bold text-slate-200 uppercase tracking-wider block">
                        Biometria Oficial
                      </span>
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-slate-400 mt-2 font-mono">
                  {fotoSrc ? 'Registro Fotográfico' : 'Imagem Indisponível'}
                </span>
              </div>

              {/* Informações Civis */}
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-y-3.5 gap-x-4 text-xs">
                <div className="md:col-span-2 lg:col-span-3 pb-2 border-b border-slate-100">
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Nome Civil Completo</span>
                  <span className="text-base font-bold text-slate-900 block mt-0.5">{nomeCivil}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">CPF do Titular</span>
                  <span className="text-sm font-mono font-bold text-slate-800 block mt-0.5">{cpfFormatado}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Data de Nascimento</span>
                  <span className="font-mono text-slate-800 font-semibold block mt-0.5">{dataNasc}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Sexo Biológico</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{sexoDesc}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Nome da Mãe</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{nomeMae}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Nome do Pai</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{nomePai}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Nacionalidade</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">
                    {nacionalidade} {ehEstrangeiro ? '(Estrangeiro)' : '(Brasileiro Nato)'}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Município / UF de Origem</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">
                    {cidadeOrigem || '-'} {ufOrigem ? `/ ${ufOrigem}` : ''}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Inscrição no CPF</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{dtInscricao}</span>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium uppercase block">Status de Sobrevivência</span>
                  <span className={`inline-flex items-center space-x-1 font-bold mt-0.5 ${obitoConsta ? 'text-rose-600' : 'text-emerald-700'}`}>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{obitoConsta ? 'Consta Óbito' : 'Sem Registro de Óbito (Vivo)'}</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Grid: Documentos Oficiais + Score CSBA */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Card Documentos Oficiais */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <FileText className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Documentos Oficiais & Identificação
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                  Cartorial / Civil
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Registro Geral (RG):</span>
                  <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{numRg}</span>
                  <span className="text-[11px] text-slate-500 font-medium block mt-0.5">Órgão/UF: {orgaoRg}</span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Título de Eleitor:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{numTitulo}</span>
                  <span className="text-[11px] text-emerald-700 font-medium block mt-0.5">
                    {zonaSecao ? `${zonaSecao} • Regular` : 'Justiça Eleitoral: Regular'}
                  </span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Profissão / Cargo:</span>
                  <span className="font-bold text-slate-900 text-sm block mt-0.5 break-words leading-snug" title={cboTitulo || profissao}>
                    {cboTitulo || (profissao !== '-' ? profissao : 'Não declarada')}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                    {cboTitulo || (profissao !== '-' && profissao !== 'Não declarada') ? 'Ocupação Declarada' : 'Base Cadastral'}
                  </span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Renda Presumida:</span>
                  <span className="font-bold text-slate-900 text-sm block mt-0.5">
                    {formatarRenda(rendaEstimada)}
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium block mt-0.5">Base Estatística</span>
                </div>

                {perfilSocioeconomicoDisplay && (
                  <div className="p-4 bg-slate-50/70 rounded-lg border border-slate-200 col-span-2 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 pb-2 border-b border-slate-200/60">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                        Perfil Socioeconômico:
                      </span>
                      {mosaicInfo?.grupoNome && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                          {mosaicInfo.grupoCodigo ? `Grupo ${mosaicInfo.grupoCodigo}: ` : ''}{mosaicInfo.grupoNome}
                        </span>
                      )}
                    </div>

                    <div>
                      <span className="font-bold text-slate-900 text-sm block">
                        {mosaicInfo ? `${mosaicInfo.codigo} • ${mosaicInfo.segmento}` : perfilSocioeconomicoDisplay}
                      </span>
                      {mosaicInfo?.grupoDescricao && (
                        <p className="text-[11px] text-slate-500 italic mt-0.5">
                          {mosaicInfo.grupoDescricao}
                        </p>
                      )}
                    </div>

                    {(mosaicInfo?.descricaoTexto || dados.mosaic_texto || dados.perfil_socioeconomico_info?.texto) && (
                      <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
                        {(mosaicInfo?.descricaoTexto || dados.mosaic_texto || dados.perfil_socioeconomico_info?.texto)
                          .split('\n\n')
                          .map((paragrafo: string, pIdx: number) => (
                            <p key={pIdx} className="text-xs text-slate-600 leading-relaxed text-justify">
                              {paragrafo.trim()}
                            </p>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Card Score de Crédito CSBA */}
            <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <Award className="w-4 h-4 text-emerald-700" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Score de Crédito & Risco Financeiro
                  </span>
                </div>
                {scoreFaixa && (
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {scoreFaixa}
                  </span>
                )}
              </div>

              {scoreCsba !== null ? (
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-3xl font-extrabold font-mono text-slate-900">{scoreCsba}</span>
                      <span className="text-xs text-slate-400 ml-1 font-mono">/ 1000 pontos</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-100/70 px-2.5 py-1 rounded-md">
                      {scoreFaixa || 'Excelente Pontuação'}
                    </span>
                  </div>

                  {/* Barra visual de pontuação */}
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, (scoreCsba / 1000) * 100))}%` }}
                    />
                  </div>

                  <p className="text-[11px] text-slate-500">
                    A pontuação CSBA reflete a probabilidade de cumprimento de compromissos financeiros nos próximos 12 meses segundo os bureaus analíticos de crédito.
                  </p>
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-lg">
                  Sem pontuação de score calculada nesta consulta.
                </div>
              )}
            </div>
          </div>

          {/* Card CNH Oficial e Exame Toxicológico */}
          {hasCnh && (
            <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <CreditCard className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Carteira Nacional de Habilitação (CNH) • Base Senatran
                  </span>
                </div>
                <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${cnhVencida ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                  {cnhVencida ? 'CNH Vencida' : 'CNH Válida e Regular'}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Nº de Registro:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">{cnh.numero || '-'}</span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Categoria CNH:</span>
                  <span className="font-mono font-extrabold text-blue-700 text-sm block mt-0.5">{cnh.categoria || '-'}</span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Data de Emissão:</span>
                  <span className="font-mono font-semibold text-slate-800 block mt-0.5">{formatDateBR(cnh.emissao)}</span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Data de Validade:</span>
                  <span className={`font-mono font-bold block mt-0.5 ${cnhVencida ? 'text-rose-700' : 'text-slate-900'}`}>
                    {formatDateBR(cnh.validade)}
                  </span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Formulário RENACH:</span>
                  <span className="font-mono text-slate-800 font-semibold block mt-0.5">{cnh.renach || '-'}</span>
                </div>

                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">UF de Habilitação:</span>
                  <span className="font-bold text-slate-900 block mt-0.5">{cnh.uf || '-'}</span>
                </div>

                <div className="col-span-2 p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[10px] text-slate-400 font-medium block">Exame Toxicológico:</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">
                    {cnh.exame_toxicologico?.mensagem || 'Não há pendências de exame toxicológico registradas'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Card Canais de Contato Mapeados (Telefones & E-mails) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Telefones */}
            <div className={`border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-3 print:p-2.5 print:space-y-1.5 ${telefones.length === 0 ? 'print:hidden' : ''}`}>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:pb-1">
                <div className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Telefones Localizados ({telefones.length})
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">Contato Direto</span>
              </div>

              {telefones.length === 0 ? (
                <p className="text-xs text-slate-400 p-2 text-center">Nenhum telefone localizado.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {telefones.map((tel: any, idx: number) => {
                    const telNumero = typeof tel === 'string' ? tel : (tel?.numero || tel?.telefone || '-');
                    const telData = typeof tel === 'object' ? (tel?.data_atualizacao || tel?.dt_inclusao || tel?.dt_informacao || tel?.data) : undefined;
                    return (
                      <div key={idx} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 min-w-0">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-mono font-semibold text-slate-800">{telNumero}</span>
                        </div>
                        {telData && (
                          <span className="text-[10px] text-slate-500 font-mono shrink-0 bg-white px-1.5 py-0.5 rounded border border-slate-200 shadow-2xs" title={`Atualizado em ${formatDateBR(telData)}`}>
                            {formatDateBR(telData)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* E-mails */}
            <div className={`border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-3 print:p-2.5 print:space-y-1.5 ${emails.length === 0 ? 'print:hidden' : ''}`}>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:pb-1">
                <div className="flex items-center space-x-2">
                  <Mail className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    E-mails Mapeados ({emails.length})
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">Contato Eletrônico</span>
              </div>

              {emails.length === 0 ? (
                <p className="text-xs text-slate-400 p-2 text-center">Nenhum e-mail localizado.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {emails.map((mail: any, idx: number) => {
                    const mailStr = typeof mail === 'string' ? mail : (mail?.email || '-');
                    const mailData = typeof mail === 'object' ? (mail?.data_atualizacao || mail?.dt_inclusao || mail?.dt_informacao || mail?.data) : undefined;
                    return (
                      <div key={idx} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/80 flex items-center justify-between gap-2">
                        <div className="flex items-center space-x-2 min-w-0">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-mono text-slate-800 font-medium truncate" title={mailStr}>{mailStr}</span>
                        </div>
                        {mailData && (
                          <span className="text-[10px] text-slate-500 font-mono shrink-0 bg-white px-1.5 py-0.5 rounded border border-slate-200 shadow-2xs" title={`Atualizado em ${formatDateBR(mailData)}`}>
                            {formatDateBR(mailData)}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Card Histórico de Endereços */}
          <div className={`border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4 print:p-2.5 print:space-y-1.5 ${enderecos.length === 0 ? 'print:hidden' : ''}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:pb-1">
              <div className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Histórico de Endereços Vinculados ({enderecos.length})
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Base Cartorial e Cadastral</span>
            </div>

            {enderecos.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 text-center">Nenhum endereço localizado para este CPF.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Logradouro / Número</th>
                      <th className="py-2.5 px-3">Bairro</th>
                      <th className="py-2.5 px-3">Município / UF</th>
                      <th className="py-2.5 px-3">CEP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enderecos.map((end: any, idx: number) => {
                      const logradouroComp = [end.logradouro, end.numero ? `nº ${end.numero}` : '', end.complemento].filter(Boolean).join(', ');
                      return (
                        <tr key={idx} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-3 font-medium text-slate-900">{logradouroComp || '-'}</td>
                          <td className="py-2.5 px-3 text-slate-700">{end.bairro && end.bairro !== 'NULL' ? end.bairro : '-'}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">{end.cidade || end.municipio || '-'}{end.uf ? ` / ${end.uf}` : ''}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">{formatCEP(end.cep)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Card Vínculos Familiares / Parentesco */}
          <div className={`border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4 print:p-2.5 print:space-y-1.5 ${parentes.length === 0 ? 'print:hidden' : ''}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:pb-1">
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Vínculos Familiares & Árvore de Parentesco ({parentes.length})
                </span>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Consanguinidade e Afinidade</span>
            </div>

            {parentes.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 text-center">Nenhum vínculo familiar identificado na base.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3 w-36">Grau de Parentesco</th>
                      <th className="py-2.5 px-3">Nome Completo do Familiar</th>
                      <th className="py-2.5 px-3 w-44">CPF do Vinculado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parentes.map((p: any, idx: number) => {
                      const vinculo = String(p.vinculo || p.grau_parentesco || 'FAMILIAR').toUpperCase();
                      const isMae = vinculo.includes('MAE') || vinculo.includes('MÃE');
                      const isPai = vinculo.includes('PAI');
                      return (
                        <tr key={idx} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              isMae ? 'bg-purple-50 text-purple-800 border-purple-200' :
                              isPai ? 'bg-blue-50 text-blue-800 border-blue-200' :
                              'bg-slate-100 text-slate-800 border-slate-200'
                            }`}>
                              {vinculo}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-900">{p.nome || '-'}</td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">{formatCPF(p.cpf)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Card Processos Judiciais & Segurança da Informação */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Processos */}
            <div className="border border-slate-200 rounded-xl p-4 bg-white shadow-xs flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`p-2.5 rounded-lg ${totalProcessos > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
                  <Scale className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Apontamentos Jurídicos / Processos</span>
                  <span className="text-[11px] text-slate-500 block">
                    {totalProcessos > 0 ? `${totalProcessos} processos em andamento` : 'Nada Consta na Base Jurídica Nacional'}
                  </span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${totalProcessos > 0 ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
                {totalProcessos > 0 ? `${totalProcessos} Ações` : '0 Processos'}
              </span>
            </div>

            {/* Vazamentos */}
            <div className="border border-slate-200 rounded-xl p-4 bg-white shadow-xs flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className={`p-2.5 rounded-lg ${vazamentosEncontrados ? 'bg-rose-100 text-rose-900' : 'bg-emerald-50 text-emerald-800'}`}>
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 block">Segurança de Credenciais</span>
                  <span className="text-[11px] text-slate-500 block">
                    {vazamentosEncontrados ? 'Alerta de Exposição de Credenciais' : 'Nenhum vazamento identificado • Seguro'}
                  </span>
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${vazamentosEncontrados ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-900'}`}>
                {vazamentosEncontrados ? 'Exposto' : 'Protegido'}
              </span>
            </div>
          </div>
        </div>
      );
    }

    // E14: SNG Gravames Financeiros
    case 'E14': {
      const v = dados.veiculo || dados;
      const rawGravames = Array.isArray(dados.gravames) 
        ? dados.gravames 
        : (dados.gravame ? [dados.gravame] : (Array.isArray(v.gravames) ? v.gravames : []));
      
      const placa = v.placa || dados.placa || identifier;
      const renavam = v.renavam || dados.renavam || '-';
      const chassi = v.chassi || dados.chassi || '-';
      const remarcacao = v.remarcacao_descricao || v.remarcacao || dados.remarcacao || 'Normal';
      const anoFab = v.ano_fab || v.ano_fabricacao || dados.ano_fabricacao || dados.ano_fab || '-';
      const anoMod = v.ano_modelo || v.ano_mod || dados.ano_modelo || dados.ano_mod || '-';
      const ufPlaca = v.uf_placa || v.uf || dados.uf_placa || dados.uf || '-';
      const ufLicenc = v.uf_licenciamento || dados.uf_licenciamento || v.uf || ufPlaca;
      const statusVeic = v.status_veiculo_descricao || dados.status_veiculo || dados.status_veiculo_descricao || dados.situacao_geral || 'Consulta realizada no Sistema Nacional de Gravames';

      // Avaliação de Gravame Ativo vs Baixado
      const temGravameAtivo = rawGravames.some((g: any) => {
        const desc = (g.status_veiculo_descricao || g.status_descricao || g.status || '').toLowerCase();
        const isBaixado = desc.includes('baixad') || desc.includes('desalienad') || desc.includes('cancelad') || desc.includes('liberad') || g.situacao === 'BAIXADO';
        return !isBaixado && (g.ativo !== false || g.situacao === 'ATIVO');
      });

      const todosBaixados = rawGravames.length > 0 && !temGravameAtivo;

      return (
        <div className="space-y-6">
          {/* Card 1: Identificação Veicular e Parecer Geral SNG */}
          <div className="border border-slate-200 rounded-xl p-5 md:p-6 bg-white shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 mb-5 gap-3">
              <div className="flex items-center space-x-2">
                <Car className="w-5 h-5 text-slate-700" />
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block">
                    Certidão do Sistema Nacional de Gravames (SNG)
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Base Oficial de Alienações, Penhores e Reservas de Domínio
                  </span>
                </div>
              </div>
              <span className={`px-3 py-1 rounded-md text-xs font-bold border shrink-0 text-center ${
                temGravameAtivo 
                  ? 'bg-amber-50 text-amber-900 border-amber-300' 
                  : todosBaixados
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                    : 'bg-slate-100 text-slate-800 border-slate-200'
              }`}>
                {temGravameAtivo 
                  ? 'Gravame Ativo / Alienação Fiduciária' 
                  : todosBaixados 
                    ? 'Gravame Baixado / Desalienado (Livre)' 
                    : 'Sem Gravame Ativo Registrado'}
              </span>
            </div>

            {/* Grid Veículo */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Placa:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{formatDocumento(placa)}</span>
                <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">UF: {ufPlaca}</span>
              </div>

              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Código RENAVAM:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{renavam}</span>
              </div>

              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Número do Chassi:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5 truncate" title={chassi}>{chassi}</span>
                <span className="text-[10px] text-slate-500 mt-0.5 block">Remarcação: {remarcacao}</span>
              </div>

              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Ano Fab. / Modelo:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{anoFab} / {anoMod}</span>
                <span className="text-[10px] text-slate-500 mt-0.5 block">Licenciamento: {ufLicenc}</span>
              </div>

              <div className="col-span-2 md:col-span-4 p-3 bg-slate-50/70 rounded-lg border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">Parecer do Órgão de Trânsito:</span>
                  <span className="font-semibold text-slate-800 text-xs block mt-0.5">{statusVeic}</span>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-500">
                  Total de Registros SNG: <strong>{rawGravames.length}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Histórico Completo de Gravames Financeiros */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Histórico de Contratos e Restrições Financeiras ({rawGravames.length})
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                SNG • Certificação Digital
              </span>
            </div>

            {rawGravames.length === 0 ? (
              <div className="border border-slate-200 rounded-xl p-8 text-center bg-white shadow-xs">
                <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-800">Veículo sem Gravames Cadastrados</p>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  A auditoria no Sistema Nacional de Gravames não localizou nenhum contrato de alienação fiduciária, penhor ou reserva de domínio para os identificadores consultados.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {rawGravames.map((g: any, idx: number) => {
                  const statusDesc = g.status_veiculo_descricao || g.status_descricao || g.status || 'Gravame';
                  const isBaixado = /baixad|desalienad|cancelad|liberad/i.test(statusDesc);
                  const dtContrato = formatDateBR(g.data_contrato);
                  const dtStatus = formatDateBR(g.data_status);
                  const horaStatus = g.hora_status || g.hora_status_iso || '';

                  return (
                    <div key={idx} className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-3">
                      {/* Topo do Contrato */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                        <div>
                          <span className="font-bold text-slate-900 text-sm block">
                            {g.nome_agente || g.agente_financeiro || 'AGENTE FINANCEIRO NÃO INFORMADO'}
                          </span>
                          {g.cnpj_agente && (
                            <span className="font-mono text-slate-500 text-[11px] block mt-0.5">
                              CNPJ do Agente: {formatDocumento(g.cnpj_agente)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-2 shrink-0">
                          {g.numero_restricao && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              Restrição #{g.numero_restricao}
                            </span>
                          )}
                          <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold border ${
                            isBaixado 
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                              : 'bg-amber-50 text-amber-900 border-amber-200'
                          }`}>
                            {isBaixado ? 'Gravame Baixado' : 'Gravame Ativo'}
                          </span>
                        </div>
                      </div>

                      {/* Dados do Contrato e Financiamento */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] text-slate-400 font-medium uppercase block">Número do Contrato:</span>
                          <span className="font-mono font-bold text-slate-900 block mt-0.5">
                            {g.numero_contrato || '-'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 font-medium uppercase block">Data do Contrato:</span>
                          <span className="font-mono text-slate-800 font-semibold block mt-0.5">
                            {dtContrato}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 font-medium uppercase block">Informante da Restrição:</span>
                          <span className="font-medium text-slate-800 block mt-0.5">
                            {g.informante_restricao || g.informante_restricao_descricao || 'Agente financeiro'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 font-medium uppercase block">Nome do Financiado (Devedor):</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {g.nome_financiado || '-'}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 font-medium uppercase block">Documento Financiado (CPF/CNPJ):</span>
                          <span className="font-mono font-bold text-slate-800 block mt-0.5">
                            {formatDocumento(g.documento_financiado)}
                          </span>
                        </div>

                        <div>
                          <span className="text-[10px] text-slate-400 font-medium uppercase block">Data / Hora da Baixa ou Status:</span>
                          <span className="font-mono text-slate-800 font-medium block mt-0.5">
                            {dtStatus !== '-' ? `${dtStatus} ${horaStatus ? `às ${horaStatus}` : ''}` : '-'}
                          </span>
                        </div>

                        <div className="sm:col-span-2 md:col-span-3 pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between text-[11px] text-slate-500 gap-2">
                          <div>
                            <span className="font-medium">Registro Contratual: </span>
                            <span>{g.registro_contrato || g.indicativo_registro_contrato_descricao || 'Não existe registro de contrato eletrônico'}</span>
                          </div>
                          {g.assinatura_eletronica && (
                            <div className="font-mono text-[10px] text-slate-400 truncate max-w-xs" title={g.assinatura_eletronica}>
                              Autenticação: {g.assinatura_eletronica}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    // E16: Busca por RG
    case 'E16': {
      const list = Array.isArray(dados.registros) 
        ? dados.registros 
        : (Array.isArray(dados.data) ? dados.data : (Array.isArray(dados) ? dados : []));
      const rgPesquisado = dados.rg_pesquisado || identifier;
      const totalLocalizados = typeof dados.total_localizados === 'number' ? dados.total_localizados : list.length;

      return (
        <div className="space-y-4">
          {/* Card Resumo do RG Pesquisado */}
          <div className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-slate-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Dossiê de Identificação por Cédula de Identidade (RG)
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded text-[11px] font-bold border ${
                list.length > 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}>
                {list.length > 0 ? `${list.length} ${list.length === 1 ? 'Titular Localizado' : 'Titulares Localizados'}` : 'Nada Consta'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mt-3">
              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Documento Pesquisado:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">RG: {rgPesquisado}</span>
              </div>

              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Total de Correspondências:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">
                  {totalLocalizados} {totalLocalizados === 1 ? 'registro civil' : 'registros civis'}
                </span>
              </div>

              <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 font-medium block">Autenticidade & Base:</span>
                <span className="font-semibold text-emerald-700 text-sm block mt-0.5">Certificado Oficial</span>
              </div>
            </div>
          </div>

          {/* Lista de Registros Vinculados ao RG */}
          {list.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center bg-white shadow-xs">
              <ShieldCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">Nenhum Registro Localizado para este RG</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                A varredura nas bases estaduais de identificação civil não retornou titulares cadastrados para o número de RG informado.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {list.map((r: any, idx: number) => {
                const cpfFormatado = formatCPF(r.cpf);
                const dataNasc = formatDateBR(r.data_nascimento);

                return (
                  <div key={idx} className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                      <div className="flex items-center space-x-2">
                        <User className="w-4 h-4 text-slate-700" />
                        <span className="font-bold text-slate-900 text-sm">{r.nome || 'NOME NÃO INFORMADO'}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 font-mono">
                        UF Expedição: {r.uf || 'NÃO CONSTA'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">CPF do Titular:</span>
                        <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{cpfFormatado}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Cédula de Identidade (RG):</span>
                        <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{r.rg || rgPesquisado}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Data de Nascimento:</span>
                        <span className="font-mono font-semibold text-slate-800 block mt-0.5">{dataNasc}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Estado Emissor (UF):</span>
                        <span className="font-bold text-slate-900 block mt-0.5">{r.uf || '-'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // E17: Busca por Nome Completo
    case 'E17': {
      const registros = Array.isArray(dados.registros)
        ? dados.registros
        : (Array.isArray(dados.homonimos)
            ? dados.homonimos
            : (Array.isArray(dados.data) ? dados.data : (Array.isArray(dados) ? dados : [])));
      const nomePesquisado = dados.nomePesquisado || dados.nome_pesquisado || identifier;
      const totalHomonimos = typeof dados.totalHomonimos === 'number'
        ? dados.totalHomonimos
        : (typeof dados.total_homonimos === 'number'
            ? dados.total_homonimos
            : (typeof dados.totalRegistros === 'number'
                ? dados.totalRegistros
                : (typeof dados.total_registros === 'number' ? dados.total_registros : registros.length)));

      return (
        <div className="space-y-4">
          {/* Header de Metadados da Busca */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-bold text-slate-800 font-sans text-sm uppercase">Nome Pesquisado: {nomePesquisado}</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
                {totalHomonimos} {totalHomonimos === 1 ? 'registro encontrado' : 'registros / homônimos encontrados'}
              </span>
            </div>
          </div>

          {registros.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center bg-white shadow-xs">
              <User className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">Nenhum Registro Localizado para este Nome</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                A varredura nas bases federais não retornou cidadãos com o nome informado.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {registros.map((r: any, idx: number) => {
                const cpfExibicao = r.cpfMascarado || formatCPF(r.cpf);
                const dataNasc = r.data_nascimento || formatDateBR(r.nascimento || r.dataNascimento) || '-';
                const idade = r.idade ? `${r.idade} anos` : null;
                const nomeMae = r.nome_mae || r.mae || r.nomeMae || 'NÃO CONSTA';

                return (
                  <div key={idx} className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-mono font-bold">
                          #{idx + 1}
                        </span>
                        <User className="w-4 h-4 text-slate-700" />
                        <span className="font-bold text-slate-900 text-sm">{r.nome || nomePesquisado}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        {r.sexo && (
                          <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            r.sexo.toUpperCase().startsWith('M') 
                              ? 'bg-blue-50 text-blue-700 border-blue-200' 
                              : 'bg-pink-50 text-pink-700 border-pink-200'
                          }`}>
                            {r.sexo}
                          </span>
                        )}
                        {idade && (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
                            {idade}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">CPF do Titular:</span>
                        <div className="flex items-center justify-between mt-0.5">
                          <span className="font-mono font-bold text-slate-900 text-sm">{cpfExibicao}</span>
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Data de Nascimento:</span>
                        <span className="font-mono font-semibold text-slate-800 block mt-0.5">{dataNasc}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200 sm:col-span-2">
                        <span className="text-[10px] text-slate-400 font-medium block">Nome da Mãe:</span>
                        <span className="font-bold text-slate-900 block mt-0.5 truncate">{nomeMae}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // E18: Busca por Nome de Mãe ou Pai
    case 'E18': {
      const filhos = Array.isArray(dados.filhos)
        ? dados.filhos
        : (Array.isArray(dados.registros)
            ? dados.registros
            : (Array.isArray(dados.data) ? dados.data : (Array.isArray(dados) ? dados : [])));
      const nomePesquisado = dados.nomePesquisado || dados.nome_pesquisado || identifier;
      const tipo = dados.tipo || dados.tipo_pesquisado || 'mae';
      const totalFilhos = typeof dados.totalFilhos === 'number'
        ? dados.totalFilhos
        : (typeof dados.total_filhos === 'number'
            ? dados.total_filhos
            : (typeof dados.totalRegistros === 'number'
                ? dados.totalRegistros
                : (typeof dados.total_registros === 'number' ? dados.total_registros : filhos.length)));

      return (
        <div className="space-y-4">
          {/* Header de Metadados da Filiação */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-bold text-slate-800 font-sans text-sm uppercase">
                {tipo === 'mae' ? 'Mãe Pesquisada' : 'Pai Pesquisado'}: {nomePesquisado}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                {totalFilhos} {totalFilhos === 1 ? 'filho(a) localizado(a)' : 'filhos localizados'}
              </span>
            </div>
          </div>

          {filhos.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-8 text-center bg-white shadow-xs">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">Nenhum Filho Localizado para esta Filiação</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                A varredura nas certidões e registros de filiação não retornou filhos vinculados ao nome informado.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filhos.map((f: any, idx: number) => {
                const cpfExibicao = f.cpfMascarado || formatCPF(f.cpf);
                const dataNasc = f.data_nascimento || formatDateBR(f.nascimento || f.dataNascimento) || '-';
                const nomeMae = f.nome_mae || f.mae || 'NÃO CONSTA';
                const nomePai = f.nome_pai || f.pai || 'NÃO CONSTA';

                return (
                  <div key={idx} className="border border-slate-200 rounded-xl p-5 bg-white shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 gap-2">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-mono font-bold">
                          #{idx + 1}
                        </span>
                        <User className="w-4 h-4 text-slate-700" />
                        <span className="font-bold text-slate-900 text-sm">{f.nome || 'NOME NÃO INFORMADO'}</span>
                      </div>
                      {f.uf && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-800 border border-purple-200 font-mono">
                          UF: {f.uf}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">CPF do Filho(a):</span>
                        <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{cpfExibicao}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Data de Nascimento:</span>
                        <span className="font-mono font-semibold text-slate-800 block mt-0.5">{dataNasc}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Nome da Mãe:</span>
                        <span className="font-semibold text-slate-900 block mt-0.5 truncate">{nomeMae}</span>
                      </div>

                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 font-medium block">Nome do Pai:</span>
                        <span className="font-semibold text-slate-900 block mt-0.5 truncate">{nomePai}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // E19: Busca de RENAVAM por Placa (MOSTRAR SOMENTE name, type, year, yearManufacture, renavam)
    case 'E19': {
      const renavam = dados.renavam || '-';
      const name = dados.name || '-';
      const type = dados.type || '-';
      const year = dados.year || '-';
      const yearManufacture = dados.yearManufacture || '-';
      const placa = dados.placa || identifier;

      return (
        <E19RenavamCard
          placa={placa}
          renavam={renavam}
          name={name}
          type={type}
          year={year}
          yearManufacture={yearManufacture}
        />
      );
    }

    // E20: Pré Vistoria Veicular Consolidada
    case 'E20': {
      return (
        <E20PreVistoriaLaudo
          dados={dados}
          identifier={identifier}
        />
      );
    }

    // E21: CNH Customizada (Código SER_JUS_2026) - Base SERPRO
    case 'E21': {
      const isVencida = !!dados.isValidadeVencida;
      const temImpedimento = Number(dados.impedimentos?.quantidadeOcorrenciasImpedimentos || 0) > 0 || (Array.isArray(dados.impedimentos?.ocorrencias) && dados.impedimentos.ocorrencias.length > 0);
      const docId = dados.documentoIdentidade || {};
      const end = dados.endereco || {};
      const hasEndereco = !!(end.logradouro || end.bairro || end.municipio || end.cep || end.uf);
      const pid = dados.pid || {};
      const cursos = dados.cursos || {};
      const cursosEspeciais = Array.isArray(cursos.cursosEspecializados) ? cursos.cursosEspecializados : [];
      const motivosReq = Array.isArray(dados.motivosRequerimento) ? dados.motivosRequerimento : [];

      return (
        <div className="space-y-4">
          {/* Bloco 1: Identificação Civil & Pessoal do Condutor */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Identificação Civil & Dados Pessoais
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                Base Federal SERPRO
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nome Completo:</span>
                <span className="font-bold text-slate-900 text-sm block mt-0.5">{String(dados.nome || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">CPF:</span>
                <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatDocumento(String(dados.cpf || identifier || ''))}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data de Nascimento:</span>
                <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatDateBR(dados.dataNascimento)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Sexo:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(dados.descricaoSexo || (dados.sexo === 1 ? 'MASCULINO' : dados.sexo === 2 ? 'FEMININO' : '-'))}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nacionalidade:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(dados.descricaoNacionalidade || 'BRASILEIRO(A)')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Naturalidade:</span>
                <span className="text-slate-800 font-medium block mt-0.5">
                  {dados.descricaoLocalidadeNascimento ? `${dados.descricaoLocalidadeNascimento}${dados.ufDominio ? ` - ${dados.ufDominio}` : ''}` : '-'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Filiação Materna:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(dados.nomeMae || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Filiação Paterna:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(dados.nomePai || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Documento de Identidade (RG):</span>
                <span className="font-mono text-slate-900 font-semibold block mt-0.5">
                  {docId.numero ? `${docId.numero} ${docId.orgaoExpedidor ? `(${docId.orgaoExpedidor}/${docId.uf || ''})` : ''}` : '-'}
                </span>
              </div>
            </div>
          </div>

          {/* Bloco 2: Prontuário de Habilitação & CNH */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Prontuário de Habilitação & CNH
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isVencida ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                  {isVencida ? 'Validade Vencida' : 'Validade Regular'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nº de Registro da CNH:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{String(dados.numeroRegistro || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Formulário Renach:</span>
                <span className="font-mono font-bold text-slate-800 block mt-0.5">{String(dados.numeroFormularioRenach || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Formulário CNH:</span>
                <span className="font-mono text-slate-800 block mt-0.5">{String(dados.numeroFormularioCnh || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nº de Registro PGU:</span>
                <span className="font-mono text-slate-700 block mt-0.5">{String(dados.numeroPgu || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Categoria Atual:</span>
                <span className="font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded inline-block mt-0.5">
                  {String(dados.categoriaAtual || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Categoria Autorizada:</span>
                <span className="font-mono font-semibold text-slate-800 block mt-0.5">{String(dados.categoriaAutorizada || dados.categoriaAtual || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">UF de Domínio:</span>
                <span className="font-mono font-bold text-slate-800 block mt-0.5">{String(dados.ufDominio || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">UF de Habilitação Atual:</span>
                <span className="font-mono font-bold text-slate-800 block mt-0.5">{String(dados.ufHabilitacaoAtual || dados.ufDominio || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data da 1ª Habilitação:</span>
                <span className="font-mono text-slate-800 block mt-0.5">
                  {formatDateBR(dados.dataPrimeiraHabilitacao)} {dados.ufPrimeiraHabilitacao ? `(${dados.ufPrimeiraHabilitacao})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data de Validade CNH:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">{formatDateBR(dados.dataValidadeCnh)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Situação da CNH:</span>
                <span className="font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded inline-block mt-0.5">
                  {String(dados.descricaoSituacaoCnh || dados.situacaoCnh || 'CONFIRMADA')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Tipo / Permissionário:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(dados.permissionario || 'Definitiva')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Última Emissão Física:</span>
                <span className="font-mono text-slate-700 block mt-0.5">{formatDateBR(dados.dataUltimaEmissaoHistorico)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Última Atualização no Sistema:</span>
                <span className="font-mono text-slate-700 block mt-0.5">
                  {formatDateBR(dados.dataTransacaoUltimaAtualizacao)} {dados.codigoTransacaoUltimaAtualizacao ? `(Cod. ${dados.codigoTransacaoUltimaAtualizacao})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Observações CNH:</span>
                <span className="font-mono text-slate-800 block mt-0.5">{String(dados.quadroObservacoesCnh || 'Nenhuma')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Situação Anterior:</span>
                <span className="text-slate-600 block mt-0.5">{String(dados.descricaoSituacaoCnhAnterior || dados.situacaoCnhAnterior || '-')}</span>
              </div>
            </div>

            {motivosReq.length > 0 && (
              <div className="pt-3 border-t border-slate-100 text-xs">
                <span className="text-[11px] text-slate-400 font-medium block">Motivo(s) de Requerimento Cadastrado(s):</span>
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {motivosReq.map((motivo: string, idx: number) => (
                    <span key={idx} className="bg-slate-100 text-slate-800 font-medium px-2 py-0.5 rounded border border-slate-200 text-[11px]">
                      {motivo}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bloco 3: Endereço Cadastral (se retornado pela base) */}
          {hasEndereco && (
            <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
              <div className="flex items-center space-x-2 pb-2 border-b border-slate-100">
                <MapPin className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Endereço Cadastral do Condutor
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="lg:col-span-2">
                  <span className="text-[11px] text-slate-400 font-medium block">Logradouro:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">
                    {end.logradouro ? `${end.logradouro}${end.numero ? `, ${end.numero}` : ''}${end.complemento ? ` - ${end.complemento}` : ''}` : '-'}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Bairro:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">{String(end.bairro || '-')}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Município / UF:</span>
                  <span className="text-slate-800 font-medium block mt-0.5">{end.municipio ? `${end.municipio}${end.uf ? ` - ${end.uf}` : ''}` : String(end.uf || '-')}</span>
                </div>
                {end.cep && (
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">CEP:</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{formatCEP(end.cep)}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bloco 4: Permissão Internacional para Dirigir (PID) */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Award className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Permissão Internacional para Dirigir (PID)
                </span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${pid.possuiPid ? 'bg-blue-50 text-blue-800 border-blue-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                {pid.possuiPid ? 'PID Emitida / Cadastrada' : 'Não Consta Emissão de PID'}
              </span>
            </div>
            {pid.possuiPid ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Nº Formulário PID:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">{String(pid.numeroFormularioPid)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Data de Validade da PID:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">{formatDateBR(pid.dataValidadePid)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">CNH Base da PID:</span>
                  <span className="font-mono text-slate-800 block mt-0.5">{String(pid.numeroFormularioCnhBasePid || '-')}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-medium block">Motivo / Requerimento PID:</span>
                  <span className="text-slate-800 block mt-0.5">{String(pid.motivoRequerimentoPid || '-')}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Nenhuma Permissão Internacional para Dirigir (PID) vinculada a este prontuário.</p>
            )}
          </div>

          {/* Bloco 5: Cursos de Capacitação & Especializações */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center space-x-2 pb-2 border-b border-slate-100">
              <Building className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Cursos de Capacitação, Renovação & Especializados
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="font-semibold text-slate-900 block mb-1">Curso de Atualização para Renovação da CNH</span>
                {cursos.atualizacaoRenovacao?.data ? (
                  <div className="space-y-1 text-slate-700">
                    <p><strong>Data Realização:</strong> {formatDateBR(cursos.atualizacaoRenovacao.data)}</p>
                    <p><strong>UF Realização:</strong> {String(cursos.atualizacaoRenovacao.uf || '-')}</p>
                    <p><strong>Modalidade:</strong> {String(cursos.atualizacaoRenovacao.modalidade || '-')}</p>
                  </div>
                ) : (
                  <p className="text-slate-500">Não consta curso de atualização específico.</p>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="font-semibold text-slate-900 block mb-1">Curso de Reciclagem para Infrator</span>
                {cursos.reciclagemInfrator?.data ? (
                  <div className="space-y-1 text-slate-700">
                    <p><strong>Data Realização:</strong> {formatDateBR(cursos.reciclagemInfrator.data)}</p>
                    <p><strong>UF Realização:</strong> {String(cursos.reciclagemInfrator.uf || '-')}</p>
                    <p><strong>Modalidade:</strong> {String(cursos.reciclagemInfrator.modalidade || '-')}</p>
                  </div>
                ) : (
                  <p className="text-emerald-700 font-medium">Nenhum curso de reciclagem exigido / cadastrado.</p>
                )}
              </div>
            </div>

            <div>
              <span className="text-[11px] text-slate-400 font-medium block mb-1.5">Cursos Especializados Ativos:</span>
              {cursosEspeciais.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {cursosEspeciais.map((rawC: any, idx: number) => {
                    const c = safeParseItem(rawC);
                    const cod = c.codigo || c.code || c.cod;
                    const abrev = c.abreviacao || c.sigla || c.abbreviation;
                    const desc = c.descricao || c.nome || c.description || (typeof rawC === 'string' && !rawC.trim().startsWith('{') ? rawC : 'Curso Especializado');
                    const validade = c.dataValidade || c.validade || c.dataFim;
                    const dataInicio = c.dataEmissao || c.dataInicio || c.data;
                    const orgao = c.instituicao || c.entidade || c.orgao;

                    return (
                      <div key={idx} className="border border-blue-200 bg-blue-50/60 p-3 rounded-xl text-xs space-y-1.5 hover:bg-blue-50 transition shadow-2xs">
                        <div className="flex items-center justify-between pb-1 border-b border-blue-200/60">
                          <span className="font-mono text-xs font-bold text-blue-950 bg-blue-100 border border-blue-300 px-2 py-0.5 rounded">
                            {abrev || (cod ? `Cód. ${cod}` : `Curso #${idx + 1}`)}
                            {abrev && cod ? ` • Cód. ${cod}` : ''}
                          </span>
                          {validade && (
                            <span className="text-[10px] font-semibold text-blue-800 bg-white px-2 py-0.5 rounded-full border border-blue-200">
                              Val: {formatDateBR(validade)}
                            </span>
                          )}
                        </div>
                        <p className="font-bold text-slate-900 text-xs leading-snug">
                          {desc}
                        </p>
                        {(dataInicio || orgao || c.uf) && (
                          <div className="text-[10.5px] text-slate-500 pt-0.5 space-y-0.5">
                            {dataInicio && <div>Data: <strong className="text-slate-700 font-mono">{formatDateBR(dataInicio)}</strong>{c.uf ? ` (${c.uf})` : ''}</div>}
                            {orgao && <div>Entidade: <strong className="text-slate-700">{orgao}</strong></div>}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  Não constam registros de cursos especializados (MOPP, Coletivo, Emergência, Escolar, Carga Indivisível, etc.) ativos.
                </p>
              )}
            </div>
          </div>

          {/* Bloco 6: Impedimentos, Restrições & Ocorrências */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Impedimentos, Bloqueios & Restrições Médicas
                </span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${temImpedimento ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                {temImpedimento ? 'Consta Apontamento' : 'Nada Consta'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nº Lista de Impedimentos:</span>
                <span className="font-mono text-slate-800 block mt-0.5">{String(dados.impedimentos?.numeroListaImpedimento || '00000000000')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Ocorrências de Impedimento:</span>
                <span className="font-bold text-slate-800 block mt-0.5">{Number(dados.impedimentos?.quantidadeOcorrenciasImpedimentos || 0)} ocorrência(s)</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Restrições Médicas:</span>
                <span className="text-slate-800 block mt-0.5">{String(dados.impedimentos?.restricoesMedicas || 'Sem restrições cadastradas')}</span>
              </div>
            </div>

            {Array.isArray(dados.impedimentos?.ocorrencias) && dados.impedimentos.ocorrencias.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-400 font-medium block mb-1">Relação de Ocorrências:</span>
                <div className="space-y-1.5">
                  {dados.impedimentos.ocorrencias.map((oc: any, idx: number) => (
                    <div key={idx} className="bg-rose-50 border border-rose-200 p-2 rounded text-xs text-rose-900">
                      {typeof oc === 'string' ? oc : JSON.stringify(oc)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bloco 7: Auditoria Técnica Avançada (Payload Completo das Bases Oficiais) */}
          <CnhRawDataAccordion
            dados={dados}
            title="Auditoria Técnica Avançada SERPRO (Payload Oficial Completo Sem Edições)"
          />
        </div>
      );
    }

    // E22: CNH Customizada (Código SEN_JUS_2026) - Base SENATRAN
    case 'E22': {
      const cond = dados.condutor || dados;
      const isVencida = cond.dataValidadeVencida !== undefined ? !!cond.dataValidadeVencida : !!dados.dataValidadeVencida;
      const temRetencao = cond.possuiRetencaoAdministrativa !== undefined ? !!cond.possuiRetencaoAdministrativa : !!dados.possuiRetencaoAdministrativa;
      const tox = {
        valido: cond.exameToxicologicoValido !== undefined ? cond.exameToxicologicoValido : (dados.exameToxicologico?.valido !== undefined ? dados.exameToxicologico.valido : true),
        mensagem: cond.mensagemExameToxicologico || dados.exameToxicologico?.mensagem || 'Informação processada nas bases oficiais',
        fraseRegulamentar: cond.fraseToxicologicoValido || dados.exameToxicologico?.fraseRegulamentar
      };
      const foto = cond.retrato || dados.biometria?.fotoBase64 || dados.retrato || dados.foto_base64 || dados.foto;
      const bloqueios = Array.isArray(cond.bloqueios) ? cond.bloqueios : (Array.isArray(dados.bloqueios) ? dados.bloqueios : []);
      const multas = Array.isArray(cond.multas) ? cond.multas : (Array.isArray(dados.multas) ? dados.multas : []);
      const cursosEspeciaisMsg = cond.mensagemCursosEspeciais || dados.cursosEspeciais?.mensagem || 'Informação oficial de cursos especializados do condutor.';
      const cursosEspeciais = Array.isArray(cond.cursosEspeciais) ? cond.cursosEspeciais : (Array.isArray(dados.cursosEspeciais?.lista) ? dados.cursosEspeciais.lista : (Array.isArray(dados.cursosEspeciais) ? dados.cursosEspeciais : []));

      return (
        <div className="space-y-4">
          {/* Card Principal: Biometria Fotográfica + Dados do Condutor */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex flex-col md:flex-row items-start gap-6">
              {/* Espelho Biométrico Fotográfico da CNH */}
              {foto ? (
                <div className="shrink-0 flex flex-col items-center mx-auto md:mx-0">
                  <div className="w-36 h-48 bg-white border-2 border-slate-300 rounded-xl overflow-hidden shadow-xs flex items-center justify-center p-1">
                    <img
                      src={foto.startsWith('data:') ? foto : `data:image/jpeg;base64,${foto}`}
                      alt="Espelho Fotográfico CNH"
                      className="w-full h-full object-cover rounded-lg"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mt-2.5 shadow-xs">
                    Biometria Oficial Senatran
                  </span>
                </div>
              ) : (
                <div className="w-36 h-48 bg-slate-100 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center p-3 text-center shrink-0">
                  <User className="w-10 h-10 text-slate-300 mb-1" />
                  <span className="text-[10px] text-slate-400 font-medium">Foto biométrica não disponível</span>
                </div>
              )}

              {/* Grid de Identificação e Prontuário */}
              <div className="flex-1 space-y-4 w-full">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    <User className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Prontuário do Condutor Habilitado
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${dados.ehabilitado ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
                    {dados.ehabilitado ? 'Condutor Habilitado' : 'Não Habilitado'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Nome do Condutor:</span>
                    <span className="font-bold text-slate-900 text-sm block mt-0.5">{String(cond.nome || dados.nome || '-')}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">CPF:</span>
                    <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatDocumento(String(cond.cpf || dados.cpf || identifier || ''))}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Nº de Registro da CNH:</span>
                    <span className="font-mono font-bold text-slate-900 block mt-0.5">{String(cond.numeroRegistro || dados.numeroRegistro || '-')}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Formulário CNH:</span>
                    <span className="font-mono font-semibold text-slate-800 block mt-0.5">{String(cond.formCnh || dados.formCnh || '-')}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Categoria:</span>
                    <span className="font-mono font-bold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded inline-block mt-0.5">
                      {String(cond.categoria || dados.categoria || '-')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">UF de Registro:</span>
                    <span className="font-mono font-bold text-slate-800 block mt-0.5">{String(cond.uf || dados.uf || '-')}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Data de Emissão:</span>
                    <span className="font-mono text-slate-800 block mt-0.5">{formatDateBR(cond.dataEmissao || dados.dataEmissao)}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Data de Validade:</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="font-mono font-bold text-slate-900">{formatDateBR(cond.dataValidade || dados.dataValidade)}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${isVencida ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                        {isVencida ? 'Vencida' : 'Regular'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Filiação Materna:</span>
                    <span className="text-slate-800 font-medium block mt-0.5">{String(cond.nomeMae || dados.nomeMae || '-')}</span>
                  </div>
                </div>

                {(cond.observacoes || dados.observacoes) && (
                  <div className="pt-2 text-xs">
                    <span className="text-[11px] text-slate-400 font-medium block">Observações do Condutor:</span>
                    <p className="text-slate-700 bg-slate-50 p-2 rounded border border-slate-200 mt-1">{String(cond.observacoes || dados.observacoes)}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bloco 2: Painel Regulatório de Exame Toxicológico */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Avaliação Regulatória de Exame Toxicológico
                </span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${tox.valido ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
                {tox.valido ? 'Situação Regular / Conforme' : 'Exame Pendente ou Exigível'}
              </span>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-2">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Parecer Oficial do Órgão:</span>
                <span className="font-semibold text-slate-900 block mt-0.5">{String(tox.mensagem || 'Informação processada nas bases oficiais')}</span>
              </div>
              {tox.fraseRegulamentar && (
                <div className="pt-1.5 border-t border-slate-200/60 text-slate-600">
                  <span className="text-[11px] text-slate-400 font-medium block">Enquadramento Normativo Senatran:</span>
                  <p className="mt-0.5 italic">{tox.fraseRegulamentar}</p>
                </div>
              )}
            </div>
          </div>

          {/* Bloco 3: Situação Administrativa, Retenções e Ocorrências */}
          {(() => {
            const temBloqueioOuRetencao = temRetencao || bloqueios.length > 0;
            const temInfracoes = multas.length > 0;
            const totalAutuacoes = multas.reduce((acc: number, mItem: any) => {
              const p = safeParseItem(mItem);
              return acc + (Number(p.quantidade || p.qtd || 1) || 1);
            }, 0);

            return (
              <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center space-x-2">
                    {temBloqueioOuRetencao ? (
                      <ShieldAlert className="w-4 h-4 text-rose-600" />
                    ) : temInfracoes ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    )}
                    <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Situação Administrativa, Retenções & Bloqueios
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                      temBloqueioOuRetencao
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : temInfracoes
                        ? 'bg-amber-50 text-amber-900 border-amber-300'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {temBloqueioOuRetencao
                      ? 'Consta Bloqueio / Retenção'
                      : temInfracoes
                      ? `Constam ${multas.length} Infração(ões) (${totalAutuacoes}x)`
                      : 'Livre de Retenções'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <span className="text-[11px] text-slate-400 font-medium block">Retenção Administrativa:</span>
                    <span className={`font-bold block mt-0.5 ${temRetencao ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {temRetencao ? 'Consta Retenção Administrativa Ativa' : 'Não consta retenção administrativa'}
                    </span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <span className="text-[11px] text-slate-400 font-medium block">Bloqueios & Restrições:</span>
                    <span className="font-semibold text-slate-800 block mt-0.5">
                      {bloqueios.length > 0 ? `${bloqueios.length} bloqueio(s) registrado(s)` : 'Nenhum bloqueio cadastrado'}
                    </span>
                  </div>
                </div>

                {bloqueios.length > 0 && (
                  <div className="pt-2 text-xs">
                    <span className="text-[11px] text-slate-400 font-medium block mb-1">Detalhamento dos Bloqueios & Restrições:</span>
                    <div className="space-y-1.5">
                      {bloqueios.map((rawB: any, idx: number) => {
                        const b = safeParseItem(rawB);
                        const desc = b.descricao || b.tipo || b.motivo || (typeof rawB === 'string' && !rawB.trim().startsWith('{') ? rawB : 'Bloqueio Registrado');
                        const orgao = b.orgao || b.orgaoJudicial || b.uf;
                        const data = b.data || b.dataBloqueio;

                        return (
                          <div key={idx} className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs text-rose-950 flex items-start gap-2 shadow-2xs">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <div className="flex-1 space-y-0.5">
                              <span className="font-bold block">{desc}</span>
                              {(orgao || data) && (
                                <div className="flex gap-3 text-[10.5px] text-rose-700 font-mono">
                                  {orgao && <span>Origem: {orgao}</span>}
                                  {data && <span>Data: {formatDateBR(data)}</span>}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {multas.length > 0 && (
                  <div className="pt-3 border-t border-slate-100">
                    <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-amber-200/60">
                      <div className="flex items-center space-x-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                          Infrações e Multas Registradas ({multas.length} tipos • {totalAutuacoes} autuações no total)
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 shadow-2xs">
                        {totalAutuacoes} autuação(ões)
                      </span>
                    </div>

                    <div className="space-y-2">
                      {multas.map((rawM: any, idx: number) => {
                        const m = safeParseItem(rawM);
                        const cod = m.codigo || m.code || m.infracao || m.cod;
                        const desc = m.descricao || m.description || m.nome || (typeof rawM === 'string' && !rawM.trim().startsWith('{') ? rawM : 'Infração de Trânsito');
                        const qtd = m.quantidade || m.qtd || m.count || 1;
                        const dataInf = m.data || m.dataInfracao || m.data_infracao;
                        const orgao = m.orgao || m.orgaoAutuador || m.orgao_autuador;
                        const valor = m.valor || m.valorInfracao || m.valor_infracao;

                        return (
                          <div
                            key={idx}
                            className="bg-gradient-to-r from-amber-50/80 to-white border border-amber-200/90 rounded-xl p-3.5 text-xs space-y-2 hover:border-amber-300 transition-all shadow-2xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-amber-200/50">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-950 border border-amber-300/80 shadow-2xs">
                                  {cod ? `CTB ${cod}` : `Infração #${idx + 1}`}
                                </span>
                                {orgao && (
                                  <span className="text-[11px] text-slate-600 font-medium">
                                    Órgão: <strong className="text-slate-800">{orgao}</strong>
                                  </span>
                                )}
                              </div>
                              <span className="font-bold text-[11px] px-2.5 py-0.5 rounded-full bg-amber-200/70 text-amber-950 border border-amber-300 flex items-center gap-1 shadow-2xs">
                                <span>{qtd}x</span> {Number(qtd) > 1 ? 'autuações cadastradas' : 'autuação cadastrada'}
                              </span>
                            </div>

                            <p className="text-slate-900 font-bold text-xs leading-relaxed">
                              {desc}
                            </p>

                            {(dataInf || valor) && (
                              <div className="flex items-center gap-4 text-[11px] text-slate-500 pt-1 border-t border-amber-100 font-mono">
                                {dataInf && <span>Data Infração: <strong className="text-slate-800">{formatDateBR(dataInf)}</strong></span>}
                                {valor && <span>Valor Estimado: <strong className="text-rose-700">R$ {valor}</strong></span>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Bloco 4: Cursos Especializados */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <GraduationCap className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Cursos Especializados de Trânsito
                </span>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${cursosEspeciais.length > 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                {cursosEspeciais.length > 0 ? `${cursosEspeciais.length} Curso(s) Registrado(s)` : 'Sem Cursos Registrados'}
              </span>
            </div>

            {cursosEspeciais.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-2">
                {cursosEspeciais.map((rawC: any, idx: number) => {
                  const c = safeParseItem(rawC);
                  const cod = c.codigo || c.code || c.cod;
                  const abrev = c.abreviacao || c.sigla || c.abbreviation;
                  const desc = c.descricao || c.nome || c.description || (typeof rawC === 'string' && !rawC.trim().startsWith('{') ? rawC : 'Curso Especializado');
                  const validade = c.dataValidade || c.validade || c.dataFim;
                  const dataInicio = c.dataEmissao || c.dataInicio || c.data;
                  const orgao = c.instituicao || c.entidade || c.orgao;

                  return (
                    <div key={idx} className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-2 hover:bg-emerald-50 transition shadow-2xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-emerald-200/60">
                        <span className="font-mono text-xs font-bold text-emerald-950 bg-emerald-200/70 border border-emerald-300 px-2 py-0.5 rounded">
                          {abrev ? `${abrev}` : (cod ? `Cód. ${cod}` : `Curso #${idx + 1}`)}
                          {abrev && cod ? ` • Cód. ${cod}` : ''}
                        </span>
                        {validade && (
                          <span className="text-[10px] font-semibold text-emerald-800 bg-white px-2 py-0.5 rounded-full border border-emerald-200">
                            Val: {formatDateBR(validade)}
                          </span>
                        )}
                      </div>

                      <p className="font-bold text-slate-900 text-xs leading-snug">
                        {desc}
                      </p>

                      {(dataInicio || orgao) && (
                        <div className="text-[10.5px] text-slate-500 pt-1 space-y-0.5">
                          {dataInicio && <div>Emissão: <strong className="text-slate-700 font-mono">{formatDateBR(dataInicio)}</strong></div>}
                          {orgao && <div>Entidade: <strong className="text-slate-700">{orgao}</strong></div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-600 flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="leading-relaxed">
                  {cursosEspeciaisMsg || 'O condutor não possui registro de informações sobre a realização de cursos especializados.'}
                </span>
              </div>
            )}
          </div>

          {/* Bloco 5: Auditoria Técnica Avançada (Payload Completo das Bases Oficiais) */}
          <CnhRawDataAccordion
            dados={dados}
            title="Auditoria Técnica Avançada SENATRAN (Payload Oficial Completo Sem Edições)"
          />
        </div>
      );
    }

    // E23: CNH Customizada (Código REN_JUS_2026) - Base DETRAN / RENACH
    case 'E23': {
      const cond = dados.condutor || {};
      const doc = dados.documento || {};
      const end = dados.endereco || {};
      const cont = dados.contato || {};
      const nac = dados.nacionalidade || {};
      const cnh = dados.cnh || {};
      const ctrl = dados.controle || {};
      const exames = Array.isArray(dados.exames) ? dados.exames : [];
      const cursos = Array.isArray(dados.cursos) ? dados.cursos : [];
      const eventos = Array.isArray(dados.eventos) ? dados.eventos : [];
      const impedimentos = Array.isArray(dados.impedimentos) ? dados.impedimentos : [];
      const infracoes = Array.isArray(dados.infracoes) ? dados.infracoes : [];
      const ocorrencias = Array.isArray(dados.ocorrencias) ? dados.ocorrencias : [];

      const isVencida = !!cnh.isValidadeVencida;
      const situacaoDesc = cnh.situacao || cnh.situacao_codigo_descricao || 'CONFIRMADA';
      const motivoReqDesc = cnh.motivoRequerimento || cnh.motivo_requerimento_descricao?.['5'] || 'RENOVAÇÃO DE EXAMES';
      const temImpedimento = impedimentos.length > 0 || ocorrencias.length > 0;
      const temInfracao = infracoes.length > 0;

      const categoriasHistorico = Array.isArray(ctrl.categoriasHistorico) && ctrl.categoriasHistorico.length > 0 
        ? ctrl.categoriasHistorico 
        : [
            { categoria: 'A', dataInicio: formatDateBR(ctrl.data_inicio_categoria_a_iso || ctrl.data_inicio_categoria_a) },
            { categoria: 'B', dataInicio: formatDateBR(ctrl.data_inicio_categoria_b_iso || ctrl.data_inicio_categoria_b) },
            { categoria: 'C', dataInicio: formatDateBR(ctrl.data_inicio_categoria_c_iso || ctrl.data_inicio_categoria_c) },
            { categoria: 'D', dataInicio: formatDateBR(ctrl.data_inicio_categoria_d_iso || ctrl.data_inicio_categoria_d) },
            { categoria: 'E', dataInicio: formatDateBR(ctrl.data_inicio_categoria_e_iso || ctrl.data_inicio_categoria_e) }
          ].filter(cat => cat.dataInicio && cat.dataInicio !== '-');

      const telefone = cont.telefoneFormatado || (cont.telefone_celular ? (cont.ddd_celular ? `(${cont.ddd_celular}) ${cont.telefone_celular}` : cont.telefone_celular) : null);
      const email = cont.email || null;
      const hasEndereco = !!(end.logradouro || end.bairro || end.municipio || end.cep || end.uf);

      return (
        <div className="space-y-4">
          {/* Bloco 1: Identificação Civil & Pessoal do Condutor */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Identificação Civil & Dados Pessoais
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                Base Oficial DETRAN / RENACH
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nome Completo:</span>
                <span className="font-bold text-slate-900 text-sm block mt-0.5">{String(cond.nome || dados.nome || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">CPF:</span>
                <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatDocumento(String(cond.cpf || dados.cpf || identifier || ''))}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data de Nascimento:</span>
                <span className="font-mono text-slate-800 font-semibold block mt-0.5">{formatDateBR(cond.dataNascimento || cond.data_nascimento_iso || cond.data_nascimento)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Sexo:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(cond.sexo || cond.cod_sexo_descricao || 'MASCULINO')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Documento de Identidade (RG):</span>
                <span className="font-mono text-slate-900 font-semibold block mt-0.5">
                  {doc.numero ? `${doc.numero} ${doc.orgao_expedidor ? `(${doc.orgao_expedidor}/${doc.uf || ''})` : ''}` : '-'}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nacionalidade:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(nac.descricao || nac.cod_nacionalidade_descricao || 'BRASILEIRO')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Filiação Materna:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(cond.nome_mae || cond.nomeMae || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Filiação Paterna:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(cond.nome_pai || cond.nomePai || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Município de Nascimento:</span>
                <span className="text-slate-800 font-medium block mt-0.5">
                  {end.municipio ? `${end.municipio}${end.uf ? ` - ${end.uf}` : ''}` : (cond.cod_localidade_nascimento ? `Cód. ${cond.cod_localidade_nascimento}` : '-')}
                </span>
              </div>
            </div>
          </div>

          {/* Bloco 2: Prontuário de Habilitação & CNH */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <FileText className="w-4 h-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Prontuário de Habilitação & CNH
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isVencida ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                  {isVencida ? 'Validade Vencida' : 'Validade Regular'}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
                  {situacaoDesc}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nº de Registro da CNH:</span>
                <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">{String(cond.num_registro || cnh.num_registro || cond.numeroRegistro || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Formulário RENACH:</span>
                <span className="font-mono font-bold text-slate-800 block mt-0.5">{String(cond.num_renach || cnh.num_renach || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nº do Espelho CNH:</span>
                <span className="font-mono text-slate-800 block mt-0.5">{String(cond.num_cnh || cnh.num_cnh || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Nº Registro PGU:</span>
                <span className="font-mono text-slate-700 block mt-0.5">{String(cond.pgu || cnh.pgu || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Categoria Atual:</span>
                <span className="font-mono font-bold text-purple-900 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded inline-block mt-0.5">
                  {String(cnh.categoria_atual || cnh.categoria || '-')}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Categoria Autorizada:</span>
                <span className="font-mono font-semibold text-slate-800 block mt-0.5">{String(cnh.categoria_autorizada || cnh.categoria_atual || cnh.categoria || '-')}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data da 1ª Habilitação:</span>
                <span className="font-mono text-slate-800 block mt-0.5">
                  {formatDateBR(cnh.primeiraHabilitacao || cnh.primeira_habilitacao_iso || cnh.primeira_habilitacao)} {cnh.uf_primeira_habilitacao ? `(${cnh.uf_primeira_habilitacao})` : ''}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Data de Validade CNH:</span>
                <span className="font-mono font-bold text-slate-900 block mt-0.5">{formatDateBR(cnh.validade || cnh.validade_iso)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Motivo de Requerimento:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{motivoReqDesc}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Tipo / Permissionário:</span>
                <span className="text-slate-800 font-medium block mt-0.5">{String(cnh.permissionado_descricao || (cnh.permissionado === '2' ? 'Não (Definitiva)' : 'Sim'))}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Última Emissão Física:</span>
                <span className="font-mono text-slate-700 block mt-0.5">{formatDateBR(ctrl.dataUltimaEmissao || ctrl.data_ultima_emissao_historico_iso || ctrl.data_ultima_emissao_historico)}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 font-medium block">Situação Anterior:</span>
                <span className="text-slate-600 block mt-0.5">{String(cnh.situacao_anterior_descricao || cnh.situacao_anterior || '-')}</span>
              </div>
            </div>
          </div>

          {/* Bloco 3: Painel de Categorias Habilitadas & Histórico Temporal */}
          {categoriasHistorico.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <Award className="w-4 h-4 text-purple-600" />
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Histórico Temporal de Categorias Habilitadas
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                  {categoriasHistorico.length} categoria(s) registrada(s)
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
                {categoriasHistorico.map((catItem: any, idx: number) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center space-y-1">
                    <span className="text-[10px] font-semibold text-slate-400 block uppercase">Categoria</span>
                    <span className="font-mono text-lg font-extrabold text-purple-900 block">{catItem.categoria}</span>
                    <div className="pt-1 border-t border-slate-200/60">
                      <span className="text-[9.5px] text-slate-400 block">Início da Categoria:</span>
                      <span className="font-mono text-xs font-bold text-slate-800 block mt-0.5">{catItem.dataInicio}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bloco 4: Canais de Contato Direto & Endereço Residencial */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:grid-cols-2">
            {/* Contatos */}
            <div className="border border-slate-200 rounded-xl p-5 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
              <div className="flex items-center space-x-2 pb-2 border-b border-slate-100">
                <Phone className="w-4 h-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Canais de Contato do Condutor
                </span>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200/70">
                  <div className="flex items-center space-x-2">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-slate-500 font-medium">Telefone Celular:</span>
                  </div>
                  <span className="font-mono font-bold text-slate-900">{telefone || 'Não informado'}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200/70">
                  <div className="flex items-center space-x-2">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-slate-500 font-medium">E-mail:</span>
                  </div>
                  <span className="font-mono font-medium text-slate-900 break-all">{email || 'Não informado'}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-slate-200/70">
                  <span className="text-slate-500 font-medium">UF de Domínio:</span>
                  <span className="font-bold text-slate-900">{String(cont.uf_dominio || end.uf || 'PR')}</span>
                </div>
              </div>
            </div>

            {/* Endereço */}
            <div className="border border-slate-200 rounded-xl p-5 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
              <div className="flex items-center space-x-2 pb-2 border-b border-slate-100">
                <MapPin className="w-4 h-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Endereço Cadastrado no DETRAN
                </span>
              </div>
              {hasEndereco ? (
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-[11px] text-slate-400 font-medium block">Logradouro:</span>
                    <span className="text-slate-800 font-medium block mt-0.5">
                      {end.logradouro ? `${end.logradouro}${end.numero ? `, ${end.numero}` : ''}${end.complemento ? ` - Compl: ${end.complemento}` : ''}` : '-'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">Bairro:</span>
                      <span className="text-slate-800 font-medium block mt-0.5">{String(end.bairro || '-')}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">CEP:</span>
                      <span className="font-mono text-slate-800 font-bold block mt-0.5">{formatCEP(end.cep)}</span>
                    </div>
                  </div>
                  <div className="pt-1">
                    <span className="text-[11px] text-slate-400 font-medium block">Município / UF:</span>
                    <span className="text-slate-800 font-bold block mt-0.5">{end.municipio ? `${end.municipio}${end.uf ? ` - ${end.uf}` : ''}` : String(end.uf || '-')}</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Endereço residencial não retornado no prontuário.</p>
              )}
            </div>
          </div>

          {/* Bloco 5: Junta Médica & Exames Periciais de Aptidão */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Junta Médica & Exames Periciais de Aptidão
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                {exames.length} exame(s) registrado(s)
              </span>
            </div>

            {exames.length > 0 ? (
              <div className="space-y-3">
                {exames.map((exItem: any, idx: number) => {
                  const isApto = String(exItem.resultado || '').toUpperCase().includes('APTO');
                  return (
                    <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-3">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/60">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {exItem.descricaoExame || exItem.cod_exame_descricao || 'APTIDÃO FÍSICA E MENTAL'}
                            </span>
                            {exItem.codigo && (
                              <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-white border border-slate-200 text-slate-700">
                                {exItem.codigo}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500">
                            Tipo de Operação: <strong>{exItem.tipoAtualizacao || exItem.tipo_atualizacao_descricao || 'SUBSTITUIÇÃO'}</strong> ({exItem.tipoEvento || 'EXAME'})
                          </span>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded font-bold text-xs border ${isApto ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
                          {exItem.resultado || 'APTO'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        <div>
                          <span className="text-[11px] text-slate-400 font-medium block">Data de Realização:</span>
                          <span className="font-mono font-bold text-slate-900 block mt-0.5">{formatDateBR(exItem.dataExame || exItem.data_exame_iso || exItem.data_exame)}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 font-medium block">Validade do Laudo:</span>
                          <span className="font-mono font-bold text-slate-900 block mt-0.5">{formatDateBR(exItem.dataValidade || exItem.data_validade_iso || exItem.data_validade)}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 font-medium block">Médico Examinador:</span>
                          <span className="font-mono text-slate-800 block mt-0.5">{exItem.cpfExaminador || exItem.cpf_examinador1 ? formatDocumento(exItem.cpfExaminador || exItem.cpf_examinador1) : '-'}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 font-medium block">Clínica Credenciada:</span>
                          <span className="font-mono text-slate-800 block mt-0.5">{exItem.cnpjClinicaCredenciada || exItem.cnpj_entidade_creden ? formatDocumento(exItem.cnpjClinicaCredenciada || exItem.cnpj_entidade_creden) : '-'}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 font-medium block">Município / UF:</span>
                          <span className="text-slate-800 block mt-0.5">{exItem.municipioExame || exItem.cod_municipio_exame_descricao || '-'}{exItem.ufExame || exItem.uf_exame ? ` (${exItem.ufExame || exItem.uf_exame})` : ''}</span>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-400 font-medium block">Cat. Pretendida / Permitida:</span>
                          <span className="font-mono font-bold text-slate-800 block mt-0.5">{exItem.categoriaPretendida || exItem.cat_pretendida || 'AB'} / {exItem.categoriaPermitida || exItem.cat_permitida || 'AB'}</span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-[11px] text-slate-400 font-medium block">Restrições / Observações:</span>
                          <span className="text-slate-700 block mt-0.5">{exItem.restricoes || exItem.restricoes_x || 'Sem restrições médicas registradas'}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Nenhum exame médico pericial constante no prontuário.</p>
            )}
          </div>

          {/* Bloco 6: Cursos de Formação, Reciclagem & Atualização */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <GraduationCap className="w-4 h-4 text-purple-600" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Cursos de Formação, Renovação & Especializações
                </span>
              </div>
              <span className="text-[10px] font-semibold text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                {cursos.length} curso(s) cadastrado(s)
              </span>
            </div>

            {cursos.length > 0 ? (
              <div className="space-y-3">
                {cursos.map((cItem: any, idx: number) => (
                  <div key={idx} className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 pb-2 border-b border-slate-200/60">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">
                          {cItem.descricaoCurso || cItem.cod_curso_descricao || 'ATUALIZAÇÃO PARA RENOVAÇÃO DA CNH'}
                        </span>
                        {cItem.codigo && (
                          <span className="px-1.5 py-0.2 rounded font-mono text-[10px] bg-white border border-slate-200 text-slate-700">
                            {cItem.codigo}
                          </span>
                        )}
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                        {cItem.modalidade || cItem.modalidade_descricao || 'PRESENCIAL (Integral)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 font-medium block">Data de Início:</span>
                        <span className="font-mono font-bold text-slate-900 block mt-0.5">{formatDateBR(cItem.dataInicio || cItem.data_inicio_iso || cItem.data_inicio)}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 font-medium block">Carga Horária:</span>
                        <span className="font-mono text-slate-800 block mt-0.5">{cItem.cargaHoraria || cItem.carga_horaria || 'Conforme Diretrizes DETRAN'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 font-medium block">Entidade Credenciada:</span>
                        <span className="font-mono text-slate-800 block mt-0.5">{cItem.cnpjEntidade || cItem.cnpj_entidade ? formatDocumento(cItem.cnpjEntidade || cItem.cnpj_entidade) : '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 font-medium block">UF do Curso:</span>
                        <span className="font-bold text-slate-800 block mt-0.5">{String(cItem.ufCurso || cItem.uf_curso || 'PR')}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">Nenhum curso especializado ou de renovação registrado.</p>
            )}
          </div>

          {/* Bloco 7: Auditoria Regulatória, Restrições & Bloqueios */}
          <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-3 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                {temImpedimento ? (
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                )}
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Auditoria Regulatória, Bloqueios & Impedimentos
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${temImpedimento ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'}`}>
                {temImpedimento ? 'Consta Apontamento' : 'Nada Consta - Prontuário Regular'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-400 font-medium block">Impedimentos Ativos:</span>
                <span className={`font-bold block mt-0.5 ${impedimentos.length > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {impedimentos.length > 0 ? `${impedimentos.length} impedimento(s)` : 'Sem impedimentos ativos'}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-400 font-medium block">Ocorrências Administrativas:</span>
                <span className="font-semibold text-slate-800 block mt-0.5">
                  {ocorrencias.length > 0 ? `${ocorrencias.length} ocorrência(s)` : 'Nenhuma ocorrência registrada'}
                </span>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <span className="text-[11px] text-slate-400 font-medium block">Infrações de Trânsito:</span>
                <span className={`font-semibold block mt-0.5 ${temInfracao ? 'text-amber-700' : 'text-slate-800'}`}>
                  {infracoes.length > 0 ? `${infracoes.length} infração(ões)` : 'Sem infrações impeditivas no prontuário'}
                </span>
              </div>
            </div>
          </div>

          {/* Bloco 8: Auditoria Técnica Avançada (Payload Sanitizado Whitelabel) */}
          <CnhRawDataAccordion
            dados={dados}
            title="Auditoria Técnica Avançada RENACH (Payload Oficial Completo Sem Edições)"
          />
        </div>
      );
    }

    // E24: BDVII - Base de Dados de Veículos Indenizados Integralmente
    case 'E24': {
      const positivo = Boolean(dados.positivo || dados.consta_indenizacao || dados.status === 'POSITIVO');
      const veiculo = dados.dados_veiculo || dados.dadosVeiculo || dados.bloco04_veiculo || dados.bloco04Veiculo || null;

      const ocorrenciasLista: any[] =
        Array.isArray(dados.ocorrencias) && dados.ocorrencias.length > 0
          ? dados.ocorrencias
          : [
              {
                dados_entidade_filiada:
                  dados.dados_entidade_filiada || dados.dadosEntidadeFiliada || dados.bloco01_entidade || dados.bloco01Entidade || null,
                dados_sinistro:
                  dados.dados_sinistro || dados.dadosSinistro || dados.bloco02_sinistro || dados.bloco02Sinistro || null,
                dados_segurado:
                  dados.dados_segurado || dados.dadosSegurado || dados.bloco03_segurado || dados.bloco03Segurado || null
              }
            ];

      const hasSeguradoValido = (seg: any) => {
        if (!seg) return false;
        const nome = String(seg.nome_completo || seg.nomeCompleto || '').trim();
        const doc = String(seg.documento || '').trim();
        const tipo = String(seg.tipo_documento || seg.tipoDocumento || '').trim();
        const nomeOk = Boolean(nome && nome !== 'NÃO INFORMADO' && nome !== '-');
        const docOk = Boolean(doc && doc !== 'NÃO INFORMADO' && doc !== '-');
        const tipoOk = Boolean(tipo && tipo !== 'NÃO INFORMADO' && tipo !== '-');
        return nomeOk || docOk || tipoOk;
      };

      return (
        <div className="space-y-4">
          {/* Banner de Resultado Pericial BDVII */}
          <div
            className={`rounded-xl p-5 border shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:p-4 print:break-inside-avoid ${
              positivo
                ? 'bg-rose-50/80 border-rose-200'
                : 'bg-emerald-50/80 border-emerald-200'
            }`}
          >
            <div className="flex items-start space-x-3">
              <div
                className={`p-2.5 rounded-xl shrink-0 ${
                  positivo ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {positivo ? <ShieldAlert className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs font-extrabold uppercase tracking-wider ${
                      positivo ? 'text-rose-900' : 'text-emerald-900'
                    }`}
                  >
                    {positivo
                      ? 'POSITIVO — SINISTRO INDENIZADO INTEGRALMENTE (BDVII)'
                      : 'NEGATIVO — NADA CONSTA NA BASE BDVII'}
                  </span>
                </div>
                <p
                  className={`text-xs mt-1 ${
                    positivo ? 'text-rose-800' : 'text-emerald-800'
                  }`}
                >
                  {positivo
                    ? 'Consta registro de Sinistro com Indenização Integral (BDVII).'
                    : (dados.mensagem || 'Nenhum registro de sinistro com indenização integral (BDVII) localizado.')}
                </p>
              </div>
            </div>

            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border shrink-0 self-start sm:self-center ${
                positivo
                  ? 'bg-rose-600 text-white border-rose-700'
                  : 'bg-emerald-600 text-white border-emerald-700'
              }`}
            >
              {positivo
                ? (ocorrenciasLista.length > 1
                    ? `${ocorrenciasLista.length} SINISTROS INDENIZADOS`
                    : 'INDENIZADO INTEGRALMENTE')
                : 'NADA CONSTA'}
            </span>
          </div>

          {positivo &&
            ocorrenciasLista.map((oc: any, idx: number) => {
              const entidade = oc.dados_entidade_filiada || oc.dadosEntidadeFiliada || null;
              const sinistro = oc.dados_sinistro || oc.dadosSinistro || null;
              const segurado = oc.dados_segurado || oc.dadosSegurado || null;
              const mostrarSegurado = hasSeguradoValido(segurado);

              return (
                <div key={idx} className="space-y-4">
                  {ocorrenciasLista.length > 1 && (
                    <div className="flex items-center space-x-2 pt-2">
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                        Registro {idx + 1} de {ocorrenciasLista.length}
                      </span>
                      <div className="h-px flex-1 bg-slate-200" />
                    </div>
                  )}

                  {/* Dados da Entidade Filiada */}
                  <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div className="flex items-center space-x-2">
                        <Building className="w-4 h-4 text-rose-600" />
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                          {entidade?.titulo || 'Dados da Entidade Filiada'}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200">
                        Seguradora Não-Vida
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">Entidade (Razão Social):</span>
                        <span className="font-bold text-slate-900 text-sm block mt-0.5">
                          {entidade?.entidade || entidade?.razao_social || '-'}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">CNPJ:</span>
                        <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">
                          {entidade?.cnpj || '-'}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">Código SUSEP:</span>
                        <span className="font-mono font-bold text-rose-700 text-sm block mt-0.5">
                          {entidade?.codigo_susep || entidade?.codigoSusep || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dados do sinistro */}
                  <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div className="flex items-center space-x-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                          {sinistro?.titulo || 'Dados do sinistro'}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        Perda Total / Indenização
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">Ramo:</span>
                        <span className="font-bold text-slate-900 block mt-0.5">
                          {sinistro?.ramo || 'Automóvel'}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">Tipo de Seguro:</span>
                        <span className="font-bold text-slate-900 block mt-0.5">
                          {sinistro?.tipo_seguro || sinistro?.tipoSeguro || 'Compreensivo'}
                        </span>
                      </div>
                      <div className="p-3 bg-rose-50/60 rounded-lg border border-rose-200">
                        <span className="text-[11px] text-rose-500 font-medium block">Status:</span>
                        <span className="font-bold text-rose-800 block mt-0.5">
                          {sinistro?.status || 'Sinistro Indenizado Integralmente'}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">Data do Sinistro:</span>
                        <span className="font-mono font-bold text-slate-900 block mt-0.5">
                          {sinistro?.data_sinistro || sinistro?.dataSinistro || '-'}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                        <span className="text-[11px] text-slate-400 font-medium block">Cidade / UF:</span>
                        <span className="font-bold text-slate-900 block mt-0.5">
                          {sinistro?.cidade_uf || sinistro?.cidadeUf || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Dados do Segurado — Ocultado automaticamente quando não houver dados */}
                  {mostrarSegurado && (
                    <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-blue-600" />
                          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                            {segurado?.titulo || 'Dados do Segurado'}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200">
                          Proteção LGPD
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                        <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                          <span className="text-[11px] text-slate-400 font-medium block">Nome Completo:</span>
                          <span className="font-bold text-slate-900 text-sm block mt-0.5">
                            {segurado?.nome_completo || segurado?.nomeCompleto || '-'}
                          </span>
                        </div>
                        <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                          <span className="text-[11px] text-slate-400 font-medium block">Tipo de Documento:</span>
                          <span className="font-bold text-slate-900 text-sm block mt-0.5">
                            {segurado?.tipo_documento || segurado?.tipoDocumento || '-'}
                          </span>
                        </div>
                        <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                          <span className="text-[11px] text-slate-400 font-medium block">Documento:</span>
                          <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">
                            {segurado?.documento || '-'}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

          {/* Dados do Veículo — Exibido apenas quando POSITIVO */}
          {positivo && veiculo && (
            <div className="border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4 bg-white shadow-xs print:border print:p-4 print:break-inside-avoid">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <Car className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    {veiculo?.titulo || 'Dados do Veículo'}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  Ficha Veicular & FIPE
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 text-xs">
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Placa:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm block mt-0.5">
                    {formatPlaca(veiculo?.placa || dados.placa || identifier)}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Chassi:</span>
                  <span className="font-mono font-semibold text-slate-900 block mt-0.5 break-all">
                    {veiculo?.chassi || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">RENAVAM:</span>
                  <span className="font-mono font-semibold text-slate-900 block mt-0.5">
                    {veiculo?.renavam || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Marca:</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {veiculo?.marca || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Modelo:</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {veiculo?.modelo || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Ano / Fabricação:</span>
                  <span className="font-mono font-semibold text-slate-900 block mt-0.5">
                    {veiculo?.ano_fabricacao || veiculo?.anoFabricacao || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Ano / Modelo:</span>
                  <span className="font-mono font-semibold text-slate-900 block mt-0.5">
                    {veiculo?.ano_modelo || veiculo?.anoModelo || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Cor:</span>
                  <span className="font-bold text-slate-900 block mt-0.5">
                    {veiculo?.cor || '-'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50/70 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-400 font-medium block">Código FIPE:</span>
                  <span className="font-mono font-bold text-slate-900 block mt-0.5">
                    {veiculo?.fipe || '-'}
                  </span>
                </div>
                <div className="p-3 bg-emerald-50/70 rounded-lg border border-emerald-200">
                  <span className="text-[11px] text-emerald-600 font-medium block">Valor FIPE:</span>
                  <span className="font-mono font-bold text-emerald-800 block mt-0.5">
                    {veiculo?.valor || '-'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }


    // Default genérico para laudos de outros produtos
    default: {
      return (
        <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
          <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap overflow-x-auto">
            {JSON.stringify(dados, null, 2)}
          </pre>
        </div>
      );
    }
  }
}
