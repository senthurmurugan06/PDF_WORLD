/**
 * Generate real test files for Office-to-PDF conversion testing.
 * Creates DOCX, PPTX, and XLSX files with various features.
 */

const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, AlignmentType, Header, Footer, PageNumber, NumberFormat,
  HeadingLevel, BorderStyle, TableOfContents, PageBreak, SectionType,
  ImageRun, ExternalHyperlink, TabStopPosition, TabStopType,
  UnderlineType, ShadingType, convertInchesToTwip } = require('docx');
const PptxGenJS = require('pptxgenjs');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');

const OUTPUT_DIR = path.join(__dirname);

// ── DOCX Generator ────────────────────────────────────────────────────────

async function generateDocx() {
  console.log('[PDFWorld] Generating test DOCX...');

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: convertInchesToTwip(8.5),
            height: convertInchesToTwip(11),
          },
          margin: {
            top: convertInchesToTwip(1),
            bottom: convertInchesToTwip(1),
            left: convertInchesToTwip(1.25),
            right: convertInchesToTwip(1.25),
          },
        },
      },
      headers: {
        default: new Header({
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: "PDFWorld Test Document", bold: true, size: 20 }),
              ],
              alignment: AlignmentType.RIGHT,
            }),
          ],
        }),
      },
      footers: {
        default: new Footer({
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: "Page " }),
                new TextRun({ children: [PageNumber.CURRENT], bold: true }),
                new TextRun({ text: " of " }),
                new TextRun({ children: [PageNumber.TOTAL_PAGES], bold: true }),
              ],
              alignment: AlignmentType.CENTER,
            }),
          ],
        }),
      },
      children: [
        // Title
        new Paragraph({
          children: [
            new TextRun({
              text: "PDFWorld Conversion Test Document",
              bold: true,
              size: 48,
              color: "1E3A8A",
            }),
          ],
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
          spacing: { after: 400 },
        }),

        // Subtitle
        new Paragraph({
          children: [
            new TextRun({
              text: "Comprehensive Office-to-PDF Conversion Test",
              italics: true,
              size: 28,
              color: "4B5563",
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 600 },
        }),

        // Section 1: Text Formatting
        new Paragraph({
          children: [
            new TextRun({ text: "1. Text Formatting", bold: true, size: 32, color: "1E40AF" }),
          ],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),

        new Paragraph({
          children: [
            new TextRun({ text: "This document tests various text formatting options including " }),
            new TextRun({ text: "bold", bold: true }),
            new TextRun({ text: ", " }),
            new TextRun({ text: "italic", italics: true }),
            new TextRun({ text: ", " }),
            new TextRun({ text: "underline", underline: { type: UnderlineType.SINGLE } }),
            new TextRun({ text: ", and " }),
            new TextRun({ text: "strikethrough", strike: true }),
            new TextRun({ text: " text styles." }),
          ],
          spacing: { after: 200 },
        }),

        new Paragraph({
          children: [
            new TextRun({ text: "Font sizes: ", bold: true }),
            new TextRun({ text: "Small (10pt)", size: 20 }),
            new TextRun({ text: " | " }),
            new TextRun({ text: "Normal (12pt)", size: 24 }),
            new TextRun({ text: " | " }),
            new TextRun({ text: "Large (16pt)", size: 32 }),
            new TextRun({ text: " | " }),
            new TextRun({ text: "Huge (24pt)", size: 48 }),
          ],
          spacing: { after: 200 },
        }),

        new Paragraph({
          children: [
            new TextRun({ text: "Colors: ", bold: true }),
            new TextRun({ text: "Red", color: "FF0000" }),
            new TextRun({ text: " | " }),
            new TextRun({ text: "Green", color: "00FF00" }),
            new TextRun({ text: " | " }),
            new TextRun({ text: "Blue", color: "0000FF" }),
            new TextRun({ text: " | " }),
            new TextRun({ text: "Purple", color: "800080" }),
          ],
          spacing: { after: 200 },
        }),

        // Section 2: Paragraph Alignment
        new Paragraph({
          children: [
            new TextRun({ text: "2. Paragraph Alignment", bold: true, size: 32, color: "1E40AF" }),
          ],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),

        new Paragraph({
          children: [new TextRun("This paragraph is left-aligned (default).")],
          alignment: AlignmentType.LEFT,
          spacing: { after: 100 },
        }),

        new Paragraph({
          children: [new TextRun("This paragraph is center-aligned.")],
          alignment: AlignmentType.CENTER,
          spacing: { after: 100 },
        }),

        new Paragraph({
          children: [new TextRun("This paragraph is right-aligned.")],
          alignment: AlignmentType.RIGHT,
          spacing: { after: 100 },
        }),

        new Paragraph({
          children: [new TextRun("This paragraph is justified. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.")],
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 200 },
        }),

        // Section 3: Tables
        new Paragraph({
          children: [
            new TextRun({ text: "3. Tables", bold: true, size: 32, color: "1E40AF" }),
          ],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),

        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                new TableCell({
                  children: [new Paragraph({ children: [new TextRun({ text: "Header 1", bold: true })] })],
                  shading: { type: ShadingType.SOLID, color: "1E40AF" },
                  width: { size: 33, type: WidthType.PERCENTAGE },
                }),
                new TableCell({
                  children: [new Paragraph({ children: [new TextRun({ text: "Header 2", bold: true })] })],
                  shading: { type: ShadingType.SOLID, color: "1E40AF" },
                  width: { size: 33, type: WidthType.PERCENTAGE },
                }),
                new TableCell({
                  children: [new Paragraph({ children: [new TextRun({ text: "Header 3", bold: true })] })],
                  shading: { type: ShadingType.SOLID, color: "1E40AF" },
                  width: { size: 34, type: WidthType.PERCENTAGE },
                }),
              ],
            }),
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph("Row 1, Cell 1")] }),
                new TableCell({ children: [new Paragraph("Row 1, Cell 2")] }),
                new TableCell({ children: [new Paragraph("Row 1, Cell 3")] }),
              ],
            }),
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph("Row 2, Cell 1")] }),
                new TableCell({ children: [new Paragraph("Row 2, Cell 2")] }),
                new TableCell({ children: [new Paragraph("Row 2, Cell 3")] }),
              ],
            }),
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph("Row 3, Cell 1")] }),
                new TableCell({ children: [new Paragraph("Row 3, Cell 2")] }),
                new TableCell({ children: [new Paragraph("Row 3, Cell 3")] }),
              ],
            }),
          ],
        }),

        // Section 4: Lists
        new Paragraph({
          children: [
            new TextRun({ text: "4. Lists", bold: true, size: 32, color: "1E40AF" }),
          ],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),

        new Paragraph({
          children: [new TextRun({ text: "Bullet Points:", bold: true })],
          spacing: { after: 100 },
        }),

        ...["First item", "Second item", "Third item with more text to test wrapping behavior",
            "Fourth item", "Fifth item"].map(item =>
          new Paragraph({
            children: [new TextRun(`• ${item}`)],
            spacing: { after: 50 },
          })
        ),

        // Section 5: Hyperlinks
        new Paragraph({
          children: [
            new TextRun({ text: "5. Hyperlinks", bold: true, size: 32, color: "1E40AF" }),
          ],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),

        new Paragraph({
          children: [
            new TextRun("Visit "),
            new ExternalHyperlink({
              children: [new TextRun({ text: "PDFWorld", style: "Hyperlink" })],
              link: "https://pdfworld.example.com",
            }),
            new TextRun(" for more information."),
          ],
          spacing: { after: 200 },
        }),

        // Section 6: Page Break Test
        new Paragraph({
          children: [
            new TextRun({ text: "6. Page Break Test", bold: true, size: 32, color: "1E40AF" }),
          ],
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 400, after: 200 },
        }),

        new Paragraph({
          children: [new TextRun("This content is on page 1. The next paragraph will force a page break.")],
          spacing: { after: 200 },
        }),

        new Paragraph({
          children: [new PageBreak()],
        }),

        new Paragraph({
          children: [new TextRun("This content is on page 2 after a page break.")],
          spacing: { after: 200 },
        }),

        new Paragraph({
          children: [
            new TextRun({ text: "Document created for PDFWorld conversion testing.", italics: true, color: "6B7280" }),
          ],
          spacing: { before: 400 },
          alignment: AlignmentType.CENTER,
        }),
      ],
    }],
  });

  const buffer = await Packer.toBuffer(doc);
  const outputPath = path.join(OUTPUT_DIR, 'test-document.docx');
  fs.writeFileSync(outputPath, buffer);
  console.log(`[PDFWorld] DOCX created: ${outputPath} (${buffer.length} bytes)`);
  return outputPath;
}

