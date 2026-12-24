import { Drawing, palette as c } from '../../figures/drawing.ts';
import { bitmap, rectangle, rgb } from '../../figures/helpers.ts';
import { number, vec2, slider, choice } from '../../figures/spec.ts';
import type { FigureSpec, Params } from '../../figures/spec.ts';
import { probePixel } from '../01-pixels/core.ts';
import { renderScene } from './multisample.ts';

const source = '/src/chapters/05-sampling/multisample.ts';
const defaults = { offset: 0.15, frequency: 0, grid: 2 };
const controls = [
  slider('offset', '水平偏移 / px', -1, 1, 0.01),
  slider('frequency', '着色频率', 0, 4, 0.01),
  choice('grid', '每轴样本', [
    [2, '2'],
    [4, '4'],
    [8, '8'],
  ]),
];
const size = 32;
// 探针只读取已生成的缓冲，移动时复用相同参数的上一帧。
let previous:
  | { offset: number; grid: number; frequency: number; frame: ReturnType<typeof renderScene> }
  | undefined;
function triangles(p: Params) {
  const x = number(p, 'offset'),
    grid = number(p, 'grid'),
    frequency = number(p, 'frequency');
  if (
    previous &&
    x === previous.offset &&
    grid === previous.grid &&
    frequency === previous.frequency
  )
    return previous.frame;
  const frame = renderScene(
    [
      [
        [2 + x, 3],
        [30 + x, 7],
        [9 + x, 30],
      ],
      [
        [4 + x, 21],
        [30 + x, 11],
        [27 + x, 21],
      ],
    ],
    [
      [0.6, 0.6, 0.6],
      [0.2, 0.2, 0.2],
    ],
    [
      [0.12, 0.52, 0.57],
      [0.95, 0.4, 0.12],
    ],
    size,
    size,
    grid,
    frequency,
  );
  previous = { offset: x, grid, frequency, frame };
  return frame;
}

export const compare: FigureSpec = {
  id: 'multisample-compare',
  chapter: '05',
  source,
  animated: false,
  title: '轮廓和条纹需要相同的采样吗？',
  subtitle: '两个三角形沿水平方向移动，条纹固定在屏幕上。',
  controls,
  defaults,
  examples: [
    { label: '纯色', params: {} },
    { label: '细条纹', params: { frequency: 0.85 } },
    { label: '每像素一周期', params: { frequency: 1 } },
  ],
  compute(p) {
    const d = new Drawing(),
      frame = triangles(p);
    for (const [key, title] of [
      ['center', '中心样本'],
      ['ssaa', 'SSAA'],
      ['msaa', 'MSAA'],
    ] as const) {
      d.panel(title, [-2, 34, -2, 38], () => {
        bitmap(
          d,
          { width: size, height: size, data: frame[key].image },
          [0, 0],
          [size, size],
          true,
        );
      });
      d.values[title + ' 着色次数'] = frame[key].shadingCount;
    }
    return d.result();
  },
};

export const microscope: FigureSpec = {
  id: 'multisample-pixel',
  chapter: '05',
  source,
  animated: false,
  title: '一个像素里有几个表面？',
  subtitle: '拖动黄环选取像素。2 × 2 时格内标出深度。',
  controls,
  defaults: { ...defaults, point: [12, 17] },
  examples: [
    { label: '交界', params: {} },
    { label: '内部', params: { point: [10, 10], frequency: 1 } },
    { label: '背景', params: { point: [2, 27] } },
  ],
  compute(p) {
    const d = new Drawing([-0.09, 2.32, -0.18, 1.28]),
      frame = triangles(p),
      n = frame.grid;
    const [row, col] = probePixel(...vec2(p, 'point'), size, size),
      pixel = row * size + col;
    const first = pixel * n * n,
      last = first + n * n;
    bitmap(d, { width: size, height: size, data: frame.ssaa.image }, [0, 0], [1, 1], true);
    const center = frame.centers[pixel].map((v) => v / size);
    d.line(
      [
        [0, center[1]],
        [1, center[1]],
      ],
      c.yellow,
      1,
      0.6,
      true,
    );
    d.line(
      [
        [center[0], 0],
        [center[0], 1],
      ],
      c.yellow,
      1,
      0.6,
      true,
    );
    d.handle(center, 'point', '像素', {
      limits: [0, 31, 0, 31],
      mapping: { offset: [0.5 / size, 0.5 / size], scale: [1 / size, 1 / size] },
      step: 1,
    });
    d.text([0, 1.155], '成像', c.ink, 12);
    d.text([0.46, 1.155], '[' + row + ', ' + col + ']', c.ink, 12);
    // 每个像素内的样本按几何 y 递增，数组行号则向下。
    for (const [key, x] of [
      ['ssaa', 1.15],
      ['msaa', 1.73],
    ] as const) {
      const buf = frame[key],
        cell = 0.49 / n;
      d.text([x, 1.155], key.toUpperCase(), c.ink, 12);
      for (let i = first; i < last; i++) {
        const s = i - first,
          u = x + (s % n) * cell,
          v = 0.51 + Math.floor(s / n) * cell;
        const owner = buf.owner[i];
        rectangle(d, [u, v], [cell - 0.005, cell - 0.005], rgb(buf.sampleColors[i]));
        if (n === 2)
          d.text([u + 0.05, v + 0.12], owner < 0 ? '—' : buf.depth[i].toFixed(1), 'white', 11);
      }
      const color = [...buf.image.slice(3 * pixel, 3 * pixel + 3)];
      rectangle(d, [x, 0.08], [0.49, 0.19], rgb(color));
      d.text([x, 0.39], '↓ 平均', c.muted, 11);
      d.text([x, -0.06], buf.shadingPerPixel[pixel] + ' 次着色', c.ink, 11);
    }
    const owners = frame.ssaa.owner.slice(first, last);
    d.values = {
      '[行, 列]': [row, col],
      '覆盖 A / B': frame.ssaa.coverage.map(
        (mask) => mask.slice(first, last).filter(Boolean).length,
      ),
      '可见 A / B / 背景': [0, 1, -1].map((id) => owners.filter((v) => v === id).length),
      'SSAA 着色': frame.ssaa.shadingPerPixel[pixel],
      'MSAA 着色': frame.msaa.shadingPerPixel[pixel],
    };
    return d.result();
  },
};
