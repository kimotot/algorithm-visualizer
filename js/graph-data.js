/**
 * グラフカテゴリの入力データ（プリセットとランダム生成）
 * DOM に依存しないので Node 上でも検証できる。rng には Math.random 互換の関数を渡せる。
 *
 * グラフの形式（重み付き無向グラフ）:
 *   {
 *     name:  string,                              // 表示名
 *     nodes: [{ label: 'A', x: number, y: number }], // 座標は SVG の viewBox（800×500）上の位置
 *     edges: [{ u: number, v: number, w: number }],  // u, v はノードのインデックス、w は正の整数の重み
 *   }
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  const WIDTH = 800;
  const HEIGHT = 500;
  const MIN_RANDOM_NODES = 4;
  const MAX_RANDOM_NODES = 15;

  /** インデックス → ラベル（A, B, …, Z, AA, AB, …） */
  function nodeLabel(i) {
    let s = '';
    let k = i;
    do {
      s = String.fromCharCode(65 + (k % 26)) + s;
      k = Math.floor(k / 26) - 1;
    } while (k >= 0);
    return s;
  }

  /** [[x, y], …] と [['A', 'B', w], …] からグラフを作る */
  function build(name, coords, edgeDefs) {
    const nodes = coords.map(([x, y], i) => ({ label: nodeLabel(i), x, y }));
    const index = new Map(nodes.map((n, i) => [n.label, i]));
    const edges = edgeDefs.map(([a, b, w]) => ({ u: index.get(a), v: index.get(b), w }));
    return { name, nodes, edges };
  }

  // ---- プリセット ----
  // 小規模: 直通より迂回が近い（A→B は直通 4 より A→C→B の 3 が近い、F は D 経由より E 経由が近い）
  const SMALL = build('小規模（6ノード・迂回路あり）',
    [[100, 250], [280, 90], [280, 410], [520, 90], [520, 410], [700, 250]],
    [
      ['A', 'B', 4], ['A', 'C', 2], ['B', 'C', 1], ['B', 'D', 5], ['C', 'D', 8],
      ['C', 'E', 10], ['D', 'E', 2], ['D', 'F', 6], ['E', 'F', 3],
    ]);

  // 中規模: 同じ距離の別経路が多い（C, F, H, I にはそれぞれ距離の等しい経路が複数ある）
  const MEDIUM = build('中規模（9ノード・同距離の別経路あり）',
    [[70, 250], [220, 80], [220, 250], [220, 420], [410, 165], [410, 335], [590, 80], [590, 420], [740, 250]],
    [
      ['A', 'B', 3], ['A', 'C', 5], ['A', 'D', 2], ['B', 'C', 2], ['B', 'E', 6],
      ['C', 'E', 3], ['C', 'F', 4], ['D', 'F', 7], ['D', 'H', 12], ['E', 'F', 1],
      ['E', 'G', 4], ['E', 'I', 9], ['F', 'H', 5], ['G', 'I', 4], ['H', 'I', 2],
    ]);

  // 非連結: A〜F と G〜I が分かれていて、A からは G〜I に到達できない
  const DISCONNECTED = build('非連結（到達できないノードあり・9ノード）',
    [[80, 250], [230, 100], [230, 400], [400, 100], [400, 400], [400, 250], [600, 120], [720, 300], [560, 400]],
    [
      ['A', 'B', 2], ['A', 'C', 6], ['B', 'C', 3], ['B', 'D', 7], ['B', 'F', 4],
      ['C', 'E', 2], ['F', 'D', 2], ['F', 'E', 4], ['D', 'E', 9],
      ['G', 'H', 3], ['H', 'I', 1], ['G', 'I', 5],
    ]);

  const PRESETS = [
    { id: 'small', graph: SMALL },
    { id: 'medium', graph: MEDIUM },
    { id: 'disconnected', graph: DISCONNECTED },
  ];

  /** ディープコピー（呼び出し側が書き換えてもプリセットが壊れないように） */
  function cloneGraph(g) {
    return {
      name: g.name,
      nodes: g.nodes.map((n) => ({ ...n })),
      edges: g.edges.map((e) => ({ ...e })),
    };
  }

  function getPreset(id) {
    const p = PRESETS.find((x) => x.id === id);
    return p ? cloneGraph(p.graph) : null;
  }

  // ---- ランダム生成 ----

  /** 線分 p1-p2 と p3-p4 が（端点の共有以外で）交差するか */
  function segmentsCross(p1, p2, p3, p4) {
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const d1 = cross(p3, p4, p1);
    const d2 = cross(p3, p4, p2);
    const d3 = cross(p1, p2, p3);
    const d4 = cross(p1, p2, p4);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  /** 点 p から線分 a-b までの距離 */
  function pointSegmentDistance(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  /**
   * ランダムな連結グラフを生成する。
   * ノードは格子状のセルに1つずつ揺らして配置し、
   *   1. ユークリッド距離の最小全域木（Kruskal）で連結性を保証し、
   *   2. 既存の辺と交差しない短い辺を追加して迂回路を作る。
   * 重みは 1〜9 のランダムな整数（見た目の長さとは無関係なので、遠回りが近道になることがある）。
   */
  function generateRandomGraph(n, rng = Math.random) {
    const count = Math.min(MAX_RANDOM_NODES, Math.max(MIN_RANDOM_NODES, Math.round(Number(n)) || MIN_RANDOM_NODES));
    const cols = Math.ceil(Math.sqrt(count * (WIDTH / HEIGHT)));
    const rows = Math.ceil(count / cols);
    const cells = Array.from({ length: cols * rows }, (_, i) => i);
    // 使うセルをランダムに選ぶ（Fisher–Yates の先頭 count 個）
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    const margin = 60;
    const cw = (WIDTH - margin * 2) / cols;
    const ch = (HEIGHT - margin * 2) / rows;
    const chosen = cells.slice(0, count).sort((a, b) => a - b); // 左上から順にラベルを振る
    const nodes = chosen.map((cell, i) => {
      const c = cell % cols;
      const r = Math.floor(cell / cols);
      return {
        label: nodeLabel(i),
        x: Math.round(margin + cw * (c + 0.2 + 0.6 * rng())),
        y: Math.round(margin + ch * (r + 0.2 + 0.6 * rng())),
      };
    });

    const dist = (i, j) => Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
    const candidates = [];
    for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) candidates.push([i, j, dist(i, j)]);
    candidates.sort((a, b) => a[2] - b[2]);

    const edges = [];
    const randomWeight = () => 1 + Math.floor(rng() * 9);
    const crossesExisting = (i, j) => edges.some((e) =>
      e.u !== i && e.u !== j && e.v !== i && e.v !== j &&
      segmentsCross(nodes[i], nodes[j], nodes[e.u], nodes[e.v]));
    // 辺が他のノードのすぐ近くを通ると、どのノードにつながっているか分かりにくいので避ける
    const passesNearNode = (i, j) => nodes.some((p, k) =>
      k !== i && k !== j && pointSegmentDistance(p, nodes[i], nodes[j]) < 34);

    // 1. 最小全域木（Union-Find）で連結にする
    const parent = Array.from({ length: count }, (_, i) => i);
    const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const used = new Set();
    for (const [i, j] of candidates) {
      const ri = find(i);
      const rj = find(j);
      if (ri === rj) continue;
      parent[ri] = rj;
      edges.push({ u: i, v: j, w: randomWeight() });
      used.add(i * count + j);
    }

    // 2. 交差しない短い辺を追加（辺数の目安はノード数の約 1.5 倍）
    const targetEdges = Math.round(count * 1.5);
    for (const [i, j] of candidates) {
      if (edges.length >= targetEdges) break;
      if (used.has(i * count + j)) continue;
      if (crossesExisting(i, j) || passesNearNode(i, j)) continue;
      edges.push({ u: i, v: j, w: randomWeight() });
      used.add(i * count + j);
    }

    return { name: `ランダム（${count}ノード）`, nodes, edges };
  }

  SortViz.graphData = {
    WIDTH,
    HEIGHT,
    MIN_RANDOM_NODES,
    MAX_RANDOM_NODES,
    presets: () => PRESETS.map((p) => ({ id: p.id, name: p.graph.name })),
    getPreset,
    generateRandomGraph,
    cloneGraph,
    nodeLabel,
    segmentsCross,
  };
})(typeof window !== 'undefined' ? window : globalThis);
