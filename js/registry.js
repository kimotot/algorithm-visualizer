/**
 * アルゴリズムレジストリの共通実装
 *
 * カテゴリ（ソート・探索など）ごとに createRegistry() で独立したレジストリを作る。
 * カテゴリによってジェネレータの引数が違う（ソート: (array)、探索: (array, target)）ため、
 * 1つのレジストリに混ぜずカテゴリ単位で分けている。
 */
(function (global) {
  'use strict';

  const SortViz = global.SortViz || (global.SortViz = {});

  function createRegistry() {
    const entries = new Map();

    /**
     * @param {string} id          一意なID（例: 'bubble'）
     * @param {string} name        表示名（例: 'バブルソート'）
     * @param {GeneratorFunction} generator  ステップを yield するジェネレータ関数
     * @param {string} [description] 説明文（UIに表示）
     */
    function register(id, name, generator, description = '') {
      if (entries.has(id)) throw new Error(`アルゴリズムID "${id}" は既に登録されています`);
      if (typeof generator !== 'function') throw new Error(`"${id}" の generator が関数ではありません`);
      entries.set(id, { id, name, generator, description });
    }

    return {
      register,
      get: (id) => entries.get(id),
      list: () => Array.from(entries.values()),
    };
  }

  SortViz.createRegistry = createRegistry;
})(typeof window !== 'undefined' ? window : globalThis);
