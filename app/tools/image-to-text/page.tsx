import { ImageToText } from "@/components/tools/PdfSuite";
export const metadata = { title: "Image to text OCR online free | DocuFree", description: "Extract text from photos and screenshots in 9 languages including Urdu. Private — files never leave your browser." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PDF & IMAGE TOOL</div><h1>Image to text (OCR)</h1><p>Extract text from photos and screenshots in 9 languages including Urdu.</p></div>
    <ImageToText /></main>;
}
