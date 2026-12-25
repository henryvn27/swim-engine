// Compact disclosure only for the narrow/coarse neighborhood preview. This
// runs independently of the renderer's async source loading and never
// changes selectors, camera, data, game inputs or controller state.
export const previewPanelMedia='(max-width:600px), (pointer:coarse) and (max-width:900px)';
export function setupAtlantaPreviewPanel(doc,media,observe){
 const button=doc.querySelector('#previewPanelToggle'),content=doc.querySelector('#previewPanelContent'),place=doc.querySelector('#place'),detail=doc.querySelector('#detailView'),status=doc.querySelector('#status'),summary=doc.querySelector('#previewPanelPlace'),action=doc.querySelector('#previewPanelAction'),announcement=doc.querySelector('#previewPanelAnnouncement'),header=button.closest('header');
 let expanded=!media.matches;
 const syncSummary=()=>{
  const label=place.options[place.selectedIndex]?.textContent?.trim()||'Choose neighborhood',message=status.textContent.trim(),loading=message.startsWith('Loading');
  summary.textContent=label+(loading?' · Loading…':'');
  button.setAttribute('aria-label',(expanded?'Hide':'Show')+' map options for '+label);
  const announce=media.matches&&!expanded?message:'';if(announcement.textContent!==announce)announcement.textContent=announce;
 };
 const render=()=>{
  header.dataset.panelExpanded=String(expanded);button.setAttribute('aria-expanded',String(expanded));action.textContent=expanded?'Close':'Options';syncSummary();
 };
 const close=(focus=true)=>{if(!media.matches)return;expanded=false;render();if(focus)button.focus({preventScroll:true});};
 button.addEventListener('click',()=>{if(!media.matches)return;expanded=!expanded;render();});
 header.addEventListener('keydown',e=>{if(e.key==='Escape'&&media.matches&&expanded){e.preventDefault();close();}});
 const selected=()=>{if(media.matches)close();else syncSummary();};
 place.addEventListener('change',selected);detail.addEventListener('change',selected);
 media.addEventListener('change',()=>{const active=doc.activeElement,inside=content.contains(active);expanded=!media.matches;render();if(media.matches&&inside)button.focus({preventScroll:true});else if(!media.matches&&active===button)place.focus({preventScroll:true});});
 // The renderer can set a selected neighborhood programmatically (local
 // rail preview), and updates status around async loads. Keep the compact
 // text accurate without touching the renderer's event handling.
 observe(syncSummary,status);
 render();
}
if(typeof document!=='undefined')setupAtlantaPreviewPanel(document,matchMedia(previewPanelMedia),(callback,status)=>new MutationObserver(callback).observe(status,{childList:true,characterData:true,subtree:true}));
