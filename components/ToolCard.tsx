import { FileText, Files, Image as ImageIcon, Receipt, ScanText, ArrowUpRight } from "lucide-react";
const icons:any={files:Files,file:FileText,image:ImageIcon,receipt:Receipt,scan:ScanText};
export default function ToolCard({title,description,href,category,icon,tag}:{title:string;description:string;href:string;category:string;icon:string;tag?:string}) {
 const Icon=icons[icon]||FileText;
 return <a className="tool-card" href={href}><div className="tool-card-top"><span className={"tool-icon "+icon}><Icon size={21}/></span>{tag&&<span className="tool-tag">{tag}</span>}<span className="tool-arrow"><ArrowUpRight size={17}/></span></div><span className="tool-category">{category}</span><h3>{title}</h3><p>{description}</p><span className="tool-open">Open tool <ArrowUpRight size={14}/></span></a>;
}