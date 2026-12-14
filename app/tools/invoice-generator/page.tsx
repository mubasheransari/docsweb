import InvoiceGenerator from "@/components/tools/InvoiceGenerator";
export const metadata = { title: "Free Invoice Generator — custom layout, PDF | DocuFree", description: "Create professional invoices with your logo, custom columns, tax, discounts and amount in words. Free, private, no signup." };
export default function Page() {
  return <main className="tool-page wide"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">BUSINESS TOOL</div><h1>Invoice generator</h1><p>Every label, column and section is editable. Live PDF preview — your data never leaves the browser.</p></div>
    <InvoiceGenerator /></main>;
}
