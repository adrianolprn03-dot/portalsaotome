export const revalidate = 300;

import Header from "@/components/Header";
import Footer from "@/components/Footer";
import AccessibilityProvider from "@/components/AccessibilityProvider";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <AccessibilityProvider>
            <Header />
            <main
                id="conteudo-principal"
                tabIndex={-1}
                className="min-h-screen relative z-0 pt-[116px] md:pt-[120px] outline-none"
            >
                {children}
            </main>
            <Footer />
        </AccessibilityProvider>
    );
}
