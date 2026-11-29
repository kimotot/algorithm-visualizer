/**
 * グラフアルゴリズムのレジストリと実装
 *
 * 新しいグラフアルゴリズムを追加するには:
 *   1. ステップを yield するジェネレータ関数 (graph, { source, target }) => Generator<GraphStep> を書く
 *   2. ファイル末尾の登録セクションに register(...) を1行追加する
 * UIのドロップダウンはこのレジストリから自動生成される。
 *
 * graph の形式は graph-data.js 冒頭のコメントを参照（nodes / edges、重み付き無向グラフ）。
 * target は終点ノードのインデックス（指定なしなら null）。
 *
 * グラフステップの形式（graph-engine.js が描画する。省略したフィールドは空として扱う）:
 *   {
 *     dist:      number[]             // 各ノードの暫定距離（未到達は Infinity → 画面では ∞）
 *     prev:      (number|null)[]      // 各ノードの直前ノード（最短経路木）
 *     prevEdge:  (number|null)[]      // 各ノードへ到達した辺のインデックス（最短経路木の辺として描画）
 *     settled:   number[]|Set<number> // 確定済みノード
 *     current:   number|null          // 処理中のノード
 *     relaxing:  number|null          // 緩和を試している辺のインデックス（エンジンが「緩和回数」として数える）
 *     updated:   number|null          // このステップで距離が更新されたノード（エンジンが「更新回数」として数える）
 *     path:      { nodes: number[], edges: number[] } | null  // ハイライトする経路（最後のステップで終点への最短経路）
 *     unreachable: number[]           // 到達できないと分かったノード
 *     message:   string               // 説明文
 *     info:      { result: 'done', … } // 最後のステップで result: 'done' を付ける
 *   }
 * dist / prev / settled はジェネレータ内で使い回して yield してよい（エンジンがコピーする）。
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  // ---- レジストリ（registry.js の共通実装を使う） ----
  const graphAlgorithms = SortViz.createRegistry();
  const { register } = graphAlgorithms;

  // ---- 共通ヘルパー ----

  /** 隣接リスト: adj[u] = [{ to, edge, w }]（辺の並び順を保つ） */
  function adjacency(graph) {
    const adj = graph.nodes.map(() => []);
    graph.edges.forEach((e, i) => {
      adj[e.u].push({ to: e.v, edge: i, w: e.w });
      adj[e.v].push({ to: e.u, edge: i, w: e.w });
    });
    return adj;
  }

  const distText = (d) => (d === Infinity ? '∞' : String(d));

  /** prevEdge をたどって source → t の経路を復元する（到達不能なら null） */
  function buildPath(graph, prevEdge, source, t) {
    if (t === source) return { nodes: [source], edges: [] };
    if (prevEdge[t] === null) return null;
    const nodes = [t];
    const edges = [];
    let v = t;
    while (v !== source) {
      const ei = prevEdge[v];
      const e = graph.edges[ei];
      edges.push(ei);
      v = e.u === v ? e.v : e.u;
      nodes.push(v);
    }
    return { nodes: nodes.reverse(), edges: edges.reverse() };
  }

  // ---- 実装 ----

  /**
   * ダイクストラ法（単一始点最短経路・重みは正）
   * 未確定ノードのうち暫定距離が最小のものを確定し、そのノードから出る辺を緩和する。
   * 優先度付きキューの代わりに線形探索で最小を選ぶ素朴な O(V²) 版（同距離なら A, B, … の順で若い方）。
   * 距離は「より小さい」ときだけ更新するので、同じ距離の別経路が見つかっても直前ノードは変えない。
   */
  function* dijkstra(graph, { source = 0, target = null } = {}) {
    const n = graph.nodes.length;
    const L = (i) => graph.nodes[i].label;
    const adj = adjacency(graph);
    const dist = new Array(n).fill(Infinity);
    const prev = new Array(n).fill(null);
    const prevEdge = new Array(n).fill(null);
    const settled = new Set();
    const hasTarget = target !== null && target !== undefined && target >= 0 && target < n;
    const base = () => ({ dist, prev, prevEdge, settled });

    dist[source] = 0;
    yield {
      ...base(),
      message: `始点 ${L(source)} の距離を 0、他のノードの距離を ∞ に初期化` +
        (hasTarget ? `（終点は ${L(target)}）` : ''),
    };

    while (settled.size < n) {
      // 未確定ノードのうち暫定距離が最小のものを選ぶ
      let u = -1;
      for (let i = 0; i < n; i++) {
        if (!settled.has(i) && (u === -1 || dist[i] < dist[u])) u = i;
      }
      if (dist[u] === Infinity) break; // 残りはすべて到達不能

      settled.add(u);
      const via = prev[u] === null ? '' : `、${L(prev[u])} 経由`;
      const neighbors = adj[u].filter((a) => !settled.has(a.to));
      yield {
        ...base(), current: u,
        message: `未確定のうち距離が最小の ${L(u)} を確定（距離 ${dist[u]}${via}）。` +
          (neighbors.length
            ? `未確定の隣接ノード ${neighbors.map((a) => L(a.to)).join(', ')} への辺を順に緩和する`
            : '未確定の隣接ノードはない'),
      };

      for (const { to: v, edge, w } of neighbors) {
        const cand = dist[u] + w;
        const head = `${L(u)} から ${L(v)} への辺（重み ${w}）を緩和: ${dist[u]}+${w}=${cand}`;
        if (cand < dist[v]) {
          const old = dist[v];
          dist[v] = cand;
          prev[v] = u;
          prevEdge[v] = edge;
          yield {
            ...base(), current: u, relaxing: edge, updated: v,
            message: `${head} < ${distText(old)} なので ${L(v)} の距離を ${cand} に更新（直前ノード ${L(u)}）`,
          };
        } else {
          const why = cand === dist[v]
            ? `= ${dist[v]}（同じ距離の別経路）なので更新しない（直前ノードは ${L(prev[v])} のまま）`
            : `≥ ${dist[v]} なので更新しない`;
          yield { ...base(), current: u, relaxing: edge, message: `${head} ${why}` };
        }
      }
    }

    // ---- 終了 ----
    const unreachable = [];
    for (let i = 0; i < n; i++) if (dist[i] === Infinity) unreachable.push(i);
    const reachNote = unreachable.length
      ? `${unreachable.map(L).join(', ')} は ${L(source)} から到達できない（距離 ∞）。`
      : '';
    const summary = `${unreachable.length ? '到達できる' : ''}全ノードの最短距離が確定（始点 ${L(source)}）。${reachNote}`;

    if (unreachable.length) {
      yield {
        ...base(), unreachable,
        message: `未確定の ${unreachable.map(L).join(', ')} はどれも距離 ∞ のまま。始点から到達できないので終了`,
      };
    }

    let path = null;
    let pathText = '';
    if (hasTarget) {
      path = buildPath(graph, prevEdge, source, target);
      if (path) {
        const ws = path.edges.map((ei) => graph.edges[ei].w);
        pathText = `${L(source)} から ${L(target)} への最短経路は ${path.nodes.map(L).join(' → ')}、` +
          `距離 ${dist[target]}` + (ws.length > 1 ? `（${ws.join(' + ')}）` : '');
      } else {
        pathText = `${L(target)} へは ${L(source)} から到達できない`;
      }
    }
    yield {
      ...base(), unreachable, path,
      message: summary + pathText,
      info: {
        result: 'done',
        source,
        target: hasTarget ? target : null,
        distance: hasTarget ? dist[target] : null,
        path: path ? path.nodes.slice() : null,
        unreachable: unreachable.slice(),
      },
    };
  }

  // ---- 登録（新しいグラフアルゴリズムはここに1行追加） ----
  register('dijkstra', 'ダイクストラ法', dijkstra,
    '始点から距離が確定したノードを1つずつ増やし、確定ノードから出る辺を緩和して暫定距離を更新する。重みが正のグラフで単一始点最短経路を求める。計算量 O(V²)（優先度付きキューなら O((V+E) log V)）。');

  graphAlgorithms.helpers = { adjacency, buildPath };
  SortViz.graphAlgorithms = graphAlgorithms;
})(typeof window !== 'undefined' ? window : globalThis);
