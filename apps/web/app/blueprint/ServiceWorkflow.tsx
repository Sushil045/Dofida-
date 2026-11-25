"use client";
import { useEffect, useState } from "react";
import s from "./workflow.module.css";

type WorkflowStep = { title:string; copy:string; note:string };
const workflows:Record<string,{title:string;steps:WorkflowStep[]}>= {
  graphics:{title:"From product to visual story",steps:[
    {title:"Direction",copy:"Define the audience, product priorities and visual references.",note:"Explore palette & mood"},
    {title:"Composition",copy:"Shape the frame around the product and the message it needs to carry.",note:"Arrange product & space"},
    {title:"Detail",copy:"Refine lighting, materials, typography and verified feature callouts.",note:"Refine the details"},
    {title:"Adapt",copy:"Prepare the agreed compositions for their intended placements.",note:"One direction, multiple formats"},
  ]},
  motion:{title:"See how a product story takes shape",steps:[
    {title:"Idea",copy:"Find the product story: what should viewers notice, feel and remember?",note:"Find the story"},
    {title:"Storyboard",copy:"Plan the opening, feature moments and closing frame before production.",note:"Opening → detail → final frame"},
    {title:"Animate",copy:"Develop form, materials, lighting and movement around the approved direction.",note:"Explore movement & pacing"},
    {title:"Review",copy:"Review the film against the storyboard, gather feedback and refine the edit.",note:"Review silhouette, light & pace"},
  ]},
  listings:{title:"Turn product information into a clear listing",steps:[
    {title:"Research",copy:"Gather verified specifications, buyer questions and marketplace requirements.",note:"Start with verified information"},
    {title:"Structure",copy:"Organize titles, benefits, specifications and product variants.",note:"Build the information hierarchy"},
    {title:"Write",copy:"Develop clear product copy using approved facts and relevant search terms.",note:"Make every detail understandable"},
    {title:"Validate",copy:"Check copy, catalog mappings and channel requirements before the agreed handover.",note:"Check before publishing"},
  ]},
  stores:{title:"Build a store around the customer journey",steps:[
    {title:"Discover",copy:"Map the catalog, audience and the actions visitors need to take.",note:"Find the shopper journey"},
    {title:"Design",copy:"Develop page structure, product presentation and responsive interactions.",note:"Shape the shopping experience"},
    {title:"Build",copy:"Implement the approved design and connect agreed platform capabilities.",note:"Connect design & functionality"},
    {title:"Test",copy:"Check navigation, product discovery and agreed checkout flows across devices.",note:"Review the complete journey"},
  ]},
  growth:{title:"A campaign is a process, not a single image",steps:[
    {title:"Plan",copy:"Agree on the audience, objective, channels and the evidence to measure.",note:"Define the campaign objective"},
    {title:"Create",copy:"Develop connected creative variants around one clear message.",note:"One message, multiple placements"},
    {title:"Test",copy:"Compare approved creative or journey variants using the agreed experiment plan.",note:"Plan a meaningful comparison"},
    {title:"Refine",copy:"Use actual results to guide the next creative direction. No outcomes are guaranteed.",note:"Learn, refine & repeat"},
  ]},
  operations:{title:"Make the handover between systems clear",steps:[
    {title:"Map",copy:"Document the current order, fulfillment, returns or support workflow.",note:"Map the current journey"},
    {title:"Connect",copy:"Define approved tools, partner access and the information each step needs.",note:"Connect the right steps"},
    {title:"Validate",copy:"Walk through example cases, exceptions and escalation paths before rollout.",note:"Check ordinary & exceptional cases"},
    {title:"Handover",copy:"Document responsibilities and show the team how to use the agreed process.",note:"Make responsibilities visible"},
  ]},
};
const product="/assets/product-study.webp";
const motion="/assets/motion-study.webp";
function Preview({category,step,note}:{category:string;step:number;note:string}){
  if(category==="graphics" || category==="motion"){
    const source=category==="motion"?motion:product;
    const sequence=(category==="motion"&&step===1)||(category==="graphics"&&step===3);
    return <div className={`${s.visual} ${category==="motion"?s.motion:s.graphics}`}>
      {sequence?<div className={s.frames}>{["01 / Opening","02 / Detail","03 / Closing"].map((label,index)=><figure key={label}><img src={source} alt={category==="motion"?"Footwear concept still used to illustrate a storyboard frame":"Skincare concept used to illustrate a format adaptation"} style={{objectPosition:`${30+index*20}% center`,...(category==="graphics"?{aspectRatio:["1","3 / 4","3 / 2"][index],height:"auto"}:{})}}/><figcaption>{category==="graphics"?["Square","Portrait","Wide"][index]:label}</figcaption></figure>)}</div>:<div className={s.productFrame}><img className={s.product} src={source} alt={category==="motion"?"Original blue footwear concept still with sculptural ribbons":"Original lavender skincare product concept"}/>{step===1&&<div className={s.compositionGrid} aria-hidden="true"/>}{step===2&&<span className={s.annotation}>{category==="motion"?"Movement study":"Material & lighting"}</span>}{step===3&&<div className={s.reviewNotes}><span>Silhouette</span><span>Lighting</span><span>Pacing</span></div>}</div>}
      {category==="motion"&&<div className={s.timeline} aria-hidden="true"><span/><span/><span/><i className={step===2?s.playhead:undefined}/></div>}
      <span className={s.previewNote}>{note}</span>
    </div>;
  }
  if(category==="listings") return <div className={`${s.visual} ${s.listing}`}><div className={s.listingPhoto}><img src={product} alt="Skincare concept used in a sample listing"/></div><div className={s.listingFields}>{["Product title","Key features","Specifications","Channel checks"].map((text,index)=><div className={index===step?s.highlight:undefined} key={text}><span>0{index+1}</span><strong>{text}</strong><small>{["Name & verified identity","Approved benefits & details","Sizes, variants & materials","Requirements & mappings"][index]}</small></div>)}</div><span className={s.previewNote}>Illustrative product information</span></div>;
  if(category==="stores") return <div className={`${s.visual} ${s.store}`}><div className={s.browserBar}><span>Sample storefront</span><span>Shop / Product / Cart</span></div><div className={s.storeBody}><img src={product} alt="Product concept used in an illustrative storefront"/><div><small>PRODUCT COLLECTION</small><h4>Product,<br/>in focus.</h4><p>{["Discover the collection.","Explore the product story.","Connect the shopping journey.","Check the responsive experience."][step]}</p><span className={s.mockAction}>Product detail preview ↗</span></div></div><span className={s.previewNote}>{note}</span></div>;
  if(category==="growth") return <div className={`${s.visual} ${s.campaign}`}><div className={s.campaignHeader}><span>One creative direction</span><span>Three placements</span></div><div className={s.creatives}>{["Product","Story","Campaign"].map((label,index)=><figure key={label} className={index===step%3?s.selectedCreative:undefined}><img src={product} alt={`Concept product creative illustrating a ${label.toLowerCase()} placement`}/><figcaption>{label}</figcaption></figure>)}</div><span className={s.previewNote}>Illustrative creative variants · No performance claims</span></div>;
  return <div className={`${s.visual} ${s.operations}`}><span className={s.flowTitle}>Example operations workflow</span><div className={s.flow}>{["Order intake","Fulfillment","Delivery","Support"].map((label,index)=><div key={label} className={index===step?s.activeNode:undefined}><span>0{index+1}</span><strong>{label}</strong><small>{["Requirements & data","Approved tools & partners","Checks & exceptions","Team responsibilities"][index]}</small></div>)}</div><span className={s.previewNote}>Workflow illustration · Not a live order</span></div>;
}
export default function ServiceWorkflow({category}:{category:string}){
  const [step,setStep]=useState(0);
  const [playing,setPlaying]=useState(true);
  const [reduced,setReduced]=useState(false);
  useEffect(()=>{const preference=window.matchMedia("(prefers-reduced-motion: reduce)");const update=()=>{setReduced(preference.matches);if(preference.matches)setPlaying(false);};update();preference.addEventListener("change",update);return()=>preference.removeEventListener("change",update);},[]);
  const data=workflows[category];
  if(!data)return null;
  const active=data.steps[step]!;
  const animated=["graphics","motion","growth"].includes(category);
  return <div className={`${s.studio} ${playing&&!reduced?s.playing:""}`}>
    <div className={s.toolbar}><span>How we build · Example workflow</span>{!animated?<span>Choose a step</span>:reduced?<span>Reduced motion</span>:<button type="button" aria-pressed={!playing} onClick={()=>setPlaying(!playing)}>{playing?"Pause preview":"Play preview"}</button>}</div>
    <p className={s.studioTitle}>{data.title}</p>
    <div className={s.steps} role="tablist" aria-label={`${data.title} steps`}>{data.steps.map((item,index)=><button type="button" key={item.title} role="tab" id={`workflow-${category}-tab-${index}`} aria-selected={step===index} aria-controls={`workflow-${category}-panel`} tabIndex={step===index?0:-1} onClick={()=>setStep(index)} onKeyDown={event=>{let next=step;if(event.key==="ArrowRight")next=(step+1)%4;else if(event.key==="ArrowLeft")next=(step+3)%4;else if(event.key==="Home")next=0;else if(event.key==="End")next=3;else return;event.preventDefault();setStep(next);(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next])?.focus();}}><span>0{index+1}</span>{item.title}</button>)}</div>
    <div role="tabpanel" id={`workflow-${category}-panel`} aria-labelledby={`workflow-${category}-tab-${step}`} tabIndex={0}>
      <Preview category={category} step={step} note={active.note}/>
      <p className={s.stepCopy}>{active.copy}</p>
    </div>
    {(category==="graphics"||category==="motion")&&<p className={s.assetNote}>{category==="motion"?"Original concept stills with illustrative interface motion. A finished film or interactive 3D model is not shown.":"Original concept composition with demonstration motion. Final project imagery will replace this study."}</p>}
  </div>;
}
