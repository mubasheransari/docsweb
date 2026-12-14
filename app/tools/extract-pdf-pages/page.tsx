import PdfOrganizer from "@/components/tools/PdfOrganizer";
export const metadata = { title: "Extract pages from a PDF online free | DocuFree", description: "Pick only the pages you need as a new PDF. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Extract PDF pages</h1><p>Pick only the pages you need as a new PDF.</p></div>
    <PdfOrganizer mode="extract" /></main>;
}
