import { SignJWT, jwtVerify } from "jose";

let ephemeralDevSecret: Uint8Array | null = null;

function getSecret(): Uint8Array {
    const rawSecret = process.env.ESIC_JWT_SECRET || process.env.NEXTAUTH_SECRET;
    if (rawSecret && rawSecret.trim().length >= 16) {
        return new TextEncoder().encode(rawSecret.trim());
    }

    if (process.env.NODE_ENV === "production") {
        throw new Error("ESIC_JWT_SECRET (ou NEXTAUTH_SECRET) não configurado no ambiente de produção.");
    }

    if (!ephemeralDevSecret) {
        console.warn("[e-SIC Auth] ESIC_JWT_SECRET ausente em desenvolvimento; usando segredo efêmero em memória.");
        const randomBytes = new Uint8Array(32);
        crypto.getRandomValues(randomBytes);
        ephemeralDevSecret = randomBytes;
    }

    return ephemeralDevSecret;
}

export async function signESICToken(payload: { id: string; email: string }) {
    return await new SignJWT(payload as Record<string, unknown>)
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(getSecret());
}

export async function verifyESICToken(token: string) {
    try {
        const { payload } = await jwtVerify(token, getSecret());
        return payload as { id: string; email: string };
    } catch {
        return null;
    }
}
