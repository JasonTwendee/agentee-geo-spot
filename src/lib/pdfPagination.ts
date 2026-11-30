export interface PdfKeepBlock {
  top: number;
  bottom: number;
}

export interface PdfPageSlice {
  startY: number;
  endY: number;
}

export function computePdfPageSlices(params: {
  totalHeight: number;
  maxPageHeight: number;
  keepBlocks: PdfKeepBlock[];
  breakBeforeOffsets?: number[];
}): PdfPageSlice[] {
  const { totalHeight, maxPageHeight, keepBlocks, breakBeforeOffsets = [] } = params;
  if (totalHeight <= 0 || maxPageHeight <= 0) return [];

  const sortedBlocks = [...keepBlocks]
    .filter((b) => b.bottom > b.top)
    .sort((a, b) => a.top - b.top);
  const sortedBreaks = [...breakBeforeOffsets].sort((a, b) => a - b);

  const slices: PdfPageSlice[] = [];
  let cursorY = 0;

  while (cursorY < totalHeight - 1) {
    const rawEnd = cursorY + maxPageHeight;

    // Respect explicit page breaks (e.g. Appendix) if past 20% of current page
    const forcedBreak = sortedBreaks.find(
      (offset) => offset > cursorY + maxPageHeight * 0.2 && offset < rawEnd
    );
    if (forcedBreak !== undefined) {
      slices.push({ startY: cursorY, endY: forcedBreak });
      cursorY = forcedBreak;
      continue;
    }

    if (rawEnd >= totalHeight) {
      slices.push({ startY: cursorY, endY: totalHeight });
      break;
    }

    // Find any keep-together block straddling the page cut
    let cutY = rawEnd;
    for (const block of sortedBlocks) {
      const blockHeight = block.bottom - block.top;
      if (
        block.top < cutY &&
        block.bottom > cutY &&
        blockHeight <= maxPageHeight * 0.92 &&
        block.top > cursorY + 24
      ) {
        cutY = Math.max(cursorY + 24, block.top - 4);
      }
    }

    if (cutY <= cursorY) {
      cutY = Math.min(totalHeight, cursorY + maxPageHeight);
    }

    slices.push({ startY: cursorY, endY: cutY });
    cursorY = cutY;
  }

  return slices;
}
