/**
 * /api/admin/members/import-template — §S9 downloadable import template.
 * GET ?format=csv|xlsx — Bengali header row + নমুনা example rows so admins
 * know exactly which columns the import expects.
 * Capability: members.
 */
import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { requireRole } from "@/lib/auth";
import { IMPORT_FIELD_LABELS_BN, IMPORT_FIELD_KEYS } from "@/lib/members";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const guard = await requireRole("members");
  if (!guard.ok) return guard.response;

  const format = req.nextUrl.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

  const headers = IMPORT_FIELD_KEYS.map((key) => IMPORT_FIELD_LABELS_BN[key]);
  const exampleRows = [
    ["নমুনা সদস্য এক", "নমুনা আড়ত এক", "আম পাইকারি", "আম আড়ত", "নমুনা বাজার, জেলা", "017XXXXXXXX", "017XXXXXXXX", "নমুনা বিবরণ — আমদানি পরীক্ষার জন্য", "সক্রিয়", "না"],
    ["নমুনা সদস্য দুই", "নমুনা আড়ত দুই", "কলা পাইকারি", "কলা আড়ত", "নমুনা বাজার, জেলা", "", "", "", "সক্রিয়", "হ্যাঁ"],
  ];

  const sheet = XLSX.utils.aoa_to_sheet([headers, ...exampleRows]);
  sheet["!cols"] = headers.map(() => ({ wch: 20 }));

  if (format === "csv") {
    const csv = "\uFEFF" + XLSX.utils.sheet_to_csv(sheet);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fabss-members-template.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "সদস্য");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="fabss-members-template.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
