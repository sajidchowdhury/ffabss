/**
 * Public member directory helpers — §S10.
 *
 * Hard rules (§6.2 data dignity):
 *  - Only ACTIVE members are ever returned to public pages; INACTIVE members
 *    resolve to null (treated as not found).
 *  - Visibility flags gate every contact field at the *query* layer: when
 *    showPhone / showWhatsapp / showAddress is false the value is never
 *    selected nor returned — hidden data never reaches the render tree.
 */
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toEnDigits } from "@/lib/bangla";

export const PUBLIC_MEMBER_PAGE_SIZE = 12;

// ─── Types ─────────────────────────────────────────────────────────────────

export type PublicMemberCategory = {
  id: number;
  nameBn: string;
  memberCount: number;
};

export type PublicMemberListItem = {
  id: number;
  memberCode: string;
  name: string;
  businessName: string | null;
  businessType: string | null;
  categoryNameBn: string;
  photoPath: string | null;
  isFeatured: boolean;
};

export type PublicMembersResult = {
  members: PublicMemberListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

/** Contact/address fields after visibility gating (null = hidden). */
export type PublicMemberProfile = {
  id: number;
  memberCode: string;
  name: string;
  businessName: string | null;
  businessType: string | null;
  categoryNameBn: string;
  description: string | null;
  photoPath: string | null;
  businessPhotoPath: string | null;
  isFeatured: boolean;
  phone: string | null;
  whatsapp: string | null;
  businessAddress: string | null;
};

// ─── Category chips (with active-member counts) ────────────────────────────

export async function getPublicMemberCategories(): Promise<PublicMemberCategory[]> {
  const categories = await db.memberCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      nameBn: true,
      _count: { select: { members: { where: { status: "ACTIVE" } } } },
    },
  });
  return categories.map((category) => ({
    id: category.id,
    nameBn: category.nameBn,
    memberCount: category._count.members,
  }));
}

export async function countActiveMembers(): Promise<number> {
  return db.member.count({ where: { status: "ACTIVE" } });
}

// ─── Directory search + pagination ─────────────────────────────────────────

export type PublicMembersQuery = {
  q?: string;
  categoryId?: number;
  page: number;
  pageSize?: number;
};

/**
 * Search (name / business name / member code) + category filter + pagination.
 * Ordering is registration order (FABSS-0001 →) so every member is presented
 * equally; featured members are distinguished by a badge only, not position.
 */
export async function getPublicMembers({
  q,
  categoryId,
  page,
  pageSize = PUBLIC_MEMBER_PAGE_SIZE,
}: PublicMembersQuery): Promise<PublicMembersResult> {
  const where: Prisma.MemberWhereInput = { status: "ACTIVE" };

  const term = q?.trim().slice(0, 120);
  if (term) {
    const upper = term.toUpperCase();
    const or: Prisma.MemberWhereInput[] = [
      { name: { contains: term } },
      { businessName: { contains: term } },
      { memberCode: { contains: upper } },
    ];
    if (upper !== term) or.push({ memberCode: { contains: term } });
    where.OR = or;
  }

  if (categoryId !== undefined && Number.isFinite(categoryId) && categoryId > 0) {
    where.categoryId = categoryId;
  }

  const safePageSize = Math.min(Math.max(pageSize, 1), 50);
  const [total, rows] = await Promise.all([
    db.member.count({ where }),
    db.member.findMany({
      where,
      orderBy: { memberCode: "asc" },
      skip: (page - 1) * safePageSize,
      take: safePageSize,
      select: {
        id: true,
        memberCode: true,
        name: true,
        businessName: true,
        businessType: true,
        photoPath: true,
        isFeatured: true,
        category: { select: { nameBn: true } },
      },
    }),
  ]);

  return {
    members: rows.map((row) => ({
      id: row.id,
      memberCode: row.memberCode,
      name: row.name,
      businessName: row.businessName,
      businessType: row.businessType,
      categoryNameBn: row.category.nameBn,
      photoPath: row.photoPath,
      isFeatured: row.isFeatured,
    })),
    total,
    page,
    pageSize: safePageSize,
    totalPages: Math.max(1, Math.ceil(total / safePageSize)),
  };
}

// ─── Single profile (visibility-gated) ─────────────────────────────────────

/**
 * Resolve a member code (Latin or Bengali digits, case-insensitive) to a
 * public profile. Returns null when the code is unknown or the member is
 * INACTIVE — inactive members are hidden publicly (§S10 acceptance).
 */
export async function getPublicMemberByCode(rawCode: string): Promise<PublicMemberProfile | null> {
  const code = toEnDigits(rawCode).trim().toUpperCase();
  if (!/^FABSS-\d{1,6}$/.test(code)) return null;

  const row = await db.member.findUnique({
    where: { memberCode: code },
    select: {
      id: true,
      memberCode: true,
      name: true,
      businessName: true,
      businessType: true,
      description: true,
      photoPath: true,
      businessPhotoPath: true,
      isFeatured: true,
      status: true,
      phone: true,
      whatsapp: true,
      businessAddress: true,
      showPhone: true,
      showWhatsapp: true,
      showAddress: true,
      category: { select: { nameBn: true } },
    },
  });

  if (!row || row.status !== "ACTIVE") return null;

  return {
    id: row.id,
    memberCode: row.memberCode,
    name: row.name,
    businessName: row.businessName,
    businessType: row.businessType,
    categoryNameBn: row.category.nameBn,
    description: row.description,
    photoPath: row.photoPath,
    businessPhotoPath: row.businessPhotoPath,
    isFeatured: row.isFeatured,
    phone: row.showPhone && row.phone ? row.phone : null,
    whatsapp: row.showWhatsapp && row.whatsapp ? row.whatsapp : null,
    businessAddress: row.showAddress && row.businessAddress ? row.businessAddress : null,
  };
}

// ─── WhatsApp deep link ────────────────────────────────────────────────────

/**
 * wa.me href from a loose phone string (Bangladesh-first: 01… → 880…).
 * Returns null when no usable digits remain.
 */
export function waMeHref(raw: string): string | null {
  const digits = toEnDigits(raw).replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("880")) return `https://wa.me/${digits}`;
  if (digits.startsWith("0")) return `https://wa.me/880${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}