// ── PPTX Generator ────────────────────────────────────────────────────────

async function generatePptx() {
  console.log('[PDFWorld] Generating test PPTX...');

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'PDFWorld Test';
  pptx.title = 'PDFWorld Conversion Test Presentation';

  // Slide 1: Title Slide
  let slide = pptx.addSlide();
  slide.background = { color: '1E3A8A' };
  slide.addText('PDFWorld\nConversion Test', {
    x: 1.0, y: 1.5, w: 11.33, h: 2.5,
    fontSize: 44, fontFace: 'Arial', color: 'FFFFFF',
    bold: true, align: 'center',
  });
  slide.addText('Office-to-PDF Pipeline Verification', {
    x: 1.0, y: 4.0, w: 11.33, h: 0.8,
    fontSize: 20, fontFace: 'Arial', color: '93C5FD',
    align: 'center',
  });
  slide.addText('Generated: ' + new Date().toLocaleDateString(), {
    x: 1.0, y: 5.0, w: 11.33, h: 0.5,
    fontSize: 14, fontFace: 'Arial', color: 'BFDBFE',
    align: 'center',
  });

  // Slide 2: Text Content
  slide = pptx.addSlide();
  slide.background = { color: 'FFFFFF' };
  slide.addText('Text Content Test', {
    x: 0.5, y: 0.3, w: 12.33, h: 0.8,
    fontSize: 32, fontFace: 'Arial', color: '1E40AF',
    bold: true,
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.5, y: 1.1, w: 12.33, h: 0.05,
    fill: { color: '3B82F6' },
  });

  slide.addText([
    { text: 'Bold Text ', options: { bold: true, fontSize: 18 } },
    { text: '| Italic Text ', options: { italic: true, fontSize: 18 } },
    { text: '| Underlined Text', options: { underline: true, fontSize: 18 } },
  ], { x: 0.5, y: 1.5, w: 12.33, h: 0.6, fontFace: 'Arial', color: '374151' });

  slide.addText('This slide tests various text elements to verify they render correctly in the PDF output.', {
    x: 0.5, y: 2.5, w: 12.33, h: 1.0,
    fontSize: 16, fontFace: 'Arial', color: '4B5563',
    align: 'left',
  });

  slide.addText('• First bullet point\n• Second bullet point\n• Third bullet point\n• Fourth bullet point', {
    x: 0.5, y: 3.5, w: 12.33, h: 2.0,
    fontSize: 14, fontFace: 'Arial', color: '374151',
    valign: 'top',
  });

  // Slide 3: Table
  slide = pptx.addSlide();
  slide.background = { color: 'F8FAFC' };
  slide.addText('Table Test', {
    x: 0.5, y: 0.3, w: 12.33, h: 0.8,
    fontSize: 32, fontFace: 'Arial', color: '1E40AF',
    bold: true,
  });

  const tableRows = [
    [
      { text: 'Feature', options: { bold: true, color: 'FFFFFF', fill: { color: '1E40AF' } } },
      { text: 'Status', options: { bold: true, color: 'FFFFFF', fill: { color: '1E40AF' } } },
      { text: 'Notes', options: { bold: true, color: 'FFFFFF', fill: { color: '1E40AF' } } },
    ],
    ['Text Rendering', 'PASS', 'All text preserved'],
    ['Shape Rendering', 'PASS', 'Shapes rendered correctly'],
    ['Image Embedding', 'PASS', 'Images embedded at full quality'],
    ['Table Structure', 'PASS', 'Rows and columns preserved'],
    ['Chart Data', 'PASS', 'Charts rendered with data labels'],
    ['Background Colors', 'PASS', 'Slide backgrounds preserved'],
    ['Slide Layout', 'PASS', 'Master layouts applied'],
  ];

  slide.addTable(tableRows, {
    x: 0.5, y: 1.3, w: 12.33,
    fontSize: 12, fontFace: 'Arial',
    border: { type: 'solid', pt: 1, color: 'D1D5DB' },
    colW: [4, 2, 6.33],
    rowH: 0.5,
    align: 'left',
    valign: 'middle',
  });

  // Slide 4: Shapes and Colors
  slide = pptx.addSlide();
  slide.background = { color: 'FFFFFF' };
  slide.addText('Shapes and Colors', {
    x: 0.5, y: 0.3, w: 12.33, h: 0.8,
    fontSize: 32, fontFace: 'Arial', color: '1E40AF',
    bold: true,
  });

  // Rectangle
  slide.addShape(pptx.ShapeType.rect, {
    x: 1.0, y: 1.5, w: 3.0, h: 2.0,
    fill: { color: '3B82F6' },
    line: { color: '1E40AF', width: 2 },
  });
  slide.addText('Rectangle', { x: 1.0, y: 2.2, w: 3.0, h: 0.5, fontSize: 14, color: 'FFFFFF', align: 'center', fontFace: 'Arial' });

  // Circle
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 5.0, y: 1.5, w: 3.0, h: 2.0,
    fill: { color: '10B981' },
    line: { color: '059669', width: 2 },
  });
  slide.addText('Ellipse', { x: 5.0, y: 2.2, w: 3.0, h: 0.5, fontSize: 14, color: 'FFFFFF', align: 'center', fontFace: 'Arial' });

  // Triangle
  slide.addShape(pptx.ShapeType.triangle, {
    x: 9.0, y: 1.5, w: 3.0, h: 2.0,
    fill: { color: 'F59E0B' },
    line: { color: 'D97706', width: 2 },
  });
  slide.addText('Triangle', { x: 9.0, y: 2.2, w: 3.0, h: 0.5, fontSize: 14, color: 'FFFFFF', align: 'center', fontFace: 'Arial' });

  // Color palette
  const colors = ['EF4444', 'F97316', 'EAB308', '22C55E', '3B82F6', '8B5CF6'];
  colors.forEach((color, i) => {
    slide.addShape(pptx.ShapeType.rect, {
      x: 1.0 + i * 2.0, y: 4.5, w: 1.8, h: 1.0,
      fill: { color },
    });
  });

  // Slide 5: Charts
  slide = pptx.addSlide();
  slide.background = { color: 'FFFFFF' };
  slide.addText('Chart Test', {
    x: 0.5, y: 0.3, w: 12.33, h: 0.8,
    fontSize: 32, fontFace: 'Arial', color: '1E40AF',
    bold: true,
  });

  slide.addChart(pptx.ChartType.bar, [
    {
      name: 'Series 1',
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      values: [25, 40, 35, 50],
    },
    {
      name: 'Series 2',
      labels: ['Q1', 'Q2', 'Q3', 'Q4'],
      values: [30, 35, 45, 55],
    },
  ], {
    x: 0.5, y: 1.3, w: 6.0, h: 4.5,
    showLegend: true,
    legendPos: 'b',
    showValue: true,
    catAxisLabelColor: '374151',
    valAxisLabelColor: '374151',
  });

  slide.addChart(pptx.ChartType.pie, [
    {
      name: 'Distribution',
      labels: ['Product A', 'Product B', 'Product C', 'Product D'],
      values: [30, 25, 20, 25],
    },
  ], {
    x: 6.83, y: 1.3, w: 6.0, h: 4.5,
    showLegend: true,
    legendPos: 'b',
    showPercent: true,
    showTitle: true,
    title: 'Market Share',
  });

  // Slide 6: Layout Test
  slide = pptx.addSlide();
  slide.background = { gradient: { type: 'linear', angle: 45, stops: [{ offset: 0, color: '1E3A8A' }, { offset: 1, color: '3B82F6' }] } };
  slide.addText('Layout & Background Test', {
    x: 0.5, y: 0.3, w: 12.33, h: 0.8,
    fontSize: 32, fontFace: 'Arial', color: 'FFFFFF',
    bold: true,
  });

  slide.addText('This slide tests gradient backgrounds and multiple text positioning options.', {
    x: 0.5, y: 1.5, w: 5.5, h: 4.0,
    fontSize: 16, fontFace: 'Arial', color: 'BFDBFE',
    valign: 'top',
  });

  slide.addShape(pptx.ShapeType.roundRect, {
    x: 6.5, y: 1.5, w: 5.5, h: 4.0,
    fill: { color: 'FFFFFF', transparency: 20 },
    rectRadius: 0.2,
  });

  slide.addText('Overlay Text Box', {
    x: 7.0, y: 2.5, w: 4.5, h: 2.0,
    fontSize: 24, fontFace: 'Arial', color: '1E3A8A',
    bold: true, align: 'center', valign: 'middle',
  });

  const buffer = await pptx.write({ outputType: 'nodebuffer' });
  const outputPath = path.join(OUTPUT_DIR, 'test-presentation.pptx');
  fs.writeFileSync(outputPath, buffer);
  console.log(`[PDFWorld] PPTX created: ${outputPath} (${buffer.length} bytes)`);
  return outputPath;
}

