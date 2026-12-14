import { PdfStamp } from "@/components/tools/PdfSuite";
export const metadata = { title: "Watermark PDF and add page numbers free | DocuFree", description: "Add a watermark, page numbers, header or footer to a PDF. Private — files never leave your browser." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF & IMAGE TOOL</div><h1>Watermark & page numbers</h1><p>Add a watermark, page numbers, header or footer to a PDF.</p></div>
    <PdfStamp /></main>;
}
