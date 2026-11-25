export const services=Object.freeze([
  Object.freeze({id:'listing',name:'Listing design',description:'Product images with a clear point of view.'}),
  Object.freeze({id:'aplus',name:'A+ content',description:'A richer story, from first glance to final detail.'}),
  Object.freeze({id:'films',name:'2D & 3D films',description:'Product stories made to move.'})
]);
export function createScope(){
  const selected=new Set();
  const valid=id=>services.some(service=>service.id===id);
  return {
    add(id){if(valid(id))selected.add(id);},
    toggle(id){if(!valid(id))return;if(selected.has(id))selected.delete(id);else selected.add(id);},
    has(id){return selected.has(id);},
    items(){return services.filter(service=>selected.has(service.id));}
  };
}
