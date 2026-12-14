import PdfOrganizer from "@/components/tools/PdfOrganizer";
export const metadata = { title: "Split PDF online free — by range or every page | DocuFree", description: "Split a PDF by page range or every N pages. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Split PDF</h1><p>Split a PDF by page range or every N pages.</p></div>
    <PdfOrganizer mode="split" /></main>;
}
