import ImageEditor from "@/components/tools/ImageEditor";
export const metadata = { title: "Free Online Photo Editor — adjust, filters, crop, text, draw | DocuFree", description: "A professional photo editor in your browser: exposure, shadows, white balance, filters, crop, straighten, text, drawing and export. No upload, no signup." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">IMAGE TOOL</div><h1>Photo editor</h1><p>Pro-level adjustments, filters, crop & straighten, text, drawing and export. 100% on-device.</p></div>
    <ImageEditor /></main>;
}
