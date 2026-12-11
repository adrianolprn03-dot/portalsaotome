"use client";

import { FaDownload } from "react-icons/fa";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX } from "@/lib/exportUtils";

interface LicitacaoDetalheExportProps {
    numero: string;
    modalidade: string;
    objeto: string;
    status: string;
    valorEstimado?: number | null;
    valorHomologado?: number | null;
    itens: Array<{
        numeroItem: number;
        descricao: string;
        quantidade?: number | null;
        unidadeMedida?: string | null;
        valorTotal?: number | null;
        fornecedor?: string | null;
        valorHomologado?: number | null;
    }>;
    documentos: Array<{
        fase: string;
        titulo: string;
        url: string;
    }>;
}

export default function LicitacaoDetalheExport({
    numero,
    modalidade,
    objeto,
    status,
    valorEstimado,
    valorHomologado,
    itens,
    documentos,
}: LicitacaoDetalheExportProps) {
    const handleExport = (format: "pdf" | "csv" | "xlsx" | "json") => {
        const rows =
            itens.length > 0
                ? itens.map((it) => ({
                      Processo: numero,
                      Modalidade: modalidade,
                      Item: it.numeroItem,
                      Descricao: it.descricao,
                      Quantidade: it.quantidade ?? "-",
                      Unidade: it.unidadeMedida || "-",
                      Valor_Estimado: it.valorTotal ?? "-",
                      Fornecedor_Vencedor: it.fornecedor || "-",
                      Valor_Homologado: it.valorHomologado ?? "-",
                  }))
                : documentos.length > 0
                ? documentos.map((d) => ({
                      Processo: numero,
                      Modalidade: modalidade,
                      Status: status,
                      Fase: d.fase,
                      Documento: d.titulo,
                      URL: d.url,
                  }))
                : [
                      {
                          Processo: numero,
                          Modalidade: modalidade,
                          Status: status,
                          Objeto: objeto,
                          Valor_Estimado: valorEstimado ?? "-",
                          Valor_Homologado: valorHomologado ?? "-",
                      },
                  ];

        const safeSlug = numero.replace(/[^a-zA-Z0-9_-]/g, "_");
        const filename = `licitacao_${safeSlug}`;
        const title = `Dossiê da Licitação ${numero} (${modalidade}) — São Tomé/RN`;

        if (format === "csv") exportToCSV(rows, filename);
        else if (format === "xlsx") exportToXLSX(rows, filename);
        else if (format === "json") exportToJSON({ resumo: { numero, modalidade, status, objeto, valorEstimado, valorHomologado }, itens, documentos } as any, filename);
        else exportToPDF(rows, filename, title);
    };

    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {(["pdf", "xlsx", "csv", "json"] as const).map((fmtOpt) => (
                <button
                    key={fmtOpt}
                    type="button"
                    onClick={() => handleExport(fmtOpt)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-800 uppercase cursor-pointer"
                >
                    <FaDownload size={10} /> {fmtOpt}
                </button>
            ))}
        </div>
    );
}
