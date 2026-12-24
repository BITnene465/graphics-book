import { linearToSrgb } from '../chapters/01-pixels/core.ts';
import { cosineSignal } from '../chapters/05-sampling/temporal.ts';

// 顶视图。中心在原点，旋转组只包含随唱盘运动的刻度和标记。
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => draw(i)).join('');

function scaleRing() {
  // 在一个 45° 周期上求值，再绕盘心复制。采集图和连续图复用同一份几何。
  const sector = repeat(45, (i) => {
    const b = cosineSignal(i / 360, 8);
    const color = [0.94, 0.73, 0.39].map((c) => Math.round(255 * linearToSrgb(b * c)));
    return `<path transform="rotate(${i})" stroke="rgb(${color.join(' ')})" d="M0 -145v17" stroke-width="2.85"/>`;
  });
  return `<g id="strobe-sector">${sector}</g>
    <g id="strobe-scale">${repeat(8, (i) => `<use href="#strobe-sector" transform="rotate(${i * 45})"/>`)}</g>`;
}

export function deck() {
  return `<svg class="strobe-deck" viewBox="0 0 500 392" aria-label="台灯下的唱盘，铜色刻度随盘面匀速转动" role="img">
  <defs>
    <linearGradient id="wood" x2=".88" y2="1"><stop stop-color="#7e5540"/><stop offset=".54" stop-color="#48302a"/><stop offset="1" stop-color="#1e1a1a"/></linearGradient>
    <radialGradient id="pool" cx=".2" cy="0" r=".95"><stop stop-color="#ffce86" stop-opacity=".39"/><stop offset=".85" stop-color="#cb8c44" stop-opacity="0"/></radialGradient>
    <linearGradient id="steel" x1="0" y1=".4" x2="1" y2=".6"><stop stop-color="#474441"/><stop offset=".17" stop-color="#fff4ce"/><stop offset=".42" stop-color="#7d7873"/><stop offset=".85" stop-color="#d3c4af"/><stop offset="1" stop-color="#383940"/></linearGradient>
    <linearGradient id="vinyl" x2="1" y2=".55"><stop stop-color="#06090f"/><stop offset=".32" stop-color="#25262a"/><stop offset=".55" stop-color="#111319"/><stop offset="1" stop-color="#05090c"/></linearGradient>
    <radialGradient id="axle" cx=".32" cy=".25"><stop stop-color="white"/><stop offset=".38" stop-color="#edd7ae"/><stop offset="1" stop-color="#5a5143"/></radialGradient>
    <linearGradient id="label" x2=".9" y2="1"><stop stop-color="#43868a"/><stop offset="1" stop-color="#163e4a"/></linearGradient>
    <filter id="lift" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="5" dy="8" stdDeviation="5" flood-opacity=".6"/></filter>
    ${scaleRing()}
    <g id="platter">
      <circle r="164" fill="#121417" stroke="url(#steel)" stroke-width="5"/>
      <circle r="157" fill="none" stroke="#ad9e83" stroke-width="3" stroke-dasharray="1 3"/>
      <circle r="150" fill="url(#vinyl)" stroke="#726652"/>
      <circle r="124" stroke="#777267" fill="none" opacity=".52"/>
      ${repeat(50, (i) => `<circle r="${50 + 1.45 * i}" fill="none" stroke="${i % 12 === 0 ? '#999aa6' : '#565965'}" stroke-width="${i % 12 === 0 ? '.8' : '.39'}" opacity=".57"/>`)}
      <path d="M0 0L-94 -72A119 119 0 0 1 -48 -109ZM0 0L100 64A119 119 0 0 1 70 96Z" fill="#fff4d4" opacity=".052"/>
      <circle r="45" fill="url(#label)" stroke="#b2a47f" stroke-width="1"/>
      <circle r="39" fill="none" stroke="#9dbab2" opacity=".65"/>
      <circle r="32" fill="none" stroke="#9dbab2" opacity=".4"/>
      <circle r="12" fill="#172127" stroke="#8a9c97"/>
      <circle r="6" fill="url(#axle)"/>
    </g>
    <g id="strobe-ring"><use href="#strobe-scale"/><g class="strobe-mark"><circle cy="-105" r="10" fill="#0a151d" stroke="#97f2fc" stroke-width="2"/><circle cy="-105" r="6" fill="#8df5ff"/></g></g>
  </defs>
  <rect width="500" height="392" fill="url(#wood)"/>
  ${repeat(90, (i) => `<path d="M0 ${(i * 137.5) % 392} q150 ${10 * Math.sin(i)} 250 0 t250 -1" stroke="${i % 3 ? '#170d09' : '#fdd5a3'}" stroke-width="${i % 6 === 0 ? 1.2 : 0.45}" fill="none" opacity=".16"/>`)}
  <rect width="500" height="392" fill="url(#pool)"/>
  <g filter="url(#lift)"><rect x="17" y="16" width="466" height="360" rx="14" fill="#15181d"/>
  <rect x="17" y="13" width="466" height="358" rx="12" fill="#2b3134" stroke="#9a8b73" stroke-width="1.5"/>
  <rect x="17" y="13" width="466" height="358" rx="12" fill="url(#pool)"/></g>
  <g transform="translate(199 192)">
    <use href="#platter" filter="url(#lift)"/>
    <use href="#strobe-ring" data-dial="live"/>
    <path d="M-5 -173h10L0 -153Z" fill="#fff0c4"/>
  </g>
  <g transform="translate(422 85)" filter="url(#lift)">
    <circle r="38" fill="#161b21" stroke="#b29f7b" stroke-width="2"/><circle r="30" stroke="url(#steel)" stroke-width="5" fill="#464038"/>
    <g transform="rotate(17)"><path d="M0 -43V134q0 18-12 30l-35 35" stroke="#17181a" stroke-width="14" fill="none"/>
    <path d="M0 -43V134q0 18-12 30l-35 35" stroke="url(#steel)" stroke-width="10" fill="none"/>
    <path d="M-2 -38V138q0 13-14 26l-34 33" stroke="#fff3d4" stroke-width="2" fill="none"/>
    <rect x="-18" y="-54" width="36" height="35" rx="5" fill="url(#steel)"/>
    <circle r="15" fill="url(#steel)"/><circle r="7" fill="#35383b"/>
    <g transform="translate(-43 195) rotate(45)"><rect x="-10" width="20" height="37" rx="3" fill="#15191d" stroke="#c3bba5"/><path d="M-7 28h14v11H-7z" fill="#c57541"/><circle cy="8" r="2" fill="#b2b4a6"/></g></g>
  </g>
  <g transform="translate(423 307)"><circle r="31" fill="#171c23" stroke="#80745d"/><circle r="24" fill="url(#steel)"/><circle r="19" fill="#292e32"/><path d="M0 -10v-10" stroke="#f1cf95" stroke-width="2"/></g>
  <circle cx="391" cy="343" r="3.2" fill="#f6ca6f"/><text x="404" y="347" font-size="10" letter-spacing="1" fill="#ded8c6">60 RPM</text></svg>`;
}

export const monitor = `<svg class="strobe-monitor" viewBox="0 0 392 392" role="img" aria-label="相机逐帧记录的同一唱盘">
  <g transform="translate(196 196)">
    <path stroke="#617987" opacity=".68" fill="none" d="M-174 -150v-24h24M150 -174h24v24M174 150v24h-24M-150 174h-24v-24"/>
    <use href="#platter"/>
    <use href="#strobe-ring" data-dial="sample"/>
    <path d="M-5 -177h10L0 -153Z" fill="#fff0c4"/>
    <g class="strobe-trace" fill="none" stroke-width="3" stroke-linecap="round"></g>
  </g></svg>`;
