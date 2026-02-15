// Liego PDF Export
// Generates a multi-page PDF with:
// 1. Overview page showing the full mosaic with block grid
// 2. One page per 16x16 block with colored dots and per-block legend
// 3. Summary page with total piece counts per color

(function () {
  "use strict";

  if (typeof window === "undefined" || !window.PDFLib) return;

  const { PDFDocument, rgb, StandardFonts, PDFName, PDFString, PDFArray, PDFDict, PDFNumber } = window.PDFLib;

  // A4 dimensions in points.
  const A4_WIDTH = 595.28;
  const A4_HEIGHT = 841.89;
  const MARGIN = 36;
  const FOOTER_HEIGHT = 24;

  const hexToRgbNorm = (hex) => {
    const h = hex.replace("#", "");
    const bigint = parseInt(h, 16);
    return {
      r: ((bigint >> 16) & 255) / 255,
      g: ((bigint >> 8) & 255) / 255,
      b: (bigint & 255) / 255,
    };
  };

  const getLuminance = (hex) => {
    const { r, g, b } = hexToRgbNorm(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const normalizeHex = (hex) => hex.toLowerCase();

  const getHiddenSet = (hiddenColors) =>
    new Set((hiddenColors || []).map(normalizeHex));

  // Draw a single 16x16 block page.
  const drawBlockPage = async (options) => {
    const {
      page, font, fontBold,
      mappedPixels, mappedPalette,
      gridWidth, blockSize,
      blockCol, blockRow,
      totalBlockCols, totalBlockRows,
      hiddenSet, colorNumbers,
    } = options;

    const pageWidth = A4_WIDTH;
    const pageHeight = A4_HEIGHT;

    // Block label (e.g., "Block A1", "Block B3").
    const colLabel = String.fromCharCode(65 + blockCol); // A, B, C...
    const rowLabel = String(blockRow + 1);
    const blockLabel = `Block ${colLabel}${rowLabel}`;
    const positionLabel = `(column ${blockCol + 1} of ${totalBlockCols}, row ${blockRow + 1} of ${totalBlockRows})`;

    // Header.
    const headerY = pageHeight - MARGIN;
    page.drawText(blockLabel, {
      x: MARGIN,
      y: headerY - 14,
      size: 16,
      font: fontBold,
      color: rgb(0.05, 0.05, 0.1),
    });
    page.drawText(positionLabel, {
      x: MARGIN,
      y: headerY - 30,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.45),
    });

    // Calculate grid area.
    const gridTop = headerY - 46;
    const legendHeight = 160; // Reserve space for legend at bottom.
    const gridAreaHeight = gridTop - MARGIN - FOOTER_HEIGHT - legendHeight;
    const gridAreaWidth = pageWidth - 2 * MARGIN;

    const cellSize = Math.min(
      Math.floor(gridAreaWidth / blockSize),
      Math.floor(gridAreaHeight / blockSize)
    );

    const gridPixelWidth = cellSize * blockSize;
    const gridPixelHeight = cellSize * blockSize;
    const gridX = MARGIN + (gridAreaWidth - gridPixelWidth) / 2;
    const gridY = gridTop - gridPixelHeight;

    // Count colors in this block.
    const blockCounts = {};
    const startX = blockCol * blockSize;
    const startY = blockRow * blockSize;

    for (let dy = 0; dy < blockSize; dy += 1) {
      for (let dx = 0; dx < blockSize; dx += 1) {
        const gx = startX + dx;
        const gy = startY + dy;
        if (gx >= gridWidth || gy >= options.gridHeight) continue;
        const index = gy * gridWidth + gx;
        const paletteIndex = mappedPixels[index];
        const color = mappedPalette[paletteIndex];
        if (!color) continue;
        const hex = normalizeHex(color.hex);
        if (!blockCounts[hex]) {
          blockCounts[hex] = { color, count: 0 };
        }
        blockCounts[hex].count += 1;
      }
    }

    // Draw grid background.
    page.drawRectangle({
      x: gridX,
      y: gridY,
      width: gridPixelWidth,
      height: gridPixelHeight,
      color: rgb(0.91, 0.91, 0.91),
    });

    // Draw colored dots.
    const dotRadius = cellSize * 0.42;
    for (let dy = 0; dy < blockSize; dy += 1) {
      for (let dx = 0; dx < blockSize; dx += 1) {
        const gx = startX + dx;
        const gy = startY + dy;
        if (gx >= gridWidth || gy >= options.gridHeight) continue;
        const index = gy * gridWidth + gx;
        const paletteIndex = mappedPixels[index];
        const color = mappedPalette[paletteIndex];
        if (!color) continue;
        if (hiddenSet.has(normalizeHex(color.hex))) continue;

        const cx = gridX + dx * cellSize + cellSize / 2;
        const cy = gridY + gridPixelHeight - (dy * cellSize + cellSize / 2);
        const { r: cr, g: cg, b: cb } = hexToRgbNorm(color.hex);

        page.drawCircle({
          x: cx,
          y: cy,
          size: dotRadius,
          color: rgb(cr, cg, cb),
        });

        // Draw color number centered in the dot.
        if (colorNumbers) {
          const hex = normalizeHex(color.hex);
          const num = colorNumbers.get(hex);
          if (num != null) {
            const numStr = String(num);
            const numFontSize = Math.max(4, cellSize * 0.35);
            const lum = getLuminance(color.hex);
            const textColor = lum > 0.45 ? rgb(0, 0, 0) : rgb(1, 1, 1);
            const textWidth = font.widthOfTextAtSize(numStr, numFontSize);
            page.drawText(numStr, {
              x: cx - textWidth / 2,
              y: cy - numFontSize * 0.35,
              size: numFontSize,
              font: fontBold,
              color: textColor,
            });
          }
        }
      }
    }

    // Draw grid lines.
    const thinLine = 0.3;
    const gridLineColor = rgb(0, 0, 0);
    const gridLineOpacity = 0.2;

    for (let dx = 0; dx <= blockSize; dx += 1) {
      const x = gridX + dx * cellSize;
      page.drawLine({
        start: { x, y: gridY },
        end: { x, y: gridY + gridPixelHeight },
        thickness: thinLine,
        color: gridLineColor,
        opacity: gridLineOpacity,
      });
    }
    for (let dy = 0; dy <= blockSize; dy += 1) {
      const y = gridY + dy * cellSize;
      page.drawLine({
        start: { x: gridX, y },
        end: { x: gridX + gridPixelWidth, y },
        thickness: thinLine,
        color: gridLineColor,
        opacity: gridLineOpacity,
      });
    }

    // Draw row/column numbers.
    const indexSize = 7;
    const indexColor = rgb(0.3, 0.3, 0.35);
    for (let dx = 0; dx < blockSize; dx += 1) {
      const x = gridX + dx * cellSize + cellSize / 2 - 2;
      page.drawText(String(dx + 1), {
        x,
        y: gridY + gridPixelHeight + 4,
        size: indexSize,
        font,
        color: indexColor,
      });
      page.drawText(String(dx + 1), {
        x,
        y: gridY - 12,
        size: indexSize,
        font,
        color: indexColor,
      });
    }
    for (let dy = 0; dy < blockSize; dy += 1) {
      const y = gridY + gridPixelHeight - (dy * cellSize + cellSize / 2) - 3;
      page.drawText(String(dy + 1), {
        x: gridX - 14,
        y,
        size: indexSize,
        font,
        color: indexColor,
      });
      page.drawText(String(dy + 1), {
        x: gridX + gridPixelWidth + 4,
        y,
        size: indexSize,
        font,
        color: indexColor,
      });
    }

    // Draw per-block legend.
    const legendTop = gridY - 30;
    const legendX = MARGIN;
    const legendColWidth = 170;
    const legendRowHeight = 16;
    const swatchSize = 10;
    const maxCols = Math.floor((pageWidth - 2 * MARGIN) / legendColWidth);

    page.drawText("Block legend", {
      x: legendX,
      y: legendTop,
      size: 10,
      font: fontBold,
      color: rgb(0.05, 0.05, 0.1),
    });

    const sortedColors = Object.values(blockCounts).sort((a, b) => b.count - a.count);
    let col = 0;
    let row = 0;
    const maxRows = Math.floor((legendTop - MARGIN - FOOTER_HEIGHT) / legendRowHeight);

    sortedColors.forEach((entry, i) => {
      if (row >= maxRows) {
        col += 1;
        row = 0;
      }
      if (col >= maxCols) return;

      const x = legendX + col * legendColWidth;
      const y = legendTop - 18 - row * legendRowHeight;
      const { r: cr, g: cg, b: cb } = hexToRgbNorm(entry.color.hex);

      // Color dot.
      page.drawCircle({
        x: x + swatchSize / 2,
        y: y + swatchSize / 2 - 2,
        size: swatchSize / 2,
        color: rgb(cr, cg, cb),
      });

      // Color number inside the legend swatch.
      if (colorNumbers) {
        const hex = normalizeHex(entry.color.hex);
        const num = colorNumbers.get(hex);
        if (num != null) {
          const numStr = String(num);
          const numSize = 5.5;
          const lum = getLuminance(entry.color.hex);
          const numColor = lum > 0.45 ? rgb(0, 0, 0) : rgb(1, 1, 1);
          const numWidth = font.widthOfTextAtSize(numStr, numSize);
          page.drawText(numStr, {
            x: x + swatchSize / 2 - numWidth / 2,
            y: y + swatchSize / 2 - 2 - numSize * 0.35,
            size: numSize,
            font: fontBold,
            color: numColor,
          });
        }
      }

      // Color name and count (with number prefix).
      const numPrefix = colorNumbers ? (() => {
        const hex = normalizeHex(entry.color.hex);
        const num = colorNumbers.get(hex);
        return num != null ? `#${num} ` : "";
      })() : "";
      const label = `${numPrefix}${entry.color.name} (${entry.count})`;
      page.drawText(label, {
        x: x + swatchSize + 6,
        y: y - 1,
        size: 7.5,
        font,
        color: rgb(0.15, 0.15, 0.2),
        maxWidth: legendColWidth - swatchSize - 12,
      });

      row += 1;
    });

    // Footer.
    page.drawText(`https://liego.slok.dev/`, {
      x: MARGIN,
      y: MARGIN / 2,
      size: 7,
      font,
      color: rgb(0.5, 0.5, 0.55),
    });

    page.drawText(blockLabel, {
      x: pageWidth - MARGIN - 60,
      y: MARGIN / 2,
      size: 7,
      font,
      color: rgb(0.5, 0.5, 0.55),
    });
  };

  // Draw overview page showing the full mosaic with block grid.
  const drawOverviewPage = (options) => {
    const {
      page, font, fontBold,
      mappedPixels, mappedPalette,
      gridWidth, gridHeight, blockSize,
      totalBlockCols, totalBlockRows,
      hiddenSet,
    } = options;

    const pageWidth = A4_WIDTH;
    const pageHeight = A4_HEIGHT;

    // Header.
    const headerY = pageHeight - MARGIN;
    page.drawText("Liego Mosaic - Overview", {
      x: MARGIN,
      y: headerY - 14,
      size: 16,
      font: fontBold,
      color: rgb(0.05, 0.05, 0.1),
    });
    page.drawText(`${gridWidth} x ${gridHeight} dots | ${totalBlockCols} x ${totalBlockRows} baseplates (16x16)`, {
      x: MARGIN,
      y: headerY - 30,
      size: 9,
      font,
      color: rgb(0.4, 0.4, 0.45),
    });

    // Calculate cell size to fit the full grid on the page.
    const gridTop = headerY - 46;
    const gridAreaHeight = gridTop - MARGIN - FOOTER_HEIGHT;
    const gridAreaWidth = pageWidth - 2 * MARGIN;

    const cellSize = Math.min(
      gridAreaWidth / gridWidth,
      gridAreaHeight / gridHeight
    );

    const gridPixelWidth = cellSize * gridWidth;
    const gridPixelHeight = cellSize * gridHeight;
    const gridX = MARGIN + (gridAreaWidth - gridPixelWidth) / 2;
    const gridY = gridTop - gridPixelHeight;

    // Draw background.
    page.drawRectangle({
      x: gridX,
      y: gridY,
      width: gridPixelWidth,
      height: gridPixelHeight,
      color: rgb(0.91, 0.91, 0.91),
    });

    // Draw colored cells (as small rectangles for overview — circles too small).
    for (let gy = 0; gy < gridHeight; gy += 1) {
      for (let gx = 0; gx < gridWidth; gx += 1) {
        const index = gy * gridWidth + gx;
        const paletteIndex = mappedPixels[index];
        const color = mappedPalette[paletteIndex];
        if (!color) continue;
        if (hiddenSet.has(normalizeHex(color.hex))) continue;

        const x = gridX + gx * cellSize;
        const y = gridY + gridPixelHeight - (gy + 1) * cellSize;
        const { r: cr, g: cg, b: cb } = hexToRgbNorm(color.hex);

        page.drawRectangle({
          x,
          y,
          width: cellSize,
          height: cellSize,
          color: rgb(cr, cg, cb),
        });
      }
    }

    // Draw block grid lines (thick).
    for (let bx = 0; bx <= totalBlockCols; bx += 1) {
      const x = gridX + bx * blockSize * cellSize;
      page.drawLine({
        start: { x, y: gridY },
        end: { x, y: gridY + gridPixelHeight },
        thickness: 1.2,
        color: rgb(0, 0, 0),
        opacity: 0.6,
      });
    }
    for (let by = 0; by <= totalBlockRows; by += 1) {
      const y = gridY + by * blockSize * cellSize;
      page.drawLine({
        start: { x: gridX, y },
        end: { x: gridX + gridPixelWidth, y },
        thickness: 1.2,
        color: rgb(0, 0, 0),
        opacity: 0.6,
      });
    }

    // Draw block labels.
    const labelSize = Math.min(10, cellSize * blockSize * 0.3);
    for (let by = 0; by < totalBlockRows; by += 1) {
      for (let bx = 0; bx < totalBlockCols; bx += 1) {
        const colLabel = String.fromCharCode(65 + bx);
        const rowLabel = String(by + 1);
        const label = `${colLabel}${rowLabel}`;
        const cx = gridX + bx * blockSize * cellSize + (blockSize * cellSize) / 2 - labelSize;
        const cy = gridY + gridPixelHeight - by * blockSize * cellSize - (blockSize * cellSize) / 2 - labelSize / 2;

        // White background for readability.
        const bgPad = 3;
        page.drawRectangle({
          x: cx - bgPad,
          y: cy - bgPad,
          width: labelSize * 2 + bgPad * 2,
          height: labelSize + bgPad * 2,
          color: rgb(1, 1, 1),
          opacity: 0.8,
        });

        page.drawText(label, {
          x: cx,
          y: cy,
          size: labelSize,
          font: fontBold,
          color: rgb(0.1, 0.1, 0.15),
        });
      }
    }

    // Footer.
    page.drawText("https://liego.slok.dev/", {
      x: MARGIN,
      y: MARGIN / 2,
      size: 7,
      font,
      color: rgb(0.5, 0.5, 0.55),
    });
  };

  // Add a URI link annotation to a page.
  const addLinkAnnotation = (page, pdfDoc, { x, y, width, height, uri }) => {
    const context = pdfDoc.context;
    const annot = context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [x, y, x + width, y + height],
      Border: [0, 0, 0],
      A: {
        Type: "Action",
        S: "URI",
        URI: PDFString.of(uri),
      },
    });
    const annots = page.node.lookup(PDFName.of("Annots"));
    if (annots instanceof PDFArray) {
      annots.push(context.register(annot));
    } else {
      page.node.set(PDFName.of("Annots"), context.obj([context.register(annot)]));
    }
  };

  // Draw summary page with total piece counts.
  const drawSummaryPage = (options) => {
    const {
      pdfDoc, page, font, fontBold,
      mappedPalette, counts,
      gridWidth, gridHeight, blockSize,
      hiddenSet, colorNumbers, hexToPartNo,
    } = options;

    const pageWidth = A4_WIDTH;
    const pageHeight = A4_HEIGHT;
    const totalBlockCols = gridWidth / blockSize;
    const totalBlockRows = gridHeight / blockSize;

    // Header.
    const headerY = pageHeight - MARGIN;
    page.drawText("Liego Mosaic - Summary", {
      x: MARGIN,
      y: headerY - 14,
      size: 16,
      font: fontBold,
      color: rgb(0.05, 0.05, 0.1),
    });

    let infoY = headerY - 40;
    const infoSize = 10;
    const infoColor = rgb(0.2, 0.2, 0.25);

    page.drawText(`Grid: ${gridWidth} x ${gridHeight} dots`, {
      x: MARGIN, y: infoY, size: infoSize, font, color: infoColor,
    });
    infoY -= 16;
    page.drawText(`Baseplates: ${totalBlockCols} x ${totalBlockRows} = ${totalBlockCols * totalBlockRows} plates (16x16)`, {
      x: MARGIN, y: infoY, size: infoSize, font, color: infoColor,
    });
    infoY -= 16;
    const totalDots = counts.reduce((sum, c) => sum + c, 0);
    page.drawText(`Total tiles: ${totalDots.toLocaleString()}`, {
      x: MARGIN, y: infoY, size: infoSize, font, color: infoColor,
    });

    // Color table.
    infoY -= 30;
    page.drawText("#", {
      x: MARGIN, y: infoY, size: 9, font: fontBold, color: rgb(0.3, 0.3, 0.35),
    });
    page.drawText("Color", {
      x: MARGIN + 30, y: infoY, size: 9, font: fontBold, color: rgb(0.3, 0.3, 0.35),
    });
    page.drawText("BrickLink ID", {
      x: MARGIN + 230, y: infoY, size: 9, font: fontBold, color: rgb(0.3, 0.3, 0.35),
    });
    page.drawText("Tiles", {
      x: MARGIN + 320, y: infoY, size: 9, font: fontBold, color: rgb(0.3, 0.3, 0.35),
    });
    page.drawText("BrickLink", {
      x: MARGIN + 390, y: infoY, size: 9, font: fontBold, color: rgb(0.3, 0.3, 0.35),
    });

    // Separator line.
    infoY -= 6;
    page.drawLine({
      start: { x: MARGIN, y: infoY },
      end: { x: pageWidth - MARGIN, y: infoY },
      thickness: 0.5,
      color: rgb(0.7, 0.7, 0.75),
    });

    const rowHeight = 18;
    const swatchSize = 10;

    // Build deduplicated color list sorted by count.
    const colorMap = new Map();
    mappedPalette.forEach((color, index) => {
      if (!color || counts[index] <= 0) return;
      const hex = normalizeHex(color.hex);
      if (colorMap.has(hex)) {
        colorMap.get(hex).count += counts[index];
      } else {
        colorMap.set(hex, { color, count: counts[index] });
      }
    });

    const sortedColors = Array.from(colorMap.values()).sort((a, b) => b.count - a.count);

    sortedColors.forEach((entry) => {
      infoY -= rowHeight;
      if (infoY < MARGIN + FOOTER_HEIGHT) return; // Stop if out of page.

      const { r: cr, g: cg, b: cb } = hexToRgbNorm(entry.color.hex);
      const hex = normalizeHex(entry.color.hex);

      // Color number.
      const num = colorNumbers ? colorNumbers.get(hex) : null;
      if (num != null) {
        page.drawText(String(num), {
          x: MARGIN,
          y: infoY - 1,
          size: 9,
          font: fontBold,
          color: rgb(0.1, 0.1, 0.15),
        });
      }

      // Color swatch (circle).
      page.drawCircle({
        x: MARGIN + 30 + swatchSize / 2,
        y: infoY + swatchSize / 2 - 2,
        size: swatchSize / 2,
        color: rgb(cr, cg, cb),
      });

      // Number inside swatch.
      if (num != null) {
        const numStr = String(num);
        const numSize = 5.5;
        const lum = getLuminance(entry.color.hex);
        const numColor = lum > 0.45 ? rgb(0, 0, 0) : rgb(1, 1, 1);
        const numWidth = font.widthOfTextAtSize(numStr, numSize);
        page.drawText(numStr, {
          x: MARGIN + 30 + swatchSize / 2 - numWidth / 2,
          y: infoY + swatchSize / 2 - 2 - numSize * 0.35,
          size: numSize,
          font: fontBold,
          color: numColor,
        });
      }

      // Name.
      page.drawText(entry.color.name || entry.color.hex, {
        x: MARGIN + 30 + swatchSize + 8,
        y: infoY - 1,
        size: 9,
        font,
        color: rgb(0.1, 0.1, 0.15),
      });

      // BrickLink ID.
      page.drawText(entry.color.code ? `#${entry.color.code}` : "-", {
        x: MARGIN + 230,
        y: infoY - 1,
        size: 9,
        font,
        color: rgb(0.3, 0.3, 0.35),
      });

      // Count.
      page.drawText(String(entry.count), {
        x: MARGIN + 320,
        y: infoY - 1,
        size: 9,
        font: fontBold,
        color: rgb(0.1, 0.1, 0.15),
      });

      // BrickLink link.
      if (entry.color.code && hexToPartNo) {
        const partNo = hexToPartNo.get(hex) || "98138";
        const linkText = "View";
        const linkX = MARGIN + 390;
        const linkY = infoY - 1;
        const linkFontSize = 8;
        const linkWidth = font.widthOfTextAtSize(linkText, linkFontSize);
        page.drawText(linkText, {
          x: linkX,
          y: linkY,
          size: linkFontSize,
          font,
          color: rgb(0.13, 0.40, 0.67),
        });
        // Underline.
        page.drawLine({
          start: { x: linkX, y: linkY - 1 },
          end: { x: linkX + linkWidth, y: linkY - 1 },
          thickness: 0.5,
          color: rgb(0.13, 0.40, 0.67),
        });
        const uri = `https://www.bricklink.com/v2/catalog/catalogitem.page?P=${partNo}&C=${entry.color.code}`;
        addLinkAnnotation(page, pdfDoc, {
          x: linkX,
          y: linkY - 2,
          width: linkWidth,
          height: linkFontSize + 2,
          uri,
        });
      }
    });

    // Total row.
    infoY -= rowHeight + 4;
    if (infoY >= MARGIN + FOOTER_HEIGHT) {
      page.drawLine({
        start: { x: MARGIN, y: infoY + rowHeight - 2 },
        end: { x: pageWidth - MARGIN, y: infoY + rowHeight - 2 },
        thickness: 0.5,
        color: rgb(0.7, 0.7, 0.75),
      });
      page.drawText("TOTAL", {
        x: MARGIN + 30 + swatchSize + 8,
        y: infoY - 1,
        size: 9,
        font: fontBold,
        color: rgb(0.05, 0.05, 0.1),
      });
      page.drawText(String(totalDots), {
        x: MARGIN + 320,
        y: infoY - 1,
        size: 9,
        font: fontBold,
        color: rgb(0.05, 0.05, 0.1),
      });
    }

    // Footer.
    page.drawText("https://liego.slok.dev/", {
      x: MARGIN,
      y: MARGIN / 2,
      size: 7,
      font,
      color: rgb(0.5, 0.5, 0.55),
    });
  };

  // Main export function.
  const downloadPatternPdf = async (options) => {
    const {
      gridWidth, gridHeight, blockSize,
      mappedPixels, mappedPalette, counts,
      hiddenColors, colorNumbers, hexToPartNo,
    } = options;

    const pdfDoc = await PDFDocument.create();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const hiddenSet = getHiddenSet(hiddenColors);

    const totalBlockCols = gridWidth / blockSize;
    const totalBlockRows = gridHeight / blockSize;

    // Page 1: Overview.
    const overviewPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    drawOverviewPage({
      page: overviewPage, font, fontBold,
      mappedPixels, mappedPalette,
      gridWidth, gridHeight, blockSize,
      totalBlockCols, totalBlockRows,
      hiddenSet,
    });

    // Pages 2..N: One page per 16x16 block (row by row, left to right).
    for (let blockRow = 0; blockRow < totalBlockRows; blockRow += 1) {
      for (let blockCol = 0; blockCol < totalBlockCols; blockCol += 1) {
        const blockPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
        await drawBlockPage({
          page: blockPage, font, fontBold,
          mappedPixels, mappedPalette,
          gridWidth, gridHeight, blockSize,
          blockCol, blockRow,
          totalBlockCols, totalBlockRows,
          hiddenSet, colorNumbers,
        });
      }
    }

    // Last page: Summary.
    const summaryPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    drawSummaryPage({
      pdfDoc, page: summaryPage, font, fontBold,
      mappedPalette, counts,
      gridWidth, gridHeight, blockSize,
      hiddenSet, colorNumbers, hexToPartNo,
    });

    // Download.
    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "lego-mosaic-pattern.pdf";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  window.LiegoPdf = { downloadPatternPdf };
})();
