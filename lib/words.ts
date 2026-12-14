const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const below100 = (n: number) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : ""));
const below1000 = (n: number) => { const h = Math.floor(n / 100), r = n % 100; return [h ? ONES[h] + " Hundred" : "", r ? below100(r) : ""].filter(Boolean).join(" "); };

export type WordsSystem = "intl" | "south";
export function integerToWords(n: number, system: WordsSystem = "intl"): string {
  n = Math.floor(Math.abs(n)); if (n === 0) return "Zero";
  const parts: string[] = [];
  if (system === "south") {
    const crore = Math.floor(n / 1e7); n %= 1e7; const lakh = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
    const big = (v: number): string => (v >= 100 ? big(Math.floor(v / 100)) + " Hundred" + (v % 100 ? " " + below100(v % 100) : "") : below100(v));
    if (crore) parts.push((crore >= 100 ? integerToWords(crore, "south") : below100(crore)) + " Crore");
    if (lakh) parts.push(below100(lakh) + " Lakh"); if (th) parts.push(below100(th) + " Thousand");
    if (n) parts.push(below1000(n)); void big;
  } else {
    const units = ["", " Thousand", " Million", " Billion", " Trillion"]; let i = 0; const out: string[] = [];
    while (n > 0) { const chunk = n % 1000; if (chunk) out.unshift(below1000(chunk) + units[i]); n = Math.floor(n / 1000); i++; }
    parts.push(...out);
  }
  return parts.join(" ");
}

const NAMES: Record<string, [string, string]> = {
  USD: ["US Dollars", "Cents"], EUR: ["Euros", "Cents"], GBP: ["Pounds Sterling", "Pence"], PKR: ["Pakistani Rupees", "Paisa"], INR: ["Indian Rupees", "Paise"],
  AED: ["UAE Dirhams", "Fils"], SAR: ["Saudi Riyals", "Halalas"], CAD: ["Canadian Dollars", "Cents"], AUD: ["Australian Dollars", "Cents"], JPY: ["Japanese Yen", ""],
  CNY: ["Chinese Yuan", "Fen"], BDT: ["Bangladeshi Taka", "Poisha"], TRY: ["Turkish Lira", "Kurus"], ZAR: ["South African Rand", "Cents"], NGN: ["Nigerian Naira", "Kobo"],
  CHF: ["Swiss Francs", "Rappen"], SGD: ["Singapore Dollars", "Cents"], MYR: ["Malaysian Ringgit", "Sen"],
};
export const defaultSystem = (code: string): WordsSystem => (["PKR", "INR", "BDT"].includes(code) ? "south" : "intl");

export function amountInWords(amount: number, code: string, system?: WordsSystem): string {
  const [major, minor] = NAMES[code] ?? [code, "Cents"]; const sys = system ?? defaultSystem(code);
  const total = Math.round(Math.abs(amount) * (code === "JPY" ? 1 : 100)); const whole = code === "JPY" ? total : Math.floor(total / 100); const frac = code === "JPY" ? 0 : total % 100;
  let s = `${major} ${integerToWords(whole, sys)}`; if (frac && minor) s += ` and ${below100(frac)} ${minor}`;
  return (amount < 0 ? "Minus " : "") + s + " Only";
}
