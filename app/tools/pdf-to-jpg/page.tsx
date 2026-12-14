import { PdfToImages } from "@/components/tools/PdfSuite";
export const metadata = { title: "PDF to JPG online free — convert pages to images | DocuFree", description: "Convert every PDF page to an image. Private — files never leave your browser." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF & IMAGE TOOL</div><h1>PDF to JPG / PNG</h1><p>Convert every PDF page to an image.</p></div>
    <PdfToImages /></main>;
}
