"use client";
import {useState} from "react";
import s from "./demos.module.css";
const areas=[
 {id:"graphics",title:"Product visuals",copy:"One product. A visual world around it.",options:["Editorial","Product-first"]},
 {id:"motion",title:"Motion & video",copy:"Explore a product-film art direction.",options:[]},
 {id:"listings",title:"Listings & catalogs",copy:"Make the important details easy to find.",options:["Overview","Details"]},
 {id:"stores",title:"Stores & websites",copy:"A storefront with room for your story.",options:["Collection","Product"]},
 {id:"growth",title:"Marketing & growth",copy:"A campaign idea, expressed in two ways.",options:["Brand-led","Product-led"]},
 {id:"operations",title:"Commerce operations",copy:"Give customers a clear view of an order.",options:["In transit","Delivered"]},
];
function Demo({area}:{area:typeof areas[number]}){
 const [selected,setSelected]=useState(0),[angle,setAngle]=useState(0);
 return <article className={s.card}>
  <div className={`${s.preview} ${s[area.id]}`} data-variant={selected}>
   {area.id==="graphics"&&<><img src="/assets/product-study.webp" alt="Lavender skincare concept"/><div className={s.graphicText}><small>SOFT FORM</small><strong>{selected?"Simply.\nEssential.":"A quieter\nkind of care."}</strong></div></>}
   {area.id==="motion"&&<><img style={{transform:`rotate(${angle*.07}deg) scale(${1+Math.abs(angle)*.0015})`}} src="/assets/motion-study.webp" alt="Blue trainer still-frame art direction"/><span className={s.filmLabel}>KINETIC FORM / FRAME STUDY</span></>}
   {area.id==="listings"&&<div className={s.listing}><img src="/assets/product-study.webp" alt="Example product listing concept"/><div><small>SOFT FORM / CONCEPT</small><strong>Everyday care,<br/>considered.</strong>{selected?<ul><li>Product details</li><li>Material & finish</li><li>Care guidance</li></ul>:<p>A clear image.<br/>A considered story.<br/>The details that matter.</p>}</div></div>}
   {area.id==="stores"&&<div className={s.store}><div className={s.storeBar}>FORM <span>Collection&nbsp; / &nbsp;Our story</span></div><div className={s.storeBody}><div><small>{selected?"THE ESSENTIAL":"NEW COLLECTION"}</small><strong>{selected?"Made for\nevery day.":"Room for\nritual."}</strong><span className={s.fakeButton}>{selected?"Explore the product":"Discover the collection"} ↗</span></div><img src="/assets/product-study.webp" alt="Example skincare storefront"/></div></div>}
   {area.id==="growth"&&<div className={s.campaign}><img src="/assets/product-study.webp" alt="Sample campaign creative"/><strong>{selected?"Meet your\nnew ritual.":"Less noise.\nMore care."}</strong><small>SOFT FORM — CAMPAIGN CONCEPT</small></div>}
   {area.id==="operations"&&<div className={s.order}><span className={s.orderTop}>FORM / EXAMPLE ORDER <span>↗</span></span><strong>{selected?"A little joy,\ndelivered.":"Something good\nis on its way."}</strong><div className={s.orderLine}><i/><i/><i data-done={!!selected}/></div><div className={s.orderLabels}><span>Confirmed</span><span>In transit</span><span>Delivered</span></div><p>{selected?"Your sample order has arrived.":"Your sample order is travelling to you."}</p></div>}
  </div>
  <div className={s.body}><div className={s.controls}>
   {area.id==="motion"?<label>Explore the frame<input aria-label="Adjust motion concept angle" type="range" min="-40" max="40" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></label>:area.options.map((option,i)=><button key={option} aria-pressed={selected===i} onClick={()=>setSelected(i)}>{option}</button>)}
  </div><h3>{area.title}</h3><p>{area.copy}</p><a href={`#service-${area.id}`}>Explore capabilities <span aria-hidden="true">↗</span></a></div>
 </article>;
}
export default function ServiceDemos(){return <div className={s.grid}>{areas.map(area=><Demo key={area.id} area={area}/>)}</div>}
