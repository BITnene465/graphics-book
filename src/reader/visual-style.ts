/** 只映射示意图的语义色；纹理和算法生成的 RGB 像素保持原值。 */
const colors: Record<string, string> = {
  '#397baf': '#285fd8',
  '#237e79': '#078169',
  '#b88036': '#cf8900',
  '#b95160': '#d14646',
  '#334b50': '#1c273f',
  '#8fa29d': '#7284a0',
};
export const plotColor = (color: string): string => colors[color.toLowerCase()] ?? color;
export const axisColors = ['#285fd8', '#078169', '#d14646'] as const;
export const stageColor = '#f7f9fd';
