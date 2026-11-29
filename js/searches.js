/**
 * 探索アルゴリズムのレジストリと実装
 *
 * 新しい探索アルゴリズムを追加するには:
 *   1. ステップを yield するジェネレータ関数 (array:number[], target:number) => Generator<Step> を書く
 *      （形式は engine.js の冒頭コメント参照。探索では range / pointers / info を使う）
 *   2. ファイル末尾の登録セクションに register(...) を1行追加する
 * UIのドロップダウンはこのレジストリから自動生成される。
 *
 * 探索ステップの約束事:
 *   - comparing: ターゲットと比較中の要素（1回の比較につき1ステップだけ付ける。エンジンが比較回数として数える）
 *   - range:     [low, high] 現在の探索範囲（範囲外は薄く表示。low > high なら範囲は空）
 *   - pointers:  { low, mid, high } など、棒の下に表示するインデックス
 *   - sorted:    見つかった要素（確定色で表示）
 *   - info:      { target, result: 'found' | 'not-found', index }（最後のステップで result を付ける）
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  // ---- レジストリ（registry.js の共通実装を使う） ----
  const searches = SortViz.createRegistry();
  const { register } = searches;

  // ---- 実装 ----

  /** 探索範囲 [low..high] の説明文 */
  function rangeText(low, high) {
    return low > high ? '探索範囲は空' : `探索範囲は [${low}..${high}]（${high - low + 1} 個）`;
  }

  /**
   * 二分探索
   * 昇順に整列済みの配列で、探索範囲の中央 mid の値とターゲットを比較する。
   * 一致すれば発見。mid の値が小さければ mid 以下を、大きければ mid 以上を範囲から除外する。
   * 範囲が空（low > high）になったら、ターゲットは存在しない。
   */
  function* binarySearch(input, target) {
    const a = input.slice();
    const n = a.length;
    let low = 0;
    let high = n - 1;

    yield {
      array: a, range: [low, high], pointers: { low, high }, info: { target },
      message: `昇順に並んだ ${n} 個の中からターゲット ${target} を探す。${rangeText(low, high)}`,
    };

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const v = a[mid];
      yield {
        array: a, range: [low, high], comparing: [mid], pointers: { low, mid, high }, info: { target },
        message: `mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}。a[${mid}]=${v} とターゲット ${target} を比較`,
      };

      if (v === target) {
        yield {
          array: a, range: [low, high], sorted: [mid], pointers: { low, mid, high },
          info: { target, result: 'found', index: mid },
          message: `a[${mid}]=${v} がターゲット ${target} と一致。見つかりました（インデックス ${mid}）`,
        };
        return;
      }

      if (v < target) {
        low = mid + 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid, high }, info: { target },
          message: `${v} < ${target} なので mid 以下を除外し、low = ${mid} + 1 = ${low}。${rangeText(low, high)}`,
        };
      } else {
        high = mid - 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid, high }, info: { target },
          message: `${v} > ${target} なので mid 以上を除外し、high = ${mid} - 1 = ${high}。${rangeText(low, high)}`,
        };
      }
    }

    yield {
      array: a, range: [low, high], pointers: { low, high },
      info: { target, result: 'not-found' },
      message: `low (${low}) > high (${high}) となり探索範囲が空になった。ターゲット ${target} は見つかりませんでした`,
    };
  }

  // ---- 登録（新しい探索アルゴリズムはここに1行追加） ----
  register('binary', '二分探索', binarySearch, '整列済み配列の中央とターゲットを比較し、探索範囲を半分ずつ狭めていく。計算量 O(log n)。');

  SortViz.searches = searches;
})(typeof window !== 'undefined' ? window : globalThis);
