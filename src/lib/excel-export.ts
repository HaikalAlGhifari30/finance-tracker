export interface StyledTableBlock {
  sectionTitle?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  currencyCols?: number[];
  percentCols?: number[];
  skipCurrencyRowIndices?: number[];
  footerRow?: Array<string | number>;
  typeColIndex?: number;
  visualBarColIndex?: number;
  visualBarColor?: string;
}

export interface StyledEmbeddedChart {
  title?: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface StyledSheetSpec {
  sheetName: string;
  title: string;
  subtitle?: string;
  includeRowNumbers?: boolean;
  // Single-table mode
  headers?: string[];
  rows?: Array<Array<string | number>>;
  currencyCols?: number[];
  percentCols?: number[];
  skipCurrencyRowIndices?: number[];
  footerRow?: Array<string | number>;
  enableAutoFilter?: boolean;
  typeColIndex?: number;
  visualBarColIndex?: number;
  visualBarColor?: string;
  // Multi-section all-in-one mode
  sections?: StyledTableBlock[];
  // Optional PNG charts embedded cleanly below the tables
  embeddedCharts?: StyledEmbeddedChart[];
}

const BORDER_COLOR = "FFD5E4E4";
const TEAL_DARK = "FF0B6A6D";
const TEAL_HEADER = "FF0E787B";
const MINT_SUBTITLE = "FFEBF6F6";
const ZEBRA_ALT = "FFF7FAFA";
const TOTAL_FILL = "FFE4F4F3";
const TEXT_DARK = "FF0F2324";
const TEXT_MUTED = "FF4D6869";

export async function downloadStyledExcel(
  sheets: StyledSheetSpec[],
  fileName: string
) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "FinTrack";
  workbook.created = new Date();

