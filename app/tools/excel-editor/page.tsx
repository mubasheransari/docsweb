import SpreadsheetEditor from "@/components/tools/SpreadsheetEditor";
export const metadata = { title: "Free Online Excel Editor — formulas, XLSX import & export | DocuFree", description: "Create and edit Excel spreadsheets in your browser with formulas (SUM, IF, VLOOKUP…), formatting, charts and .xlsx/.csv import and export." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">SPREADSHEET</div><h1>Excel editor</h1><p>Open or create .xlsx files, write formulas, format cells, chart your data and export — all in your browser.</p></div>
    <SpreadsheetEditor /></main>;
}
