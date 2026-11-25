import {createScope,services} from './scope.js';

const $=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];
const scope=createScope();
let selectedService='listing',selectedDeliverable='listing',selectedView='preview';
const descriptions={
  listing:['Product images that bring details, benefits and your brand into focus.','Hero images · Feature graphics · Lifestyle compositions','A product, seen differently.'],
  aplus:['Connect the details into a richer product and brand story.','Brand storytelling · Product modules · Comparison layouts','The details become a story.'],
  films:['Give your product a new perspective through animation and film.','2D animation · 3D product films · Advertising creative','A story, brought to life.']
};
const stages={
  brief:['The starting point','Tell us what you’re making, who it’s for and what you need. Your brief brings the project into focus.'],
  create:['Ideas become work','Follow each deliverable as concepts take shape. Your project view keeps the creative work and its current status together.'],
  review:['Make your mark','Comment on images or specific video moments, compare versions and approve the work when it’s ready.'],
  deliver:['Ready for what’s next','Find the approved files in your agreed formats, organized with clear names and a delivery checklist.']
};
const samples={listing:{name:'Listing design',status:'In progress',tone:'in-progress',note:'Concept preview · Version 1 · Sample content'},aplus:{name:'A+ content',status:'Ready for review',tone:'ready',note:'Brand story · Version 2 · Sample content'},films:{name:'2D & 3D films',status:'Approved',tone:'approved',note:'Product film storyboard · Version 3 · Sample content'}};

function pressGroup(selector,attribute,value){all(selector).forEach(button=>{const active=button.getAttribute(attribute)===value;button.setAttribute('aria-pressed',String(active));button.classList.toggle('is-active',active);});}
function updateScope(){
  const items=scope.items();
  all('.scope-picker input').forEach(input=>{input.checked=scope.has(input.value);});
  $('#scope-count').textContent=`${items.length} ${items.length===1?'service':'services'}`;
  $('#scope-items').replaceChildren();
  if(!items.length){const empty=document.createElement('p');empty.className='scope-empty';empty.textContent='A fresh canvas. Choose a service to get started.';$('#scope-items').append(empty);}
  items.forEach(service=>{
    const chip=document.createElement('button');chip.type='button';chip.className='scope-chip';chip.textContent=service.name;
    chip.setAttribute('aria-label',`Remove ${service.name} from your scope`);
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('aria-hidden','true');const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href','#close');icon.append(use);chip.append(icon);
    chip.addEventListener('click',()=>{scope.toggle(service.id);updateScope();const next=$('#scope-items button');(next||$(`.scope-picker input[value="${service.id}"]`)).focus();});$('#scope-items').append(chip);
  });
  $('#review-brief').disabled=!items.length;
  $('#add-service span').textContent=scope.has(selectedService)?'Added to your package':'Add to package';
  $('#add-service').disabled=scope.has(selectedService);
}
all('[data-service]').forEach(button=>button.addEventListener('click',()=>{
  selectedService=button.dataset.service;pressGroup('[data-service]','data-service',selectedService);
  const [description,formats,caption]=descriptions[selectedService];
  $('#service-description').textContent=description;$('#service-formats').textContent=formats;$('#format-caption').textContent=caption;$('.format-stage').dataset.format=selectedService;$('#add-feedback').textContent='';
  $('#add-service span').textContent=scope.has(selectedService)?'Added to your package':'Add to package';$('#add-service').disabled=scope.has(selectedService);
}));
$('#add-service').addEventListener('click',()=>{scope.add(selectedService);updateScope();$('#add-feedback').textContent=`${services.find(x=>x.id===selectedService).name} added. Review your choices in the package builder.`;});
all('.scope-picker input').forEach(input=>input.addEventListener('change',()=>{scope.toggle(input.value);updateScope();}));
all('[data-step]').forEach(button=>button.addEventListener('click',()=>{pressGroup('[data-step]','data-step',button.dataset.step);const [title,copy]=stages[button.dataset.step];$('#stage-name').textContent=title;$('#stage-description').textContent=copy;}));

function showDeliverable(){
  const sample=samples[selectedDeliverable];
  $('#deliverable-name').textContent=sample.name;$('#deliverable-status').textContent=sample.status;$('#deliverable-status').className=`status ${sample.tone}`;
  const content=$('#deliverable-content');content.replaceChildren();
  if(selectedView==='preview'){
    const img=document.createElement('img');img.src='assets/product-study.webp';img.alt='Original sample product illustration';img.width=1400;img.height=933;img.className='deliverable-image';content.append(img);
    const note=document.createElement('p');note.className='detail-note';note.textContent=sample.note;content.append(note);
  }else{
    const panel=document.createElement('div');panel.className='sample-panel';const title=document.createElement('h5'),copy=document.createElement('p'),note=document.createElement('small');
    if(selectedView==='review'){
      title.textContent=selectedDeliverable==='films'?'Final version approved':'A place for focused feedback';
      copy.textContent=selectedDeliverable==='films'?'This sample deliverable has been approved. The latest agreed version is ready for final delivery.':'Sample comment: “Let’s give the product detail more space in the composition.”';
      note.textContent='Illustrative review · Real comments and approvals are not connected.';
    }else{
      title.textContent=selectedDeliverable==='films'?'Approved files, organized':'Delivery follows approval';
      copy.textContent=selectedDeliverable==='films'?'A final delivery will contain labeled files, previews and a checklist of your agreed formats.':'When this deliverable is approved, its final agreed files will appear together in the project.';
      note.textContent='Illustrative delivery · No customer files are included in this preview.';
    }
    panel.append(title,copy,note);content.append(panel);
  }
}
all('[data-deliverable]').forEach(button=>button.addEventListener('click',()=>{selectedDeliverable=button.dataset.deliverable;pressGroup('[data-deliverable]','data-deliverable',selectedDeliverable);showDeliverable();}));
all('[data-view]').forEach(button=>button.addEventListener('click',()=>{selectedView=button.dataset.view;pressGroup('[data-view]','data-view',selectedView);showDeliverable();}));

