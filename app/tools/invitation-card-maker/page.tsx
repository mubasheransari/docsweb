import CardDesigner from "@/components/tools/CardDesigner";
export const metadata = { title: "Free Invitation Card Maker — birthday, baby shower, party | DocuFree", description: "Create invitation cards for any event with custom colours, designs and fonts. Download PNG or PDF free." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">EVENT INVITATIONS</div><h1>Invitation card maker</h1><p>Birthdays, baby showers, graduations, corporate dinners, Eid and more. Dynamic colours and designs, ready to share on WhatsApp or print.</p></div>
    <CardDesigner kind="event" /></main>;
}
