/**
 * UI配線: 操作パネルと可視化エンジン・レジストリをつなぐ。
 * アルゴリズム固有の処理はここには書かない。
 *
 * カテゴリ（ソート／探索）ごとの違いは CATEGORIES の定義に集約する:
 *   registry       アルゴリズムのレジストリ（ドロップダウンはここから自動生成）
 *   generateData   要素数 n から入力データを作る
 *   engineOptions  Visualizer.load に渡すオプション（ジェネレータへの追加引数など）
 * 画面上の data-category="..." 属性を持つ要素は、選択中のカテゴリのときだけ表示される。
 */
(function () {
  'use strict';

  const { Visualizer, algorithms, searches, data: dataGen, speedToTiming } = window.SortViz;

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
  };

  // ---- カテゴリ定義 ----

  const CATEGORIES = [
    {
      id: 'sort',
      label: 'ソート',
      registry: algorithms,
      shuffleLabel: 'シャッフル',
      generateData: (n) => dataGen.generateSortData(n, el.pattern.value),
      engineOptions: () => ({}),
    },
    {
      id: 'search',
      label: '探索',
      registry: searches,
      shuffleLabel: '新しいデータ',
      generateData: (n) => dataGen.generateSearchData(n),
      engineOptions: () => ({ args: [currentTarget()], finishAll: false, pointers: true }),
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

  function onUpdate({ step, stats, state }) {
    el.countCompare.textContent = fmt(stats.comparisons);
    el.countSwap.textContent = fmt(stats.swaps);
    el.status.textContent = STATE_LABELS[state] || state;
    el.message.textContent = step ? step.message : '';
    el.btnPlay.textContent = state === 'running' ? '一時停止' : state === 'paused' ? '再開' : '開始';
    el.btnStep.disabled = state === 'done';
    if (category.id === 'search') updateSearchStats(step, state);
  }

  const viz = new Visualizer({ container: el.bars, onUpdate });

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
    CATEGORIES.forEach((c, i) => tabEls[i].setAttribute('aria-selected', String(c === cat)));
    for (const node of document.querySelectorAll('[data-category]')) {
      node.hidden = node.dataset.category !== cat.id;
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
    if (algo) viz.load(algo.generator, data, category.engineOptions());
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

  el.speed.addEventListener('input', () => {
    viz.setSpeed(el.speed.value);
    updateSpeedLabel();
  });

  el.btnShuffle.addEventListener('click', regenerate);
  el.btnPlay.addEventListener('click', () => viz.toggle());
  el.btnStep.addEventListener('click', () => viz.step());
  el.btnReset.addEventListener('click', () => viz.reset());

  // ---- 初期化 ----
  viz.setSpeed(el.speed.value);
  updateSpeedLabel();
  selectCategory(CATEGORIES[0]);
})();
