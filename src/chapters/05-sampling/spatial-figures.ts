import { Drawing, palette as c } from '../../figures/drawing.ts';
import { bitmap, plot, rectangle, rgb } from '../../figures/helpers.ts';
import { slider, choice, toggle, number, vec2 } from '../../figures/spec.ts';
import type { FigureSpec, Params } from '../../figures/spec.ts';
import { texture } from '../08-textures/core.ts';
import { probePixel, linearToSrgb } from '../01-pixels/core.ts';
import {
  sceneValue,
  sampleCoverage,
  exactCoverage,
  sampleOffsets,
  halfplaneCoverage,
  averageColor,
} from './core.ts';
import type { SampleScene } from './core.ts';

const source = '/src/chapters/05-sampling/core.ts';
const jittered = (n: number) => sampleOffsets(n, 'jitter');
const counts = {
  dots: (p: Params) => (p.strategy === 'jitter' ? jittered : sampleOffsets),
  ...choice(
    'samples',
    '每像素样本数',
    [1, 4, 16, 64, 256].map((n) => [n, String(n)]),
  ),
};

export const coverage: FigureSpec = {
  id: 'sample-coverage',
  chapter: '05',
  source,
  animated: false,
  title: '样本越多，误差越小吗？',
  subtitle: '左右拖动右图的竖虚线。每当左图的斜边扫过一排采样点，命中率就跳一级。',
  defaults: { threshold: 0.75, samples: 4, inclusive: true },
  examples: [
    { label: '2 × 2', icon: 'two', params: {} },
    { label: '4 × 4', icon: 'four', params: { samples: 16 } },
    { label: '排除边界', icon: 'edge', params: { samples: 16, inclusive: false } },
  ],
  controls: [counts, slider('threshold', '截距 s', 0, 2, 0.001), toggle('inclusive', '计入边界点')],
  compute(p) {
    const d = new Drawing([-0.15, 2.48, -0.21, 1.3]);
    const s = number(p, 'threshold'),
      points = sampleOffsets(number(p, 'samples')),
      grid = Math.sqrt(points.length);
    const low = Math.max(0, s - 1),
      high = Math.min(s, 1);
    const a = [low, high],
      b = [high, low];
    const area = (z: number) => halfplaneCoverage([0.5, 0.5], [1, 1], z);
    d.text([0, 1.16], '像素内的采样点', c.ink, 14);
    d.polygon(s <= 1 ? [[0, 0], a, b] : [[0, 0], [0, 1], a, b, [1, 0]], c.blue, 0.18);
    for (let k = 0; k <= grid; k++) {
      const u = k / grid;
      d.line(
        [
          [u, 0],
          [u, 1],
        ],
        c.muted,
        1,
        0.5,
      );
      d.line(
        [
          [0, u],
          [1, u],
        ],
        c.muted,
        1,
        0.5,
      );
    }
    const totals = points.map(([x, y]) => x + y);
    const hits = (z: number) => totals.filter((t) => (p.inclusive ? t <= z : t < z)).length;
    const estimate = hits(s) / points.length;
    d.line([a, b], c.yellow, 2);
    points.forEach((pt, i) => {
      const hit = p.inclusive ? totals[i] <= s : totals[i] < s;
      const r = Math.min(0.038, 0.23 / grid);
      if (totals[i] === s) d.dot(pt, c.yellow, r * 1.5);
      d.dot(pt, hit ? c.blue : c.muted, r);
      if (!hit) d.dot(pt, '#ffffff', r * 0.78);
    });
    d.text([1.28, 1.16], '面积', c.blue, 14);
    d.text([1.72, 1.16], '命中率', c.yellow, 14);
    d.text([0, -0.095], '命中 ' + hits(s) + ' / ' + points.length, c.ink, 12);
    const x = (z: number) => 1.28 + 0.5 * z;
    for (const y of [0, 0.5, 1])
      d.line(
        [
          [x(0), y],
          [x(2), y],
        ],
        c.muted,
        1,
        0.5,
      );
    for (const z of [0, 1, 2]) d.text([x(z) - 0.015, -0.095], String(z), c.muted, 11);
    d.text([2.36, -0.095], 's', c.ink, 12);
    for (const y of [0, 0.5, 1]) d.text([1.09, y], String(y), c.muted, 10);
    plot(d, (u) => area(2 * (u - 1.28)), [x(0), x(2)], c.blue);
    const steps = [[x(0), 0]];
    let count = 0;
    for (const t of [...new Set(totals)].sort((a, b) => a - b)) {
      steps.push([x(t), count / points.length]);
      count += totals.filter((v) => v === t).length;
      steps.push([x(t), count / points.length]);
    }
    d.line([...steps, [x(2), 1]], c.yellow, 1.6);
    d.line(
      [
        [x(s), 0],
        [x(s), 1.04],
      ],
      c.ink,
      1,
      0.65,
      true,
    );
    d.handle([x(s), 1.04], 'threshold', '截距', {
      trackTo: [x(s), 0],
      axes: [0],
      step: 0.001,
      mapping: { offset: [x(0), 0], scale: [0.5, 1] },
      limits: [0, 2, 0, 2],
    });
    d.dot([x(s), area(s)], c.blue, 0.024);
    d.dot([x(s), estimate], c.yellow, 0.018);
    d.values = {
      命中: hits(s) + ' / ' + points.length,
      边界点: totals.filter((t) => t === s).length,
      命中率: estimate,
      覆盖面积: area(s).toFixed(5),
      绝对误差: Math.abs(estimate - area(s)).toFixed(5),
    };
    d.formula = p.inclusive ? 'x+y\\le s' : 'x+y<s';
    return d.result();
  },
};

