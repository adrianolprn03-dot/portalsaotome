"use client";
import { FileSpreadsheet, FileCode, FileText, Table } from "lucide-react";
import { exportToCSV, exportToJSON, exportToPDF, exportToXLSX, type ExportMetadata } from "@/lib/exportUtils";

export default function ExportButtons({
    data,
    filename,
    title,
    meta,
}: {
    data: any[];
    filename: string;
    title?: string;
    meta?: ExportMetadata;
}) {
    const resolvedTitle = title || meta?.titulo || filename.replace(/_/g, " ");

    return (
        <div className="flex flex-wrap gap-2">
            <button
                type="button"
                onClick={() => exportToPDF(data, filename, resolvedTitle, meta)}
                className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-mono font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-civic-sm"
            >
                <FileText size={14} />
                <span>PDF</span>
            </button>
            <button
                type="button"
                onClick={() => exportToXLSX(data, filename, meta)}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-mono font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-civic-sm"
            >
                <Table size={14} />
                <span>XLSX</span>
            </button>
            <button
                type="button"
                onClick={() => exportToCSV(data, filename, meta)}
                className="inline-flex items-center gap-1.5 bg-[#fdb913] hover:brightness-105 text-slate-900 text-xs font-mono font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-civic-sm"
            >
                <FileSpreadsheet size={14} />
                <span>CSV</span>
            </button>
            <button
                type="button"
                onClick={() => exportToJSON(data, filename, meta)}
                className="inline-flex items-center gap-1.5 bg-[#01b0ef] hover:bg-[#0098d4] text-white text-xs font-mono font-bold px-3.5 py-2.5 rounded-xl transition-all shadow-civic-sm"
            >
                <FileCode size={14} />
                <span>JSON</span>
            </button>
        </div>
    );
}
