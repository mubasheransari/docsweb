import PdfEditor from "@/components/tools/PdfEditor";
export const metadata = { title: "Sign PDF online free — draw or type your signature | DocuFree", description: "Sign a PDF with a drawn or typed signature, add text, fill forms and redact. Private — your PDF never leaves your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF TOOL</div><h1>Sign PDF</h1><p>Add text, highlight, draw, sign, fill forms and permanently redact.</p></div>
    <PdfEditor /></main>;
}
