export interface UsStateCreatorTax {
  slug: string;
  stateName: string;
  stateCode: string;
  /** Top marginal or flat individual income tax rate (%) for 2026 */
  topIncomeTaxRate: number;
  /** Representative effective state tax rate (%) on $100K creator net profit */
  effectiveRateAt100k: number;
  taxStructure: "none" | "flat" | "graduated" | "capital-gains-only";
  llcFilingFee: number;
  llcAnnualFee: number;
  annualFeeSchedule: string;
  sCorpFriendly: boolean;
  sCorpNotes: string;
  creatorTaxTip: string;
  popularNeighborSlugs: string[];
}

export const IRS_2027_CONSTANTS = {
  taxYear: 2027,
  selfEmploymentRate: 0.153, // 12.4% Social Security + 2.9% Medicare
  seNetEarningsMultiplier: 0.9235,
  socialSecurityWageBase: 192300, // 2027 SSA projected wage cap
  socialSecurityRate: 0.124,
  medicareRate: 0.029,
  additionalMedicareThresholdSingle: 200000,
  additionalMedicareThresholdMfj: 250000,
  additionalMedicareRate: 0.009,
  standardDeductionSingle: 16600, // 2027 IRS single standard deduction
  standardDeductionMfj: 33200, // 2027 IRS MFJ standard deduction
  qbiDeductionRate: 0.2, // Section 199A 20% pass-through deduction
} as const;

/** Backwards-compatible alias referencing current 2027 IRS creator constants */
export const IRS_2026_CONSTANTS = IRS_2027_CONSTANTS;

