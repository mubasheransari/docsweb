import PdfOrganizer from "@/components/tools/PdfOrganizer";
export const metadata = { title: "Free PDF Page Organizer — reorder, rotate, delete pages | DocuFree", description: "Reorder, rotate, delete and extract pages — drag and drop. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Organize PDF</h1><p>Reorder, rotate, delete and extract pages — drag and drop.</p></div>
    <PdfOrganizer mode="organize" /></main>;
}