export const main: FigureSpec = {
  id: 'main',
  chapter: '05',
  source,
  animated: false,
  pairedImages: true,
  title: '细线为何消失了？',
  subtitle: '拖动黄环选取像素。放大图中，金点命中白色区域，空心点落在黑色区域。',
  defaults: {
    samples: 1,
    angle: 0,
    phase: -0.5,
    scene: 'line',
    strategy: 'grid',
    width: 0.25,
    cell: 3,
    point: [19, 20],
  },
  examples: [
    { label: '经过中心', params: {} },
    { label: '右移 ¼ px', params: { phase: -0.25 } },
    { label: '斜线', params: { angle: 35, samples: 16 } },
    { label: '细棋盘', params: { scene: 'checker', samples: 4, angle: 15, cell: 0.45 } },
  ],
  controls: [
    choice('scene', '图案', [
      ['line', '细线'],
      ['edge', '斜边'],
      ['checker', '棋盘'],
    ]),
    counts,
    choice('strategy', '采样', [
      ['grid', '规则'],
      ['jitter', '分层抖动'],
    ]),
    slider('phase', '位置 / px', -3, 3, 0.01),
    slider('angle', '法线角 / °', -180, 180, 1),
    { ...slider('width', '线宽 / px', 0.05, 6, 0.05), visible: (p) => p.scene === 'line' },
    { ...slider('cell', '格宽 / px', 0.05, 6, 0.05), visible: (p) => p.scene === 'checker' },
  ],
  compute(p) {
    const d = new Drawing(),
      scene: SampleScene = {
        scene: p.scene as SampleScene['scene'],
        phase: number(p, 'phase'),
        angle: number(p, 'angle'),
        width: number(p, 'width'),
        cell: number(p, 'cell'),
      };
    const count = number(p, 'samples'),
      estimate = sampleCoverage(40, count, p.strategy as 'grid' | 'jitter', scene);
    const reference = p.scene === 'checker' ? null : exactCoverage(40, scene);
    const [row, col] = probePixel(...vec2(p, 'point'), 40, 40),
      i = row * 40 + col;
    const center = [col + 0.5, 39.5 - row];
    function picture(name: string, data: Float64Array) {
      d.panel(name, [-2, 42, -2, 46], () => {
        bitmap(
          d,
          texture(40, 40, (x, y) => averageColor(data[y * 40 + x], [1, 1, 1], [0, 0, 0])),
          [0, 0],
          [40, 40],
          true,
        );
        const [x, y] = center;
        d.line(
          [
            [0, y],
            [40, y],
          ],
          c.yellow,
          1,
          0.55,
          true,
        );
        d.line(
          [
            [x, 0],
            [x, 40],
          ],
          c.yellow,
          1,
          0.55,
          true,
        );
        d.handle(center, 'point', '像素', {
          limits: [0, 39, 0, 39],
          mapping: { offset: [0.5, 0.5], scale: [1, 1] },
          step: 1,
        });
      });
    }
    picture('取样图', estimate);
    if (reference) picture('面积参考', reference);
    d.panel('像素放大', [-0.05, 1.05, -0.05, 1.15], () => {
      // 图像行号向下，像素内的局部坐标向上。放大图和样本用同一场景函数。
      const valueAt = (u: number, v: number) => sceneValue([col - 20 + u, 19 - row + v], scene);
      const n = 128;
      const detail = texture(n, n, (x, y) => {
        const v = valueAt((x + 0.5) / n, 1 - (y + 0.5) / n);
        return [v, v, v];
      });
      bitmap(d, detail, [0, 0], [1, 1]);
      const points = sampleOffsets(count, p.strategy as 'grid' | 'jitter');
      const r = Math.min(0.045, 0.23 / Math.sqrt(count));
      for (const pt of points) {
        const hit = valueAt(...pt);
        d.dot(pt, hit ? '#372e1f' : '#ace6f4', r);
        d.dot(pt, hit ? c.yellow : '#080e14', 0.65 * r);
      }
    });
    d.values = {
      '[行, 列]': [row, col],
      命中: estimate[i] * count + ' / ' + count,
      命中率: estimate[i],
    };
    if (reference) {
      d.values.覆盖面积 = reference[i];
      d.values['全图 MAE'] = (
        estimate.reduce((s, x, i) => s + Math.abs(x - reference[i]), 0) / estimate.length
      ).toFixed(5);
    }
    return d.result();
  },
};

