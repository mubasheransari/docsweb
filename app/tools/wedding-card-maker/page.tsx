import CardDesigner from "@/components/tools/CardDesigner";
export const metadata = { title: "Free Wedding Card Maker — Nikah, Mehndi, Walima invitations | DocuFree", description: "Design beautiful wedding invitation cards online. 10+ designs, custom colours and fonts, Urdu support, print-ready PNG and PDF." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">WEDDING & NIKAH</div><h1>Wedding card maker</h1><p>Design a wedding, nikah, mehndi or walima invitation. Pick a design, recolour it, edit the words — then download a print-ready card.</p></div>
    <CardDesigner kind="wedding" /></main>;
}
