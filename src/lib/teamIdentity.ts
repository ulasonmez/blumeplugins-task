export function loginEmail(name: string) {
    const latin: Record<string, string> = { ğ: "g", ü: "u", ş: "s", ı: "i", ö: "o", ç: "c" };
    const normalized = name.trim().toLowerCase().replace(/\s+/g, ".")
        .replace(/[ğüşıöç]/g, (character) => latin[character]);
    return `${normalized}@plugin-tasks.local`;
}

export function teamRole(displayName: string) {
    if (displayName === "Ulas") return "superadmin";
    if (displayName === "Emir") return "admin";
    return "member";
}
