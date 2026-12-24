import { Drawing, palette as c } from '../../figures/drawing.ts';
import { bitmap, plot, rectangle } from '../../figures/helpers.ts';
import { slider, choice, number } from '../../figures/spec.ts';
import type { FigureSpec } from '../../figures/spec.ts';
import { coverage, linearMix } from './spatial-figures.ts';
import { windowStudy, aliasStudy, spectrum } from './wave-figures.ts';
import { compare, microscope } from './multisample-figures.ts';
import {
  apparentSpeed,
  wheelExposure,
  wheelReference,
  shutterInterval,
  cosineSignal,
  cosineExposure,
  midpointTimes,
} from './temporal.ts';
export { main } from './spatial-figures.ts';

const source = '/src/chapters/05-sampling/temporal.ts';
export const figures: FigureSpec[] = [
  windowStudy,
  coverage,
  linearMix,
  aliasStudy,
  spectrum,
  compare,
  microscope,
  {
    id: 'temporal-aliasing',
    chapter: '05',
    source,
    title: '两种转速，同一组照片',
    subtitle: '上方是固定位置的亮度，下方放大一帧间隔。黄点标出拍摄时刻。',
    defaults: { speed: 1, fps: 12, blades: 8 },
    controls: [
      slider('speed', '转速 / (转/秒)', -5, 5, 0.05),
      slider('fps', '帧率 / fps', 2, 60, 1),
      slider('blades', '明纹数', 2, 16, 1),
    ],
    examples: [
      { label: '12 fps', params: {} },
      { label: '8 fps', params: { fps: 8 } },
      { label: '24 fps', params: { fps: 24 } },
    ],
    initialProgress: 0.5,
    compute(p, t) {
      const d = new Drawing([-0.055, 1.055, -0.12, 0.68]),
        speed = number(p, 'speed'),
        fps = number(p, 'fps'),
        b = number(p, 'blades');
      const alias = apparentSpeed(speed, fps, b);
      const brightness = (x: number, v: number) => cosineSignal(x, -v * b);
      const span = Math.min(1, 6 / fps);
      for (const [y, duration] of [
        [0.34, span],
        [0, 1 / fps],
      ]) {
        for (const a of [0, 0.5, 1])
          d.line(
            [
              [0, y + a * 0.2],
              [1, y + a * 0.2],
            ],
            c.muted,
            0.75,
            0.35,
          );
        for (const [v, color] of [
          [speed, c.blue],
          [alias, c.green],
        ] as const)
          plot(d, (x) => y + 0.2 * brightness(x * duration, v), [0, 1], color, 800);
        for (let i = 0; i <= Math.round(duration * fps); i++)
          d.dot([i / (duration * fps), y + 0.2 * brightness(i / fps, speed)], c.yellow, 0.008);
      }
      d.text([0, 0.61], '实际转速', c.blue, 12);
      d.text([0.35, 0.61], '低频候选', c.green, 12);
      d.text([0, 0.27], '第 0 帧 → 第 1 帧', c.ink, 11);
      d.line(
        [
          [t, -0.02],
          [t, 0.207],
        ],
        c.ink,
        1,
        0.7,
        true,
      );
      d.dot([t, 0.2 * brightness(t / fps, speed)], c.blue, 0.012);
      d.dot([t, 0.2 * brightness(t / fps, alias)], c.green, 0.009);
      d.values = {
        '两种转速 / (转/秒)': [speed, alias],
        '帧内时刻 / s': t / fps,
        实际亮度: brightness(t / fps, speed),
        候选亮度: brightness(t / fps, alias),
      };
      d.formula = '\\nu_a=\\operatorname{alias}(B\\nu,f_s)/B';
      return d.result();
    },
  },
  {
    id: 'temporal-shutter',
    chapter: '05',
    source,
    title: '快门内的亮度怎样变化？',
    subtitle: '黄点表示采样时刻，绿线表示曝光期间的平均亮度。',
    defaults: { speed: 1, fps: 12, duty: 1, samples: 2 },
    controls: [
      slider('speed', '转速 / (转/秒)', -5, 5, 0.05),
      slider('fps', '帧率 / fps', 2, 60, 1),
      slider('duty', '快门占空比', 0, 1, 0.02),
      choice(
        'samples',
        '时间样本',
        [1, 2, 4, 8, 16, 64].map((n) => [n, String(n)]),
      ),
    ],
    examples: [
      { label: '双样本', params: {} },
      { label: '两个周期', params: { speed: 3 }, progress: 0 },
      { label: '四个样本', params: { speed: 3, samples: 4 }, progress: 0 },
      { label: '反转', params: { speed: -0.5 }, progress: 0 },
    ],
    initialProgress: 0.375,
    duration: 4,
    compute(p, t) {
      const d = new Drawing([-0.085, 1.085, -0.11, 0.82]),
        speed = number(p, 'speed'),
        interval = shutterInterval(t, number(p, 'fps'), number(p, 'duty')),
        count = number(p, 'samples'),
        times = midpointTimes(t, interval.duration, count),
        signal = (time: number) => cosineSignal(time, -8 * speed),
        mean = times.reduce((s, time) => s + signal(time), 0) / count,
        exact = cosineExposure(t, interval.duration, -8 * speed);
      const estimate = wheelExposure(t, interval.duration, count, speed, 8, 64),
        reference = wheelReference(t, interval.duration, speed, 8, 64);
      for (const [x, label, data] of [
        [0.052, '时间采样', estimate],
        [0.55, '解析平均', reference],
      ] as const) {
        bitmap(d, { width: 64, height: 64, data }, [x, 0.285], [0.4, 0.4]);
        d.text([x + 0.075, 0.755], label, c.ink, 12);
        d.line(
          [
            [x + 0.33, 0.485],
            [x + 0.4, 0.485],
          ],
          c.yellow,
          1.4,
        );
      }
      rectangle(d, [0, 0], [1, 0.205], c.blue, 0.055);
      plot(d, (x) => 0.205 * signal(interval.open + x * interval.duration), [0, 1], c.blue, 500);
      d.line(
        [
          [0, 0.205 * exact],
          [1, 0.205 * exact],
        ],
        c.green,
        1.6,
      );
      times.forEach((time, i) =>
        d.dot([interval.duration ? (i + 0.5) / count : 0.5, 0.205 * signal(time)], c.yellow, 0.009),
      );
      d.text([0, -0.055], interval.open.toFixed(4) + ' s', c.muted, 11);
      d.text([0.79, -0.055], interval.close.toFixed(4) + ' s', c.muted, 11);
      d.values = {
        '中心时刻 / s': t,
        '曝光 / s': interval.duration,
        样本平均: mean,
        解析平均: exact,
        亮度误差: Math.abs(mean - exact),
        '最大 RGB 误差': estimate.reduce((m, x, i) => Math.max(m, Math.abs(x - reference[i])), 0),
      };
      return d.result();
    },
  },
];
