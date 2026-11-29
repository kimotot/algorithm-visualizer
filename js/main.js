/**
 * UI配線: 操作パネルと可視化エンジン・レジストリをつなぐ。
 * アルゴリズム固有の処理はここには書かない。
 */
(function () {
  'use strict';

  const { Visualizer, algorithms, speedToTiming } = window.SortViz;

  const MIN_N = 5;
  const MAX_N = 100;

  const $ = (id) => document.getElementById(id);
  const el = {
    algorithm: $('algorithm-select'),
    algorithmDesc: $('algorithm-description'),
    sizeRange: $('size-range'),
    sizeNumber: $('size-number'),
    pattern: $('pattern-select'),
    speed: $('speed-range'),
    speedLabel: $('speed-label'),
    btnShuffle: $('btn-shuffle'),
    btnPlay: $('btn-play'),
    btnStep: $('btn-step'),
    btnReset: $('btn-reset'),
    bars: $('bars'),
    countCompare: $('count-compare'),
    countSwap: $('count-swap'),
    status: $('status'),
    message: $('message'),
  };

  // ---- データ生成 ----

  function shuffleInPlace(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** 1〜n の正の整数を指定パターンで並べた配列を返す */
  function generateData(n, pattern) {
    const asc = Array.from({ length: n }, (_, i) => i + 1);
    switch (pattern) {
      case 'ascending':
        return asc;
      case 'descending':
        return asc.reverse();
      case 'nearly': {
        // 昇順から、要素数の約1割の回数だけ近い位置同士を入れ替える
        const swaps = Math.max(1, Math.round(n / 10));
        for (let k = 0; k < swaps; k++) {
          const i = Math.floor(Math.random() * n);
          const offset = 1 + Math.floor(Math.random() * 3);
          const j = Math.min(n - 1, i + offset);
          [asc[i], asc[j]] = [asc[j], asc[i]];
        }
        return asc;
      }
      case 'random':
      default:
        return shuffleInPlace(asc);
    }
  }

  // ---- 状態表示 ----

  const STATE_LABELS = {
    idle: '待機中',
    running: '実行中',
    paused: '一時停止',
    done: '完了',
  };

  function onUpdate({ step, stats, state }) {
    el.countCompare.textContent = stats.comparisons.toLocaleString('ja-JP');
    el.countSwap.textContent = stats.swaps.toLocaleString('ja-JP');
    el.status.textContent = STATE_LABELS[state] || state;
    el.message.textContent = step ? step.message : '';
    el.btnPlay.textContent = state === 'running' ? '一時停止' : state === 'paused' ? '再開' : '開始';
    el.btnStep.disabled = state === 'done';
  }

  const viz = new Visualizer({ container: el.bars, onUpdate });

  // ---- アルゴリズム選択（レジストリから自動生成） ----

  for (const algo of algorithms.list()) {
    const opt = document.createElement('option');
    opt.value = algo.id;
    opt.textContent = algo.name;
    el.algorithm.appendChild(opt);
  }

  function currentAlgorithm() {
    return algorithms.get(el.algorithm.value) || algorithms.list()[0];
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
    data = generateData(currentSize(), el.pattern.value);
    loadCurrent();
  }

  /** 現在のデータと選択中アルゴリズムで初期状態にする */
  function loadCurrent() {
    const algo = currentAlgorithm();
    el.algorithmDesc.textContent = algo ? algo.description : '';
    if (algo) viz.load(algo.generator, data);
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
  regenerate();
})();
