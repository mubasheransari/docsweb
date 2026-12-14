import WordEditor from "@/components/tools/WordEditor";
export const metadata = { title: "Free Online Word Editor — open, edit & export DOCX | DocuFree", description: "Create and edit Word documents in your browser. Tables with live formulas, images, fonts, colours. Open .docx and export to .docx or PDF." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">DOCUMENT EDITOR</div><h1>Word editor</h1><p>Open or create .docx documents, add live table formulas, and export to Word or PDF. Runs in your browser.</p></div>
    <WordEditor /></main>;
}
