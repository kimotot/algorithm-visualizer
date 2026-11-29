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

  /**
   * 選択ソート
   * 未整列部分から最小値を探し、未整列部分の先頭と交換する。1パスごとに先頭の要素が確定する。
   */
  function* selectionSort(input) {
    const a = input.slice();
    const n = a.length;
    const sorted = new Set();

    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) {
        yield {
          array: a, comparing: [min, j], sorted,
          message: `現在の最小値 a[${min}]=${a[min]} と a[${j}]=${a[j]} を比較`,
        };
        if (a[j] < a[min]) min = j;
      }
      if (min !== i) {
        [a[i], a[min]] = [a[min], a[i]];
        yield {
          array: a, swapping: [i, min], sorted,
          message: `最小値 ${a[i]} を位置 ${i} へ移すため a[${i}] と a[${min}] を交換`,
        };
      }
      sorted.add(i);
      yield { array: a, sorted, message: `位置 ${i} の値 ${a[i]} が確定` };
    }
    if (n > 0) sorted.add(n - 1);
    yield { array: a, sorted, message: 'ソート完了' };
  }

  /**
   * 挿入ソート
   * 先頭側の整列済み部分に、次の要素を隣接交換で正しい位置まで挿入していく。
   * 後からより小さい値が来る可能性があるため、全要素の位置は最後に確定する。
   */
  function* insertionSort(input) {
    const a = input.slice();
    const n = a.length;
    const sorted = new Set();

    for (let i = 1; i < n; i++) {
      for (let j = i; j > 0; j--) {
        yield {
          array: a, comparing: [j - 1, j], sorted,
          message: `挿入中の値 a[${j}]=${a[j]} と左隣 a[${j - 1}]=${a[j - 1]} を比較`,
        };
        if (a[j - 1] <= a[j]) {
          yield { array: a, sorted, message: `${a[j]} の挿入位置は ${j}。先頭 ${i + 1} 個が整列済み` };
          break;
        }
        [a[j - 1], a[j]] = [a[j], a[j - 1]];
        yield {
          array: a, swapping: [j - 1, j], sorted,
          message: `${a[j]} > ${a[j - 1]} なので交換し、${a[j - 1]} を左へ移動`,
        };
        if (j === 1) {
          yield { array: a, sorted, message: `${a[0]} を先頭に挿入。先頭 ${i + 1} 個が整列済み` };
        }
      }
    }
    for (let k = 0; k < n; k++) sorted.add(k);
    yield { array: a, sorted, message: '全要素の挿入が終わり、整列完了' };
  }

  /**
   * マージソート（トップダウン）
   * 区間を半分に分けて再帰的に整列し、2つの整列済み区間を併合する。
   * 併合では左半分を一時領域へ退避し、比較して小さい方を位置 k に上書きしていく。
   * 書き込み位置は swapping で示す（交換ではなく上書き）。最後の全体の併合で書き込んだ位置から確定する。
   */
  function* mergeSort(input) {
    const a = input.slice();
    const n = a.length;
    const sorted = new Set();

    function* merge(lo, mid, hi) {
      const isFinal = lo === 0 && hi === n - 1;
      const left = a.slice(lo, mid + 1); // 左半分を一時領域へ退避
      let i = 0;
      let j = mid + 1;
      let k = lo;
      yield {
        array: a, sorted,
        message: `区間 [${lo}..${mid}] と [${mid + 1}..${hi}] を併合（左半分 ${left.length} 個を一時領域へ退避）`,
      };
      while (i < left.length && j <= hi) {
        yield {
          array: a, comparing: [j], sorted,
          message: `一時領域の左側の先頭 ${left[i]} と 右側の先頭 a[${j}]=${a[j]} を比較`,
        };
        let from;
        if (left[i] <= a[j]) {
          a[k] = left[i++];
          from = '左側';
        } else {
          a[k] = a[j++];
          from = '右側';
        }
        if (isFinal) sorted.add(k);
        yield {
          array: a, swapping: [k], sorted,
          message: `小さい方（${from}）の ${a[k]} を位置 ${k} に書き込み`,
        };
        k++;
      }
      while (i < left.length) {
        a[k] = left[i++];
        if (isFinal) sorted.add(k);
        yield {
          array: a, swapping: [k], sorted,
          message: `左側の残り ${a[k]} を位置 ${k} に書き込み`,
        };
        k++;
      }
      if (j <= hi) {
        if (isFinal) for (let t = j; t <= hi; t++) sorted.add(t);
        yield {
          array: a, sorted,
          message: `右側の残り（位置 ${j}〜${hi}）は既に正しい位置にあるため書き込み不要`,
        };
      }
    }

    function* sort(lo, hi) {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      yield* sort(lo, mid);
      yield* sort(mid + 1, hi);
      yield* merge(lo, mid, hi);
    }

    yield* sort(0, n - 1);
    for (let k = 0; k < n; k++) sorted.add(k);
    yield { array: a, sorted, message: 'ソート完了' };
  }

  /**
   * クイックソート（Lomuto 分割、ピボットは区間の中央の要素）
   * 中央の要素をピボットとして区間末尾へ移し、ピボット未満を左へ集める。
   * 最後にピボットを境界へ移すと、その位置が確定する。
   */
  function* quickSort(input) {
    const a = input.slice();
    const n = a.length;
    const sorted = new Set();

    function* sort(lo, hi) {
      if (lo > hi) return;
      if (lo === hi) {
        sorted.add(lo);
        yield { array: a, sorted, message: `区間 [${lo}] は要素1つなので位置 ${lo} の値 ${a[lo]} が確定` };
        return;
      }
      const m = Math.floor((lo + hi) / 2);
      const pivot = a[m];
      yield {
        array: a, sorted,
        message: `区間 [${lo}..${hi}] の分割: 中央 a[${m}]=${pivot} をピボットに選択`,
      };
      if (m !== hi) {
        [a[m], a[hi]] = [a[hi], a[m]];
        yield {
          array: a, swapping: [m, hi], sorted,
          message: `ピボット ${pivot} を区間末尾の位置 ${hi} へ移動`,
        };
      }
      let i = lo; // a[lo..i-1] がピボット未満
      for (let j = lo; j < hi; j++) {
        yield {
          array: a, comparing: [j, hi], sorted,
          message: `a[${j}]=${a[j]} とピボット ${pivot} を比較`,
        };
        if (a[j] < pivot) {
          if (i !== j) {
            [a[i], a[j]] = [a[j], a[i]];
            yield {
              array: a, swapping: [i, j], sorted,
              message: `${a[i]} < ピボット ${pivot} なので左側（位置 ${i}）へ交換`,
            };
          }
          i++;
        }
      }
      if (i !== hi) {
        [a[i], a[hi]] = [a[hi], a[i]];
        yield {
          array: a, swapping: [i, hi], sorted,
          message: `ピボット ${pivot} を境界の位置 ${i} へ交換`,
        };
      }
      sorted.add(i);
      yield { array: a, sorted, message: `ピボット ${pivot} が位置 ${i} で確定（左は未満、右は以上）` };
      yield* sort(lo, i - 1);
      yield* sort(i + 1, hi);
    }

    yield* sort(0, n - 1);
    yield { array: a, sorted, message: 'ソート完了' };
  }

  /**
   * ヒープソート
   * 配列を最大ヒープに組み立て、根（最大値）を末尾と交換してヒープを縮める操作を繰り返す。
   * 交換のたびに末尾の要素が確定する。
   */
  function* heapSort(input) {
    const a = input.slice();
    const n = a.length;
    const sorted = new Set();

    // 位置 i から下へ、ヒープ条件を満たすまで沈める（size はヒープの要素数）
    function* siftDown(i, size) {
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        if (l >= size) return;
        let largest = i;
        yield {
          array: a, comparing: [largest, l], sorted,
          message: `親 a[${largest}]=${a[largest]} と左の子 a[${l}]=${a[l]} を比較`,
        };
        if (a[l] > a[largest]) largest = l;
        if (r < size) {
          yield {
            array: a, comparing: [largest, r], sorted,
            message: `大きい方 a[${largest}]=${a[largest]} と右の子 a[${r}]=${a[r]} を比較`,
          };
          if (a[r] > a[largest]) largest = r;
        }
        if (largest === i) return;
        [a[i], a[largest]] = [a[largest], a[i]];
        yield {
          array: a, swapping: [i, largest], sorted,
          message: `子の ${a[i]} の方が大きいので親 a[${i}] と子 a[${largest}] を交換`,
        };
        i = largest;
      }
    }

    if (n > 1) yield { array: a, sorted, message: '最大ヒープを構築する' };
    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
      yield* siftDown(i, n);
    }
    if (n > 1) yield { array: a, sorted, message: `最大ヒープの構築完了。根 a[0]=${a[0]} が最大値` };

    for (let end = n - 1; end > 0; end--) {
      [a[0], a[end]] = [a[end], a[0]];
      sorted.add(end);
      yield {
        array: a, swapping: [0, end], sorted,
        message: `最大値 ${a[end]} を根から位置 ${end} へ交換し、位置 ${end} が確定`,
      };
      yield* siftDown(0, end);
    }
    if (n > 0) sorted.add(0);
    yield { array: a, sorted, message: 'ソート完了' };
  }

  // ---- 登録（新しいアルゴリズムはここに1行追加） ----
  register('bubble', 'バブルソート', bubbleSort, '隣接要素を比較・交換し、大きい値を末尾へ送る。計算量 O(n²)。');
  register('selection', '選択ソート', selectionSort, '未整列部分の最小値を探し、未整列部分の先頭と交換していく。計算量 O(n²)。');
  register('insertion', '挿入ソート', insertionSort, '整列済み部分に次の要素を正しい位置まで挿入していく。ほぼ整列済みのデータに強い。計算量 O(n²)。');
  register('merge', 'マージソート', mergeSort, '半分に分けて整列し、整列済みの2区間を併合する。併合は上書き（赤＝書き込み位置）で進む。計算量 O(n log n)。');
  register('quick', 'クイックソート', quickSort, 'ピボットを基準に小さい値と大きい値へ分割し、再帰的に整列する。平均計算量 O(n log n)。');
  register('heap', 'ヒープソート', heapSort, '最大ヒープを作り、根の最大値を末尾へ移してヒープを縮めていく。計算量 O(n log n)。');

  SortViz.algorithms = algorithms;
})(typeof window !== 'undefined' ? window : globalThis);
