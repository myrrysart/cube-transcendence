import type { Challenge } from '../../core/game-engine'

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

export function screenEdgeLabels(challenge: Challenge, t?: (key: string) => string): Record<string, string> {
  const word = (key: string, fallback: string) => (t ? t(key) : fallback)
  const edges = challenge.edges.map(edge => {
    const first = edge.points[0]
    const last = edge.points[edge.points.length - 1]
    return {
      id: edge.id,
      x: (first.x + last.x) / 2,
      y: (first.y + last.y) / 2,
      vertical: Math.abs(last.y - first.y) > Math.abs(last.x - first.x),
    }
  })

  const cx = edges.reduce((sum, edge) => sum + edge.x, 0) / edges.length
  const cy = edges.reduce((sum, edge) => sum + edge.y, 0) / edges.length
  const labels: Record<string, string> = {}

  for (const edge of edges) {
    const horizontal = edge.x < cx - 0.06 ? word('edgeLeft', 'Left') : edge.x > cx + 0.06 ? word('edgeRight', 'Right') : word('edgeCenter', 'Center')
    const vertical = edge.y < cy - 0.06 ? word('edgeTop', 'Top') : edge.y > cy + 0.06 ? word('edgeBottom', 'Bottom') : word('edgeMiddle', 'Middle')

    labels[edge.id] = `${vertical}-${horizontal}`
  }

  return labels
}