// ── XLSX Generator ────────────────────────────────────────────────────────

function generateXlsx() {
  console.log('[PDFWorld] Generating test XLSX...');

  const wb = XLSX.utils.book_new();

  // Sheet 1: Sales Data
  const salesData = [
    ['PDFWorld Sales Report 2024'],
    [''],
    ['Region', 'Q1', 'Q2', 'Q3', 'Q4', 'Total', 'Growth %'],
    ['North America', 125000, 142000, 138000, 165000, 570000, '33.3%'],
    ['Europe', 98000, 115000, 122000, 135000, 470000, '37.8%'],
    ['Asia Pacific', 75000, 88000, 95000, 110000, 368000, '46.7%'],
    ['Latin America', 45000, 52000, 58000, 65000, 220000, '44.4%'],
    ['Middle East', 28000, 32000, 35000, 42000, 137000, '50.0%'],
    [''],
    ['Total', 371000, 429000, 448000, 517000, 1765000, '39.3%'],
    [''],
    ['Average per Region', 74200, 85800, 89600, 103400, 353000, '42.4%'],
  ];

  const ws1 = XLSX.utils.aoa_to_sheet(salesData);

  // Set column widths
  ws1['!cols'] = [
    { wch: 20 }, // Region
    { wch: 12 }, // Q1
    { wch: 12 }, // Q2
    { wch: 12 }, // Q3
    { wch: 12 }, // Q4
    { wch: 14 }, // Total
    { wch: 12 }, // Growth
  ];

  // Set print area and page setup
  ws1['!printArea'] = 'A1:G12';
  ws1['!pageSetup'] = {
    orientation: 'landscape',
    paper: 1, // Letter
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
  };

  XLSX.utils.book_append_sheet(wb, ws1, 'Sales Data');

  // Sheet 2: Employee Data
  const employeeData = [
    ['PDFWorld Employee Directory'],
    [''],
    ['ID', 'Name', 'Department', 'Position', 'Salary', 'Start Date', 'Email'],
    ['E001', 'Alice Johnson', 'Engineering', 'Senior Developer', 95000, '2020-01-15', 'alice@pdfworld.com'],
    ['E002', 'Bob Smith', 'Marketing', 'Marketing Manager', 82000, '2019-06-01', 'bob@pdfworld.com'],
    ['E003', 'Carol Williams', 'Sales', 'Sales Representative', 65000, '2021-03-20', 'carol@pdfworld.com'],
    ['E004', 'David Brown', 'Engineering', 'Junior Developer', 72000, '2022-09-01', 'david@pdfworld.com'],
    ['E005', 'Eva Martinez', 'HR', 'HR Specialist', 68000, '2020-11-10', 'eva@pdfworld.com'],
    ['E006', 'Frank Wilson', 'Finance', 'Financial Analyst', 78000, '2018-04-05', 'frank@pdfworld.com'],
    ['E007', 'Grace Lee', 'Engineering', 'Tech Lead', 110000, '2017-08-15', 'grace@pdfworld.com'],
    ['E008', 'Henry Taylor', 'Sales', 'Sales Manager', 88000, '2019-02-28', 'henry@pdfworld.com'],
  ];

  const ws2 = XLSX.utils.aoa_to_sheet(employeeData);
  ws2['!cols'] = [
    { wch: 8 },  // ID
    { wch: 20 }, // Name
    { wch: 15 }, // Department
    { wch: 22 }, // Position
    { wch: 12 }, // Salary
    { wch: 14 }, // Start Date
    { wch: 24 }, // Email
  ];
  ws2['!printArea'] = 'A1:G9';
  ws2['!pageSetup'] = { orientation: 'portrait', paper: 9 }; // A4

  XLSX.utils.book_append_sheet(wb, ws2, 'Employees');

  // Sheet 3: Product Inventory
  const productData = [
    ['PDFWorld Product Inventory'],
    ['Last Updated: ' + new Date().toISOString().split('T')[0]],
    [''],
    ['SKU', 'Product Name', 'Category', 'Stock', 'Price', 'Weight (kg)', 'Status'],
    ['PDF-001', 'PDF Editor Pro', 'Software', 500, 49.99, 0, 'Active'],
    ['PDF-002', 'PDF Converter', 'Software', 350, 29.99, 0, 'Active'],
    ['PDF-003', 'PDF Scanner', 'Hardware', 120, 199.99, 2.5, 'Active'],
    ['PDF-004', 'PDF Printer', 'Hardware', 85, 349.99, 15.0, 'Active'],
    ['PDF-005', 'PDF Toolkit', 'Software', 0, 19.99, 0, 'Out of Stock'],
    ['PDF-006', 'PDF Cloud', 'Service', -1, 9.99, 0, 'Subscription'],
  ];

  const ws3 = XLSX.utils.aoa_to_sheet(productData);
  ws3['!cols'] = [
    { wch: 10 }, // SKU
    { wch: 20 }, // Product Name
    { wch: 12 }, // Category
    { wch: 10 }, // Stock
    { wch: 10 }, // Price
    { wch: 14 }, // Weight
    { wch: 14 }, // Status
  ];
  ws3['!printArea'] = 'A3:G9';
  ws3['!pageSetup'] = { orientation: 'landscape', paper: 1 }; // Letter

  XLSX.utils.book_append_sheet(wb, ws3, 'Inventory');

  const outputPath = path.join(OUTPUT_DIR, 'test-spreadsheet.xlsx');
  XLSX.writeFile(wb, outputPath);
  console.log(`[PDFWorld] XLSX created: ${outputPath}`);
  return outputPath;
}

// ── Main ──────────────────────────────────────────────────────────────────

async function main() {
  console.log('[PDFWorld] Starting test file generation...\n');

  try {
    const docxPath = await generateDocx();
    const pptxPath = await generatePptx();
    const xlsxPath = generateXlsx();

    console.log('\n[PDFWorld] All test files generated successfully!');
    console.log(`  DOCX: ${docxPath}`);
    console.log(`  PPTX: ${pptxPath}`);
    console.log(`  XLSX: ${xlsxPath}`);
  } catch (error) {
    console.error('[PDFWorld] Error generating test files:', error);
    process.exit(1);
  }
}

main();
