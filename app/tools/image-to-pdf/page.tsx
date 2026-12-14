import { ImagesToPdf } from "@/components/tools/PdfSuite";
export const metadata = { title: "JPG to PDF online free | DocuFree", description: "Turn images into a single PDF with page size and margins. Private — files never leave your browser." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF & IMAGE TOOL</div><h1>JPG to PDF</h1><p>Turn images into a single PDF with page size and margins.</p></div>
    <ImagesToPdf /></main>;
}
