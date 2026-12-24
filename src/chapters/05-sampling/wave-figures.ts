import { Drawing, palette as c } from '../../figures/drawing.ts';
import { plot, rectangle } from '../../figures/helpers.ts';
import { number, choice, toggle, slider } from '../../figures/spec.ts';
import type { FigureSpec } from '../../figures/spec.ts';
import {
  prefilteredCosine,
  cosineWindowIntegral,
  boxResponse,
  cosineSpectralLines,
  aliasFrequency,
} from './core.ts';

const source = '/src/chapters/05-sampling/core.ts';
const waveControls = [
  slider('frequency', '频率 f', 0, 30, 0.1),
  slider('rate', '采样率', 2, 30, 1),
];

export const windowStudy: FigureSpec = {
  id: 'convolution-window',
  chapter: '05',
  source,
  title: '移动窗口，还是改变窗宽？',
  subtitle: '下方黄环移动窗口，上方黄环改变半宽。播放可逐段积累面积。',
  defaults: { frequency: 2, halfWidth: 0.25, center: 0.5 },
  controls: [
    slider('frequency', '频率 f', 0, 16, 0.1),
    slider('halfWidth', '半宽 h', 0.005, 0.3, 0.005),
    slider('center', '中心 x', 0, 1, 0.005),
  ],
  examples: [
    { label: '整周期', params: {} },
    { label: '半周期', params: { halfWidth: 0.125 } },
    { label: '一个半周期', params: { frequency: 3, center: 0 } },
  ],
  compute(p, t) {
    const d = new Drawing([-0.44, 1.38, -0.12, 1.07]),
      f = number(p, 'frequency'),
      h = number(p, 'halfWidth'),
      x = number(p, 'center');
    const left = x - h,
      right = x + h,
      end = left + 2 * h * t;
    const g = (u: number) => prefilteredCosine(u, f, 0);
    const avg = (u: number) => prefilteredCosine(u, f, h);
    const partial = cosineWindowIntegral(x, h, f, 0, t) / (2 * h);
    const upper = (v: number) => 0.55 + 0.31 * v,
      lower = (v: number) => 0.02 + 0.31 * v;
    for (const y of [upper, lower]) {
      for (const v of [0, 0.5, 1]) {
        d.line(
          [
            [-0.3, y(v)],
            [1.3, y(v)],
          ],
          c.muted,
          1,
          0.32,
          v === 0.5,
        );
        d.text([-0.41, y(v)], String(v), c.muted, 10);
      }
      for (const u of [0, 0.25, 0.5, 0.75, 1])
        d.line(
          [
            [u, y(0)],
            [u, y(1)],
          ],
          c.muted,
          1,
          0.2,
        );
    }
    d.text([-0.3, 0.975], '输入 g', c.blue, 13);
    d.text([-0.3, 0.43], '输出 g ∗ k', c.green, 13);
    rectangle(d, [left, upper(0)], [2 * h, 0.31], c.yellow, 0.07);
    const swept = Array.from({ length: 161 }, (_, i) => {
      const u = left + ((end - left) * i) / 160;
      return [u, upper(g(u))];
    });
    d.polygon([[left, upper(0)], ...swept, [end, upper(0)]], c.yellow, 0.31);
    plot(d, (u) => upper(g(u)), [-0.3, 1.3], c.blue, 600);
    d.line(
      [
        [left, 0.54],
        [left, 0.92],
        [right, 0.92],
        [right, 0.54],
      ],
      c.yellow,
      1.5,
    );
    d.line(
      [
        [x, lower(0)],
        [x, 0.92],
      ],
      c.ink,
      1,
      0.6,
      true,
    );
    d.line(
      [
        [end, 0.55],
        [end, upper(g(end))],
      ],
      c.yellow,
      2,
    );
    plot(d, (u) => lower(avg(u)), [-0.3, 1.3], c.green, 600);
    d.dot([x, lower(avg(x))], c.green, 0.024);
    d.dot([x, lower(partial)], c.yellow, 0.013);
    d.handle([right, 0.92], 'halfWidth', '半宽', {
      axes: [0],
      limits: [0.005, 0.3, 0, 1],
      mapping: { offset: [x, 0], scale: [1, 1] },
      step: 0.005,
    });
    d.handle([x, 0.423], 'center', '窗中心', { axes: [0], limits: [0, 1, 0, 1], step: 0.005 });
    for (const u of [0, 0.5, 1]) d.text([u - 0.02, -0.048], String(u), c.muted, 11);
    d.values = {
      核高: 1 / (2 * h),
      '已积面积 / 窗宽': partial,
      完整平均: avg(x),
      '响应 H': boxResponse(f, h),
    };
    d.formula = 'H=\\operatorname{sinc}(2fh)';
    return d.result();
  },
};

