# アルゴリズム可視化（ソート・探索・グラフ）

ソートアルゴリズムの進行（比較・交換・確定）と探索アルゴリズムの進行（探索範囲・比較・発見）を棒グラフのアニメーションで、
グラフアルゴリズムの進行（暫定距離・緩和・確定・最短経路）を SVG のアニメーションで表示する静的Webページです。
外部ライブラリ・CDN・ビルド工程は不要で、HTML/CSS/JavaScript だけで動作します。

画面上部のタブで「ソート」「探索」「グラフ」のカテゴリを切り替えます。

### ソート

| ID | アルゴリズム | 計算量 | 可視化の特徴 |
| --- | --- | --- | --- |
| `bubble` | バブルソート | O(n²) | 隣接要素を比較・交換。1パスごとに末尾が確定 |
| `selection` | 選択ソート | O(n²) | 未整列部分の最小値を探して先頭と交換。1パスごとに先頭が確定 |
| `insertion` | 挿入ソート | O(n²) | 次の要素を隣接交換で左へ挿入。全要素は最後に確定 |
| `merge` | マージソート | O(n log n) | 交換ではなく上書きで併合。赤＝書き込み位置。最後の全体併合で確定 |
| `quick` | クイックソート | 平均 O(n log n) | 区間中央をピボットに分割（ピボットは説明文に表示）。分割ごとにピボット位置が確定 |
| `heap` | ヒープソート | O(n log n) | 最大ヒープを構築し、根を末尾と交換するたびに末尾が確定 |

### 探索

| ID | アルゴリズム | 計算量 | 可視化の特徴 |
| --- | --- | --- | --- |
| `binary` | 二分探索 | O(log n) | 探索範囲 low〜high を青、範囲外を薄く表示。mid とターゲットの比較ごとに範囲が半分になる |
| `linear` | 線形探索 | O(n) | 先頭から1つずつ比較。調べ終えた先頭側が薄くなり、未調査の部分だけが青く残る。整列済みであることは利用しない |
| `jump` | ジャンプ探索 | O(√n) | ブロック幅 ⌊√n⌋ で各ブロック末尾へジャンプ（着地点＝mid、青＝そのブロック）。ターゲット以上の値に着地したらブロック内を線形探索 |
| `interpolation` | 補間探索 | 平均 O(log log n)／最悪 O(n) | 両端の値から推定位置 pos（＝mid）を比例計算。ターゲットが値の範囲の何%の位置かと計算式を説明文に表示 |
| `exponential` | 指数探索 | O(log n) | 【拡大フェーズ】で bound＝1, 2, 4, 8… を調べて当たりを付け、【二分探索フェーズ】でその範囲を二分探索。説明文の見出しでフェーズの切り替わりが分かる |

### グラフ

| ID | アルゴリズム | 計算量 | 可視化の特徴 |
| --- | --- | --- | --- |
| `dijkstra` | ダイクストラ法 | O(V²)（素朴版） | 未確定で暫定距離が最小のノードを確定し、そこから出る辺を緩和。ノードの上の暫定距離（未到達は ∞）と画面右の距離表がステップごとに更新される。終点を選ぶと最後に最短経路をハイライト |

グラフは重み付き無向グラフ（重みは正の整数）です。選べるグラフは次のとおりです。

| グラフ | 内容 |
| --- | --- |
| 小規模（6ノード・迂回路あり） | A→B は直通（4）より A→C→B（3）が近い、など直通より迂回が近い経路がある |
| 中規模（9ノード・同距離の別経路あり） | C, F, H, I にそれぞれ距離の等しい別経路がある。同じ距離では直前ノードを変えない（説明文に「同じ距離の別経路」と表示） |
| 非連結（到達できないノードあり・9ノード） | A〜F と G〜I が分かれている。A から始めると G〜I は到達不能（∞）のまま終了する |
| ランダム生成 | ノード数 4〜15 を指定。格子状に配置したノードを最小全域木でつないで連結性を保証し、交差しない短い辺を追加する。重みは 1〜9 |

