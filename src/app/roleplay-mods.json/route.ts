import { NextResponse } from "next/server";
import { getPublicRoleplayMods } from "@/lib/server/roleplay";

export const dynamic = "force-dynamic";

export async function GET() {
    const headers = { "Access-Control-Allow-Origin": "*" };
    try {
        return NextResponse.json({ videos: await getPublicRoleplayMods() }, {
            headers: { ...headers, "Cache-Control": "public, max-age=0, s-maxage=30" },
        });
    } catch (error) {
        console.error("Error generating Roleplay JSON:", error);
        return NextResponse.json({ error: "Roleplay list unavailable" }, {
            status: 503, headers: { ...headers, "Cache-Control": "no-store" },
        });
    }
}