export const linearMix: FigureSpec = {
  id: 'linear-average',
  chapter: '05',
  source,
  animated: false,
  title: '白线为什么忽明忽暗？',
  subtitle: '拖动白线，比较两种平均方法下左右两格的亮度之和。',
  defaults: { white: 0.5 },
  controls: [slider('white', '右移 / px', 0, 1, 0.01)],
  examples: [
    { label: '在左格', params: { white: 0 } },
    { label: '各占一半', params: {} },
    { label: '在右格', params: { white: 1 } },
  ],
  compute(p) {
    const d = new Drawing([-0.1, 3.04, -0.2, 2.27]);
    const shift = number(p, 'white');
    rectangle(d, [0, 1.29], [2, 0.87], 'black');
    rectangle(d, [shift, 1.29], [1, 0.87], 'white');
    d.line(
      [
        [1, 1.29],
        [1, 2.16],
      ],
      c.muted,
      1.4,
      1,
      true,
    );
    d.handle([shift + 0.5, 1.725], 'white', '位移', {
      axes: [0],
      limits: [0, 1, 0, 2],
      step: 0.01,
      mapping: { offset: [0.5, 0], scale: [1, 1] },
    });
    d.text([2.12, 1.74], '白线位置', c.ink, 12);
    let encodedTotal = 0;
    for (const [y, label, encoded] of [
      [0.69, '线性平均', false],
      [0.02, '编码平均', true],
    ] as const) {
      const colors = [1 - shift, shift].map((w) => averageColor(w, [1, 1, 1], [0, 0, 0], encoded));
      colors.forEach((color, i) => rectangle(d, [i, y], [1, 0.48], rgb(color)));
      d.line(
        [
          [1, y],
          [1, y + 0.48],
        ],
        c.muted,
        1,
        0.6,
      );
      d.text([2.12, y + 0.35], label, c.ink, 12);
      const total = colors[0][0] + colors[1][0];
      if (encoded) encodedTotal = total;
      d.text([2.12, y + 0.14], 'Σ ' + total.toFixed(3), encoded ? c.yellow : c.blue, 12);
    }
    d.values = {
      '覆盖 左 / 右': [1 - shift, shift],
      '右格编码 · 线性平均': linearToSrgb(shift),
      '右格亮度 · 编码平均': averageColor(shift, [1, 1, 1], [0, 0, 0], true)[0],
      亮度损失: ((1 - encodedTotal) * 100).toFixed(1) + '%',
    };
    return d.result();
  },
};
