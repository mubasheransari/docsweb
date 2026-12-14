import { CompressPdf } from "@/components/tools/PdfSuite";
export const metadata = { title: "Compress PDF online free | DocuFree", description: "Reduce PDF file size with adjustable quality. Private — files never leave your browser." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF & IMAGE TOOL</div><h1>Compress PDF</h1><p>Reduce PDF file size with adjustable quality.</p></div>
    <CompressPdf /></main>;
}
