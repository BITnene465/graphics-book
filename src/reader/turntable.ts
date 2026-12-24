import { strobeFrame } from '../chapters/05-sampling/temporal.ts';
import { deck, monitor } from './turntable-art.ts';
import { icon } from './icons.ts';
import './turntable.css';

export type TurntableState = { time: number; fps: number; marked: boolean; trace: boolean };
const defaults = { time: 0, fps: 12, marked: false, trace: false };
const signed = (angle: number) => (angle > 0 ? '+' : '') + Number(angle.toFixed(2)) + '°';

// 两条弧都从上一帧的同一处亮纹出发。
function arc(start: number, step: number, radius: number, color: string) {
  const sweep = step < 0 ? 1 : 0;
  return `<g transform="rotate(${-start})" stroke="${color}">
  <circle cy="-${radius}" r="4" fill="#0d1820"/>
  <path d="M0 -${radius} A${radius} ${radius} 0 0 ${sweep} ${-radius * Math.sin((step * Math.PI) / 180)} ${-radius * Math.cos((step * Math.PI) / 180)}"/>
  <circle transform="rotate(${-step})" cy="-${radius}" r="3" fill="${color}"/></g>`;
}

export class Turntable {
  private state: TurntableState;
  private observer: IntersectionObserver;
  private animation = 0;
  private start = 0;
  private playing = false;
  private host: HTMLElement;
  private scrub: HTMLInputElement;

