import PdfOrganizer from "@/components/tools/PdfOrganizer";
export const metadata = { title: "Delete pages from a PDF online free | DocuFree", description: "Remove unwanted pages from a PDF. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Delete PDF pages</h1><p>Remove unwanted pages from a PDF.</p></div>
    <PdfOrganizer mode="delete" /></main>;
}