## 使い方

`index.html` をブラウザで直接開いてください（`file://` のままで動作します。ローカルサーバーは不要）。

| 操作 | 説明 |
| --- | --- |
| カテゴリ（タブ） | 「ソート」「探索」「グラフ」を切り替え。切り替えると新しいデータを生成 |
| アルゴリズム | 実行するアルゴリズムを選択（選択中カテゴリのレジストリから自動生成） |
| 要素数 n（ソート・探索） | スライダーまたは数値入力で 5〜100 を指定。変更すると新しいデータを生成 |
| 初期配置（ソート） | ランダム／昇順／降順／ほぼ整列済み |
| 探す値（探索） | ターゲットを数値で入力。「存在する値／存在しない値をランダムに選ぶ」ボタンでも指定できる |
| グラフ（グラフ） | プリセット3種またはランダム生成。ランダム生成ではノード数（4〜15）を指定できる |
| 始点・終点（グラフ） | ドロップダウンで選ぶ。ノードをクリックすると始点、Shift+クリックで終点（もう一度 Shift+クリックで解除）。終点は「なし」も選べる |
| 速度 | 右ほど高速。高速域では1回の描画で複数ステップ進める |
| シャッフル／新しいデータ／ランダム生成 | 現在の n（と初期配置）で新しいデータを生成。探索ではターゲットはそのまま。グラフでは「ランダム生成」に切り替えて新しいグラフを作る |
| 開始／一時停止 | 再生と一時停止を切り替え。完了後に押すと最初から再生 |
| ステップ実行 | 1ステップだけ進める（再生中なら一時停止して進める） |
| リセット | 同じ初期データで最初の状態に戻す |

**ソート**の棒の色: 灰＝未確定、橙＝比較中、赤＝交換中（マージソートでは書き込み位置）、緑＝確定。
比較回数・交換回数はステップの進行に合わせてリアルタイムに更新されます（マージソートの「交換回数」は書き込み回数）。

**探索**のデータは、昇順に整列済みの正の整数列です（隣り合う値の差を 1〜3 にして、配列中に存在しない値の隙間を作っています）。
棒の色: 青＝探索範囲（low〜high）、薄い灰＝範囲外、橙＝mid（ターゲットと比較中）、緑＝見つかった要素。
棒の下に low / mid / high の位置を表示します（n が 30 を超えると L / M / H の頭文字）。
画面上部に low・mid・high のインデックスと値、比較回数（mid とターゲットの比較1回 = 1回）、結果が表示されます。
二分探索以外のアルゴリズムでも、`mid` は「いまターゲットと比較している位置」（線形探索の現在位置、ジャンプ探索の着地点、補間探索の推定位置、指数探索の bound）、
`low`〜`high` は「まだ候補として残っている範囲」を表します。
見つかった場合は「見つかりました」、範囲が空になった場合は「見つかりませんでした」で終了します。

**グラフ**のノードの色: 白＝未到達（距離 ∞）、薄い青＝暫定距離あり、橙＝処理中、緑＝確定、灰の破線＝到達不能。
太枠が始点、破線枠が終点です。距離が更新されたノードは赤枠になり、距離の表示（ノードの上と距離表）が赤くなります。
辺の色: 橙の太線＝緩和を試している辺（距離を更新したときは赤）、青の破線＝暫定の最短経路木（各ノードの「直前」への辺）、
青の実線＝確定済みノードへの最短経路木、紫の太線＝終了時の終点への最短経路（それ以外は薄く表示）。
画面上部に緩和回数（辺の緩和を1回試すごとに1回）、更新回数（距離が小さくなった回数）、確定ノード数、結果が表示されます。
画面右の距離表には、ノードごとの距離・直前ノード・状態（未到達／暫定／処理中／確定／到達不能）が表示されます。
終了時の説明文に、全ノードの距離が確定したこと、到達できないノード（あれば）、終点への最短経路（例: `A → C → B → D → E → F、距離 13（2 + 1 + 5 + 2 + 3）`）が表示されます。

