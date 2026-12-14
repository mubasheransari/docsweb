import SlideEditor from "@/components/tools/SlideEditor";
export const metadata = { title: "Free Presentation Maker — themes, PPTX export | DocuFree", description: "Design slide decks with dynamic themes and colours, drag-and-drop editing, speaker notes, present mode, and PowerPoint (.pptx) export." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">PRESENTATIONS</div><h1>Presentation maker</h1><p>Pick a theme, recolour everything in one click, then export to PowerPoint or PDF — or present right here.</p></div>
    <SlideEditor /></main>;
}
