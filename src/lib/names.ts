/** "Arc'teryx Beanie – Black" beside the brand name reads better as "Beanie – Black". */
export function shortName(brand: string, name: string): string {
  return name.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? name.slice(brand.length + 1) : name;
}

/** "Xerjoff Naxos Eau de Parfum", never "Arc'teryx Arc'teryx Beanie". */
export const fullName = (brand: string, name: string) => `${brand} ${shortName(brand, name)}`;

/** The logo is set in capitals. Page titles and sentences keep the name as it was typed. */
export const logoText = (name: string) => name.toLocaleUpperCase("en-CA");