## ファイル構成

```
index.html          画面構成
css/style.css       スタイル（棒の色分けもここ）
js/engine.js        可視化エンジン（棒グラフ描画・再生・一時停止・ステップ実行・速度制御・カウント）。ソート・探索で共通
js/graph-engine.js  グラフ用エンジン（SVG 描画と距離表）。engine.js の Visualizer を継承し、再生制御はそのまま使う
js/registry.js      レジストリの共通実装（createRegistry）
js/data.js          入力データの生成（ソート用・探索用、ターゲットのランダム選択）
js/graph-data.js    グラフの入力データ（プリセット・連結なランダムグラフの生成）
js/algorithms.js    ソートのレジストリ（SortViz.algorithms）と各ソートの実装
js/searches.js      探索のレジストリ（SortViz.searches）と各探索の実装
js/graph-algorithms.js グラフのレジストリ（SortViz.graphAlgorithms）とダイクストラ法の実装
js/main.js          UI配線（カテゴリ切り替え、操作パネル ↔ エンジン／レジストリ）
```

`file://` で動かすため ES Modules は使わず、各ファイルはグローバル名前空間 `window.SortViz` に公開しています。
読み込み順は `engine.js` → `graph-engine.js` → `registry.js` → `data.js` → `graph-data.js` → `algorithms.js` → `searches.js` → `graph-algorithms.js` → `main.js` です。

## 設計

- **アルゴリズム = ステップを yield するジェネレータ関数**。描画やタイマーのことは一切知りません。
- **エンジン（`SortViz.Visualizer`）はアルゴリズム非依存**。ジェネレータから受け取ったステップを描画し、再生・一時停止・ステップ実行・速度を制御します。
- **カウントはエンジンが行う**。`comparing` が空でないステップを比較1回、`swapping` が空でないステップを交換1回として数えるので、アルゴリズム側でカウンタを持つ必要はありません。
- **UI はレジストリから自動生成**。ドロップダウンは選択中カテゴリのレジストリ（`SortViz.algorithms.list()` / `SortViz.searches.list()`）から作られます。
- **レジストリはカテゴリごとに分ける**。ソートのジェネレータは `(array)`、探索のジェネレータは `(array, target)` と引数が違うため、
  `createRegistry()` で作った独立したレジストリに登録します。カテゴリごとの違い（レジストリ・データ生成・エンジンへのオプション）は
  `main.js` の `CATEGORIES` に集約されています。
- **エンジンは共通**。探索でも同じ `Visualizer` を使い、`load(generator, data, { args: [target], finishAll: false, pointers: true })` のように
  オプションでジェネレータへの追加引数と終了時の表示だけを切り替えます。
- **グラフは描画だけ別エンジン**。棒グラフでは表せないので `SortViz.GraphVisualizer`（`graph-engine.js`）が SVG で描画しますが、
  `Visualizer` を継承しているので再生・一時停止・ステップ実行・速度・状態管理のコードは共通で、操作ボタンの動きもソート・探索と同じです。
  差し替えているのはステップの正規化・カウント・描画（`reset` / `_advance` / `_finish` / `_render`）だけです。
  エンジンはカテゴリごとの `viz`（`main.js` の `CATEGORIES`）で切り替え、タブを切り替えると前のエンジンは一時停止します。
- 画面上の `data-category` 属性は空白区切りで複数指定できます（例: 要素数 n の欄は `data-category="sort search"`）。

### ステップの共通形式

```js
{
  array:     number[],             // その時点の配列の状態
  comparing: number[],             // 比較中のインデックス（例: [i, j]）
  swapping:  number[],             // 交換中のインデックス（例: [i, j]）
  sorted:    Set<number>|number[], // 確定済みインデックスの集合
  message:   string,               // 説明文
}
```

`array` 以外は省略可能です（省略時は空扱い）。エンジンは受け取ったステップをコピーしてから使うので、
ジェネレータ内で同じ配列や Set を使い回して yield して構いません。
ジェネレータが終了すると、エンジンは自動的に全要素を「確定」表示にします（ソートの既定動作。探索では `finishAll: false` で無効にし、最後のステップの表示を残します）。

