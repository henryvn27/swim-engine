// Original illustrative roadside transit sign. No agency marks, precise
// branding, schedules, destination or copied source art.
export function addAtlantaBusStopSignParts(part,slope=0){
 const pole='#707b7c',blue='#246b91',card='#eaece7',ink='#203d50';
 part('cylinder',pole,0,1.005-slope*.5,0,.066,2.01+slope,.066);
 part('box',pole,0,2.44,0,.38,.86,.035);
 part('box',blue,0,2.44,0,.36,.84,.040);
 for(const face of [-1,1]){
  const v=.023*face;
  // Generic transit pictogram in a white field, legible at driving distance.
  part('box',card,0,2.68,v,.28,.27,.006);
  part('box',ink,0,2.68,.027*face,.174,.14,.006);
  part('box',card,0,2.7,.031*face,.126,.063,.004);
  for(const u of [-.064,.064])part('box',ink,u,2.596,.031*face,.033,.04,.004);
  // Blank pale information field, not invented route or timetable text.
  part('box',card,0,2.28,v,.28,.37,.006);
 }
}
