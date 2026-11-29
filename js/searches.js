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

  /** 見つかったときの最終ステップ */
  function foundStep(a, range, pointers, target, idx, prefix = '') {
    return {
      array: a, range, sorted: [idx], pointers, info: { target, result: 'found', index: idx },
      message: `${prefix}a[${idx}]=${a[idx]} がターゲット ${target} と一致。見つかりました（インデックス ${idx}）`,
    };
  }

  /** 見つからなかったときの最終ステップ */
  function notFoundStep(a, range, pointers, target, reason) {
    return {
      array: a, range, pointers, info: { target, result: 'not-found' },
      message: `${reason}。ターゲット ${target} は見つかりませんでした`,
    };
  }

  /**
   * 線形探索
   * 先頭から1つずつターゲットと比較する。整列済みであることを利用しないので、未整列のデータでも動く。
   * 調べ終えた先頭側は範囲外（薄く）表示になり、range は「まだ調べていない部分」を表す。
   */
  function* linearSearch(input, target) {
    const a = input.slice();
    const n = a.length;
    const last = n - 1;

    yield {
      array: a, range: [0, last], pointers: { low: 0, high: last }, info: { target },
      message: `${n} 個の要素を先頭から順にターゲット ${target} と比較する（整列済みかどうかは利用しない）`,
    };

    for (let i = 0; i < n; i++) {
      const pointers = { low: i, mid: i, high: last };
      yield {
        array: a, range: [i, last], comparing: [i], pointers, info: { target },
        message: `${i + 1} 個目: a[${i}]=${a[i]} とターゲット ${target} を比較` +
          (i > 0 ? `（a[0..${i - 1}] は調べ済み）` : ''),
      };
      if (a[i] === target) {
        yield foundStep(a, [i, last], pointers, target, i);
        return;
      }
      yield {
        array: a, range: [i + 1, last], pointers: { low: i + 1, mid: i, high: last }, info: { target },
        message: `a[${i}]=${a[i]} ≠ ${target}。次の要素へ進む。${rangeText(i + 1, last)}`,
      };
    }

    yield notFoundStep(a, [n, last], { low: n, high: last }, target, `全 ${n} 個を調べ終えた`);
  }

  /**
   * ジャンプ探索
   * ブロック幅 m = ⌊√n⌋ ごとに各ブロックの末尾へジャンプし、末尾の値がターゲット以上になるブロックを探す。
   * ブロックが決まったら、そのブロック内を先頭から線形探索する。比較回数は最大で約 n/m + m。
   */
  function* jumpSearch(input, target) {
    const a = input.slice();
    const n = a.length;
    const m = Math.max(1, Math.floor(Math.sqrt(n)));

    yield {
      array: a, range: [0, n - 1], pointers: { low: 0, high: n - 1 }, info: { target },
      message: `ブロック幅 m = ⌊√${n}⌋ = ${m}。各ブロックの末尾へジャンプしてターゲット ${target} を含むブロックを探す`,
    };

    // ジャンプフェーズ: ブロック [prev..end] の末尾 end を調べる
    let prev = 0;
    let end = -1;
    for (;;) {
      if (prev >= n) {
        yield notFoundStep(a, [n, n - 1], { low: n, high: n - 1 }, target,
          `最後のブロックの末尾まで全て ${target} より小さかった`);
        return;
      }
      end = Math.min(prev + m, n) - 1;
      const pointers = { low: prev, mid: end, high: end };
      yield {
        array: a, range: [prev, end], comparing: [end], pointers, info: { target },
        message: `【ジャンプ】a[${end}] に着地。ブロック [${prev}..${end}] の末尾 a[${end}]=${a[end]} とターゲット ${target} を比較`,
      };
      if (a[end] === target) {
        yield foundStep(a, [prev, end], pointers, target, end, '【ジャンプ】');
        return;
      }
      if (a[end] > target) {
        yield {
          array: a, range: [prev, end], pointers: { low: prev, high: end }, info: { target },
          message: `${a[end]} > ${target} なので、あるとすればブロック [${prev}..${end}] の中。ブロック内の線形探索に切り替える`,
        };
        break;
      }
      const next = end + 1;
      yield {
        array: a, range: [next, n - 1], pointers: { low: next, mid: end, high: n - 1 }, info: { target },
        message: `${a[end]} < ${target} なのでブロック [${prev}..${end}] を除外し、次のブロックへ ${m} 進む。${rangeText(next, n - 1)}`,
      };
      prev = next;
    }

    // ブロック内の線形探索（a[end] > target は確認済みなので end の手前まで）
    for (let i = prev; i < end; i++) {
      const pointers = { low: i, mid: i, high: end };
      yield {
        array: a, range: [i, end], comparing: [i], pointers, info: { target },
        message: `【ブロック内】a[${i}]=${a[i]} とターゲット ${target} を比較（ブロック [${prev}..${end}]）`,
      };
      if (a[i] === target) {
        yield foundStep(a, [i, end], pointers, target, i, '【ブロック内】');
        return;
      }
      if (a[i] > target) {
        yield notFoundStep(a, [i, i - 1], { low: i, high: i - 1 }, target,
          `a[${i}]=${a[i]} > ${target} となり、整列済みなのでこれ以降に ${target} はない`);
        return;
      }
      yield {
        array: a, range: [i + 1, end], pointers: { low: i + 1, mid: i, high: end }, info: { target },
        message: `${a[i]} < ${target} なので次の要素へ。${rangeText(i + 1, end)}`,
      };
    }

    yield notFoundStep(a, [end, end - 1], { low: end, high: end - 1 }, target,
      `ブロック [${prev}..${end}] 内の残りを調べ終えた（a[${end}]=${a[end]} > ${target}）`);
  }

  /**
   * 補間探索
   * 範囲 [low..high] の両端の値から、ターゲットが範囲のどのあたりにあるかを比例計算で推定し、その位置 pos を調べる。
   *   pos = low + ⌊(target - a[low]) × (high - low) / (a[high] - a[low])⌋
   * 値が一様に分布していれば平均 O(log log n)、偏っていると最悪 O(n)。
   * ターゲットが a[low]〜a[high] の外に出たら、範囲内には存在しない。
   */
  function* interpolationSearch(input, target) {
    const a = input.slice();
    const n = a.length;
    let low = 0;
    let high = n - 1;

    yield {
      array: a, range: [low, high], pointers: { low, high }, info: { target },
      message: `両端の値からターゲット ${target} の位置を推定して探す。${rangeText(low, high)}`,
    };

    while (low <= high) {
      if (target < a[low] || target > a[high]) {
        const side = target < a[low] ? `a[low]=${a[low]} より小さい` : `a[high]=${a[high]} より大きい`;
        yield notFoundStep(a, [low, high], { low, high }, target,
          `ターゲット ${target} は範囲の値 ${a[low]}〜${a[high]} の外（${side}）なので、範囲内には存在しない`);
        return;
      }

      let pos;
      let basis;
      if (a[high] === a[low]) {
        pos = low;
        basis = `範囲の値が ${a[low]} だけなので pos = low = ${low}`;
      } else {
        const ratio = (target - a[low]) / (a[high] - a[low]);
        pos = low + Math.floor(((target - a[low]) * (high - low)) / (a[high] - a[low]));
        basis = `ターゲット ${target} は値 ${a[low]}〜${a[high]} の ${(ratio * 100).toFixed(1)}% の位置` +
          `（(${target}−${a[low]})/(${a[high]}−${a[low]})）。` +
          `推定位置 pos = ${low} + ⌊${(ratio).toFixed(3)} × ${high - low}⌋ = ${pos}`;
      }
      const v = a[pos];
      const pointers = { low, mid: pos, high };
      yield {
        array: a, range: [low, high], comparing: [pos], pointers, info: { target },
        message: `${basis}。a[${pos}]=${v} とターゲット ${target} を比較`,
      };

      if (v === target) {
        yield foundStep(a, [low, high], pointers, target, pos);
        return;
      }
      if (v < target) {
        low = pos + 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid: pos, high }, info: { target },
          message: `${v} < ${target} なので pos 以下を除外し、low = ${pos} + 1 = ${low}。${rangeText(low, high)}`,
        };
      } else {
        high = pos - 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid: pos, high }, info: { target },
          message: `${v} > ${target} なので pos 以上を除外し、high = ${pos} - 1 = ${high}。${rangeText(low, high)}`,
        };
      }
    }

    yield notFoundStep(a, [low, high], { low, high }, target,
      `low (${low}) > high (${high}) となり探索範囲が空になった`);
  }

  /**
   * 指数探索
   * 【拡大フェーズ】a[1], a[2], a[4], a[8]… と調べる位置 bound を倍々に広げ、a[bound] ≥ target となる所で止める。
   * 【二分探索フェーズ】ターゲットは (bound/2, bound] にあるので、その範囲を二分探索する。
   * 計算量 O(log i)（i はターゲットの位置）。先頭寄りの要素ほど速く見つかる。
   */
  function* exponentialSearch(input, target) {
    const a = input.slice();
    const n = a.length;

    yield {
      array: a, range: [0, n - 1], pointers: { low: 0, high: n - 1 }, info: { target },
      message: `【拡大フェーズ】調べる位置を 1, 2, 4, 8… と倍々に広げて、ターゲット ${target} がありそうな範囲に当たりを付ける`,
    };
    if (n === 0) {
      yield notFoundStep(a, [0, -1], {}, target, '配列が空');
      return;
    }

    // まず先頭を調べる
    yield {
      array: a, range: [0, n - 1], comparing: [0], pointers: { low: 0, mid: 0, high: n - 1 }, info: { target },
      message: `【拡大フェーズ】まず先頭 a[0]=${a[0]} とターゲット ${target} を比較`,
    };
    if (a[0] === target) {
      yield foundStep(a, [0, n - 1], { low: 0, mid: 0, high: n - 1 }, target, 0, '【拡大フェーズ】');
      return;
    }
    if (a[0] > target) {
      yield notFoundStep(a, [0, -1], { low: 0, high: -1 }, target,
        `【拡大フェーズ】先頭 a[0]=${a[0]} が ${target} より大きいので、配列中に存在しない`);
      return;
    }

    let bound = 1;
    let low = 1;
    let high = n - 1;
    for (;;) {
      if (bound >= n) {
        high = n - 1;
        yield {
          array: a, range: [low, high], pointers: { low, high }, info: { target },
          message: `【拡大フェーズ】次の位置 ${bound} が配列の外（n=${n}）なので拡大を終了。` +
            `範囲 [${low}..${high}] で【二分探索フェーズ】に切り替える`,
        };
        break;
      }
      const pointers = { low, mid: bound, high: n - 1 };
      yield {
        array: a, range: [low, n - 1], comparing: [bound], pointers, info: { target },
        message: `【拡大フェーズ】bound = ${bound}。a[${bound}]=${a[bound]} とターゲット ${target} を比較`,
      };
      if (a[bound] === target) {
        yield foundStep(a, [low, n - 1], pointers, target, bound, '【拡大フェーズ】');
        return;
      }
      if (a[bound] > target) {
        high = bound - 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid: bound, high }, info: { target },
          message: `【拡大フェーズ】${a[bound]} > ${target} なので拡大を終了。ターゲットは a[${low - 1}] と a[${bound}] の間にある。` +
            `範囲 [${low}..${high}] で【二分探索フェーズ】に切り替える`,
        };
        break;
      }
      low = bound + 1;
      const nextBound = bound * 2;
      yield {
        array: a, range: [low, n - 1], pointers: { low, mid: bound, high: n - 1 }, info: { target },
        message: `【拡大フェーズ】${a[bound]} < ${target} なので a[0..${bound}] を除外し、bound を 2 倍の ${nextBound} に広げる`,
      };
      bound = nextBound;
    }

    // 二分探索フェーズ
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const v = a[mid];
      const pointers = { low, mid, high };
      yield {
        array: a, range: [low, high], comparing: [mid], pointers, info: { target },
        message: `【二分探索フェーズ】mid = ⌊(${low} + ${high}) / 2⌋ = ${mid}。a[${mid}]=${v} とターゲット ${target} を比較`,
      };
      if (v === target) {
        yield foundStep(a, [low, high], pointers, target, mid, '【二分探索フェーズ】');
        return;
      }
      if (v < target) {
        low = mid + 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid, high }, info: { target },
          message: `【二分探索フェーズ】${v} < ${target} なので low = ${low}。${rangeText(low, high)}`,
        };
      } else {
        high = mid - 1;
        yield {
          array: a, range: [low, high], pointers: { low, mid, high }, info: { target },
          message: `【二分探索フェーズ】${v} > ${target} なので high = ${high}。${rangeText(low, high)}`,
        };
      }
    }

    yield notFoundStep(a, [low, high], { low, high }, target,
      `【二分探索フェーズ】low (${low}) > high (${high}) となり探索範囲が空になった`);
  }

  // ---- 登録（新しい探索アルゴリズムはここに1行追加） ----
  register('binary', '二分探索', binarySearch, '整列済み配列の中央とターゲットを比較し、探索範囲を半分ずつ狭めていく。計算量 O(log n)。');
  register('linear', '線形探索', linearSearch, '先頭から順にターゲットと比較する。未整列のデータでも使える。計算量 O(n)。');
  register('jump', 'ジャンプ探索', jumpSearch, '√n 個ずつジャンプしてターゲットを含むブロックを特定し、ブロック内を線形探索する。計算量 O(√n)。');
  register('interpolation', '補間探索', interpolationSearch, '両端の値からターゲットの位置を比例計算で推定して調べる。一様分布なら平均 O(log log n)、最悪 O(n)。');
  register('exponential', '指数探索', exponentialSearch, '1, 2, 4, 8… と範囲を倍々に広げて当たりを付け、その範囲を二分探索する。計算量 O(log n)。');

  SortViz.searches = searches;
})(typeof window !== 'undefined' ? window : globalThis);
