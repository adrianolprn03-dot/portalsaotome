"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type FontScale = 85 | 100 | 115 | 130 | 150;
const FONT_STEPS: FontScale[] = [85, 100, 115, 130, 150];

type AccessibilityContextType = {
    highContrast: boolean;
    fontScale: FontScale;
    fontSize: "normal" | "large" | "xlarge";
    canIncreaseFont: boolean;
    canDecreaseFont: boolean;
    toggleHighContrast: () => void;
    increaseFontSize: () => void;
    decreaseFontSize: () => void;
    resetFontSize: () => void;
};

const AccessibilityContext = createContext<AccessibilityContextType | null>(null);

export function useAccessibility() {
    const ctx = useContext(AccessibilityContext);
    if (!ctx) throw new Error("useAccessibility must be used within AccessibilityProvider");
    return ctx;
}

function applyFontScaleToDocument(scale: FontScale) {
    const root = document.documentElement;
    root.dataset.fontScale = String(scale);
    root.style.setProperty("--font-scale", String(scale / 100));
    if (scale === 100) {
        root.style.removeProperty("font-size");
    } else {
        root.style.fontSize = `${16 * (scale / 100)}px`;
    }
    root.classList.remove("font-large", "font-xlarge");
}

function parseSavedScale(): FontScale {
    const rawScale = localStorage.getItem("fontScale");
    if (rawScale) {
        const num = Number(rawScale) as FontScale;
        if (FONT_STEPS.includes(num)) return num;
    }
    // Migração automática do estado legado fontSize
    const legacy = localStorage.getItem("fontSize");
    if (legacy === "large") return 115;
    if (legacy === "xlarge") return 130;
    return 100;
}

export default function AccessibilityProvider({ children }: { children: React.ReactNode }) {
    const [highContrast, setHighContrast] = useState(false);
    const [fontScale, setFontScale] = useState<FontScale>(100);

    useEffect(() => {
        const savedContrast = localStorage.getItem("highContrast") === "true";
        const savedScale = parseSavedScale();
        setHighContrast(savedContrast);
        setFontScale(savedScale);
        document.documentElement.classList.toggle("high-contrast", savedContrast);
        applyFontScaleToDocument(savedScale);
    }, []);

    const toggleHighContrast = () => {
        const next = !highContrast;
        setHighContrast(next);
        localStorage.setItem("highContrast", String(next));
        document.documentElement.classList.toggle("high-contrast", next);
    };

    const setAndPersistScale = (next: FontScale) => {
        setFontScale(next);
        localStorage.setItem("fontScale", String(next));
        applyFontScaleToDocument(next);
    };

    const increaseFontSize = () => {
        const idx = FONT_STEPS.indexOf(fontScale);
        if (idx < FONT_STEPS.length - 1) {
            setAndPersistScale(FONT_STEPS[idx + 1]);
        }
    };

    const decreaseFontSize = () => {
        const idx = FONT_STEPS.indexOf(fontScale);
        if (idx > 0) {
            setAndPersistScale(FONT_STEPS[idx - 1]);
        }
    };

    const resetFontSize = () => {
        setAndPersistScale(100);
    };

    const fontSize: "normal" | "large" | "xlarge" =
        fontScale >= 130 ? "xlarge" : fontScale > 100 ? "large" : "normal";

    return (
        <AccessibilityContext.Provider
            value={{
                highContrast,
                fontScale,
                fontSize,
                canIncreaseFont: fontScale < FONT_STEPS[FONT_STEPS.length - 1],
                canDecreaseFont: fontScale > FONT_STEPS[0],
                toggleHighContrast,
                increaseFontSize,
                decreaseFontSize,
                resetFontSize,
            }}
        >
            {children}
        </AccessibilityContext.Provider>
    );
}