const menu=$('#mobile-menu'),toggle=$('.menu-toggle');
function closeMenu(){menu.hidden=true;toggle.setAttribute('aria-expanded','false');}
toggle.addEventListener('click',()=>{const open=menu.hidden;menu.hidden=!open;toggle.setAttribute('aria-expanded',String(open));});
all('#mobile-menu a').forEach(link=>link.addEventListener('click',closeMenu));
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){closeMenu();toggle.focus();}});
document.addEventListener('pointerdown',event=>{if(!menu.hidden&&!event.target.closest('.navigation'))closeMenu();});
document.addEventListener('focusin',event=>{if(!menu.hidden&&!event.target.closest('.navigation'))closeMenu();});
matchMedia('(min-width:801px)').addEventListener('change',event=>{if(event.matches)closeMenu();});
const dialogTriggers=new WeakMap();
function openDialog(id,trigger=document.activeElement){
  const dialog=document.getElementById(id);dialogTriggers.set(dialog,trigger);
  closeMenu();dialog.showModal();document.body.classList.add('dialog-open');
}
all('[data-dialog]').forEach(button=>button.addEventListener('click',()=>openDialog(button.dataset.dialog,menu.contains(button)?toggle:button)));
all('dialog').forEach(dialog=>{
  dialog.querySelector('.dialog-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}});
  dialog.addEventListener('close',()=>{
    // Native close events are queued: an old dialog must not unlock a newly opened one.
    if(document.querySelector('dialog[open]'))return;
    document.body.classList.remove('dialog-open');dialogTriggers.get(dialog)?.focus({preventScroll:true});
  });
});
$('#review-brief').addEventListener('click',()=>{const list=$('#brief-list');list.replaceChildren();scope.items().forEach(service=>{const li=document.createElement('li');li.textContent=service.name;list.append(li);});openDialog('brief-dialog');});
$('#continue-enquiry').addEventListener('click',()=>{$('#brief-dialog').close();openDialog('enquiry-dialog',$('#review-brief'));});
$('#see-tracking').addEventListener('click',()=>{
  const title=$('#tracking-title');title.setAttribute('tabindex','-1');
  dialogTriggers.set($('#tracking-dialog'),title);$('#tracking-dialog').close();
  $('#tracking').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});title.focus({preventScroll:true});
});
$('#enquiry-form').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;if(!form.reportValidity())return;
  const data=new FormData(form),description=String(data.get('description')).trim();
  if(!description){const field=form.elements.namedItem('description');field.setCustomValidity('Tell us a little about your project.');field.reportValidity();return;}
  const text=['Dofida — project draft','Local draft only. This has not been sent.','',`Project type: ${data.get('type')}`,`Email: ${data.get('email')}`,`Services: ${scope.items().map(x=>x.name).join(', ')||'Custom project'}`,'','Project details:',description].join('\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='dofida-project-draft.txt';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('#draft-status').textContent='Your draft download was requested. Nothing has been sent.';
});
$('#enquiry-form textarea').addEventListener('input',event=>{event.target.setCustomValidity('');$('#draft-status').textContent='';});
const concepts={
  listing:{title:'A closer look.',image:'product-study.webp',description:'An original study in product composition: one object, sculptural fabric and space for the details that matter.',approach:'A product-first composition, with a clear focal point and room for supporting feature graphics. The same art direction can carry across a listing image set.'},
  aplus:{title:'More to the story.',image:'product-study.webp',description:'An original brand-story layout study, building a wider visual world around a single product.',approach:'Expressive typography, modular compositions and product details form a connected visual narrative. This illustration explores format and hierarchy; it is not a live client case study.'},
  films:{title:'Made to move.',image:'motion-study.webp',description:'An original still concept for motion direction: a floating shoe, sculptural ribbon and a single field of electric blue.',approach:'Composition, depth and a strong directional gesture suggest how a product could move through a film. This is a still direction study, not finished video footage.'}
};
let selectedConcept='listing';
function updateConceptAction(){
  const name=services.find(service=>service.id===selectedConcept).name;
  $('#concept-scope').firstChild.textContent=scope.has(selectedConcept)?`${name} is in your brief `:`Add ${name} to your brief `;
  $('#concept-scope').disabled=scope.has(selectedConcept);
}
all('[data-concept]').forEach(button=>button.addEventListener('click',()=>{
  selectedConcept=button.dataset.concept;const concept=concepts[selectedConcept];
  $('#concept-title').textContent=concept.title;$('#concept-image').src=`assets/${concept.image}`;$('#concept-image').alt=`Original ${services.find(s=>s.id===selectedConcept).name} concept artwork`;
  $('#concept-description').textContent=concept.description;$('#concept-approach').textContent=concept.approach;$('#concept-feedback').textContent='';updateConceptAction();
}));
$('#concept-scope').addEventListener('click',()=>{scope.add(selectedConcept);updateScope();updateConceptAction();$('#concept-feedback').textContent='Added to your scope. Your choices are ready in the package builder.';});
updateScope();

import './motion.js?v=shard-portal-18';