探索では、次の任意フィールドも使います（ソートでは使いません）。

```js
{
  range:    [lo, hi],              // 探索範囲。範囲内を青、範囲外を薄く表示（lo > hi なら範囲は空）
  pointers: { low, mid, high },    // 棒の下に名前を表示するインデックス（配列外のインデックスは無視）
  info:     { target, result, index }, // 表示用の付加情報。最後のステップで result: 'found' | 'not-found'
}
```

探索での色の使い方: `comparing` = ターゲットと比較中の要素（1回の比較につき1ステップだけ付ける。エンジンが比較回数として数える）、
`sorted` = 見つかった要素。

## アルゴリズムの追加手順

`js/algorithms.js` の中で、次の2つを行うだけです。
（以下の例は登録済みの選択ソートを簡略化したものです。ID は一意である必要があるため、実際に追加する際は別の ID を使ってください。）

**1. ジェネレータ関数を書く**（実装セクションに追加）

```js
function* selectionSort(input) {
  const a = input.slice();          // 入力はコピーして使う
  const sorted = new Set();
  for (let i = 0; i < a.length - 1; i++) {
    let min = i;
    for (let j = i + 1; j < a.length; j++) {
      yield { array: a, comparing: [min, j], sorted, message: `a[${min}] と a[${j}] を比較` };
      if (a[j] < a[min]) min = j;
    }
    if (min !== i) {
      [a[i], a[min]] = [a[min], a[i]];
      yield { array: a, swapping: [i, min], sorted, message: `a[${i}] と a[${min}] を交換` };
    }
    sorted.add(i);
  }
  yield { array: a, sorted: a.map((_, k) => k), message: 'ソート完了' };
}
```

**2. レジストリに1行登録する**（ファイル末尾の登録セクション）

```js
register('selection', '選択ソート', selectionSort, '未整列部分の最小値を先頭と交換していく。O(n²)。');
```

引数は `register(id, 表示名, ジェネレータ関数, 説明文)` です。
これでドロップダウンに自動で追加され、エンジン・UI 側の変更は不要です。

## 探索アルゴリズムの追加手順

`js/searches.js` の中で、ソートと同じく次の2つを行うだけです。ジェネレータは `(array, target)` を受け取ります。
入力は昇順に整列済みの正の整数列です。
（以下は線形探索を簡略化した例です。`linear` は登録済みなので、実際に追加する際は別の ID を使ってください。）

**1. ジェネレータ関数を書く**（実装セクションに追加）

```js
function* linearSearch(input, target) {
  const a = input.slice();
  for (let i = 0; i < a.length; i++) {
    // 比較1回につき comparing を付けたステップを1つ yield する（比較回数として数えられる）
    yield { array: a, range: [i, a.length - 1], comparing: [i], pointers: { i }, info: { target },
            message: `a[${i}]=${a[i]} とターゲット ${target} を比較` };
    if (a[i] === target) {
      yield { array: a, range: [i, a.length - 1], sorted: [i], pointers: { i },
              info: { target, result: 'found', index: i }, message: `見つかりました（インデックス ${i}）` };
      return;
    }
  }
  yield { array: a, range: [a.length, a.length - 1], info: { target, result: 'not-found' },
          message: '見つかりませんでした' };
}
```

**2. レジストリに1行登録する**（ファイル末尾の登録セクション）

```js
register('linear-simple', '線形探索（簡略版）', linearSearch, '先頭から順にターゲットと比較する。計算量 O(n)。');
```

これで「探索」タブのドロップダウンに自動で追加されます。最後のステップに `info.result`（`'found'` / `'not-found'`）を付けると、
画面の「結果」欄に反映されます。low / mid / high 欄は `pointers` の同名キーを表示します（ない場合は「—」）。

## グラフアルゴリズムの追加手順

