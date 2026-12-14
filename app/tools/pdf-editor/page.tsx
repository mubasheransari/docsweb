import PdfEditor from "@/components/tools/PdfEditor";
export const metadata = { title: "Free PDF editor — sign, annotate, fill forms, redact | DocuFree", description: "Add text, highlight, draw, sign, fill forms and permanently redact. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Edit, sign & redact PDF</h1><p>Add text, highlight, draw, sign, fill forms and permanently redact.</p></div>
    <PdfEditor /></main>;
}