export const US_STATE_CREATOR_TAXES: UsStateCreatorTax[] = [
  {
    slug: "alabama",
    stateName: "Alabama",
    stateCode: "AL",
    topIncomeTaxRate: 5.0,
    effectiveRateAt100k: 4.1,
    taxStructure: "graduated",
    llcFilingFee: 200,
    llcAnnualFee: 100,
    annualFeeSchedule: "Annual Business Privilege Tax (min $100)",
    sCorpFriendly: true,
    sCorpNotes: "Alabama recognizes federal S-Corp elections via Form 20S; saves 15.3% SE tax on distributions above a reasonable W-2 salary.",
    creatorTaxTip: "Alabama allows a unique deduction for federal income taxes paid on your state return, lowering effective state tax on AdSense income.",
    popularNeighborSlugs: ["georgia", "tennessee", "florida"],
  },
  {
    slug: "alaska",
    stateName: "Alaska",
    stateCode: "AK",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 250,
    llcAnnualFee: 100,
    annualFeeSchedule: "Biennial Report ($100 every 2 years)",
    sCorpFriendly: true,
    sCorpNotes: "0% state income tax means S-Corp election purely targets federal 15.3% self-employment tax savings once net profit passes $60K.",
    creatorTaxTip: "Outdoor, aviation, and travel creators in Alaska can deduct extreme-weather camera housings, satellite communicators, and bush-plane location travel.",
    popularNeighborSlugs: ["washington", "oregon", "california"],
  },
  {
    slug: "arizona",
    stateName: "Arizona",
    stateCode: "AZ",
    topIncomeTaxRate: 2.5,
    effectiveRateAt100k: 2.1,
    taxStructure: "flat",
    llcFilingFee: 50,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 annual report fee (no annual report required)",
    sCorpFriendly: true,
    sCorpNotes: "Low 2.5% flat tax and $0 annual LLC report fees make Arizona one of the lowest-overhead states to run a creator S-Corp.",
    creatorTaxTip: "Maricopa and Pima County LLCs require newspaper publication unless you use a statutory agent in a county exempt from publication.",
    popularNeighborSlugs: ["california", "nevada", "utah"],
  },
  {
    slug: "arkansas",
    stateName: "Arkansas",
    stateCode: "AR",
    topIncomeTaxRate: 3.9,
    effectiveRateAt100k: 3.3,
    taxStructure: "graduated",
    llcFilingFee: 45,
    llcAnnualFee: 150,
    annualFeeSchedule: "Annual Franchise Tax ($150 due May 1)",
    sCorpFriendly: true,
    sCorpNotes: "Requires separate Arkansas S-Corp election (Form AR1103) alongside federal IRS Form 2553.",
    creatorTaxTip: "File online via the Arkansas Secretary of State portal to save $5 on formation and track your May 1 franchise tax deadline.",
    popularNeighborSlugs: ["texas", "tennessee", "missouri"],
  },
  {
    slug: "california",
    stateName: "California",
    stateCode: "CA",
    topIncomeTaxRate: 13.3,
    effectiveRateAt100k: 6.2,
    taxStructure: "graduated",
    llcFilingFee: 70,
    llcAnnualFee: 800,
    annualFeeSchedule: "$800/yr Franchise Tax + $20 biennial Statement of Information",
    sCorpFriendly: true,
    sCorpNotes: "California imposes a 1.5% entity-level tax on S-Corp net income (min $800), so S-Corp savings typically break even above $75K–$85K net creator profit.",
    creatorTaxTip: "California's $800 Franchise Tax applies every year even if your YouTube channel earns $0. Factor this in before forming an LLC early.",
    popularNeighborSlugs: ["nevada", "arizona", "oregon"],
  },
  {
    slug: "colorado",
    stateName: "Colorado",
    stateCode: "CO",
    topIncomeTaxRate: 4.4,
    effectiveRateAt100k: 3.8,
    taxStructure: "flat",
    llcFilingFee: 50,
    llcAnnualFee: 25,
    annualFeeSchedule: "Periodic Report ($25/year)",
    sCorpFriendly: true,
    sCorpNotes: "Simple 4.4% flat tax on federal taxable income automatically mirrors federal QBI and S-Corp pass-through deductions.",
    creatorTaxTip: "Denver and select Colorado municipalities charge a small Occupational Privilege Tax once W-2 S-Corp payroll exceeds $500/month.",
    popularNeighborSlugs: ["utah", "texas", "arizona"],
  },
  {
    slug: "connecticut",
    stateName: "Connecticut",
    stateCode: "CT",
    topIncomeTaxRate: 6.99,
    effectiveRateAt100k: 5.0,
    taxStructure: "graduated",
    llcFilingFee: 120,
    llcAnnualFee: 80,
    annualFeeSchedule: "Annual Report ($80 due March 31)",
    sCorpFriendly: true,
    sCorpNotes: "Connecticut's Pass-Through Entity Tax (PEET) allows S-Corps to pay state tax at the entity level, bypassing the federal SALT deduction cap.",
    creatorTaxTip: "Finance creators commuting between CT and NYC should track filming days carefully to avoid dual-state nonresident income allocation.",
    popularNeighborSlugs: ["new-york", "massachusetts", "new-jersey"],
  },
  {
    slug: "delaware",
    stateName: "Delaware",
    stateCode: "DE",
    topIncomeTaxRate: 6.6,
    effectiveRateAt100k: 5.1,
    taxStructure: "graduated",
    llcFilingFee: 110,
    llcAnnualFee: 300,
    annualFeeSchedule: "Annual Flat LLC Tax ($300 due June 1)",
    sCorpFriendly: true,
    sCorpNotes: "Only form a Delaware LLC if you live in DE or plan to raise venture capital—otherwise you pay both DE's $300 tax and your home state's foreign LLC fee.",
    creatorTaxTip: "Delaware has 0% state sales tax on cameras, lenses, Macs, and studio gear purchased in-state.",
    popularNeighborSlugs: ["pennsylvania", "maryland", "new-jersey"],
  },
  {
    slug: "washington-dc",
    stateName: "Washington, D.C.",
    stateCode: "DC",
    topIncomeTaxRate: 10.75,
    effectiveRateAt100k: 6.5,
    taxStructure: "graduated",
    llcFilingFee: 99,
    llcAnnualFee: 300,
    annualFeeSchedule: "Biennial Report ($300 every 2 years)",
    sCorpFriendly: false,
    sCorpNotes: "D.C. does not recognize federal S-Corp status and taxes S-Corps under the 8.25% D.C. Corporation Franchise Tax (UBT rules also apply to LLCs).",
    creatorTaxTip: "Because D.C. taxes pass-through entities directly at 8.25%, consult a D.C. CPA before electing S-Corp status purely for federal FICA savings.",
    popularNeighborSlugs: ["maryland", "virginia", "delaware"],
  },
  {
    slug: "florida",
    stateName: "Florida",
    stateCode: "FL",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 125,
    llcAnnualFee: 138.75,
    annualFeeSchedule: "Annual Report ($138.75 due May 1; $400 late penalty)",
    sCorpFriendly: true,
    sCorpNotes: "0% personal state income tax and no state corporate tax on S-Corps make Florida a premier hub for six- and seven-figure YouTubers.",
    creatorTaxTip: "Never miss Florida's May 1 Sunbiz Annual Report deadline—the state imposes a mandatory $400 late fee with zero waivers.",
    popularNeighborSlugs: ["georgia", "texas", "tennessee"],
  },
  {
    slug: "georgia",
    stateName: "Georgia",
    stateCode: "GA",
    topIncomeTaxRate: 5.19,
    effectiveRateAt100k: 4.5,
    taxStructure: "flat",
    llcFilingFee: 100,
    llcAnnualFee: 60,
    annualFeeSchedule: "Annual Registration ($60 due April 1)",
    sCorpFriendly: true,
    sCorpNotes: "Georgia's flat 5.19% rate and elective Pass-Through Entity Tax make S-Corp payroll optimization straightforward for Atlanta-area creators.",
    creatorTaxTip: "Productions spending $500K+ in Georgia may qualify for the Georgia Entertainment Industry Investment Act transferable tax credit.",
    popularNeighborSlugs: ["florida", "north-carolina", "tennessee"],
  },
  {
    slug: "hawaii",
    stateName: "Hawaii",
    stateCode: "HI",
    topIncomeTaxRate: 11.0,
    effectiveRateAt100k: 6.8,
    taxStructure: "graduated",
    llcFilingFee: 50,
    llcAnnualFee: 15,
    annualFeeSchedule: "Annual Report ($15)",
    sCorpFriendly: true,
    sCorpNotes: "S-Corp election cuts federal 15.3% SE tax, while Hawaii's PTET election helps high-earning creators deduct state taxes federally.",
    creatorTaxTip: "Hawaii charges a ~4%–4.5% General Excise Tax (GET) on gross business receipts—check exemptions for out-of-state AdSense and sponsor revenue.",
    popularNeighborSlugs: ["california", "washington", "nevada"],
  },
  {
    slug: "idaho",
    stateName: "Idaho",
    stateCode: "ID",
    topIncomeTaxRate: 5.695,
    effectiveRateAt100k: 4.6,
    taxStructure: "flat",
    llcFilingFee: 100,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 Annual Report fee (required filing, zero fee)",
    sCorpFriendly: true,
    sCorpNotes: "Idaho recognizes federal S-Corp elections automatically and charges $0 for annual LLC/S-Corp report filings.",
    creatorTaxTip: "File your annual report online before the end of your anniversary month to prevent administrative dissolution.",
    popularNeighborSlugs: ["utah", "washington", "montana"],
  },
  {
    slug: "illinois",
    stateName: "Illinois",
    stateCode: "IL",
    topIncomeTaxRate: 4.95,
    effectiveRateAt100k: 4.7,
    taxStructure: "flat",
    llcFilingFee: 150,
    llcAnnualFee: 75,
    annualFeeSchedule: "Annual Report ($75 before anniversary month)",
    sCorpFriendly: true,
    sCorpNotes: "Illinois levies a 1.5% Personal Property Replacement Tax on S-Corp net income, so factor 1.5% into your S-Corp break-even calculation.",
    creatorTaxTip: "Chicago creators filming in dedicated studio spaces can deduct commercial rent and utilities as ordinary Schedule C or Form 1120-S expenses.",
    popularNeighborSlugs: ["indiana", "wisconsin", "michigan"],
  },
  {
    slug: "indiana",
    stateName: "Indiana",
    stateCode: "IN",
    topIncomeTaxRate: 2.95,
    effectiveRateAt100k: 2.95,
    taxStructure: "flat",
    llcFilingFee: 95,
    llcAnnualFee: 32,
    annualFeeSchedule: "Biennial Business Entity Report ($32 every 2 years)",
    sCorpFriendly: true,
    sCorpNotes: "Low 2.95% state rate plus county local income taxes (~1%–2.5%) apply cleanly to S-Corp W-2 wages and K-1 distributions.",
    creatorTaxTip: "Indiana counties levy local income taxes based on your January 1 county of residence.",
    popularNeighborSlugs: ["illinois", "ohio", "michigan"],
  },
  {
    slug: "iowa",
    stateName: "Iowa",
    stateCode: "IA",
    topIncomeTaxRate: 3.8,
    effectiveRateAt100k: 3.5,
    taxStructure: "flat",
    llcFilingFee: 50,
    llcAnnualFee: 30,
    annualFeeSchedule: "Biennial Report ($30 every 2 years)",
    sCorpFriendly: true,
    sCorpNotes: "Iowa's 3.8% flat tax rate and low $50 LLC startup cost make entity structuring highly affordable for Midwest creators.",
    creatorTaxTip: "Deduct 100% of Section 179 camera, PC workstation, and lighting purchases in the year placed in service.",
    popularNeighborSlugs: ["minnesota", "illinois", "nebraska"],
  },
  {
    slug: "kansas",
    stateName: "Kansas",
    stateCode: "KS",
    topIncomeTaxRate: 5.58,
    effectiveRateAt100k: 4.8,
    taxStructure: "graduated",
    llcFilingFee: 160,
    llcAnnualFee: 55,
    annualFeeSchedule: "Biennial Information Report ($55 every 2 years)",
    sCorpFriendly: true,
    sCorpNotes: "Kansas follows federal S-Corp rules and offers an optional Pass-Through Entity Tax election for itemizers.",
    creatorTaxTip: "Keep separate business checking and credit card accounts to preserve LLC liability protection on brand sponsorship contracts.",
    popularNeighborSlugs: ["missouri", "colorado", "oklahoma"],
  },
  {
    slug: "kentucky",
    stateName: "Kentucky",
    stateCode: "KY",
    topIncomeTaxRate: 3.5,
    effectiveRateAt100k: 3.3,
    taxStructure: "flat",
    llcFilingFee: 40,
    llcAnnualFee: 15,
    annualFeeSchedule: "Annual Report ($15 due June 30)",
    sCorpFriendly: true,
    sCorpNotes: "Kentucky charges a minimum $175 Limited Liability Entity Tax (LLET) on LLCs and S-Corps, alongside its low 3.5% flat personal rate.",
    creatorTaxTip: "At $40 to form and $15/year to maintain, Kentucky has the lowest Secretary of State LLC fees in the United States.",
    popularNeighborSlugs: ["tennessee", "ohio", "indiana"],
  },
  {
    slug: "louisiana",
    stateName: "Louisiana",
    stateCode: "LA",
    topIncomeTaxRate: 3.0,
    effectiveRateAt100k: 2.8,
    taxStructure: "flat",
    llcFilingFee: 100,
    llcAnnualFee: 35,
    annualFeeSchedule: "Annual Report ($35 on anniversary date)",
    sCorpFriendly: true,
    sCorpNotes: "Louisiana's 3.0% flat individual rate simplifies quarterly estimated tax payments for AdSense and affiliate income.",
    creatorTaxTip: "Track mileage for all local filming shoots, prop runs, and creator meetups using the 2026 IRS standard business mileage rate.",
    popularNeighborSlugs: ["texas", "mississippi", "arkansas"],
  },
  {
    slug: "maine",
    stateName: "Maine",
    stateCode: "ME",
    topIncomeTaxRate: 7.15,
    effectiveRateAt100k: 5.4,
    taxStructure: "graduated",
    llcFilingFee: 175,
    llcAnnualFee: 85,
    annualFeeSchedule: "Annual Report ($85 due June 1)",
    sCorpFriendly: true,
    sCorpNotes: "S-Corp election reduces federal 15.3% FICA tax while Maine taxes both W-2 salary and K-1 profits on your Form 1040ME.",
    creatorTaxTip: "Home-based creators can deduct the business-use percentage of high-speed fiber internet, electricity, and dedicated studio square footage.",
    popularNeighborSlugs: ["new-hampshire", "massachusetts", "vermont"],
  },
  {
    slug: "maryland",
    stateName: "Maryland",
    stateCode: "MD",
    topIncomeTaxRate: 5.75,
    effectiveRateAt100k: 4.8,
    taxStructure: "graduated",
    llcFilingFee: 100,
    llcAnnualFee: 300,
    annualFeeSchedule: "Annual Report / Personal Property Return ($300 due April 15)",
    sCorpFriendly: true,
    sCorpNotes: "Remember to add Maryland county income tax (2.25% to 3.20%) on top of the 5.75% state rate when budgeting quarterly estimates.",
    creatorTaxTip: "Maryland's $300 Annual Report is due April 15 every year—even if your LLC owns zero physical business personal property.",
    popularNeighborSlugs: ["virginia", "pennsylvania", "delaware"],
  },
  {
    slug: "massachusetts",
    stateName: "Massachusetts",
    stateCode: "MA",
    topIncomeTaxRate: 9.0,
    effectiveRateAt100k: 5.0,
    taxStructure: "flat",
    llcFilingFee: 500,
    llcAnnualFee: 500,
    annualFeeSchedule: "Annual Report ($500 due on anniversary date)",
    sCorpFriendly: true,
    sCorpNotes: "5.0% flat tax applies up to $1M (9.0% above $1M). High $500/yr LLC fees make S-Corp election most compelling once net profit clears $70K.",
    creatorTaxTip: "Massachusetts imposes an entity-level excise tax on S-Corps only when total gross receipts exceed $6 million.",
    popularNeighborSlugs: ["new-hampshire", "connecticut", "rhode-island"],
  },
  {
    slug: "michigan",
    stateName: "Michigan",
    stateCode: "MI",
    topIncomeTaxRate: 4.25,
    effectiveRateAt100k: 4.0,
    taxStructure: "flat",
    llcFilingFee: 50,
    llcAnnualFee: 25,
    annualFeeSchedule: "Annual Statement ($25 due February 15)",
    sCorpFriendly: true,
    sCorpNotes: "Low $50 formation fee, $25 annual statement, and 4.25% flat tax make Michigan a low-friction state for creator LLCs and S-Corps.",
    creatorTaxTip: "Detroit, Grand Rapids, and ~22 other Michigan cities levy a 1%–2.4% municipal income tax.",
    popularNeighborSlugs: ["ohio", "indiana", "wisconsin"],
  },
  {
    slug: "minnesota",
    stateName: "Minnesota",
    stateCode: "MN",
    topIncomeTaxRate: 9.85,
    effectiveRateAt100k: 6.1,
    taxStructure: "graduated",
    llcFilingFee: 155,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 Annual Renewal fee (mandatory annual filing by Dec 31)",
    sCorpFriendly: true,
    sCorpNotes: "Minnesota levies a small tiered minimum fee on S-Corps based on property, payroll, and sales, while saving 15.3% federal SE tax.",
    creatorTaxTip: "File your free annual renewal online before December 31 each year so your Minnesota LLC isn't administratively terminated.",
    popularNeighborSlugs: ["wisconsin", "iowa", "north-dakota"],
  },
  {
    slug: "mississippi",
    stateName: "Mississippi",
    stateCode: "MS",
    topIncomeTaxRate: 4.0,
    effectiveRateAt100k: 3.5,
    taxStructure: "flat",
    llcFilingFee: 50,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 Annual Report fee for domestic LLCs",
    sCorpFriendly: true,
    sCorpNotes: "Mississippi's 4.0% flat tax on income above $10,000 and $0 domestic LLC annual fee keep compliance costs minimal.",
    creatorTaxTip: "Out-of-state LLCs registering as foreign entities in Mississippi pay a $250 annual report fee, whereas domestic MS LLCs pay $0.",
    popularNeighborSlugs: ["alabama", "louisiana", "tennessee"],
  },
  {
    slug: "missouri",
    stateName: "Missouri",
    stateCode: "MO",
    topIncomeTaxRate: 4.7,
    effectiveRateAt100k: 4.0,
    taxStructure: "graduated",
    llcFilingFee: 50,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 annual report fee (no annual report required)",
    sCorpFriendly: true,
    sCorpNotes: "$50 one-time filing with zero recurring annual state report fees makes Missouri ideal for scaling a solo channel into an S-Corp.",
    creatorTaxTip: "Kansas City and St. Louis residents pay a 1% local earnings tax on net business profits and W-2 wages.",
    popularNeighborSlugs: ["kansas", "illinois", "arkansas"],
  },
  {
    slug: "montana",
    stateName: "Montana",
    stateCode: "MT",
    topIncomeTaxRate: 5.9,
    effectiveRateAt100k: 4.9,
    taxStructure: "graduated",
    llcFilingFee: 35,
    llcAnnualFee: 20,
    annualFeeSchedule: "Annual Report ($20 due April 15)",
    sCorpFriendly: true,
    sCorpNotes: "0% statewide sales tax reduces upfront capital costs on cameras, drones, and studio builds.",
    creatorTaxTip: "Montana's $35 LLC filing fee is among the lowest in the country, and 0% sales tax saves ~6%–9% on major gear upgrades.",
    popularNeighborSlugs: ["wyoming", "idaho", "north-dakota"],
  },
  {
    slug: "nebraska",
    stateName: "Nebraska",
    stateCode: "NE",
    topIncomeTaxRate: 4.55,
    effectiveRateAt100k: 4.1,
    taxStructure: "graduated",
    llcFilingFee: 100,
    llcAnnualFee: 30,
    annualFeeSchedule: "Biennial Report ($30 in odd-numbered years)",
    sCorpFriendly: true,
    sCorpNotes: "Nebraska recognizes federal S-Corp status and allows Pass-Through Entity Tax elections for state tax deductibility.",
    creatorTaxTip: "Nebraska requires new LLCs to publish a Notice of Organization in a local legal newspaper for three consecutive weeks.",
    popularNeighborSlugs: ["iowa", "kansas", "colorado"],
  },
  {
    slug: "nevada",
    stateName: "Nevada",
    stateCode: "NV",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 425,
    llcAnnualFee: 350,
    annualFeeSchedule: "$150 Annual List + $200 State Business License ($350/yr)",
    sCorpFriendly: true,
    sCorpNotes: "0% personal and corporate state income tax makes Nevada a top destination for high-earning Las Vegas & Reno creators.",
    creatorTaxTip: "Don't form a Nevada LLC if you live in California—California will still tax 100% of your creator income and charge its $800 foreign LLC fee.",
    popularNeighborSlugs: ["california", "arizona", "utah"],
  },
  {
    slug: "new-hampshire",
    stateName: "New Hampshire",
    stateCode: "NH",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 100,
    llcAnnualFee: 100,
    annualFeeSchedule: "Annual Report ($100 due April 1)",
    sCorpFriendly: true,
    sCorpNotes: "0% individual income tax, though New Hampshire levies a 7.5% Business Profits Tax (BPT) once gross business receipts exceed ~$103K.",
    creatorTaxTip: "New Hampshire has 0% state sales tax on equipment purchases and 0% tax on individual W-2 wages or dividends.",
    popularNeighborSlugs: ["massachusetts", "maine", "vermont"],
  },
  {
    slug: "new-jersey",
    stateName: "New Jersey",
    stateCode: "NJ",
    topIncomeTaxRate: 10.75,
    effectiveRateAt100k: 4.8,
    taxStructure: "graduated",
    llcFilingFee: 125,
    llcAnnualFee: 75,
    annualFeeSchedule: "Annual Report ($75 on anniversary month)",
    sCorpFriendly: true,
    sCorpNotes: "New Jersey's BAIT (Pass-Through Alternative Income Tax) lets S-Corps pay state taxes at the entity level to maximize federal deductions.",
    creatorTaxTip: "New Jersey automatically recognizes federal S-Corp elections without requiring a separate state S-Corp form.",
    popularNeighborSlugs: ["new-york", "pennsylvania", "delaware"],
  },
  {
    slug: "new-mexico",
    stateName: "New Mexico",
    stateCode: "NM",
    topIncomeTaxRate: 5.9,
    effectiveRateAt100k: 4.4,
    taxStructure: "graduated",
    llcFilingFee: 50,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 annual report fee (no annual report required)",
    sCorpFriendly: true,
    sCorpNotes: "Zero annual LLC renewal fees keep entity overhead near $0 while capturing federal S-Corp payroll tax savings.",
    creatorTaxTip: "Check New Mexico Gross Receipts Tax (GRT) rules on brand sponsorships—services sold to out-of-state brands are generally deductible/exempt.",
    popularNeighborSlugs: ["texas", "arizona", "colorado"],
  },
  {
    slug: "new-york",
    stateName: "New York",
    stateCode: "NY",
    topIncomeTaxRate: 10.9,
    effectiveRateAt100k: 5.6,
    taxStructure: "graduated",
    llcFilingFee: 200,
    llcAnnualFee: 9,
    annualFeeSchedule: "Biennial Statement ($9 every 2 years) + IT-204-LL filing fee",
    sCorpFriendly: true,
    sCorpNotes: "NYC residents pay an additional ~3.88% city income tax and 4% NYC Unincorporated Business Tax (UBT) on LLCs—an S-Corp helps mitigate UBT.",
    creatorTaxTip: "New York's Section 206 newspaper publication requirement can cost $600–$1,200 in NYC; use an Albany registered agent address during formation to cut publication costs under $100.",
    popularNeighborSlugs: ["new-jersey", "connecticut", "pennsylvania"],
  },
  {
    slug: "north-carolina",
    stateName: "North Carolina",
    stateCode: "NC",
    topIncomeTaxRate: 3.99,
    effectiveRateAt100k: 3.7,
    taxStructure: "flat",
    llcFilingFee: 125,
    llcAnnualFee: 200,
    annualFeeSchedule: "Annual Report ($200 due April 15)",
    sCorpFriendly: true,
    sCorpNotes: "North Carolina's falling flat income tax rate (3.99% in 2026) and SALT workaround election pair well with S-Corp structuring.",
    creatorTaxTip: "Raleigh, Charlotte, and Asheville creators can deduct home studio space, editing contractors, and licensed music subscriptions.",
    popularNeighborSlugs: ["south-carolina", "virginia", "georgia"],
  },
  {
    slug: "north-dakota",
    stateName: "North Dakota",
    stateCode: "ND",
    topIncomeTaxRate: 2.5,
    effectiveRateAt100k: 1.4,
    taxStructure: "graduated",
    llcFilingFee: 135,
    llcAnnualFee: 50,
    annualFeeSchedule: "Annual Report ($50 due November 15)",
    sCorpFriendly: true,
    sCorpNotes: "With a generous 0% bottom bracket and 2.5% top rate, North Dakota has the lowest positive state income tax burden in the US.",
    creatorTaxTip: "North Dakota's low effective tax rate (~1.4% at $100K) leaves more cash flow available to fund a Solo 401(k) or SEP IRA.",
    popularNeighborSlugs: ["minnesota", "south-dakota", "montana"],
  },
  {
    slug: "ohio",
    stateName: "Ohio",
    stateCode: "OH",
    topIncomeTaxRate: 2.75,
    effectiveRateAt100k: 2.1,
    taxStructure: "graduated",
    llcFilingFee: 99,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 annual report fee (perpetual LLC duration)",
    sCorpFriendly: true,
    sCorpNotes: "Ohio's Business Income Deduction exempts the first $250,000 of pass-through business income from state tax—making Ohio extraordinary for creators.",
    creatorTaxTip: "Under Ohio's Business Income Deduction, up to $250K of LLC/S-Corp net profit is 100% exempt from Ohio state income tax (3% flat rate applies only above $250K).",
    popularNeighborSlugs: ["pennsylvania", "michigan", "indiana"],
  },
  {
    slug: "oklahoma",
    stateName: "Oklahoma",
    stateCode: "OK",
    topIncomeTaxRate: 4.75,
    effectiveRateAt100k: 4.3,
    taxStructure: "graduated",
    llcFilingFee: 100,
    llcAnnualFee: 25,
    annualFeeSchedule: "Annual Certificate ($25 on anniversary date)",
    sCorpFriendly: true,
    sCorpNotes: "Low $25 annual certificate fee and automatic federal S-Corp recognition keep ongoing compliance painless.",
    creatorTaxTip: "Oklahoma also offers transferable film and digital media production rebates for qualifying large-budget productions.",
    popularNeighborSlugs: ["texas", "kansas", "arkansas"],
  },
  {
    slug: "oregon",
    stateName: "Oregon",
    stateCode: "OR",
    topIncomeTaxRate: 9.9,
    effectiveRateAt100k: 7.9,
    taxStructure: "graduated",
    llcFilingFee: 100,
    llcAnnualFee: 100,
    annualFeeSchedule: "Annual Report ($100 on anniversary date)",
    sCorpFriendly: true,
    sCorpNotes: "Oregon has one of the highest state income tax rates (8.75%–9.9%), making S-Corp FICA savings and Solo 401(k) tax-deferred contributions vital.",
    creatorTaxTip: "Portland-area creators with gross receipts over $50K should also check Portland/Multnomah County Business Income Tax filing rules.",
    popularNeighborSlugs: ["washington", "california", "idaho"],
  },
  {
    slug: "pennsylvania",
    stateName: "Pennsylvania",
    stateCode: "PA",
    topIncomeTaxRate: 3.07,
    effectiveRateAt100k: 3.07,
    taxStructure: "flat",
    llcFilingFee: 125,
    llcAnnualFee: 7,
    annualFeeSchedule: "Annual Report ($7/year mandatory starting 2025/2026)",
    sCorpFriendly: true,
    sCorpNotes: "Pennsylvania's low 3.07% flat rate and $7 annual report fee make it very friendly for creator S-Corps.",
    creatorTaxTip: "Most Pennsylvania municipalities levy a ~1% Earned Income Tax (3.74% in Philadelphia) on net profits and W-2 wages.",
    popularNeighborSlugs: ["new-jersey", "ohio", "new-york"],
  },
  {
    slug: "rhode-island",
    stateName: "Rhode Island",
    stateCode: "RI",
    topIncomeTaxRate: 5.99,
    effectiveRateAt100k: 4.3,
    taxStructure: "graduated",
    llcFilingFee: 150,
    llcAnnualFee: 450,
    annualFeeSchedule: "$50 Annual Report + $400 Minimum Corporate/LLC Tax",
    sCorpFriendly: true,
    sCorpNotes: "Rhode Island imposes a $400 annual minimum tax on all LLCs and S-Corps, so wait until net channel profit exceeds $50K before forming.",
    creatorTaxTip: "Track every software subscription (Adobe, Epidemic Sound, TubeBuddy/VidIQ alternatives, Notion) to offset your $400 annual entity floor.",
    popularNeighborSlugs: ["massachusetts", "connecticut", "new-york"],
  },
  {
    slug: "south-carolina",
    stateName: "South Carolina",
    stateCode: "SC",
    topIncomeTaxRate: 6.0,
    effectiveRateAt100k: 4.9,
    taxStructure: "graduated",
    llcFilingFee: 110,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 annual report fee for standard LLCs",
    sCorpFriendly: true,
    sCorpNotes: "South Carolina offers a preferential 3% active trade or business income tax rate on qualifying pass-through LLC and S-Corp profits.",
    creatorTaxTip: "Electing South Carolina's active pass-through rate can cut your state tax on active YouTube business income nearly in half.",
    popularNeighborSlugs: ["north-carolina", "georgia", "florida"],
  },
  {
    slug: "south-dakota",
    stateName: "South Dakota",
    stateCode: "SD",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 150,
    llcAnnualFee: 55,
    annualFeeSchedule: "Annual Report ($55 online)",
    sCorpFriendly: true,
    sCorpNotes: "0% personal and corporate state income tax makes South Dakota popular with full-time RV, nomad, and travel YouTubers.",
    creatorTaxTip: "Full-time travel creators establishing domicile in South Dakota can deduct mobile Starlink internet, camera rigs, and business travel legs.",
    popularNeighborSlugs: ["wyoming", "north-dakota", "minnesota"],
  },
  {
    slug: "tennessee",
    stateName: "Tennessee",
    stateCode: "TN",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 300,
    llcAnnualFee: 300,
    annualFeeSchedule: "Annual Report ($300 minimum due April 1)",
    sCorpFriendly: true,
    sCorpNotes: "0% personal income tax, though Tennessee charges a 6.5% Franchise & Excise tax on S-Corp net earnings above a $50,000 standard exemption.",
    creatorTaxTip: "Because Tennessee exempts the first $50K of net earnings from Franchise & Excise tax, a solo creator paying themselves a $60K W-2 salary often owes $0 state excise tax.",
    popularNeighborSlugs: ["georgia", "kentucky", "north-carolina"],
  },
  {
    slug: "texas",
    stateName: "Texas",
    stateCode: "TX",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 300,
    llcAnnualFee: 0,
    annualFeeSchedule: "$0 Franchise Tax below $2.65M revenue (annual PIR required)",
    sCorpFriendly: true,
    sCorpNotes: "0% state income tax and a $2.65M no-tax-due Franchise Tax threshold make Texas one of the best states in America for YouTube creators.",
    creatorTaxTip: "Even when you owe $0 Texas Franchise Tax, you must file an annual Public Information Report (PIR) by May 15 to keep your LLC active.",
    popularNeighborSlugs: ["florida", "oklahoma", "louisiana"],
  },
  {
    slug: "utah",
    stateName: "Utah",
    stateCode: "UT",
    topIncomeTaxRate: 4.5,
    effectiveRateAt100k: 4.2,
    taxStructure: "flat",
    llcFilingFee: 59,
    llcAnnualFee: 18,
    annualFeeSchedule: "Annual Renewal ($18 on anniversary month)",
    sCorpFriendly: true,
    sCorpNotes: "$59 formation, $18 annual renewal, and a 4.5% flat rate make Utah one of the most creator-friendly business environments in the West.",
    creatorTaxTip: "Silicon Slopes tech and family creators in Utah can deduct studio build-outs, freelance thumbnail artists, and video editors.",
    popularNeighborSlugs: ["colorado", "arizona", "idaho"],
  },
  {
    slug: "vermont",
    stateName: "Vermont",
    stateCode: "VT",
    topIncomeTaxRate: 8.75,
    effectiveRateAt100k: 5.5,
    taxStructure: "graduated",
    llcFilingFee: 155,
    llcAnnualFee: 45,
    annualFeeSchedule: "Annual Report ($45 due within 3 months of fiscal year-end)",
    sCorpFriendly: true,
    sCorpNotes: "Vermont charges a $250 minimum entity tax on S-Corps alongside individual graduated brackets.",
    creatorTaxTip: "Maximize a Solo 401(k) (up to $72,000 combined limit in 2026) to reduce both federal and Vermont taxable income.",
    popularNeighborSlugs: ["new-hampshire", "new-york", "massachusetts"],
  },
  {
    slug: "virginia",
    stateName: "Virginia",
    stateCode: "VA",
    topIncomeTaxRate: 5.75,
    effectiveRateAt100k: 4.9,
    taxStructure: "graduated",
    llcFilingFee: 100,
    llcAnnualFee: 50,
    annualFeeSchedule: "Annual Registration Fee ($50)",
    sCorpFriendly: true,
    sCorpNotes: "Clean $100 setup, $50 annual fee, and PTET salt-cap workaround support for profitable creator S-Corps.",
    creatorTaxTip: "Northern Virginia counties (Fairfax, Arlington, Loudoun) require a local Business, Professional, and Occupational License (BPOL) once gross receipts cross local thresholds.",
    popularNeighborSlugs: ["maryland", "north-carolina", "washington-dc"],
  },
  {
    slug: "washington",
    stateName: "Washington",
    stateCode: "WA",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "capital-gains-only",
    llcFilingFee: 200,
    llcAnnualFee: 70,
    annualFeeSchedule: "Annual Report ($70)",
    sCorpFriendly: true,
    sCorpNotes: "0% wage and business income tax (7%–9.9% applies only to high-earner capital gains over ~$270K), making S-Corp federal tax savings pure upside.",
    creatorTaxTip: "Washington levies a Business & Occupation (B&O) gross receipts tax (~1.5%–1.75% for service activities), though a Small Business B&O Credit eliminates tax for smaller channels.",
    popularNeighborSlugs: ["oregon", "idaho", "california"],
  },
  {
    slug: "west-virginia",
    stateName: "West Virginia",
    stateCode: "WV",
    topIncomeTaxRate: 4.82,
    effectiveRateAt100k: 4.1,
    taxStructure: "graduated",
    llcFilingFee: 100,
    llcAnnualFee: 25,
    annualFeeSchedule: "Annual Report ($25 due July 1)",
    sCorpFriendly: true,
    sCorpNotes: "West Virginia follows federal S-Corp rules and charges just $25/year to keep your LLC in good standing.",
    creatorTaxTip: "Keep digital receipts for every Amazon gear purchase, Adobe/AI tool subscription, and freelance editor invoice for 7 years.",
    popularNeighborSlugs: ["virginia", "pennsylvania", "ohio"],
  },
  {
    slug: "wisconsin",
    stateName: "Wisconsin",
    stateCode: "WI",
    topIncomeTaxRate: 7.65,
    effectiveRateAt100k: 5.0,
    taxStructure: "graduated",
    llcFilingFee: 130,
    llcAnnualFee: 25,
    annualFeeSchedule: "Annual Report ($25)",
    sCorpFriendly: true,
    sCorpNotes: "Low $25 annual fee and elective Pass-Through Entity Tax make S-Corp election attractive once net channel earnings pass $60K.",
    creatorTaxTip: "File your Wisconsin annual report online through the Department of Financial Institutions (DFI) to avoid paper processing surcharges.",
    popularNeighborSlugs: ["minnesota", "illinois", "michigan"],
  },
  {
    slug: "wyoming",
    stateName: "Wyoming",
    stateCode: "WY",
    topIncomeTaxRate: 0,
    effectiveRateAt100k: 0,
    taxStructure: "none",
    llcFilingFee: 100,
    llcAnnualFee: 60,
    annualFeeSchedule: "Annual Report License Tax ($60 minimum)",
    sCorpFriendly: true,
    sCorpNotes: "0% personal or corporate state income tax, strong charging-order privacy protections, and a $60 annual license tax.",
    creatorTaxTip: "Wyoming is famous for LLC privacy, but if you physically film and live in another state, you must still register as a foreign LLC and pay taxes in your home state.",
    popularNeighborSlugs: ["colorado", "utah", "montana"],
  },
];

