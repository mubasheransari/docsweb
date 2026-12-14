import PdfOrganizer from "@/components/tools/PdfOrganizer";
export const metadata = { title: "Rotate PDF pages online free | DocuFree", description: "Rotate one or all pages permanently. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Rotate PDF</h1><p>Rotate one or all pages permanently.</p></div>
    <PdfOrganizer mode="rotate" /></main>;
}
