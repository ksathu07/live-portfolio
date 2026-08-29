// @ts-nocheck
import { NextRequest, NextResponse } from "next/server";
import { buildResumeHtml } from "@/lib/resumeHtml";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { resumeContent, jobMeta } = body ?? {};
    if (!resumeContent) return NextResponse.json({ error: "Missing resumeContent" }, { status: 400 });
    const html = buildResumeHtml({
      resumeContent,
      jobMeta: jobMeta ?? { company: "Company", role: "Role" },
    });
    // Return HTML with PDF headers — client will convert via html2pdf.js.
    // Also provide a direct HTML download fallback that Vercel can serve without puppeteer.
    return new NextResponse(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="${(jobMeta?.company || "Resume").replace(/[^a-z0-9]/gi, "_")}_${(jobMeta?.role || "Role").replace(/[^a-z0-9]/gi, "_")}.html"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "PDF failed" }, { status: 500 });
  }
}