// 同一批样本下的连续信号与折回候选。横轴 0…1，纵轴按所在图层缩放。
function waves(
  d: Drawing,
  f: number,
  rate: number,
  phase: number,
  gain: number,
  sine: boolean,
  y: number,
  height: number,
  show = 'both',
) {
  const alias = aliasFrequency(f, rate);
  const wave = (x: number, freq: number) =>
    (sine ? Math.sin : Math.cos)(2 * Math.PI * freq * x + phase);
  const curve = (freq: number, a: number) =>
    Array.from({ length: 601 }, (_, i) => [i / 600, y + height * a * wave(i / 600, freq)]);
  d.line(
    [
      [0, y],
      [1, y],
    ],
    c.muted,
    1,
  );
  if (gain !== 1) d.line(curve(f, 1), c.blue, 1, 0.4, true);
  if (show !== 'points') d.line(curve(f, gain), c.blue, 1.6);
  if (show === 'both') d.line(curve(alias, gain), c.green, 2.3);
  let error = 0;
  for (let i = 0; i <= rate; i++) {
    const x = i / rate,
      v = gain * wave(x, f);
    error = Math.max(error, Math.abs(v - gain * wave(x, alias)));
    d.line(
      [
        [x, y - height],
        [x, y + height],
      ],
      c.muted,
      0.8,
      0.32,
    );
    d.dot([x, y + height * v], c.yellow, 0.009);
  }
  if (show === 'both') d.values = { 折回频率: alias, 样本最大差: error };
}

export const aliasStudy: FigureSpec = {
  id: 'sampling-alias',
  chapter: '05',
  source,
  title: '哪条曲线穿过了全部样本？',
  subtitle: '黄点是采样值。只看这些点，尝试判断信号振荡了几次。',
  defaults: { frequency: 9, rate: 8, show: 'points' },
  initialProgress: 0,
  controls: [
    choice('show', '显示', [
      ['points', '样本'],
      ['input', '原波'],
      ['both', '叠加'],
    ]),
    ...waveControls,
  ],
  examples: [
    { label: '9 与 1', params: { show: 'both' } },
    { label: '16 与 0', params: { frequency: 16, show: 'both' } },
    { label: '临界频率', params: { frequency: 4, show: 'both' } },
  ],
  compute(p, t) {
    const d = new Drawing([-0.11, 1.1, -0.32, 0.41]),
      f = number(p, 'frequency'),
      rate = number(p, 'rate'),
      phase = 2 * Math.PI * t;
    waves(d, f, rate, phase, 1, true, 0, 0.205, String(p.show));
    d.text([0, 0.32], '样本', c.yellow, 13);
    if (p.show !== 'points') d.text([0.25, 0.32], '原波', c.blue, 13);
    if (p.show === 'both') d.text([0.52, 0.32], '折回候选', c.green, 13);
    for (const x of [0, 0.5, 1]) d.text([x - 0.01, -0.26], String(x), c.muted, 12);
    for (const v of [-1, 0, 1]) d.text([-0.093, 0.205 * v], String(v), c.muted, 12);
    d.values['相位 / π'] = 2 * t;
    d.values['Nyquist 频率'] = rate / 2;
    d.formula = 'f_a=f-mf_s';
    return d.result();
  },
};

