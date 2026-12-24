import type { Control, ParamValue, Params } from '../figures/spec.ts';
import { numberField } from './number-field.ts';

export type Parameter = {
  element: HTMLElement;
  sync: (value: ParamValue, params?: Params) => void;
};

export function paintRange(input: HTMLInputElement) {
  const min = Number(input.min);
  input.style.setProperty(
    '--range',
    (100 * (input.valueAsNumber - min)) / (Number(input.max) - min) + '%',
  );
}

/** 图解与三维场景共用同一套参数。读数、手柄、算例和撤销都经 sync 回写。 */
export function parameter(
  control: Control,
  initial: ParamValue,
  begin: () => void,
  change: (value: number | boolean | string) => void,
  signal: AbortSignal,
  attribute: 'key' | 'param',
): Parameter {
  const element = document.createElement('div');
  element.className = 'figure-control';
  const { key, label } = control;
  const title = document.createElement('div');
  title.className = 'parameter-name';
  title.textContent = label;
  element.append(title);
  if ('min' in control) {
    const { min, max, step = 0.01, unit } = control;
    const output = numberField(label, min, max, step, begin, change, signal);
    output.dataset.readout = key;
    title.append(output);
    if (unit) title.append(unit);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.dataset[attribute] = key;
    input.setAttribute('aria-label', label);
    input.title = '双击恢复初值';
    let started = false;
    input.oninput = () => {
      if (!started) begin();
      started = true;
      change(input.valueAsNumber);
    };
    input.onchange =
      input.onpointercancel =
      input.onblur =
        () => {
          started = false;
        };
    input.ondblclick = () => {
      if (input.valueAsNumber === initial) return;
      begin();
      change(Number(initial));
    };
    element.append(input);
    return {
      element,
      sync(value) {
        input.value = String(value);
        paintRange(input);
        if (output.readOnly) output.value = String(Number(Number(value).toFixed(6)));
        if (unit) input.setAttribute('aria-valuetext', value + ' ' + unit);
      },
    };
  }
  if (control.display === 'toggle') {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset[attribute] = key;
    button.className = 'parameter-switch';
    button.setAttribute('role', 'switch');
    button.textContent = label;
    const track = document.createElement('i');
    track.setAttribute('aria-hidden', 'true');
    button.append(track);
    button.onclick = () => {
      begin();
      change(button.getAttribute('aria-checked') !== 'true');
    };
    element.replaceChildren(button);
    return { element, sync: (value) => button.setAttribute('aria-checked', String(value)) };
  }
  const { options } = control;
  const row = document.createElement('div');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  const samples = control.dots;
  const numeric = options.length <= 6 && options.every((o) => /^\d{1,4}×?$/.test(o.label));
  row.className = numeric ? 'parameter-scale' : 'figure-segments';
  if (samples) row.classList.add('sample-scale');
  const buttons = options.map((option, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset[attribute] = key;
    button.dataset.value = JSON.stringify(option.value);
    button.textContent = option.label;
    if (samples) button.prepend(document.createElementNS('http://www.w3.org/2000/svg', 'svg'));
    button.onclick = () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      begin();
      change(option.value);
    };
    button.onkeydown = (event) => {
      const next: Record<string, number> = {
        ArrowLeft: i - 1,
        ArrowUp: i - 1,
        ArrowRight: i + 1,
        ArrowDown: i + 1,
        Home: 0,
        End: options.length - 1,
      };
      if (!(event.key in next)) return;
      event.preventDefault();
      const target = buttons[next[event.key]];
      target?.focus({ preventScroll: true });
      target?.click();
    };
    row.append(button);
    return button;
  });
  // 只有刻度是等宽的。跨过多个刻度的一次拖动只记一次历史。
  if (numeric) {
    let moved = false;
    row.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      moved = false;
      row.setPointerCapture(e.pointerId);
    };
    const select = (e: PointerEvent) => {
      if (!row.hasPointerCapture(e.pointerId)) return;
      const { left, width } = row.getBoundingClientRect();
      const index = Math.floor(((e.clientX - left) / width) * buttons.length);
      const i = Math.max(0, Math.min(buttons.length - 1, index));
      if (buttons[i].getAttribute('aria-pressed') === 'true') return;
      if (!moved) begin();
      moved = true;
      change(options[i].value);
      if (e.pointerType === 'mouse') buttons[i].focus({ preventScroll: true });
    };
    row.onpointermove = row.onpointerup = select;
  }
  element.append(row);
  let pattern: ReturnType<NonNullable<typeof samples>> | undefined;
  return {
    element,
    sync(value, params) {
      const pointsFor = params && samples?.(params);
      if (pointsFor && pattern !== pointsFor) {
        pattern = pointsFor;
        buttons.forEach((button, i) => {
          const points = pointsFor(Number(options[i].value));
          const grid = button.querySelector('svg')!;
          grid.setAttribute('aria-hidden', 'true');
          // 16 × 16 的单像素点对齐屏幕像素中心。
          grid.setAttribute('viewBox', points.length === 256 ? '0.5 0.5 32 32' : '0 0 32 32');
          const dots = document.createElementNS(grid.namespaceURI, 'path');
          dots.setAttribute(
            'd',
            points.map(([x, y]) => 'M' + 32 * x + ' ' + 32 * (1 - y) + 'h0').join(''),
          );
          dots.setAttribute('stroke-width', String(Math.min(4, 18 / Math.sqrt(points.length))));
          grid.replaceChildren(dots);
        });
      }
      buttons.forEach((button, i) => {
        const active = options[i].value === value;
        button.setAttribute('aria-pressed', String(active));
        button.tabIndex = active ? 0 : -1;
      });
    },
  };
}
