import type { Metadata } from "next";
import "./globals.css";
import "./tools.css";
import { FileText, Github } from "lucide-react";

export const metadata: Metadata = {
  title: "DocuFree — Free Online Document & PDF Tools",
  description: "Create, convert, and manage documents for free. No account required. Privacy-first browser tools.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <header className="site-header">
      <a className="brand" href="/" aria-label="DocuFree home"><span className="brand-icon"><FileText size={21}/></span>docu<span>free</span></a>
      <nav><a href="#tools">All tools</a><a href="#privacy">Privacy</a><a className="nav-cta" href="#tools">Explore tools <span>↗</span></a></nav>
    </header>
    {children}
    <footer className="footer"><div className="brand"><span className="brand-icon"><FileText size={18}/></span>docu<span>free</span></div><p>Free tools. Simple workflows. Your files stay yours.</p><div className="footer-links"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:hello@docufree.example">Contact</a></div><small>© {new Date().getFullYear()} DocuFree. Independent utility project.</small></footer>
  </body></html>;
}