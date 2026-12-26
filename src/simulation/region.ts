// A fictional region. Coordinates and route waypoints are map-space only;
// combat difficulty and travel time are independent balance parameters.
export type Site = {
  id: string; name: string; kind: 'hamlet' | 'village' | 'outpost' | 'town' | 'fortress';
  description: string; x: number; y: number; defense: number; corpses: number; seconds: number;
  route: readonly (readonly [number, number])[];
};
export const domain = { x: 104, y: 356, name: 'Evergrave' };
export const sites = [
  { id:'mournfield', name:'Mournfield', kind:'hamlet', description:'A lonely cluster of farms at the edge of the marsh. A first test for a small company.', x:253,y:345, defense:1, corpses:4, seconds:18, route:[[104,356],[173,370],[253,345]] },
  { id:'ashfen', name:'Ashfen', kind:'village', description:'A village sheltered among the black pines. Its watch is more substantial than the outlying farms.', x:132,y:155, defense:3, corpses:9, seconds:30, route:[[104,356],[173,370],[210,282],[170,220],[132,155]] },
  { id:'greywatch', name:'Greywatch', kind:'outpost', description:'An old frontier tower above the wooded hills. A formidable garrison for an emerging domain.', x:354,y:111, defense:6, corpses:16, seconds:44, route:[[104,356],[173,370],[210,282],[281,238],[332,184],[354,111]] },
  { id:'briarford', name:'Briarford', kind:'town', description:'A prosperous town on the far bank of the Sable. Its defenses demand an organized host.', x:514,y:326, defense:10, corpses:24, seconds:60, route:[[104,356],[173,370],[253,345],[330,330],[415,311],[467,315],[514,326]] },
  { id:'crownmere', name:'Crownmere', kind:'fortress', description:'The great fortress overlooking the eastern march. A distant ambition for the legions of Evergrave.', x:560,y:94, defense:18, corpses:40, seconds:90, route:[[104,356],[173,370],[253,345],[330,330],[415,311],[467,315],[496,236],[535,166],[560,94]] },
] as const satisfies readonly Site[];
export type SiteId = typeof sites[number]['id'];
export const siteById = (id: unknown): Site | undefined => sites.find(s => s.id === id);
export type Expedition = { site: SiteId; party: number[]; duration: number; remaining: number };
