import { pipeline as deskFigure } from '../../book-scene/foundations.ts';
import { Drawing, palette } from '../../figures/drawing.ts';
import { parallelFigure } from './parallel-figure.ts';
import { rectangle, bitmap, rgb } from '../../figures/helpers.ts';
import { slider, choice, number } from '../../figures/spec.ts';
import type { FigureSpec } from '../../figures/spec.ts';

import { lookAt, perspective } from '../03-camera/core.ts';
import { gridScene, renderFrame, sourceOver, fragmentStage } from './core.ts';

export const figures: FigureSpec[] = [
  deskFigure,
  parallelFigure,
  {
    id: 'pipeline-stages',
    chapter: '11',
    title: '沿着一个三角形追踪成像',
    subtitle: '变换产生 clip 坐标，裁剪生成新顶点，覆盖再产生片元。',
    source: '/src/chapters/11-pipeline/core.ts',
    defaults: { stage: 3, near: 0.1, wave: 0.2 },
    controls: [
      choice('stage', '阶段', [
        [0, '模型'],
        [1, '裁剪空间'],
        [2, '屏幕'],
        [3, '片元'],
      ]),
      slider('near', '近平面', 0.05, 5, 0.05),
      slider('wave', '顶点波幅', 0, 0.7, 0.01),
    ],
    animated: false,
    compute(p) {
      const d = new Drawing([-1.2, 1.2, -1.2, 1.2]),
        scene = gridScene(3),
        frame = renderFrame(scene, {
          width: 96,
          view: lookAt([2, 1.5, 4], [0, 0, 0]),
          projection: perspective(48, 1, number(p, 'near'), 20),
          wave: number(p, 'wave'),
          fragment: (f) => fragmentStage(f, [2, 1.5, 4], [-3, 4, 5], 'checker'),
        });
      if (number(p, 'stage') === 3)
        bitmap(d, { width: 96, height: 96, data: frame.color }, [-1, -1], [2, 2], true);
      else
        for (const face of scene.faces) {
          const xy = face.map((i) => {
            const v = frame.vertices[i];
            return number(p, 'stage') === 0
              ? [v.world[0] / 2, v.world[1] / 2]
              : number(p, 'stage') === 1
                ? [v.clip[0] / 5, v.clip[1] / 5]
                : [v.clip[0] / v.clip[3], v.clip[1] / v.clip[3]];
          });
          d.line([...xy, xy[0]], palette.blue, 1.5);
        }
      d.values = {
        提交三角形: frame.counts.submitted,
        裁剪后: frame.counts.clipped,
        覆盖片元: frame.counts.covered,
        着色求值: frame.counts.shaded,
        通过深度: frame.counts.passed,
        '首顶点 clip': frame.vertices[0].clip,
      };
      d.formula = 'p_{clip}=PVMp_{local}';
      return d.result();
    },
  },
  {
    id: 'alpha-compositing',
    chapter: '11',
    title: '透明表面的叠放顺序',
    subtitle: '左图红层在前，右图蓝层在前。拖动黄环移动两图中的红层。',
    source: '/src/chapters/11-pipeline/core.ts',
    defaults: { alphaA: 0.5, alphaB: 0.5, shift: 0, primary: true },
    examples: [
      { label: '红与蓝', params: {} },
      { label: '红层不透明', params: { alphaA: 1 } },
      { label: '有色背景', params: { primary: false } },
    ],
    controls: [
      slider('alphaA', '红层不透明度', 0, 1, 0.01),
      slider('alphaB', '蓝层不透明度', 0, 1, 0.01),
      slider('shift', '红层位移', -0.5, 0.5, 0.01),
    ],
    animated: false,
    compute(p) {
      const d = new Drawing([-0.08, 4.88, -0.1, 1.98]);
      const a: [number, number, number] = p.primary ? [1, 0, 0] : [0.8, 0.15, 0.08];
      const b: [number, number, number] = p.primary ? [0, 0, 1] : [0.06, 0.3, 0.75];
      const bg: [number, number, number] = p.primary ? [0, 0, 0] : [0.025, 0.033, 0.045];
      const aa = number(p, 'alphaA'),
        ab = number(p, 'alphaB'),
        shift = number(p, 'shift');
      const red = sourceOver(a, bg, aa),
        blue = sourceOver(b, bg, ab);
      const redFront = sourceOver(a, blue, aa),
        blueFront = sourceOver(b, red, ab);
      for (const [x, label, color] of [
        [0, '红层在前', redFront],
        [2.5, '蓝层在前', blueFront],
      ] as const) {
        rectangle(d, [x, 0], [2.3, 1.56], rgb(bg));
        rectangle(d, [x + 0.12, 0.57], [1.4, 0.85], rgb(blue));
        rectangle(d, [x + 0.6 + shift, 0.14], [1.1, 0.85], rgb(red));
        const left = Math.max(0.12, 0.6 + shift),
          right = Math.min(1.52, 1.7 + shift);
        rectangle(d, [x + left, 0.57], [right - left, 0.42], rgb(color));
        d.text([x, 1.79], label, palette.ink, 13);
        d.handle([x + 1.15 + shift, 0.35], 'shift', '红层', {
          axes: [0],
          limits: [-0.5, 0.5, 0, 1],
          mapping: { offset: [x + 1.15, 0], scale: [1, 1] },
          step: 0.01,
        });
      }
      d.values = {
        '红在前 · 重叠区': redFront.map((v) => Number(v.toFixed(5))).join('  '),
        '蓝在前 · 重叠区': blueFront.map((v) => Number(v.toFixed(5))).join('  '),
      };
      d.formula = 'C_{out}=\\alpha C_{src}+(1-\\alpha)C_{dst}';
      return d.result();
    },
  },
];