`js/graph-algorithms.js` の中で、ソート・探索と同じく次の2つを行うだけです（BFS / DFS、ベルマンフォード法などを想定）。
ジェネレータは `(graph, { source, target })` を受け取ります（`target` は終点なしなら `null`）。

`graph` の形式（`graph-data.js` 冒頭のコメント参照）:

```js
{
  name:  string,
  nodes: [{ label: 'A', x, y }],   // 座標は viewBox 800×500 上の位置
  edges: [{ u, v, w }],            // 無向辺。u, v はノードのインデックス、w は正の整数の重み
}
```

グラフのステップ形式（省略したフィールドは空扱い。`dist` / `prev` / `settled` などは使い回して yield してよい）:

```js
{
  dist:        number[],            // 各ノードの暫定距離（未到達は Infinity → ∞ と表示）。BFS なら辺の本数など
  prev:        (number|null)[],     // 直前ノード（距離表の「直前」列）
  prevEdge:    (number|null)[],     // 直前ノードからの辺のインデックス（最短経路木として描画）
  settled:     Set<number>|number[],// 確定済み（訪問済み）ノード → 緑
  current:     number|null,         // 処理中のノード → 橙
  relaxing:    number|null,         // いま調べている辺 → 橙の太線（エンジンが「緩和回数」として数える）
  updated:     number|null,         // このステップで距離が更新されたノード → 赤（「更新回数」として数える。relaxing と同時に付けると辺も赤）
  path:        { nodes, edges }|null, // ハイライトする経路（付けると他のノード・辺は薄く表示）
  unreachable: number[],            // 到達不能と分かったノード
  message:     string,
  info:        { result: 'done', target, distance, path, unreachable }, // 最後のステップで result: 'done'
}
```

**1. ジェネレータ関数を書く**（実装セクションに追加。以下は辺の本数を距離とする BFS の簡略例）

```js
function* bfs(graph, { source = 0, target = null } = {}) {
  const n = graph.nodes.length;
  const L = (i) => graph.nodes[i].label;
  const adj = adjacency(graph);                 // 同ファイルのヘルパー: adj[u] = [{ to, edge, w }]
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(null);
  const prevEdge = new Array(n).fill(null);
  const settled = new Set();
  const queue = [source];
  dist[source] = 0;
  yield { dist, prev, prevEdge, settled, message: `${L(source)} をキューに入れる` };
  while (queue.length) {
    const u = queue.shift();
    settled.add(u);
    yield { dist, prev, prevEdge, settled, current: u, message: `${L(u)} を取り出す` };
    for (const { to: v, edge } of adj[u]) {
      if (dist[v] !== Infinity) {
        yield { dist, prev, prevEdge, settled, current: u, relaxing: edge, message: `${L(v)} は発見済み` };
        continue;
      }
      dist[v] = dist[u] + 1; prev[v] = u; prevEdge[v] = edge;
      queue.push(v);
      yield { dist, prev, prevEdge, settled, current: u, relaxing: edge, updated: v,
              message: `${L(v)} を発見（${dist[v]} 本目）` };
    }
  }
  const path = target === null ? null : buildPath(graph, prevEdge, source, target); // 同ファイルのヘルパー
  yield { dist, prev, prevEdge, settled, path, message: '探索完了',
          info: { result: 'done', target, distance: target === null ? null : dist[target],
                  path: path && path.nodes, unreachable: [] } };
}
```

**2. レジストリに1行登録する**（ファイル末尾の登録セクション）

```js
register('bfs', '幅優先探索（BFS）', bfs, '始点から近い順（辺の本数）にノードを訪問する。計算量 O(V+E)。');
```

これで「グラフ」タブのドロップダウンに自動で追加され、グラフの選択・始点／終点・再生制御・距離表はそのまま使えます。
負の重みを扱うアルゴリズム（ベルマンフォード法など）を追加する場合は、`graph-data.js` に負の重みを含むプリセットを追加してください
（ランダム生成の重みは 1〜9 です）。

## 開発

構文チェック:

```sh
for f in js/*.js; do node --check "$f"; done
```
