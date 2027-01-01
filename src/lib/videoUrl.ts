const youtubeHosts = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);

export function youtubeUrl(value: string): URL | null {
    try {
        const url = new URL(value.trim());
        if (url.protocol === "https:" && !url.username && !url.password && !url.port && youtubeHosts.has(url.hostname)) {
            return url;
        }
    } catch {
        return null;
    }
    return null;
}
