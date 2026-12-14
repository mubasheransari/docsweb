import BackgroundRemover from "@/components/tools/BackgroundRemover";
export const metadata = { title: "Bulk Background Remover — free, private, in your browser | DocuFree", description: "Remove backgrounds from multiple images at once with on-device AI. Export transparent PNG or add a solid colour. Nothing is uploaded." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">IMAGE TOOL</div><h1>Bulk background remover</h1><p>Cut out the background of many images at once. AI runs on your device — files never leave the browser.</p></div>
    <BackgroundRemover /></main>;
}
