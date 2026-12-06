import type { CharacterSheetOption } from '../../api';

export function getCharacterSheetOptionLayout(option: CharacterSheetOption, index: number, count: number) {
  const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = Math.max(1, Math.ceil(count / columns));
  const cellWidth = (90 - 2 * (columns - 1)) / columns;
  const cellHeight = (80 - 2 * (rows - 1)) / rows;
  const width = option.width ?? cellWidth;
  const height = option.height ?? cellHeight;
  return {
    x: option.x ?? 5 + (index % columns) * (cellWidth + 2),
    y: option.y ?? 5 + Math.floor(index / columns) * (cellHeight + 2),
    width,
    height,
  };
}
