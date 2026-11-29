/**
 * グラフ用の可視化エンジン（SVG 描画）
 *
 * 再生・一時停止・ステップ実行・速度制御・状態管理は engine.js の Visualizer をそのまま継承して使い、
 * 「ステップの正規化」「カウント」「描画」だけをグラフ用に差し替える。
 * そのため UI からの操作（load / reset / play / pause / toggle / step / setSpeed）と onUpdate の形はソート・探索と同じ。
 *
 * load(generatorFn, graph, options) の options:
 *   args: generatorFn(graph のコピー, ...args) として渡す追加引数（ダイクストラなら [{ source, target }]）
 *   source / target: 描画で始点・終点の印を付けるノード（args とは別に渡す。target は null 可）
 *
 * カウント（onUpdate の stats）:
 *   comparisons = relaxing（緩和を試した辺）があるステップ数 → 画面では「緩和回数」
 *   swaps       = updated（距離が更新されたノード）があるステップ数 → 画面では「更新回数」
 *
 * ステップ形式は graph-algorithms.js 冒頭のコメントを参照。
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /** グラフステップを正規化し、スナップショット（コピー）を作る */
  function normalizeGraphStep(raw, n) {
    const s = raw || {};
    const arr = (a, fill) => (a ? Array.from(a) : new Array(n).fill(fill));
    const orNull = (v) => (Number.isInteger(v) ? v : null);
    return {
      dist: arr(s.dist, Infinity),
      prev: arr(s.prev, null),
      prevEdge: arr(s.prevEdge, null),
      settled: new Set(s.settled || []),
      current: orNull(s.current),
      relaxing: orNull(s.relaxing),
      updated: orNull(s.updated),
      path: s.path ? { nodes: Array.from(s.path.nodes), edges: Array.from(s.path.edges) } : null,
      unreachable: new Set(s.unreachable || []),
      message: s.message || '',
      info: s.info ? { ...s.info } : {},
    };
  }

  const distText = (d) => (d === Infinity ? '∞' : String(d));

  class GraphVisualizer extends SortViz.Visualizer {
    /**
     * @param {Object} opts
     * @param {HTMLElement} opts.container  SVG を入れる要素
     * @param {HTMLElement} [opts.table]    ノードごとの距離表を描画する要素
     * @param {(info) => void} [opts.onUpdate]
     * @param {(index: number, event: MouseEvent) => void} [opts.onNodeClick] ノードがクリックされたとき
     */
    constructor({ container, table, onUpdate, onNodeClick }) {
      super({ container, onUpdate });
      this.table = table || null;
      this.onNodeClick = onNodeClick || null;
      this.graph = { nodes: [], edges: [] };
      this.nodeEls = [];
      this.edgeEls = [];
      this.rowEls = [];
      this.svg = null;
    }

    load(generatorFn, graph, options = {}) {
      this.generatorFn = generatorFn;
      this.graph = SortViz.graphData.cloneGraph(graph);
      this.options = { args: [], source: null, target: null, ...options };
      this._buildScene();
      this.reset();
    }

    reset() {
      this._stopTimer();
      this.iterator = this.generatorFn
        ? this.generatorFn(SortViz.graphData.cloneGraph(this.graph), ...this.options.args)
        : null;
      this.stats = { comparisons: 0, swaps: 0, steps: 0 };
      this.currentStep = normalizeGraphStep(null, this.graph.nodes.length);
      this.currentStep.message = '「開始」または「ステップ実行」を押してください。';
      this._setState('idle');
      this._render();
    }

    destroy() {
      this._stopTimer();
      this.container.innerHTML = '';
      if (this.table) this.table.innerHTML = '';
    }

    // ---- 内部処理（Visualizer の同名メソッドを差し替え） ----

    _advance() {
      const { value, done } = this.iterator.next();
      if (done) {
        this._finish();
        return false;
      }
      const step = normalizeGraphStep(value, this.graph.nodes.length);
      if (step.relaxing !== null) this.stats.comparisons++;
      if (step.updated !== null) this.stats.swaps++;
      this.stats.steps++;
      this.currentStep = step;
      return true;
    }

    _finish() {
      this._stopTimer();
      // 最後のステップ（全確定・最短経路）の表示を残し、処理中の強調だけ消す
      this.currentStep = { ...this.currentStep, current: null, relaxing: null, updated: null };
      this._setState('done');
    }

    _svg(tag, attrs = {}, parent = null) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      if (parent) parent.appendChild(node);
      return node;
    }

    /** グラフの形（ノード・辺・表の行）を作る。状態による見た目は _render で class を切り替える */
    _buildScene() {
      const { WIDTH, HEIGHT } = SortViz.graphData;
      const { nodes, edges } = this.graph;
      this.container.innerHTML = '';
      const svg = this._svg('svg', {
        viewBox: `0 0 ${WIDTH} ${HEIGHT}`, class: 'graph-svg', role: 'img',
        'aria-label': `重み付き無向グラフ（ノード ${nodes.length} 個、辺 ${edges.length} 本）`,
      });
      const edgeLayer = this._svg('g', { class: 'edges' }, svg);
      const nodeLayer = this._svg('g', { class: 'nodes' }, svg);

      this.edgeEls = edges.map((e) => {
        const a = nodes[e.u];
        const b = nodes[e.v];
        const g = this._svg('g', { class: 'edge' }, edgeLayer);
        this._svg('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'edge-line' }, g);
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        this._svg('circle', { cx: mx, cy: my, r: 12, class: 'edge-weight-bg' }, g);
        const t = this._svg('text', { x: mx, y: my, class: 'edge-weight' }, g);
        t.textContent = String(e.w);
        return g;
      });

      this.nodeEls = nodes.map((p, i) => {
        const g = this._svg('g', { class: 'node', transform: `translate(${p.x},${p.y})` }, nodeLayer);
        const title = this._svg('title', {}, g);
        title.textContent = `${p.label}（クリックで始点、Shift+クリックで終点に設定）`;
        this._svg('circle', { r: 29, class: 'node-ring' }, g); // 始点・終点の印
        this._svg('circle', { r: 22, class: 'node-circle' }, g);
        const label = this._svg('text', { class: 'node-label' }, g);
        label.textContent = p.label;
        // 暫定距離はノードの上（上端に近いノードは下）に表示
        const below = p.y < 60;
        this._svg('rect', { x: -20, y: below ? 26 : -50, width: 40, height: 22, rx: 6, class: 'node-dist-bg' }, g);
        const dist = this._svg('text', { y: below ? 37 : -39, class: 'node-dist' }, g);
        if (this.onNodeClick) g.addEventListener('click', (ev) => this.onNodeClick(i, ev));
        return { g, dist };
      });

      this.container.appendChild(svg);
      this.svg = svg;
      this._buildTable();
    }

    _buildTable() {
      if (!this.table) return;
      this.table.innerHTML = '';
      const tbl = document.createElement('table');
      tbl.className = 'dist-table';
      const head = document.createElement('tr');
      for (const h of ['ノード', '距離', '直前', '状態']) {
        const th = document.createElement('th');
        th.textContent = h;
        head.appendChild(th);
      }
      tbl.appendChild(head);
      this.rowEls = this.graph.nodes.map((p) => {
        const tr = document.createElement('tr');
        const cells = [0, 1, 2, 3].map(() => {
          const td = document.createElement('td');
          tr.appendChild(td);
          return td;
        });
        cells[0].textContent = p.label;
        tbl.appendChild(tr);
        return { tr, cells };
      });
      this.table.appendChild(tbl);
    }

    /** ノードの状態名（表の「状態」列と class 名に使う） */
    _nodeState(step, i) {
      if (step.current === i) return ['current', '処理中'];
      if (step.settled.has(i)) return ['settled', '確定'];
      if (step.unreachable.has(i)) return ['unreachable', '到達不能'];
      if (step.dist[i] !== Infinity) return ['tentative', '暫定'];
      return ['unvisited', '未到達'];
    }

    _render() {
      const step = this.currentStep;
      if (!step) return;
      const { nodes, edges } = this.graph;
      const { source, target } = this.options;
      const done = step.info && step.info.result === 'done';
      const pathNodes = new Set(step.path ? step.path.nodes : []);
      const pathEdges = new Set(step.path ? step.path.edges : []);
      const treeEdges = new Set(step.prevEdge.filter((e) => e !== null));
      // 確定ノードへ入る辺（最短経路木のうち確定済みの部分）
      const settledTree = new Set();
      step.settled.forEach((v) => { if (step.prevEdge[v] !== null) settledTree.add(step.prevEdge[v]); });

      edges.forEach((e, i) => {
        const cl = this.edgeEls[i].classList;
        cl.toggle('is-relaxing', step.relaxing === i);
        cl.toggle('is-updated', step.relaxing === i && step.updated !== null);
        cl.toggle('is-tree', treeEdges.has(i) && !settledTree.has(i));
        cl.toggle('is-settled-tree', settledTree.has(i));
        cl.toggle('is-path', pathEdges.has(i));
        cl.toggle('is-faded', !!step.path && !pathEdges.has(i));
      });

      nodes.forEach((p, i) => {
        const { g, dist } = this.nodeEls[i];
        const [state] = this._nodeState(step, i);
        for (const s of ['current', 'settled', 'unreachable', 'tentative', 'unvisited']) {
          g.classList.toggle('is-' + s, s === state);
        }
        g.classList.toggle('is-updated', step.updated === i);
        g.classList.toggle('is-source', source === i);
        g.classList.toggle('is-target', target === i);
        g.classList.toggle('is-path', pathNodes.has(i));
        g.classList.toggle('is-faded', !!step.path && !pathNodes.has(i));
        dist.textContent = distText(step.dist[i]);
      });

      this.rowEls.forEach(({ tr, cells }, i) => {
        const [state, stateLabel] = this._nodeState(step, i);
        cells[1].textContent = distText(step.dist[i]);
        cells[2].textContent = step.prev[i] === null ? '—' : nodes[step.prev[i]].label;
        cells[3].textContent = stateLabel + (source === i ? '（始点）' : target === i ? '（終点）' : '');
        tr.className = 'is-' + state + (step.updated === i ? ' is-updated' : '') +
          (pathNodes.has(i) ? ' is-path' : '') + (done ? ' is-done' : '');
      });

      this._notify();
    }
  }

  SortViz.GraphVisualizer = GraphVisualizer;
  SortViz.normalizeGraphStep = normalizeGraphStep;
})(typeof window !== 'undefined' ? window : globalThis);
