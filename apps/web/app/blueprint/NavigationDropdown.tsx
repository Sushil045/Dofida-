"use client";
import { useEffect, useRef } from "react";
import m from "./services-menu.module.css";
import { portfolio, sectors, workTypes } from "./work-catalog";

const destination = (href: string) => {
 if(href==="#services")return "/blueprint/services";
 if(href==="#contact")return "/start";
 if(href==="#about")return "/about";
 if(href==="#pricing"||href.startsWith("#price-"))return "/blueprint/services#scope-heading";
 if(href==="#process"||href.startsWith("#step-"))return "/process";
 return href.startsWith("#")?`/blueprint${href}`:href;
};
type Link = { title: string; href: string; description?: string };
type Group = { title: string; links: Link[] };
type Menu = "Work" | "How we work" | "About" | "Pricing";
const configs: Record<Exclude<Menu, "Work">, { groups: Group[]; feature: { title: string; text: string; href: string; action: string } }> = {
  "How we work": { groups: [
    { title: "The process", links: [{title:"Brief & scope",href:"#step-brief",description:"Define the product, goals and deliverables."},{title:"Creative development",href:"#step-create",description:"Explore direction and develop the work."}] },
    { title: "Together", links: [{title:"Review & refine",href:"#step-review",description:"Bring feedback together and shape the next version."},{title:"Approval & delivery",href:"/live#client-delivery",description:"Review delivery inside your client portal."}] },
    { title: "Next steps", links: [{title:"See the process",href:"#process"},{title:"Start a project",href:"#contact"}] },
  ], feature:{title:"From first thought to final detail.",text:"One clear journey for each piece of work.",href:"#process",action:"Explore the process"} },
  About: { groups: [
    {title:"Dofida",links:[{title:"Our studio",href:"#about",description:"An India-based creative agency for commerce."},{title:"Our approach",href:"#process",description:"Product-first thinking, developed together."}]},
    {title:"Explore",links:[{title:"Our services",href:"#services"},{title:"Our work",href:"/blueprint/work"}]},
    {title:"Connect",links:[{title:"Start a conversation",href:"#contact"},{title:"Client portal",href:"/live"}]},
  ],feature:{title:"Based in India. Built for brands everywhere.",text:"Discover the thinking behind Dofida.",href:"#about",action:"Meet Dofida"} },
  Pricing: {groups:[
    {title:"Scope templates",links:[{title:"Listing images",href:"#price-listing",description:"Pricing on request."},{title:"A+ content",href:"#price-aplus",description:"Pricing on request."}]},
    {title:"Custom projects",links:[{title:"Product films",href:"#price-films",description:"Scope and pricing confirmed in your proposal."},{title:"Custom scope",href:"#contact",description:"Tell us what your brand needs."}]},
    {title:"Before you begin",links:[{title:"Pricing overview",href:"#pricing"},{title:"How we work",href:"#process"},{title:"Delivery workflow",href:"/live#client-delivery"}]},
  ],feature:{title:"A clear scope before a price.",text:"No fixed prices are published yet. Final deliverables, rounds and payment terms belong in your approved proposal.",href:"#contact",action:"Request a proposal"}},
};
export default function NavigationDropdown({label,className,panelClassName,onNavigate}:{label:Menu;className:string;panelClassName:string;onNavigate:()=>void}){
  const root=useRef<HTMLDetailsElement>(null);
  const close=()=>{if(root.current)root.current.open=false;};
  const navigate=()=>{close();onNavigate();};
  useEffect(()=>{const outside=(event:Event)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))close();};document.addEventListener("pointerdown",outside);document.addEventListener("focusin",outside);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);};},[]);
  const workGroups:Group[]=[
    {title:"Sectors",links:sectors.slice(0,4).map(sector=>({title:sector.title,href:`/blueprint/work?sector=${sector.id}`,description: (() => { const count=portfolio.filter(project=>project.sector===sector.id).length; return count ? `${count} concept ${count===1?"study":"studies"}` : "Projects will appear here when available."; })()}))},
    {title:"More sectors",links:sectors.slice(4).map(sector=>({title:sector.title,href:`/blueprint/work?sector=${sector.id}`,description:"Projects will appear here when available."}))},
    {title:"Browse work",links:[{title:"All work",href:"/blueprint/work"},...workTypes.map(type=>({title:type.title,href:`/blueprint/work?type=${type.id}`}))]},
  ];
  const data=label==="Work"?{groups:workGroups,feature:{title:"Soft form.",text:"Original skincare concept · Listing imagery and art direction.",href:"/blueprint/work?sector=beauty",action:"Explore beauty & skincare"}}:configs[label];
  return <details name="blueprint-mega-menu" ref={root} className={className}>
    <summary>{label}<span aria-hidden="true">⌄</span></summary>
    <div className={`${panelClassName} ${m.panel}`}><div className={m.columns}>{data.groups.map(group=><div className={m.column} key={group.title}><p className={m.groupTitle}>{group.title}</p>{group.links.map(link=><a key={link.href} className={m.serviceLink} href={destination(link.href)} onClick={navigate}><span className={m.linkCopy}><strong>{link.title}</strong>{link.description&&<span>{link.description}</span>}</span><span className={m.arrow} aria-hidden="true">↗</span></a>)}</div>)}</div>
    <aside className={m.feature}><span className={m.featureLabel}>{label==="Work"?"Concept study":label}</span>{label==="Work"&&<img className={m.featureImage} src="/assets/product-study.webp" alt="Lavender skincare product concept on a satin landscape"/>}<h2>{data.feature.title}</h2><p>{data.feature.text}</p><a className={m.featureLink} href={destination(data.feature.href)} onClick={navigate}>{data.feature.action}<span aria-hidden="true">↗</span></a></aside></div>
  </details>;
}