  constructor(host: HTMLElement, source: () => void, saved?: TurntableState) {
    this.host = host;
    this.state = { ...defaults, ...saved };
    host.className = 'turntable';
    host.innerHTML = `
    <header><div><h3>唱盘朝哪边转？</h3></div>
      <div><button data-act="reset" aria-label="恢复初始状态" title="恢复初始状态">${icon('reset')}</button>
      <button data-act="source" aria-label="阅读计算源码" title="阅读计算源码">${icon('source')}</button></div>
    </header>
    <div class="tt-pair">
      <div><div class="tt-title"><b>连续运动</b><output data-val="t"></output></div><div class="tt-deck">${deck()}<div class="strobe-touch" title="拨动唱盘"></div></div></div>
      <div><div class="tt-title"><b>相机记录</b><output data-val="frame"></output></div>${monitor}</div>
    </div>
    <div class="tt-transport">
      <button data-act="play" aria-label="播放"></button>
      <button data-act="prev" title="上一帧" aria-label="上一帧"><svg viewBox="0 0 16 16"><path d="M2 2h2v12H2zM14 2 5 8l9 6z"/></svg></button>
      <button data-act="next" title="下一帧" aria-label="下一帧"><svg viewBox="0 0 16 16"><path d="M12 2h2v12h-2zM2 2l9 6-9 6z"/></svg></button>
      <input type="range" min="0" max="1" step="0.001" aria-label="时刻（秒）">
      <button data-act="slow" aria-pressed="false" title="切换慢放">1×</button>
    </div>
    <div class="tt-settings">
      <div class="tt-rate" role="group" aria-label="帧率"><span>帧率</span>
      ${[8, 12, 16, 24].map((f) => `<button data-fps="${f}">${f}</button>`).join('')}<span>fps</span></div>
      <div class="tt-switches"><button data-act="mark">追踪标记<i aria-hidden="true"></i></button><button data-act="trace">帧间转角<i aria-hidden="true"></i></button></div>
    </div>
    <div class="tt-angles" hidden>
      <span>实际转角 <b data-val="step"></b></span><span>最近匹配 <b data-val="match"></b></span>
      <span data-val="reason"></span>
    </div>`;
    const button = (act: string) =>
      host.querySelector<HTMLButtonElement>('[data-act="' + act + '"]')!;
    this.scrub = host.querySelector('input')!;
    this.bindDisc(host.querySelector<HTMLElement>('.strobe-touch')!);
    this.scrub.oninput = () => this.seek(this.scrub.valueAsNumber);
    button('reset').onclick = () => {
      this.state = { ...defaults };
      button('slow').setAttribute('aria-pressed', 'false');
      button('slow').textContent = '1×';
      this.seek(0);
    };
    button('source').onclick = source;
    button('prev').onclick = () => this.step(-1);
    button('next').onclick = () => this.step(1);
    button('play').onclick = () => this.toggle();
    button('slow').onclick = () => {
      const slow = !this.slow;
      button('slow').setAttribute('aria-pressed', String(slow));
      button('slow').textContent = slow ? '¼×' : '1×';
      if (this.playing) this.restart();
    };
    for (const b of host.querySelectorAll<HTMLButtonElement>('[data-fps]'))
      b.onclick = () => {
        this.state.fps = Number(b.dataset.fps);
        this.draw();
      };
    button('mark').onclick = () => {
      this.state.marked = !this.state.marked;
      this.draw();
    };
    button('trace').onclick = () => {
      this.state.trace = !this.state.trace;
      this.draw();
    };
    host.onkeydown = (event) => {
      if (event.target === this.scrub) return;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        this.step(event.key === 'ArrowLeft' ? -1 : 1);
      }
    };
    this.observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)!.isIntersecting && this.playing) this.toggle();
    });
    this.observer.observe(host);
    this.draw();
  }

  private bindDisc(disc: HTMLElement) {
    // 相对盘心读角度，跨过 ±π 时取短弧。转一圈恰好经过一秒。
    const angle = (event: PointerEvent) => {
      const box = disc.getBoundingClientRect();
      return Math.atan2(
        box.top + box.height / 2 - event.clientY,
        event.clientX - box.left - box.width / 2,
      );
    };
    let last = 0;
    disc.onpointerdown = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      disc.setPointerCapture(event.pointerId);
      this.seek(this.state.time);
      last = angle(event);
    };
    disc.onpointermove = (event) => {
      if (!disc.hasPointerCapture(event.pointerId)) return;
      const current = angle(event);
      const turns = (current - last) / (2 * Math.PI);
      const time = this.state.time + turns - Math.round(turns);
      this.seek(time - Math.floor(time));
      last = current;
    };
  }
  private get slow() {
    return this.host.querySelector('[data-act="slow"]')!.getAttribute('aria-pressed') === 'true';
  }
  private seek(t: number) {
    this.stop();
    this.state.time = Math.max(0, Math.min(1, t));
    this.draw();
  }
  private step(direction: number) {
    const { time, fps } = this.state;
    const pos = time * fps;
    const index = direction === 1 ? Math.floor(pos + 1e-10) + 1 : Math.ceil(pos - 1e-10) - 1;
    this.seek(index / fps);
  }
  private stop() {
    this.playing = false;
    cancelAnimationFrame(this.animation);
  }
  private restart() {
    this.start = performance.now() - 1000 * this.state.time * (this.slow ? 4 : 1);
  }
  private toggle() {
    if (this.playing) this.stop();
    else {
      this.playing = true;
      if (this.state.time >= 1) this.state.time = 0;
      this.restart();
      const tick = (now: number) => {
        this.state.time = Math.max(0, (now - this.start) / (this.slow ? 4000 : 1000)) % 1;
        this.draw();
        this.animation = requestAnimationFrame(tick);
      };
      this.animation = requestAnimationFrame(tick);
    }
    this.draw();
  }
  private draw() {
    const { time, fps, marked, trace } = this.state,
      s = strobeFrame(time, fps, marked);
    const get = (key: string) => this.host.querySelector<HTMLElement>(key)!;
    const set = (key: string, text: string) => {
      get('[data-val="' + key + '"]').textContent = text;
    };
    set('t', time.toFixed(3) + ' s');
    set('frame', '帧 ' + String(s.frame).padStart(2, '0') + ' · ' + s.time.toFixed(3) + ' s');
    this.host.style.setProperty('--mark', marked ? '1' : '0');
    get('[data-dial="live"]').setAttribute('transform', 'rotate(' + -s.angle + ')');
    get('[data-dial="sample"]').setAttribute('transform', 'rotate(' + -s.recorded + ')');
    this.scrub.value = String(time);
    this.scrub.style.setProperty('--tick', 100 / fps + '%');
    this.scrub.style.setProperty('--at', 100 * time + '%');
    const play = get('[data-act="play"]');
    const label = this.playing ? '暂停' : '播放';
    if (play.getAttribute('title') !== label) {
      play.setAttribute('aria-label', label);
      play.title = label;
      play.innerHTML =
        '<svg viewBox="0 0 16 16"><path d="' +
        (this.playing ? 'M3 2h4v12H3zM10 2h4v12h-4z' : 'M4 1l11 7-11 7z') +
        '"/></svg>';
    }
    for (const b of this.host.querySelectorAll<HTMLButtonElement>('[data-fps]'))
      b.setAttribute('aria-pressed', String(fps === Number(b.dataset.fps)));
    get('[data-act="mark"]').setAttribute('aria-pressed', String(marked));
    get('[data-act="trace"]').setAttribute('aria-pressed', String(trace));
    get('.tt-angles').hidden = !trace;
    const layer = get('.strobe-trace');
    const start = s.frame === 0 ? 0 : s.recorded - s.interval;
    const key = trace ? [start, s.step, s.interval, marked].join(',') : '';
    if (layer.dataset.trace !== key) {
      layer.dataset.trace = key;
      layer.innerHTML = trace
        ? arc(start, s.interval, 154, '#87e5ed') +
          arc(start, s.step, 172, '#ffcc82') +
          (!marked && fps === 16 ? arc(start, -s.step, 172, '#ffcc82') : '')
        : '';
    }
    if (trace) {
      set('step', signed(s.interval));
      set('match', !marked && fps === 16 ? '±22.5°' : signed(s.step));
      set(
        'reason',
        (s.frame === 0 ? '帧 0 → 1 · ' : '') +
          (marked ? '同一枚标记' : fps === 16 ? '两侧等距' : '相邻亮纹相隔 45°'),
      );
    }
  }
  snapshot() {
    return { ...this.state };
  }
  dispose() {
    this.stop();
    this.observer.disconnect();
  }
}
