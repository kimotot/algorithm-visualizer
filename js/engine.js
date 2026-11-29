/**
 * 可視化エンジン（アルゴリズム非依存）
 *
 * アルゴリズムは「ステップを yield するジェネレータ関数」として渡される。
 * 各ステップは次の共通形式（省略したフィールドは空として扱う）:
 *   {
 *     array:     number[]            // その時点の配列の状態
 *     comparing: number[]            // 比較中のインデックス
 *     swapping:  number[]            // 交換中のインデックス
 *     sorted:    Set<number>|number[]// 確定済みインデックスの集合
 *     message:   string              // 説明文
 *   }
 *
 * エンジンは描画・再生・一時停止・ステップ実行・速度制御・カウントを担当する。
 * 比較回数は comparing が空でないステップ数、交換回数は swapping が空でないステップ数として数える。
 *
 * file:// で直接開けるよう ES Modules は使わず、グローバル名前空間 SortViz に公開する。
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  /** ステップを共通形式に正規化し、スナップショット（コピー）を作る */
  function normalizeStep(raw, fallbackArray) {
    const step = raw || {};
    return {
      array: Array.from(step.array || fallbackArray || []),
      comparing: Array.from(step.comparing || []),
      swapping: Array.from(step.swapping || []),
      sorted: new Set(step.sorted || []),
      message: step.message || '',
    };
  }

  /** 速度スライダー値 (1〜100) → { delay(ms), stepsPerTick } */
  function speedToTiming(speed) {
    const s = Math.min(100, Math.max(1, Number(speed) || 1));
    // 1 → 約 1000ms, 100 → 1ms の指数スケール
    const raw = Math.pow(2, (100 - s) / 10);
    const MIN_DELAY = 16; // ブラウザのタイマー精度を考慮した下限
    if (raw >= MIN_DELAY) return { delay: Math.round(raw), stepsPerTick: 1 };
    return { delay: MIN_DELAY, stepsPerTick: Math.ceil(MIN_DELAY / raw) };
  }

  class Visualizer {
    /**
     * @param {Object} opts
     * @param {HTMLElement} opts.container 棒グラフを描画する要素
     * @param {(info: {step, stats, state}) => void} [opts.onUpdate] ステップ反映や状態変化のたびに呼ばれる
     * @param {number} [opts.labelThreshold] この要素数以下なら棒に数値ラベルを表示
     */
    constructor({ container, onUpdate, labelThreshold = 30 }) {
      this.container = container;
      this.onUpdate = onUpdate || function () {};
      this.labelThreshold = labelThreshold;

      this.generatorFn = null;
      this.initialArray = [];
      this.iterator = null;
      this.currentStep = null;
      this.stats = { comparisons: 0, swaps: 0, steps: 0 };
      this.state = 'idle'; // idle | running | paused | done
      this.timer = null;
      this.timing = speedToTiming(60);
      this.barEls = [];
      this.maxValue = 1;
    }

    /** アルゴリズム（ジェネレータ関数）とデータを読み込み、初期状態にする */
    load(generatorFn, data) {
      this.generatorFn = generatorFn;
      this.initialArray = Array.from(data);
      this.reset();
    }

    /** 同じ初期データでやり直す */
    reset() {
      this._stopTimer();
      this.iterator = this.generatorFn ? this.generatorFn(Array.from(this.initialArray)) : null;
      this.stats = { comparisons: 0, swaps: 0, steps: 0 };
      this.currentStep = normalizeStep(null, this.initialArray);
      this.currentStep.message = '「開始」または「ステップ実行」を押してください。';
      this.maxValue = Math.max(1, ...this.initialArray);
      this._buildBars(this.initialArray.length);
      this._setState('idle');
      this._render();
    }

    play() {
      if (!this.iterator) return;
      if (this.state === 'done') this.reset();
      if (this.state === 'running') return;
      this._setState('running');
      this._scheduleTick();
    }

    pause() {
      if (this.state !== 'running') return;
      this._stopTimer();
      this._setState('paused');
    }

    toggle() {
      if (this.state === 'running') this.pause();
      else this.play();
    }

    /** 1ステップだけ進める（再生中なら一時停止してから進める） */
    step() {
      if (!this.iterator || this.state === 'done') return;
      if (this.state === 'running') this._stopTimer();
      const advanced = this._advance();
      if (advanced) this._setState('paused');
      this._render();
    }

    /** 速度スライダー値 (1〜100) を設定。再生中でも即反映される */
    setSpeed(speed) {
      this.timing = speedToTiming(speed);
    }

    getTiming() {
      return { ...this.timing };
    }

    destroy() {
      this._stopTimer();
      this.container.innerHTML = '';
    }

    // ---- 内部処理 ----

    /** イテレータを1つ進める。終了したら false */
    _advance() {
      const { value, done } = this.iterator.next();
      if (done) {
        this._finish();
        return false;
      }
      const step = normalizeStep(value, this.currentStep && this.currentStep.array);
      if (step.comparing.length > 0) this.stats.comparisons++;
      if (step.swapping.length > 0) this.stats.swaps++;
      this.stats.steps++;
      this.currentStep = step;
      return true;
    }

    _finish() {
      this._stopTimer();
      const arr = this.currentStep.array;
      // 完了時は全要素を確定表示にする
      this.currentStep = {
        array: arr,
        comparing: [],
        swapping: [],
        sorted: new Set(arr.map((_, i) => i)),
        message: this.currentStep.message || 'ソート完了',
      };
      this._setState('done');
    }

    _scheduleTick() {
      this._stopTimer();
      this.timer = setTimeout(() => this._tick(), this.timing.delay);
    }

    _tick() {
      this.timer = null;
      if (this.state !== 'running') return;
      for (let i = 0; i < this.timing.stepsPerTick; i++) {
        if (!this._advance()) break;
      }
      this._render();
      if (this.state === 'running') this._scheduleTick();
    }

    _stopTimer() {
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    }

    _setState(state) {
      this.state = state;
      this._notify();
    }

    _notify() {
      this.onUpdate({ step: this.currentStep, stats: { ...this.stats }, state: this.state });
    }

    _buildBars(n) {
      this.container.innerHTML = '';
      this.barEls = [];
      const showLabel = n <= this.labelThreshold;
      const frag = document.createDocumentFragment();
      for (let i = 0; i < n; i++) {
        const bar = document.createElement('div');
        bar.className = 'bar';
        if (showLabel) {
          const label = document.createElement('span');
          label.className = 'bar-label';
          bar.appendChild(label);
        }
        frag.appendChild(bar);
        this.barEls.push(bar);
      }
      this.container.appendChild(frag);
    }

    _render() {
      const step = this.currentStep;
      if (!step) return;
      const arr = step.array;
      if (arr.length !== this.barEls.length) this._buildBars(arr.length);
      const comparing = new Set(step.comparing);
      const swapping = new Set(step.swapping);

      for (let i = 0; i < arr.length; i++) {
        const bar = this.barEls[i];
        const v = arr[i];
        bar.style.height = (v / this.maxValue) * 100 + '%';
        bar.title = String(v);
        bar.classList.toggle('is-sorted', step.sorted.has(i));
        bar.classList.toggle('is-comparing', comparing.has(i));
        bar.classList.toggle('is-swapping', swapping.has(i));
        const label = bar.firstChild;
        if (label) label.textContent = String(v);
      }
      this._notify();
    }
  }

  SortViz.Visualizer = Visualizer;
  SortViz.speedToTiming = speedToTiming;
})(typeof window !== 'undefined' ? window : globalThis);
