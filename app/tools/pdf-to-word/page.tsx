import { PdfToWord } from "@/components/tools/PdfSuite";
export const metadata = { title: "PDF to Word online free (text) | DocuFree", description: "Extract text from a PDF into an editable .docx. Private — files never leave your browser." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF & IMAGE TOOL</div><h1>PDF to Word</h1><p>Extract text from a PDF into an editable .docx.</p></div>
    <PdfToWord /></main>;
}
