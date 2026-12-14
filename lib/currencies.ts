// jsPDF's built-in fonts only render Latin-1, so non-Latin symbols fall back to the ISO code.
export const CURRENCIES: { code: string; name: string; symbol: string }[] = [
  { code: "USD", name: "US Dollar", symbol: "$" }, { code: "EUR", name: "Euro", symbol: "€" }, { code: "GBP", name: "British Pound", symbol: "£" },
  { code: "PKR", name: "Pakistani Rupee", symbol: "Rs " }, { code: "INR", name: "Indian Rupee", symbol: "Rs " }, { code: "AED", name: "UAE Dirham", symbol: "AED " },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR " }, { code: "CAD", name: "Canadian Dollar", symbol: "CA$" }, { code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" }, { code: "CNY", name: "Chinese Yuan", symbol: "CNY " }, { code: "BDT", name: "Bangladeshi Taka", symbol: "BDT " },
  { code: "TRY", name: "Turkish Lira", symbol: "TRY " }, { code: "ZAR", name: "South African Rand", symbol: "R " }, { code: "NGN", name: "Nigerian Naira", symbol: "NGN " },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF " }, { code: "SGD", name: "Singapore Dollar", symbol: "S$" }, { code: "MYR", name: "Malaysian Ringgit", symbol: "RM " },
];
export function money(n: number, code: string, zeroDecimals = false) {
  const c = CURRENCIES.find(x => x.code === code) ?? CURRENCIES[0];
  const dec = code === "JPY" || zeroDecimals ? 0 : 2;
  const s = Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return (n < 0 ? "-" : "") + c.symbol + s;
}
