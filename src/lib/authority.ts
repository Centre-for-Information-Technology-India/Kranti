import { z } from "zod";

import { isEvidenceWebUrl } from "@/lib/evidence";

/**
 * Authority directory entries (docs/CIVIC_ACTION_ENGINE_MIGRATION.md).
 *
 * Every entry needs a source link and the date someone last checked it. Kranti never guesses
 * where a complaint should go, so an entry only reaches citizens after an administrator
 * activates it.
 */
export const authorityChannels = ["online", "in_person", "post", "helpline"] as const;
export type AuthorityChannel = (typeof authorityChannels)[number];

const IST_OFFSET_MINUTES = 330;

function todayInIndia(now: Date): string {
  return new Date(now.getTime() + IST_OFFSET_MINUTES * 60 * 1000).toISOString().slice(0, 10);
}

/** Rejects impossible dates such as 2026-02-30, which JavaScript would otherwise roll into March. */
function isRealCalendarDate(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

const webUrl = z.string().trim().max(500).refine(isEvidenceWebUrl, "Use a web address that starts with http:// or https://");
const optionalText = (max: number) => z.string().trim().max(max).optional().transform((value) => value || undefined);

export function authorityInputSchema(now: Date = new Date()) {
  return z.object({
    name: z.string().trim().min(3).max(255),
    state: z.string().trim().min(2).max(100),
    district: z.string().trim().min(2).max(100),
    categories: z.array(z.string().trim().regex(/^[a-z][a-z_]{1,39}$/, "Use lowercase words joined by underscores")).min(1).max(8),
    authorityType: z.string().trim().min(3).max(100),
    officeAddress: optionalText(500),
    portalUrl: webUrl.optional(),
    channels: z.array(z.enum(authorityChannels)).min(1).max(authorityChannels.length),
    officerTitle: optionalText(255),
    grievanceContact: optionalText(255),
    sourceUrl: webUrl,
    verifiedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date as YYYY-MM-DD")
      .refine(isRealCalendarDate, "That is not a real date")
      .refine((value) => value <= todayInIndia(now), "The verification date cannot be in the future"),
  });
}

export type AuthorityInput = z.infer<ReturnType<typeof authorityInputSchema>>;

/** The stored document for a new entry. New entries start inactive. */
export function authorityDocument(input: AuthorityInput, verifiedBy: string) {
  return {
    name: input.name,
    state: input.state,
    district: input.district,
    categories: [...new Set(input.categories)].join(","),
    authority_type: input.authorityType,
    office_address: input.officeAddress ?? null,
    portal_url: input.portalUrl ?? null,
    channels: [...new Set(input.channels)].join(","),
    officer_title: input.officerTitle ?? null,
    grievance_contact: input.grievanceContact ?? null,
    source_url: input.sourceUrl,
    verified_at: new Date(`${input.verifiedAt}T00:00:00+05:30`).toISOString(),
    verified_by: verifiedBy,
    active: false,
  };
}

function splitList(value: unknown): string[] {
  return typeof value === "string" ? value.split(",").map((item) => item.trim()).filter(Boolean) : [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** The only fields a citizen can see. The checker's identity stays private. */
export function publicAuthority(document: Record<string, unknown>) {
  return {
    id: text(document.$id),
    name: text(document.name),
    state: text(document.state),
    district: text(document.district),
    categories: splitList(document.categories),
    authorityType: text(document.authority_type),
    officeAddress: text(document.office_address),
    portalUrl: text(document.portal_url),
    channels: splitList(document.channels),
    officerTitle: text(document.officer_title),
    grievanceContact: text(document.grievance_contact),
    sourceUrl: text(document.source_url),
    verifiedAt: text(document.verified_at),
  };
}

/** Staff see the public fields plus who checked the entry and whether it is live. */
export function staffAuthority(document: Record<string, unknown>) {
  return { ...publicAuthority(document), verifiedBy: text(document.verified_by), active: document.active === true };
}
