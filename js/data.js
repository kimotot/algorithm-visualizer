/**
 * 入力データの生成（カテゴリ別）
 * DOM に依存しないので Node 上でも検証できる。rng には Math.random 互換の関数を渡せる。
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  function shuffleInPlace(a, rng = Math.random) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** ソート用: 1〜n の正の整数を指定パターンで並べた配列を返す */
  function generateSortData(n, pattern, rng = Math.random) {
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
          const i = Math.floor(rng() * n);
          const offset = 1 + Math.floor(rng() * 3);
          const j = Math.min(n - 1, i + offset);
          [asc[i], asc[j]] = [asc[j], asc[i]];
        }
        return asc;
      }
      case 'random':
      default:
        return shuffleInPlace(asc, rng);
    }
  }

  /**
   * 探索用: 昇順に整列済みの正の整数列（重複なし）を返す。
   * 隣り合う値の差を 1〜3 のランダムにして、配列内に「存在しない値」の隙間ができるようにする。
   */
  function generateSearchData(n, rng = Math.random) {
    const a = [];
    let v = 0;
    for (let i = 0; i < n; i++) {
      v += 1 + Math.floor(rng() * 3);
      a.push(v);
    }
    return a;
  }

  /** 配列に存在する値をランダムに1つ選ぶ */
  function pickExistingTarget(a, rng = Math.random) {
    if (a.length === 0) return 1;
    return a[Math.floor(rng() * a.length)];
  }

  /** 1〜(最大値+1) のうち配列に存在しない正の整数をランダムに1つ選ぶ（最大値+1 は必ず候補に入る） */
  function pickMissingTarget(a, rng = Math.random) {
    const present = new Set(a);
    const max = a.length ? Math.max(...a) : 0;
    const candidates = [];
    for (let v = 1; v <= max + 1; v++) if (!present.has(v)) candidates.push(v);
    return candidates[Math.floor(rng() * candidates.length)];
  }

  SortViz.data = { generateSortData, generateSearchData, pickExistingTarget, pickMissingTarget };
})(typeof window !== 'undefined' ? window : globalThis);
