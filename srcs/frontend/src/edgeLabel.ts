const EDGE_LABEL_KEYS: Record<string, string> = {
  'x:0:0': 'edge_x_0_0', 'x:0:1': 'edge_x_0_1',
  'x:1:0': 'edge_x_1_0', 'x:1:1': 'edge_x_1_1',
  'y:0:0': 'edge_y_0_0', 'y:0:1': 'edge_y_0_1',
  'y:1:0': 'edge_y_1_0', 'y:1:1': 'edge_y_1_1',
  'z:0:0': 'edge_z_0_0', 'z:0:1': 'edge_z_0_1',
  'z:1:0': 'edge_z_1_0', 'z:1:1': 'edge_z_1_1',
}
export function edgeLabelKey(edgeId: string): string {
  return EDGE_LABEL_KEYS[edgeId] ?? 'edgeLabelFallback'
}
