export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonNoStore } from "@/lib/revalidate-site";

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") || "";
    const year = searchParams.get("year");
    const month = searchParams.get("month");
    const type = searchParams.get("type");
    const status = searchParams.get("status");

    try {
        const where: any = {
            ativo: true,
        };

        if (q) {
            where.OR = [
                { titulo: { contains: q, mode: "insensitive" } },
                { descricao: { contains: q, mode: "insensitive" } },
            ];
        }

        const monthNum = month && month !== "" ? parseInt(month, 10) : null;

        if (year && year !== "TODOS") {
            const yearNum = parseInt(year, 10);
            if (!Number.isNaN(yearNum)) {
                let startOfPeriod: Date;
                let endOfPeriod: Date;
                if (monthNum && monthNum >= 1 && monthNum <= 12) {
                    const monthIndex = monthNum - 1;
                    startOfPeriod = new Date(yearNum, monthIndex, 1);
                    endOfPeriod = new Date(yearNum, monthIndex + 1, 0, 23, 59, 59, 999);
                } else {
                    startOfPeriod = new Date(`${yearNum}-01-01T00:00:00.000Z`);
                    endOfPeriod = new Date(`${yearNum}-12-31T23:59:59.999Z`);
                }
                where.dataPublicacao = {
                    gte: startOfPeriod,
                    lte: endOfPeriod,
                };
            }
        }

        if (type && type !== "TODOS") {
            if (type === "pss" || type === "processo-seletivo") {
                where.tipo = {
                    in: ["pss", "processo-seletivo", "Processo Seletivo", "Processo Seletivo Simplificado (PSS)"],
                };
            } else if (type === "concurso") {
                where.tipo = { in: ["concurso", "Concurso Público"] };
            } else {
                where.tipo = type;
            }
        }

        if (status && status !== "TODOS") {
            where.status = status;
        }

        let items = await prisma.concurso.findMany({
            where,
            orderBy: { dataPublicacao: "desc" },
        });

        // Quando year === "TODOS" e mês selecionado, aplica filtro por mês em todos os anos
        if ((!year || year === "TODOS") && monthNum && monthNum >= 1 && monthNum <= 12) {
            items = items.filter((item) => new Date(item.dataPublicacao).getMonth() + 1 === monthNum);
        }

        return jsonNoStore({ items });
    } catch (error) {
        console.error("Erro na API de concursos:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
