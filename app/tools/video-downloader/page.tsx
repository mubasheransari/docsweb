import VideoDownloader from "@/components/tools/VideoDownloader";
export const metadata = { title: "Video Downloader — Instagram, Facebook & X (Twitter) | DocuFree", description: "Download public Instagram Reels, Facebook videos and X (Twitter) videos from a link. For content you own or have permission to use." };
export default function Page() {
  return <main className="tool-page"><a className="back-link" href="/">← All tools</a>
    <div className="tool-heading"><div className="eyebrow">VIDEO TOOL</div><h1>Social video downloader</h1><p>Paste a public Instagram, Facebook or X (Twitter) video link and choose a quality.</p></div>
    <VideoDownloader /></main>;
}