export const spectrum: FigureSpec = {
  id: 'sampling-spectrum',
  chapter: '05',
  source,
  title: '哪条谱线落入了基带？',
  subtitle: '上图拖动 f 和基带右界，下图对照采样值。播放可展开复制谱。',
  defaults: { frequency: 7, rate: 8, phasePi: 0, filter: false },
  controls: [
    ...waveControls,
    slider('phasePi', '相位 / π', 0, 2, 0.01),
    toggle('filter', '盒式预过滤'),
  ],
  examples: [
    { label: '折回', params: {} },
    { label: '相消', params: { frequency: 4, phasePi: 0.5 } },
    { label: '预过滤', params: { filter: true } },
  ],
  preview(p) {
    const f = number(p, 'frequency'),
      rate = number(p, 'rate'),
      phase = number(p, 'phasePi') * Math.PI;
    const wave = (x: number, h = 0) => prefilteredCosine(x, f, h, phase);
    return {
      line: Array.from({ length: 113 }, (_, i) => [i / 112, wave(i / 112)]),
      samples: Array.from({ length: rate + 1 }, (_, i) => [
        i / rate,
        wave(i / rate, p.filter ? 0.5 / rate : 0),
      ]),
    };
  },
  compute(p, t) {
    const d = new Drawing([-0.085, 1.085, -0.13, 0.71]),
      f = number(p, 'frequency'),
      rate = number(p, 'rate'),
      phase = number(p, 'phasePi') * Math.PI;
    const gain = p.filter ? boxResponse(f, 0.5 / rate) : 1;
    const extent = 30;
    const x = (freq: number) => 0.5 + freq / (2 * extent);
    const lines = cosineSpectralLines(f, phase, rate, extent);
    rectangle(d, [x(-rate / 2), 0.305], [rate / (2 * extent), 0.235], c.green, 0.11);
    d.line(
      [
        [0, 0.305],
        [1, 0.305],
      ],
      c.muted,
      1.2,
    );
    for (const sign of [-1, 1]) {
      const edge = x((sign * rate) / 2);
      d.line(
        [
          [edge, 0.305],
          [edge, 0.54],
        ],
        c.green,
        1.1,
        0.85,
        true,
      );
    }
    for (const line of cosineSpectralLines(f, phase)) {
      const u = x(line.position);
      d.line(
        [
          [u, 0.305],
          [u, 0.305 + 0.22 * line.magnitude],
        ],
        c.blue,
        5,
        0.75,
      );
    }
    const ordered = lines.sort((a, b) => Math.abs(a.position) - Math.abs(b.position));
    for (const line of ordered.slice(0, Math.ceil(t * ordered.length))) {
      const u = x(line.position),
        y = 0.305 + 0.22 * line.magnitude * Math.abs(gain);
      const color = Math.abs(line.position) <= rate / 2 ? c.green : '#abbac8';
      d.line(
        [
          [u, 0.305],
          [u, y],
        ],
        color,
        1.7,
      );
      d.dot([u, y], color, 0.007);
    }
    d.text([0, 0.61], '原谱', c.blue, 12);
    d.text([0.24, 0.61], '基带', c.green, 12);
    d.text([0.46, 0.62], '复制谱', c.ink, 12);
    for (const u of [-extent, 0, extent])
      d.text([x(u) - 0.02, 0.262], String(Number(u.toFixed(1))), c.muted, 11);
    d.handle([x(f), 0.535], 'frequency', 'f', {
      axes: [0],
      limits: [0, 30, 0, 1],
      mapping: { offset: [0.5, 0], scale: [1 / (2 * extent), 1] },
      step: 0.1,
    });
    d.handle([x(rate / 2), 0.305], 'rate', '采样率', {
      trackTo: [x(rate / 2), 0.49],
      axes: [0],
      limits: [2, 30, 0, 1],
      mapping: { offset: [0.5, 0], scale: [1 / (4 * extent), 1] },
      step: 1,
    });
    waves(d, f, rate, phase, gain, false, 0.065, 0.13);
    d.values['基带'] = [-rate / 2, rate / 2];
    d.values['响应 H'] = gain;
    d.values['基带最大幅度'] = Math.max(
      0,
      ...lines
        .filter((l) => Math.abs(l.position) <= rate / 2)
        .map((l) => Math.abs(gain) * l.magnitude),
    );
    d.formula = 'X_s(\\nu)/f_s=\\sum_k X(\\nu-kf_s)';
    return d.result();
  },
};