export interface StateTaxScenarioResult {
  netProfit: number;
  federalSelfEmploymentTax: number;
  estimatedFederalIncomeTax: number;
  estimatedStateIncomeTax: number;
  totalSolePropTax: number;
  estimatedSCorpNetSavings: number;
}

/**
 * Computes 2026 Sole Prop vs. S-Corp tax estimates for any state & net profit
 */
export function calculateCreatorStateTaxSummary(
  state: UsStateCreatorTax,
  netProfit: number
): StateTaxScenarioResult {
  const {
    selfEmploymentRate,
    seNetEarningsMultiplier,
    socialSecurityWageBase,
    socialSecurityRate,
    medicareRate,
    additionalMedicareThresholdSingle,
    additionalMedicareRate,
    standardDeductionSingle,
    qbiDeductionRate,
  } = IRS_2026_CONSTANTS;

  const seTaxable = netProfit * seNetEarningsMultiplier;
  const ssTax = Math.min(seTaxable, socialSecurityWageBase) * socialSecurityRate;
  const medicareTax = seTaxable * medicareRate;
  const addMedicare =
    seTaxable > additionalMedicareThresholdSingle
      ? (seTaxable - additionalMedicareThresholdSingle) * additionalMedicareRate
      : 0;
  const federalSelfEmploymentTax = Math.round(ssTax + medicareTax + addMedicare);

  const halfSeDeduction = federalSelfEmploymentTax * 0.5;
  const agi = Math.max(0, netProfit - halfSeDeduction);
  const qbiDeduction = Math.max(0, (netProfit - halfSeDeduction) * qbiDeductionRate);
  const federalTaxableIncome = Math.max(0, agi - standardDeductionSingle - qbiDeduction);

  // Simplified 2026 single progressive federal bracket approximation
  let estFedIncome = 0;
  if (federalTaxableIncome <= 12400) {
    estFedIncome = federalTaxableIncome * 0.1;
  } else if (federalTaxableIncome <= 50400) {
    estFedIncome = 1240 + (federalTaxableIncome - 12400) * 0.12;
  } else if (federalTaxableIncome <= 105700) {
    estFedIncome = 5800 + (federalTaxableIncome - 50400) * 0.22;
  } else if (federalTaxableIncome <= 201775) {
    estFedIncome = 17966 + (federalTaxableIncome - 105700) * 0.24;
  } else {
    estFedIncome = 41024 + (federalTaxableIncome - 201775) * 0.32;
  }

  const estimatedFederalIncomeTax = Math.round(estFedIncome);
  const estimatedStateIncomeTax = Math.round(
    netProfit * (state.effectiveRateAt100k / 100)
  );
  const totalSolePropTax =
    federalSelfEmploymentTax + estimatedFederalIncomeTax + estimatedStateIncomeTax;

  // S-Corp model: 45% reasonable W-2 salary above $60K profit, minus ~$2,200 payroll/filing overhead
  let estimatedSCorpNetSavings = 0;
  if (netProfit >= 60000) {
    const reasonableSalary = Math.min(netProfit * 0.45, socialSecurityWageBase);
    const sCorpFica = reasonableSalary * selfEmploymentRate;
    const grossFicaSaved = Math.max(0, federalSelfEmploymentTax - sCorpFica);
    const extraStateEntityTax =
      state.stateCode === "CA"
        ? Math.max(800, netProfit * 0.015)
        : state.stateCode === "IL"
        ? netProfit * 0.015
        : state.llcAnnualFee;
    estimatedSCorpNetSavings = Math.max(
      0,
      Math.round(grossFicaSaved - 2200 - extraStateEntityTax)
    );
  }

  return {
    netProfit,
    federalSelfEmploymentTax,
    estimatedFederalIncomeTax,
    estimatedStateIncomeTax,
    totalSolePropTax,
    estimatedSCorpNetSavings,
  };
}