  for (const spec of sheets) {
    const includeNo = spec.includeRowNumbers !== false;
    const rawSections: StyledTableBlock[] =
      spec.sections && spec.sections.length > 0
        ? spec.sections
        : [
            {
              headers: spec.headers || [],
              rows: spec.rows || [],
              currencyCols: spec.currencyCols,
              percentCols: spec.percentCols,
              skipCurrencyRowIndices: spec.skipCurrencyRowIndices,
              footerRow: spec.footerRow,
              typeColIndex: spec.typeColIndex,
              visualBarColIndex: spec.visualBarColIndex,
              visualBarColor: spec.visualBarColor,
            },
          ];

    // Normalize sections to prepend "No" column when includeRowNumbers is enabled
    const sections = rawSections.map((sec) => {
      if (!includeNo) return sec;
      return {
        ...sec,
        headers: ["No", ...sec.headers],
        rows: sec.rows.map((r, idx) => [idx + 1, ...r]),
        currencyCols: (sec.currencyCols || []).map((c) => c + 1),
        percentCols: (sec.percentCols || []).map((c) => c + 1),
        footerRow: sec.footerRow ? ["", ...sec.footerRow] : undefined,
        typeColIndex: sec.typeColIndex !== undefined ? sec.typeColIndex + 1 : undefined,
        visualBarColIndex: sec.visualBarColIndex !== undefined ? sec.visualBarColIndex + 1 : undefined,
      };
    });

    const maxCols = Math.max(1, ...sections.map((s) => s.headers.length));
    const isComposite = Boolean(spec.sections && spec.sections.length > 0);

    const ws = workbook.addWorksheet(spec.sheetName.slice(0, 31), {
      views: [
        isComposite
          ? { state: "frozen", ySplit: spec.subtitle ? 2 : 1, showGridLines: true }
          : { state: "frozen", ySplit: spec.subtitle ? 4 : 3, showGridLines: true },
      ],
    });

    // 1. Centered Title Banner
    const titleRow = ws.addRow([spec.title]);
    titleRow.height = 32;
    ws.mergeCells(1, 1, 1, maxCols);
    const titleCell = titleRow.getCell(1);
    titleCell.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_DARK } };
    titleCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

    // 2. Centered Subtitle Bar
    if (spec.subtitle) {
      const subRow = ws.addRow([spec.subtitle]);
      subRow.height = 22;
      ws.mergeCells(2, 1, 2, maxCols);
      const subCell = subRow.getCell(1);
      subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: TEXT_MUTED } };
      subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MINT_SUBTITLE } };
      subCell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    }

    // Track column widths across all sections
    const colMaxLens = Array<number>(maxCols).fill(10);
    if (includeNo) colMaxLens[0] = 6;

    // 3. Render each table section
    sections.forEach((sec, secIdx) => {
      const spacer = ws.addRow([]);
      spacer.height = secIdx === 0 ? 10 : 14;

      const secCols = sec.headers.length;
      const currencySet = new Set(sec.currencyCols || []);
      const percentSet = new Set(sec.percentCols || []);
      const skipCurrencySet = new Set(sec.skipCurrencyRowIndices || []);

      if (sec.sectionTitle) {
        const secRow = ws.addRow([sec.sectionTitle]);
        secRow.height = 24;
        ws.mergeCells(secRow.number, 1, secRow.number, secCols);
        const secCell = secRow.getCell(1);
        secCell.font = { name: "Calibri", size: 11, bold: true, color: { argb: TEAL_DARK } };
        secCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: MINT_SUBTITLE } };
        secCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
        secCell.border = {
          bottom: { style: "thin", color: { argb: TEAL_DARK } },
        };
      }

      // Header row
      const headerRow = ws.addRow(sec.headers);
      const headerRowNum = headerRow.number;
      headerRow.height = 25;
      for (let c = 1; c <= secCols; c++) {
        const colIdx = c - 1;
        const cell = headerRow.getCell(c);
        const isNoCol = includeNo && colIdx === 0;
        cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_HEADER } };
        cell.alignment = {
          vertical: "middle",
          horizontal: isNoCol
            ? "center"
            : currencySet.has(colIdx) || percentSet.has(colIdx)
              ? "right"
              : "left",
          indent: isNoCol || currencySet.has(colIdx) || percentSet.has(colIdx) ? 0 : 1,
        };
        cell.border = {
          top: { style: "thin", color: { argb: TEAL_DARK } },
          bottom: { style: "medium", color: { argb: TEAL_DARK } },
          left: { style: "thin", color: { argb: "FF169896" } },
          right: { style: "thin", color: { argb: "FF169896" } },
        };
        if (!isNoCol) {
          colMaxLens[colIdx] = Math.max(colMaxLens[colIdx], sec.headers[colIdx].length + 4);
        }
      }

      // Data rows
      sec.rows.forEach((rowVals, rowIdx) => {
        const dataRow = ws.addRow(rowVals);
        dataRow.height = 21;
        const isAlt = rowIdx % 2 === 1;
        const baseFill = isAlt ? ZEBRA_ALT : "FFFFFFFF";

        for (let c = 1; c <= secCols; c++) {
          const colIdx = c - 1;
          const cell = dataRow.getCell(c);
          const val = rowVals[colIdx];
          const isNoCol = includeNo && colIdx === 0;

          let fontColor = isNoCol ? TEXT_MUTED : TEXT_DARK;
          let bold = false;
          let fillColor = baseFill;

          if (sec.typeColIndex === colIdx && typeof val === "string") {
            if (val === "Pemasukan") {
              fontColor = "FF0B6A6D";
              fillColor = "FFEBF8F5";
              bold = true;
            } else if (val === "Pengeluaran") {
              fontColor = "FFE11D48";
              fillColor = "FFFFF1F2";
              bold = true;
            }
          }

          if (sec.visualBarColIndex === colIdx && typeof val === "string") {
            fontColor = sec.visualBarColor || TEAL_DARK;
          }

          if (currencySet.has(colIdx) && !skipCurrencySet.has(rowIdx) && typeof val === "number") {
            cell.numFmt = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
            if (val < 0) fontColor = "FFE11D48";
          } else if (percentSet.has(colIdx) && typeof val === "number") {
            cell.numFmt = '0.0"%"';
          }

          cell.font = { name: "Calibri", size: 10, bold, color: { argb: fontColor } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillColor } };
          cell.alignment = {
            vertical: "middle",
            horizontal: isNoCol
              ? "center"
              : currencySet.has(colIdx) || percentSet.has(colIdx)
                ? "right"
                : "left",
            indent: isNoCol || currencySet.has(colIdx) || percentSet.has(colIdx) ? 0 : 1,
          };
          cell.border = {
            top: { style: "thin", color: { argb: BORDER_COLOR } },
            bottom: { style: "thin", color: { argb: BORDER_COLOR } },
            left: { style: "thin", color: { argb: BORDER_COLOR } },
            right: { style: "thin", color: { argb: BORDER_COLOR } },
          };

          if (!isNoCol && val !== undefined && val !== null) {
            const len =
              typeof val === "number" && currencySet.has(colIdx)
                ? `Rp ${val.toLocaleString("id-ID")}`.length + 4
                : String(val).length + 3;
            colMaxLens[colIdx] = Math.max(colMaxLens[colIdx], len);
          }
        }
      });

      // Footer row
      if (sec.footerRow) {
        const foot = ws.addRow(sec.footerRow);
        foot.height = 24;
        for (let c = 1; c <= secCols; c++) {
          const colIdx = c - 1;
          const cell = foot.getCell(c);
          const val = sec.footerRow[colIdx];
          const isNoCol = includeNo && colIdx === 0;
          if (currencySet.has(colIdx) && typeof val === "number") {
            cell.numFmt = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
          } else if (percentSet.has(colIdx) && typeof val === "number") {
            cell.numFmt = '0.0"%"';
          }
          cell.font = {
            name: "Calibri",
            size: 10.5,
            bold: true,
            color: { argb: typeof val === "number" && val < 0 ? "FFE11D48" : TEAL_DARK },
          };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TOTAL_FILL } };
          cell.alignment = {
            vertical: "middle",
            horizontal: isNoCol
              ? "center"
              : currencySet.has(colIdx) || percentSet.has(colIdx)
                ? "right"
                : "left",
            indent: isNoCol || currencySet.has(colIdx) || percentSet.has(colIdx) ? 0 : 1,
          };
          cell.border = {
            top: { style: "medium", color: { argb: TEAL_DARK } },
            bottom: { style: "double", color: { argb: TEAL_DARK } },
            left: { style: "thin", color: { argb: BORDER_COLOR } },
            right: { style: "thin", color: { argb: BORDER_COLOR } },
          };
          if (!isNoCol && val !== undefined && val !== null) {
            const len =
              typeof val === "number" && currencySet.has(colIdx)
                ? `Rp ${val.toLocaleString("id-ID")}`.length + 4
                : String(val).length + 4;
            colMaxLens[colIdx] = Math.max(colMaxLens[colIdx], len);
          }
        }
      }

      // AutoFilter only for single-table sheets
      if (!isComposite && spec.enableAutoFilter !== false && sec.rows.length > 0) {
        ws.autoFilter = {
          from: { row: headerRowNum, column: 1 },
          to: { row: headerRowNum + sec.rows.length, column: secCols },
        };
      }
    });

    // Ensure merged title/subtitle never get truncated across narrow 2-3 column sheets
    const requiredBannerWidth = Math.max(
      spec.title.length * 1.25 + 6,
      spec.subtitle ? spec.subtitle.length * 1.05 + 6 : 0
    );
    const currentTotalWidth = colMaxLens.reduce((s, w) => s + Math.min(46, w), 0);
    if (currentTotalWidth < requiredBannerWidth) {
      const deficit = requiredBannerWidth - currentTotalWidth;
      const shareCols = includeNo ? Math.max(1, maxCols - 1) : maxCols;
      const startIdx = includeNo ? 1 : 0;
      for (let i = startIdx; i < maxCols; i++) {
        colMaxLens[i] += Math.ceil(deficit / shareCols);
      }
    }

    for (let i = 0; i < maxCols; i++) {
      const isNoCol = includeNo && i === 0;
      ws.getColumn(i + 1).width = isNoCol
        ? 6
        : Math.min(48, Math.max(14, colMaxLens[i]));
    }

    // 4. Embed optional PNG charts cleanly below the rendered tables
    if (spec.embeddedCharts && spec.embeddedCharts.length > 0) {
      let currentRow = ws.rowCount + 2;
      for (const chart of spec.embeddedCharts) {
        if (!chart.dataUrl) continue;
        if (chart.title) {
          const chartHeaderRow = ws.getRow(currentRow);
          chartHeaderRow.height = 22;
          const labelCell = chartHeaderRow.getCell(1);
          labelCell.value = chart.title;
          labelCell.font = {
            name: "Calibri",
            size: 11,
            bold: true,
            color: { argb: TEAL_DARK },
          };
          labelCell.alignment = { vertical: "middle", horizontal: "left" };
          currentRow += 1;
        }

        const base64Data = chart.dataUrl.replace(/^data:image\/\w+;base64,/, "");
        const imageId = workbook.addImage({
          base64: base64Data,
          extension: "png",
        });

        ws.addImage(imageId, {
          tl: { col: 0.15, row: currentRow - 1 },
          ext: { width: chart.width, height: chart.height },
        });

        // Reserve rows roughly matching image height (~18px per default row)
        const rowsNeeded = Math.ceil(chart.height / 19) + 2;
        currentRow += rowsNeeded;
      }
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
