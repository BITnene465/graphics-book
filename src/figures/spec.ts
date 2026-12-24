import type { Frame } from './drawing.ts';
import type { Vec2, Vec3 } from '../math/vector.ts';

export type ParamValue = number | string | boolean | number[] | number[][];
export type Params = Record<string, ParamValue>;
export type Control = { visible?: (p: Params) => boolean } & (
  | { key: string; label: string; min: number; max: number; step?: number; unit?: string }
  | {
      key: string;
      label: string;
      display?: 'toggle';
      dots?: (params: Params) => (count: number) => Vec2[];
      options: { value: string | number | boolean; label: string }[];
    }
);
export type FigureSpec = {
  id: string;
  chapter: string;
  title: string;
  subtitle: string;
  source: string;
  defaults: Params;
  controls: Control[];
  /** 从初始状态复现实例，未列出的参数取默认值。 */
  examples?: { label: string; icon?: string; params: Params; progress?: number }[];
  /** 预设缩略图沿用实验函数，坐标归一化到单位方形。 */
  preview?: (params: Params) => { line: Vec2[]; samples: Vec2[] };
  pairedImages?: boolean;
  /** 这些空间子图可直接环绕；共用 azimuth/elevation 角度参数。 */
  orbitPanels?: string[];
  compute: (params: Params, progress: number) => Frame;
  animated?: boolean;
  /** 以秒计的完整播放时长；默认 7 秒。 */
  duration?: number;
  initialProgress?: number;
};
export const number = (p: Params, key: string): number => p[key] as number;
export const vec2 = (p: Params, key: string): Vec2 => p[key] as Vec2;
export const vec3 = (p: Params, key: string): Vec3 => p[key] as Vec3;
export const points = (p: Params, key: string): number[][] => p[key] as number[][];
export const slider = (
  key: string,
  label: string,
  min: number,
  max: number,
  step = 0.01,
  unit = '',
): Control => ({ key, label, min, max, step, unit });
export const choice = (
  key: string,
  label: string,
  options: [string | number | boolean, string][],
): Control => ({ key, label, options: options.map(([value, label]) => ({ value, label })) });

export const toggle = (key: string, label: string): Control => ({
  key,
  label,
  display: 'toggle',
  options: [
    { value: true, label: '开' },
    { value: false, label: '关' },
  ],
});