export function getStateTaxBySlug(slug: string): UsStateCreatorTax | undefined {
  return US_STATE_CREATOR_TAXES.find((s) => s.slug === slug.toLowerCase());
}

export function getStateTaxByCode(code: string): UsStateCreatorTax | undefined {
  return US_STATE_CREATOR_TAXES.find(
    (s) => s.stateCode === code.toUpperCase(),
  );
}

export function buildStateCreatorTaxMetadata(state: UsStateCreatorTax): {
  title: string;
  description: string;
} {
  const full = `${state.stateName} YouTube Creator Tax & S-Corp Calculator (${IRS_2027_CONSTANTS.taxYear})`;
  const medium = `${state.stateName} YouTube Tax & S-Corp Calculator (${IRS_2027_CONSTANTS.taxYear})`;
  const compact = `${state.stateName} YouTube Tax Calculator (${IRS_2027_CONSTANTS.taxYear})`;
  const title =
    full.length <= 62
      ? full
      : medium.length <= 62
        ? medium
        : compact;
  const taxTag =
    state.topIncomeTaxRate === 0
      ? "0% state tax"
      : `${state.topIncomeTaxRate}% top tax`;
  const description = `Model ${state.stateName} (${state.stateCode}) YouTube creator taxes (${IRS_2027_CONSTANTS.taxYear}): ${taxTag}, 15.3% SE tax ($${IRS_2027_CONSTANTS.socialSecurityWageBase.toLocaleString("en-US")} cap), $${state.llcFilingFee} LLC fee & S-Corp savings.`;
  return { title, description };
}
