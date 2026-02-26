/**
 * Industry presets with US-relevant GDELT query terms.
 */

export type IndustryPreset =
  | "Restaurant"
  | "Retail"
  | "Construction"
  | "Healthcare Clinic"
  | "B2B Services"
  | "Logistics"
  | "Real Estate"
  | "E-commerce";

export const INDUSTRY_PRESETS: IndustryPreset[] = [
  "Restaurant",
  "Retail",
  "Construction",
  "Healthcare Clinic",
  "B2B Services",
  "Logistics",
  "Real Estate",
  "E-commerce",
];

export const presetKeywords: Record<IndustryPreset, string> = {
  Restaurant:
    "restaurant OR dining OR hospitality OR food service OR menu pricing OR labor costs",
  Retail:
    "retail OR consumer spending OR inventory OR shrink OR storefront OR POS",
  Construction:
    "construction OR contractor OR permits OR housing starts OR materials prices OR labor",
  "Healthcare Clinic":
    "clinic OR outpatient OR healthcare services OR insurance reimbursement OR staffing",
  "B2B Services":
    "professional services OR consulting OR SMB sales OR contracts OR billing",
  Logistics:
    "logistics OR trucking OR freight OR fuel costs OR supply chain OR warehousing",
  "Real Estate":
    "real estate OR mortgage rates OR housing market OR rentals OR property management",
  "E-commerce":
    "ecommerce OR online retail OR fulfillment OR shipping costs OR conversion rate",
};

/**
 * Compute effective GDELT query from preset + optional keywords.
 */
export function getEffectiveIndustryQuery(
  preset: IndustryPreset | string,
  additionalKeywords?: string
): string {
  const kw = (additionalKeywords || "").trim();
  const base =
    preset in presetKeywords
      ? presetKeywords[preset as IndustryPreset]
      : preset || "small business OR economy";
  return kw ? `${base} ${kw}` : base;
}
