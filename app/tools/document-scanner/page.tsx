import DocScanner from "@/components/tools/DocScanner";
export const metadata = { title: "Free Document Scanner — camera to PDF with auto edge detection | DocuFree", description: "Scan documents with your camera or photos. Auto edge detection, perspective correction, shadow removal, multi-page PDF and OCR. Private — runs in your browser." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">SCANNER</div><h1>Document scanner</h1><p>Turn photos into clean, flat, shadow-free scans. Auto edge detection, magic colour, multi-page PDF and text recognition.</p></div>
    <DocScanner /></main>;
}
