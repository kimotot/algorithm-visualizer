/**
 * UI配線: 操作パネルと可視化エンジン・レジストリをつなぐ。
 * アルゴリズム固有の処理はここには書かない。
 *
 * カテゴリ（ソート／探索／グラフ）ごとの違いは CATEGORIES の定義に集約する:
 *   registry       アルゴリズムのレジストリ（ドロップダウンはここから自動生成）
 *   viz            使う可視化エンジン（ソート・探索は棒グラフの Visualizer、グラフは SVG の GraphVisualizer）
 *   generateData   入力データを作る（ソート・探索は要素数 n から配列、グラフは選択中のグラフ）
 *   engineOptions  viz.load に渡すオプション（ジェネレータへの追加引数など）
 *   shuffle        「シャッフル」ボタン（カテゴリにより「新しいデータ」等）の動作。省略時は generateData で作り直す
 * 画面上の data-category="..." 属性を持つ要素は、選択中のカテゴリのときだけ表示される
 * （空白区切りで複数指定可。例: data-category="sort search"）。
 */
(function () {
  'use strict';

  const {
    Visualizer, GraphVisualizer, algorithms, searches, graphAlgorithms,
    data: dataGen, graphData, speedToTiming,
  } = window.SortViz;

  const MIN_N = 5;
  const MAX_N = 100;

  const $ = (id) => document.getElementById(id);
  const el = {
    categoryTabs: $('category-tabs'),
    algorithm: $('algorithm-select'),
    algorithmDesc: $('algorithm-description'),
    sizeRange: $('size-range'),
    sizeNumber: $('size-number'),
    pattern: $('pattern-select'),
    target: $('target-number'),
    btnTargetHit: $('btn-target-hit'),
    btnTargetMiss: $('btn-target-miss'),
    speed: $('speed-range'),
    speedLabel: $('speed-label'),
    btnShuffle: $('btn-shuffle'),
    btnPlay: $('btn-play'),
    btnStep: $('btn-step'),
    btnReset: $('btn-reset'),
    bars: $('bars'),
    countCompare: $('count-compare'),
    countSwap: $('count-swap'),
    statTarget: $('stat-target'),
    statLow: $('stat-low'),
    statMid: $('stat-mid'),
    statHigh: $('stat-high'),
    statResult: $('stat-result'),
    status: $('status'),
    message: $('message'),
    graphSelect: $('graph-select'),
    graphNodesField: $('graph-nodes-field'),
    graphNodes: $('graph-nodes'),
    sourceSelect: $('source-select'),
    targetSelect: $('target-select'),
    graphCanvas: $('graph-canvas'),
    distTable: $('dist-table'),
    statRelax: $('stat-relax'),
    statUpdate: $('stat-update'),
    statSettled: $('stat-settled'),
    statGraphResult: $('stat-graph-result'),
  };

  // ---- カテゴリ定義 ----

  const CATEGORIES = [
    {
      id: 'sort',
      label: 'ソート',
      registry: algorithms,
      viz: null, // 下で棒グラフ用エンジンを設定
      shuffleLabel: 'シャッフル',
      generateData: (n) => dataGen.generateSortData(n, el.pattern.value),
      engineOptions: () => ({}),
    },
    {
      id: 'search',
      label: '探索',
      registry: searches,
      viz: null, // 下で棒グラフ用エンジンを設定
      shuffleLabel: '新しいデータ',
      generateData: (n) => dataGen.generateSearchData(n),
      engineOptions: () => ({ args: [currentTarget()], finishAll: false, pointers: true }),
    },
    {
      id: 'graph',
      label: 'グラフ',
      registry: graphAlgorithms,
      viz: null, // 下で SVG 用エンジンを設定
      shuffleLabel: 'ランダム生成',
      generateData: () => currentGraph(),
      engineOptions: () => {
        const endpoints = currentEndpoints();
        return { args: [endpoints], ...endpoints };
      },
      // 「ランダム生成」: グラフの選択をランダムに切り替えて新しいグラフを作る
      shuffle: () => {
        el.graphSelect.value = RANDOM_GRAPH;
        onGraphChoiceChange();
      },
    },
  ];

  let category = CATEGORIES[0];
  const lastAlgorithmId = {}; // カテゴリごとに最後に選んだアルゴリズムを覚えておく

  // ---- 状態表示 ----

  const STATE_LABELS = {
    idle: '待機中',
    running: '実行中',
    paused: '一時停止',
    done: '完了',
  };

  const fmt = (v) => v.toLocaleString('ja-JP');

  /** ポインタ（インデックス）とその値の表示文字列 */
  function pointerText(step, name) {
    const idx = step && step.pointers ? step.pointers[name] : undefined;
    if (!Number.isInteger(idx)) return '—';
    const inBounds = idx >= 0 && idx < step.array.length;
    return inBounds ? `${idx}（値 ${step.array[idx]}）` : `${idx}（範囲外）`;
  }

  function updateSearchStats(step, state) {
    const info = (step && step.info) || {};
    el.statTarget.textContent = category.id === 'search' ? String(currentTarget()) : '—';
    el.statLow.textContent = pointerText(step, 'low');
    el.statMid.textContent = pointerText(step, 'mid');
    el.statHigh.textContent = pointerText(step, 'high');
    if (info.result === 'found') el.statResult.textContent = `見つかりました（${info.index}）`;
    else if (info.result === 'not-found') el.statResult.textContent = '見つかりませんでした';
    else el.statResult.textContent = state === 'idle' ? '—' : '探索中';
  }

  function updateGraphStats(step, stats, state) {
    const n = data.nodes ? data.nodes.length : 0;
    const info = (step && step.info) || {};
    el.statRelax.textContent = fmt(stats.comparisons);
    el.statUpdate.textContent = fmt(stats.swaps);
    el.statSettled.textContent = step ? `${step.settled.size} / ${n}` : '—';
    if (info.result === 'done') {
      const label = (i) => data.nodes[i].label;
      if (info.target === null) {
        el.statGraphResult.textContent = info.unreachable.length
          ? `全確定（到達不能 ${info.unreachable.length}）`
          : '全ノード確定';
      } else if (info.path) {
        el.statGraphResult.textContent = `${label(info.target)} まで距離 ${info.distance}`;
      } else {
        el.statGraphResult.textContent = `${label(info.target)} へ到達不能`;
      }
    } else {
      el.statGraphResult.textContent = state === 'idle' ? '—' : '探索中';
    }
  }

  function onUpdate({ step, stats, state }) {
    el.countCompare.textContent = fmt(stats.comparisons);
    el.countSwap.textContent = fmt(stats.swaps);
    el.status.textContent = STATE_LABELS[state] || state;
    el.message.textContent = step ? step.message : '';
    el.btnPlay.textContent = state === 'running' ? '一時停止' : state === 'paused' ? '再開' : '開始';
    el.btnStep.disabled = state === 'done';
    if (category.id === 'search') updateSearchStats(step, state);
    if (category.id === 'graph') updateGraphStats(step, stats, state);
  }

  // エンジンはカテゴリごとに1つ（非選択カテゴリのエンジンが onUpdate を呼んでも表示を乱さないよう、選択中のものだけ通す）
  const barViz = new Visualizer({ container: el.bars, onUpdate: (u) => { if (viz === barViz) onUpdate(u); } });
  const graphViz = new GraphVisualizer({
    container: el.graphCanvas,
    table: el.distTable,
    onUpdate: (u) => { if (viz === graphViz) onUpdate(u); },
    onNodeClick: (i, ev) => onNodeClick(i, ev),
  });
  CATEGORIES[0].viz = barViz;
  CATEGORIES[1].viz = barViz;
  CATEGORIES[2].viz = graphViz;
  let viz = barViz; // 選択中カテゴリのエンジン

  // ---- カテゴリ切り替え ----

  const tabEls = CATEGORIES.map((cat) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'category-tab';
    tab.setAttribute('role', 'tab');
    tab.textContent = cat.label;
    tab.addEventListener('click', () => selectCategory(cat));
    el.categoryTabs.appendChild(tab);
    return tab;
  });

  function selectCategory(cat) {
    if (el.algorithm.value) lastAlgorithmId[category.id] = el.algorithm.value;
    category = cat;
    if (viz !== cat.viz) viz.pause();
    viz = cat.viz;
    viz.setSpeed(el.speed.value);
    CATEGORIES.forEach((c, i) => tabEls[i].setAttribute('aria-selected', String(c === cat)));
    for (const node of document.querySelectorAll('[data-category]')) {
      node.hidden = !node.dataset.category.split(/\s+/).includes(cat.id);
    }
    el.btnShuffle.textContent = cat.shuffleLabel;

    // アルゴリズム選択（レジストリから自動生成）
    el.algorithm.innerHTML = '';
    for (const algo of cat.registry.list()) {
      const opt = document.createElement('option');
      opt.value = algo.id;
      opt.textContent = algo.name;
      el.algorithm.appendChild(opt);
    }
    if (lastAlgorithmId[cat.id] && cat.registry.get(lastAlgorithmId[cat.id])) {
      el.algorithm.value = lastAlgorithmId[cat.id];
    }

    data = cat.generateData(currentSize());
    if (cat.id === 'search') el.target.value = dataGen.pickExistingTarget(data);
    if (cat.id === 'graph') fillEndpointSelects(true);
    loadCurrent();
  }

  function currentAlgorithm() {
    return category.registry.get(el.algorithm.value) || category.registry.list()[0];
  }

  // ---- 入力値 ----

  function clampSize(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return MIN_N;
    return Math.min(MAX_N, Math.max(MIN_N, n));
  }

  function currentSize() {
    return clampSize(el.sizeRange.value);
  }

  /** ターゲット値（正の整数）。不正な入力は 1 に丸める */
  function currentTarget() {
    const t = Math.round(Number(el.target.value));
    return Number.isFinite(t) && t >= 1 ? t : 1;
  }

  // ---- グラフの入力 ----

  const RANDOM_GRAPH = 'random';

  function clampGraphNodes(v) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return graphData.MIN_RANDOM_NODES;
    return Math.min(graphData.MAX_RANDOM_NODES, Math.max(graphData.MIN_RANDOM_NODES, n));
  }

  /** グラフの選択肢（プリセット＋ランダム生成） */
  function fillGraphSelect() {
    el.graphSelect.innerHTML = '';
    const choices = [...graphData.presets(), { id: RANDOM_GRAPH, name: 'ランダム生成' }];
    for (const { id, name } of choices) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = name;
      el.graphSelect.appendChild(opt);
    }
  }

  /** 選択中のグラフ。ランダムは呼ぶたびに新しく生成する */
  function currentGraph() {
    const id = el.graphSelect.value;
    el.graphNodesField.hidden = id !== RANDOM_GRAPH;
    if (id === RANDOM_GRAPH) return graphData.generateRandomGraph(clampGraphNodes(el.graphNodes.value));
    return graphData.getPreset(id) || graphData.getPreset(graphData.presets()[0].id);
  }

  /**
   * 始点・終点のドロップダウンを現在のグラフのノードで作り直す。
   * useDefaults なら始点 = 最初のノード、終点 = 最後のノードにする（そうでなければ、なるべく今の選択を保つ）。
   */
  function fillEndpointSelects(useDefaults) {
    const n = data.nodes.length;
    const prevSource = Number(el.sourceSelect.value);
    const prevTarget = el.targetSelect.value;
    el.sourceSelect.innerHTML = '';
    el.targetSelect.innerHTML = '';
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'なし';
    el.targetSelect.appendChild(none);
    data.nodes.forEach((p, i) => {
      for (const sel of [el.sourceSelect, el.targetSelect]) {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = p.label;
        sel.appendChild(opt);
      }
    });
    const keep = (v) => !useDefaults && v !== '' && Number(v) < n;
    el.sourceSelect.value = keep(String(prevSource)) && Number.isInteger(prevSource) ? String(prevSource) : '0';
    el.targetSelect.value = keep(prevTarget) ? prevTarget : String(n - 1);
  }

  /** { source, target }（target は終点なしなら null） */
  function currentEndpoints() {
    const source = Number(el.sourceSelect.value) || 0;
    const t = el.targetSelect.value;
    return { source, target: t === '' ? null : Number(t) };
  }

  function onGraphChoiceChange() {
    data = currentGraph();
    fillEndpointSelects(true);
    loadCurrent();
  }

  /** ノードのクリック: 始点に設定。Shift+クリックで終点に設定（終点のノードなら終点を解除） */
  function onNodeClick(i, ev) {
    if (ev && ev.shiftKey) {
      el.targetSelect.value = el.targetSelect.value === String(i) ? '' : String(i);
    } else {
      el.sourceSelect.value = String(i);
    }
    loadCurrent();
  }

  function updateSpeedLabel() {
    const { delay, stepsPerTick } = speedToTiming(el.speed.value);
    el.speedLabel.textContent = stepsPerTick > 1
      ? `（${delay}ms ごとに ${stepsPerTick} ステップ）`
      : `（1ステップ ${delay}ms）`;
  }

  // ---- 操作 ----

  let data = [];

  /** 新しいデータを生成して読み込む */
  function regenerate() {
    data = category.generateData(currentSize());
    loadCurrent();
  }

  /** 現在のデータと選択中アルゴリズムで初期状態にする */
  function loadCurrent() {
    const algo = currentAlgorithm();
    el.algorithmDesc.textContent = algo ? algo.description : '';
    if (algo) category.viz.load(algo.generator, data, category.engineOptions());
  }

  function setTarget(value) {
    el.target.value = value;
    loadCurrent();
  }

  el.algorithm.addEventListener('change', loadCurrent);

  el.sizeRange.addEventListener('input', () => {
    el.sizeNumber.value = el.sizeRange.value;
    regenerate();
  });

  el.sizeNumber.addEventListener('change', () => {
    const n = clampSize(el.sizeNumber.value);
    el.sizeNumber.value = n;
    el.sizeRange.value = n;
    regenerate();
  });

  el.pattern.addEventListener('change', regenerate);

  el.target.addEventListener('change', () => setTarget(currentTarget()));
  el.btnTargetHit.addEventListener('click', () => setTarget(dataGen.pickExistingTarget(data)));
  el.btnTargetMiss.addEventListener('click', () => setTarget(dataGen.pickMissingTarget(data)));

  el.graphSelect.addEventListener('change', onGraphChoiceChange);
  el.graphNodes.addEventListener('change', () => {
    el.graphNodes.value = clampGraphNodes(el.graphNodes.value);
    onGraphChoiceChange();
  });
  el.sourceSelect.addEventListener('change', loadCurrent);
  el.targetSelect.addEventListener('change', loadCurrent);

  el.speed.addEventListener('input', () => {
    viz.setSpeed(el.speed.value);
    updateSpeedLabel();
  });

  el.btnShuffle.addEventListener('click', () => (category.shuffle ? category.shuffle() : regenerate()));
  el.btnPlay.addEventListener('click', () => viz.toggle());
  el.btnStep.addEventListener('click', () => viz.step());
  el.btnReset.addEventListener('click', () => viz.reset());

  // ---- 初期化 ----
  fillGraphSelect();
  viz.setSpeed(el.speed.value);
  updateSpeedLabel();
  selectCategory(CATEGORIES[0]);
})();
