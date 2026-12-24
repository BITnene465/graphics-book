import test from 'node:test';
import assert from 'node:assert/strict';
import { figures, main } from './figures.ts';
import { spectrum } from './wave-figures.ts';
import { strobeFrame } from './temporal.ts';

function example(id: string, label?: string) {
  const study = [main, ...figures].find((f) => f.id === id)!;
  const e = study.examples?.find((e) => e.label === label);
  if (label) assert.ok(e, id + '/' + label);
  return study.compute(
    { ...study.defaults, ...e?.params },
    e?.progress ?? study.initialProgress ?? 1,
  ).values;
}
function close(reading: unknown, expected: number) {
  assert.ok(Math.abs(Number(reading) - expected) < 1e-8, `${reading} ≠ ${expected}`);
}

test('唱盘在帧间连续转动，标记使原来相同的八组明纹可以区分', () => {
  const s = strobeFrame(0.375, 12, false);
  assert.equal(s.frame, 4);
  assert.equal(s.angle, 135);
  assert.equal(s.recorded, 120);
  for (const [fps, nearest] of [
    [8, 0],
    [12, -15],
    [16, -22.5],
    [24, 15],
  ]) {
    assert.equal(strobeFrame(1 / fps, fps, false).step, nearest);
    assert.equal(strobeFrame(1 / fps, fps, true).step, 360 / fps);
  }
});
test('白线在像素内平移时中心样本改变，覆盖面积不变', () => {
  const a = example('main', '经过中心'),
    b = example('main', '右移 ¼ px');
  assert.deepEqual(a['[行, 列]'], [19, 19]);
  assert.deepEqual([a.命中率, b.命中率], [1, 0]);
  assert.deepEqual([a.覆盖面积, b.覆盖面积], [0.25, 0.25]);
  close(b['全图 MAE'], 0.25 / 40);
});
test('增至十六个样本后，三个样本恰好压在斜边上', () => {
  const coarse = example('sample-coverage', '2 × 2');
  const fine = example('sample-coverage', '4 × 4');
  assert.equal(coarse.命中率, 1 / 4);
  assert.equal(fine.命中率, 6 / 16);
  assert.equal(fine.边界点, 3);
  close(fine.覆盖面积, 0.75 ** 2 / 2);
  close(fine.绝对误差, 0.09375);
  assert.equal(example('sample-coverage', '排除边界').命中率, 3 / 16);
});
test('卷积除以完整窗宽，整周期归零的是振幅', () => {
  close(example('convolution-window', '整周期')['已积面积 / 窗宽'], 0.5);
  close(example('convolution-window', '半周期').完整平均, 0.5 + 0.9 / Math.PI);
  close(example('convolution-window', '一个半周期').完整平均, 0.5 - 0.3 / Math.PI);
  assert.equal(example('linear-average', '各占一半').亮度损失, '57.2%');
  assert.equal(example('linear-average', '在右格').亮度损失, '0.0%');
  close(example('linear-average')['右格编码 · 线性平均'], 0.735356983);
  close(example('linear-average')['右格亮度 · 编码平均'], 0.21404114);
});
test('离散样本相同，谱线相消与过滤衰减可独立核对', () => {
  close(example('sampling-alias', '9 与 1').样本最大差, 0);
  close(example('sampling-spectrum', '相消').基带最大幅度, 0);
  const filtered = example('sampling-spectrum', '预过滤');
  close(filtered.折回频率, -1);
  close(filtered['响应 H'], Math.sin((7 * Math.PI) / 8) / ((7 * Math.PI) / 8));
});
test('预设缩略图中的样本与实验使用同一个采样模型', () => {
  const previews = spectrum.examples!.map(
    (e) => spectrum.preview!({ ...spectrum.defaults, ...e.params }).samples,
  );
  const [fold, cancel, filtered] = previews;
  close(fold[0][1], 0.95);
  for (const [, y] of cancel) close(y, 0.5);
  const t = (7 * Math.PI) / 8;
  close(filtered[0][1], 0.5 + (0.45 * Math.sin(t)) / t);
  const count = main.controls.find((c) => c.key === 'samples');
  assert.ok(count && 'dots' in count && count.dots);
  assert.deepEqual(count.dots(main.defaults)(4), [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ]);
  assert.notDeepEqual(count.dots({ strategy: 'jitter' })(4), count.dots(main.defaults)(4));
});
test('三角形交界、内部和背景取自实际的可见性缓冲', () => {
  const edge = example('multisample-pixel', '交界');
  assert.deepEqual(edge['[行, 列]'], [14, 12]);
  assert.deepEqual(edge['覆盖 A / B'], [4, 1]);
  assert.deepEqual(edge['可见 A / B / 背景'], [3, 1, 0]);
  assert.deepEqual([edge['SSAA 着色'], edge['MSAA 着色']], [4, 2]);
  assert.equal(example('multisample-pixel', '内部')['MSAA 着色'], 1);
  assert.deepEqual(example('multisample-pixel', '背景')['可见 A / B / 背景'], [0, 0, 4]);
});
test('亮纹在帧间的亮度不同，曝光中点也会出现混叠', () => {
  const frame = example('temporal-aliasing', '12 fps');
  close(frame.实际亮度, 0.325);
  close(frame.候选亮度, 0.775);
  const shutter = example('temporal-shutter', '双样本');
  close(shutter.样本平均, 0.775);
  close(shutter.解析平均, 0.736073502);
  const cycles = example('temporal-shutter', '两个周期');
  close(cycles.样本平均, 0.1);
  close(cycles.解析平均, 0.55);
  close(example('temporal-shutter', '四个样本')['最大 RGB 误差'], 0);
});
