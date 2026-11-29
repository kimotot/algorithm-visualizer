/**
 * アルゴリズムのレジストリと実装
 *
 * 新しいアルゴリズムを追加するには:
 *   1. ステップを yield するジェネレータ関数を書く（形式は engine.js の冒頭コメント参照）
 *   2. ファイル末尾の登録セクションに register(...) を1行追加する
 * UIのドロップダウンはこのレジストリから自動生成される。
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  // ---- レジストリ ----
  const entries = new Map();

  /**
   * @param {string} id          一意なID（例: 'bubble'）
   * @param {string} name        表示名（例: 'バブルソート'）
   * @param {GeneratorFunction} generator  (array:number[]) => Generator<Step>
   * @param {string} [description] 説明文（UIに表示）
   */
  function register(id, name, generator, description = '') {
    if (entries.has(id)) throw new Error(`アルゴリズムID "${id}" は既に登録されています`);
    if (typeof generator !== 'function') throw new Error(`"${id}" の generator が関数ではありません`);
    entries.set(id, { id, name, generator, description });
  }

  const algorithms = {
    register,
    get: (id) => entries.get(id),
    list: () => Array.from(entries.values()),
  };

  // ---- 実装 ----

  /**
   * バブルソート
   * 隣り合う要素を比較し、逆順なら交換する。1パスごとに末尾の要素が確定する。
   * 1パスで一度も交換がなければ、その時点で全体が整列済みとして終了する。
   */
  function* bubbleSort(input) {
    const a = input.slice();
    const n = a.length;
    const sorted = new Set();

    for (let end = n - 1; end > 0; end--) {
      let swapped = false;
      for (let i = 0; i < end; i++) {
        yield {
          array: a, comparing: [i, i + 1], sorted,
          message: `a[${i}]=${a[i]} と a[${i + 1}]=${a[i + 1]} を比較`,
        };
        if (a[i] > a[i + 1]) {
          [a[i], a[i + 1]] = [a[i + 1], a[i]];
          swapped = true;
          yield {
            array: a, swapping: [i, i + 1], sorted,
            message: `${a[i + 1]} > ${a[i]} なので交換`,
          };
        }
      }
      sorted.add(end);
      if (!swapped) {
        for (let k = 0; k < end; k++) sorted.add(k);
        yield { array: a, sorted, message: 'このパスで交換が発生しなかったため、整列完了' };
        return;
      }
      yield { array: a, sorted, message: `位置 ${end} の値 ${a[end]} が確定` };
    }
    sorted.add(0);
    yield { array: a, sorted, message: 'ソート完了' };
  }

  // ---- 登録（新しいアルゴリズムはここに1行追加） ----
  register('bubble', 'バブルソート', bubbleSort, '隣接要素を比較・交換し、大きい値を末尾へ送る。計算量 O(n²)。');

  SortViz.algorithms = algorithms;
})(typeof window !== 'undefined' ? window : globalThis);
