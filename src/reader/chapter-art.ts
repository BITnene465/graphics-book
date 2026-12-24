/** 章首的参数曲面。两族曲线共用投影，橙点标出其中一个样本。 */
export function chapterArt(chapter: number) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 286 130');
  svg.setAttribute('aria-hidden', 'true');
  const phase = chapter * 0.46;
  function point(u: number, v: number) {
    const h = 18 * Math.sin(6 * u + phase + v) + 12 * Math.cos(4 * v - 3 * u);
    return [8 + 192 * u + 78 * v, 75 + 22 * u - 47 * v - h].map((x) => x.toFixed(1));
  }
  const paths = [];
  for (const across of [true, false]) {
    const n = across ? 14 : 28;
    for (let i = 0; i <= n; i++) {
      const curve = Array.from({ length: 51 }, (_, j) =>
        across ? point(j / 50, i / n) : point(i / n, j / 50),
      );
      paths.push('M' + curve.join('L'));
    }
  }
  const [x, y] = point(18 / 28, 8 / 14);
  svg.innerHTML =
    '<path d="' +
    paths.join('') +
    '" stroke="currentColor" fill="none" stroke-width=".85"/><circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="5" fill="#f07831" stroke="white" stroke-width="1.4"/>';
  return svg;
}
