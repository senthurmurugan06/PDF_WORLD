// ============================================================
// Feature Classifier
// Classifies features as supported/unsupported/partially supported
// ============================================================

import type {
  FeatureClassification,
  DetectedFeature,
  FeatureDetectionResult,
  Severity,
} from "./FeatureTypes"

interface FeatureDefinition {
  readonly name: string
  readonly supported: boolean
  readonly partialSupport: boolean
  readonly severity: Severity
  readonly description: string
}

const WORD_FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  { name: "Paragraphs", supported: true, partialSupport: false, severity: "INFO", description: "Basic paragraph rendering" },
  { name: "Sections", supported: true, partialSupport: true, severity: "LOW", description: "Section breaks and formatting" },
  { name: "PageBreaks", supported: true, partialSupport: false, severity: "INFO", description: "Page break support" },
  { name: "Columns", supported: true, partialSupport: true, severity: "LOW", description: "Multi-column layouts" },
  { name: "Headers", supported: true, partialSupport: true, severity: "LOW", description: "Page headers" },
  { name: "Footers", supported: true, partialSupport: true, severity: "LOW", description: "Page footers" },
  { name: "Footnotes", supported: true, partialSupport: true, severity: "MEDIUM", description: "Footnote references" },
  { name: "Endnotes", supported: true, partialSupport: true, severity: "MEDIUM", description: "Endnote references" },
  { name: "Bookmarks", supported: true, partialSupport: false, severity: "INFO", description: "Document bookmarks" },
  { name: "Hyperlinks", supported: true, partialSupport: false, severity: "INFO", description: "Clickable hyperlinks" },
  { name: "Tables", supported: true, partialSupport: true, severity: "INFO", description: "Table rendering" },
  { name: "MergedCells", supported: true, partialSupport: false, severity: "INFO", description: "Merged table cells" },
  { name: "NestedTables", supported: false, partialSupport: true, severity: "MEDIUM", description: "Tables within tables" },
  { name: "Images", supported: true, partialSupport: false, severity: "INFO", description: "Inline images" },
  { name: "FloatingImages", supported: true, partialSupport: true, severity: "MEDIUM", description: "Images with text wrapping" },
  { name: "TextBoxes", supported: true, partialSupport: true, severity: "MEDIUM", description: "Text box objects" },
  { name: "Shapes", supported: true, partialSupport: true, severity: "MEDIUM", description: "Drawing shapes" },
  { name: "DrawingMlObjects", supported: true, partialSupport: true, severity: "MEDIUM", description: "DrawingML objects" },
  { name: "SmartArt", supported: false, partialSupport: false, severity: "HIGH", description: "SmartArt graphics" },
  { name: "Charts", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded charts" },
  { name: "Equations", supported: false, partialSupport: true, severity: "MEDIUM", description: "Mathematical equations" },
  { name: "Comments", supported: true, partialSupport: false, severity: "INFO", description: "Document comments" },
  { name: "TrackChanges", supported: true, partialSupport: false, severity: "INFO", description: "Track changes markup" },
  { name: "ContentControls", supported: true, partialSupport: true, severity: "LOW", description: "Content control elements" },
  { name: "CustomStyles", supported: true, partialSupport: true, severity: "LOW", description: "Custom paragraph/character styles" },
  { name: "EmbeddedFonts", supported: true, partialSupport: true, severity: "MEDIUM", description: "Embedded font support" },
  { name: "Themes", supported: true, partialSupport: false, severity: "INFO", description: "Document themes" },
  { name: "Watermarks", supported: true, partialSupport: true, severity: "LOW", description: "Watermark text/images" },
  { name: "BackgroundImages", supported: true, partialSupport: true, severity: "LOW", description: "Page background images" },
  { name: "RTLLanguages", supported: true, partialSupport: true, severity: "MEDIUM", description: "Right-to-left text" },
  { name: "Unicode", supported: true, partialSupport: false, severity: "INFO", description: "Unicode character support" },
  { name: "Macros", supported: false, partialSupport: false, severity: "HIGH", description: "VBA macros" },
  { name: "DocumentProtection", supported: true, partialSupport: false, severity: "INFO", description: "Document protection" },
  { name: "MathML", supported: false, partialSupport: true, severity: "MEDIUM", description: "Mathematical markup" },
  { name: "Glossary", supported: true, partialSupport: true, severity: "LOW", description: "Glossary document" },
  { name: "Bibliography", supported: true, partialSupport: true, severity: "LOW", description: "Bibliography entries" },
  { name: "TableOfContents", supported: true, partialSupport: true, severity: "LOW", description: "Table of contents" },
  { name: "Index", supported: true, partialSupport: true, severity: "LOW", description: "Document index" },
  { name: "NumberedLists", supported: true, partialSupport: false, severity: "INFO", description: "Numbered list items" },
  { name: "BulletedLists", supported: true, partialSupport: false, severity: "INFO", description: "Bulleted list items" },
  { name: "TextAlignment", supported: true, partialSupport: false, severity: "INFO", description: "Text alignment options" },
  { name: "ParagraphSpacing", supported: true, partialSupport: false, severity: "INFO", description: "Paragraph spacing" },
  { name: "LineSpacing", supported: true, partialSupport: false, severity: "INFO", description: "Line spacing" },
  { name: "Indentation", supported: true, partialSupport: false, severity: "INFO", description: "Paragraph indentation" },
  { name: "Borders", supported: true, partialSupport: true, severity: "LOW", description: "Table/paragraph borders" },
  { name: "Shading", supported: true, partialSupport: true, severity: "LOW", description: "Cell/paragraph shading" },
  { name: "CellPadding", supported: true, partialSupport: false, severity: "INFO", description: "Table cell padding" },
  { name: "CellVerticalAlignment", supported: true, partialSupport: false, severity: "INFO", description: "Cell vertical alignment" },
  { name: "TextWrapping", supported: true, partialSupport: true, severity: "LOW", description: "Text wrapping around objects" },
  { name: "RepeatTableHeaders", supported: true, partialSupport: false, severity: "INFO", description: "Repeat header rows" },
  { name: "TableOfAuthorities", supported: true, partialSupport: true, severity: "LOW", description: "Table of authorities" },
  { name: "MailMerge", supported: true, partialSupport: false, severity: "INFO", description: "Mail merge fields" },
  { name: "Forms", supported: true, partialSupport: true, severity: "LOW", description: "Form fields" },
  { name: "DigitalSignatures", supported: true, partialSupport: false, severity: "INFO", description: "Digital signatures" },
  { name: "Encryption", supported: true, partialSupport: false, severity: "INFO", description: "Document encryption" },
  { name: "Permissions", supported: true, partialSupport: false, severity: "INFO", description: "Document permissions" },
  { name: "Templates", supported: true, partialSupport: true, severity: "LOW", description: "Template support" },
  { name: "Addins", supported: true, partialSupport: false, severity: "INFO", description: "Add-in support" },
  { name: "VBAMacros", supported: false, partialSupport: false, severity: "CRITICAL", description: "VBA macro code" },
  { name: "OLEObjects", supported: false, partialSupport: true, severity: "HIGH", description: "OLE embedded objects" },
  { name: "ActiveXControls", supported: false, partialSupport: false, severity: "HIGH", description: "ActiveX controls" },
  { name: "FormFields", supported: true, partialSupport: true, severity: "LOW", description: "Form field elements" },
  { name: "LegacyShapes", supported: true, partialSupport: true, severity: "LOW", description: "Legacy drawing shapes" },
  { name: "MathAccents", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math accent marks" },
  { name: "MathBar", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math bar notation" },
  { name: "MathBorderBox", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math border box" },
  { name: "MathBox", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math box notation" },
  { name: "MathD", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math delimiter" },
  { name: "MathEquationArray", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math equation array" },
  { name: "MathFraction", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math fraction" },
  { name: "MathFunction", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math function" },
  { name: "MathGroupChr", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math group character" },
  { name: "MathLimit", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math limit" },
  { name: "MathMatrix", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math matrix" },
  { name: "MathNary", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math n-ary operator" },
  { name: "MathPhantom", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math phantom" },
  { name: "MathRadical", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math radical" },
  { name: "MathSubScript", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math subscript" },
  { name: "MathSuperScript", supported: false, partialSupport: true, severity: "MEDIUM", description: "Math superscript" },
]

const EXCEL_FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  { name: "Worksheets", supported: true, partialSupport: false, severity: "INFO", description: "Worksheet rendering" },
  { name: "HiddenSheets", supported: true, partialSupport: false, severity: "INFO", description: "Hidden worksheet visibility" },
  { name: "VeryHiddenSheets", supported: true, partialSupport: false, severity: "INFO", description: "Very hidden worksheet visibility" },
  { name: "MergedCells", supported: true, partialSupport: false, severity: "INFO", description: "Merged cell support" },
  { name: "ConditionalFormatting", supported: true, partialSupport: true, severity: "MEDIUM", description: "Conditional formatting rules" },
  { name: "Charts", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded charts" },
  { name: "PivotTables", supported: false, partialSupport: true, severity: "HIGH", description: "Pivot table support" },
  { name: "PivotCharts", supported: false, partialSupport: false, severity: "HIGH", description: "Pivot chart support" },
  { name: "Tables", supported: true, partialSupport: false, severity: "INFO", description: "Table objects" },
  { name: "Formulas", supported: true, partialSupport: true, severity: "INFO", description: "Formula evaluation" },
  { name: "ArrayFormulas", supported: true, partialSupport: true, severity: "MEDIUM", description: "Array formula support" },
  { name: "ExternalLinks", supported: true, partialSupport: true, severity: "MEDIUM", description: "External link references" },
  { name: "NamedRanges", supported: true, partialSupport: false, severity: "INFO", description: "Named range definitions" },
  { name: "Images", supported: true, partialSupport: false, severity: "INFO", description: "Embedded images" },
  { name: "Comments", supported: true, partialSupport: false, severity: "INFO", description: "Cell comments" },
  { name: "ThreadedComments", supported: true, partialSupport: false, severity: "INFO", description: "Threaded comment threads" },
  { name: "CellNotes", supported: true, partialSupport: false, severity: "INFO", description: "Cell note annotations" },
  { name: "FreezePanes", supported: true, partialSupport: false, severity: "INFO", description: "Frozen panes" },
  { name: "PrintAreas", supported: true, partialSupport: false, severity: "INFO", description: "Print area definitions" },
  { name: "PageBreaks", supported: true, partialSupport: false, severity: "INFO", description: "Page break settings" },
  { name: "Macros", supported: false, partialSupport: false, severity: "HIGH", description: "VBA macros" },
  { name: "DataValidation", supported: true, partialSupport: true, severity: "LOW", description: "Data validation rules" },
  { name: "Slicers", supported: false, partialSupport: true, severity: "MEDIUM", description: "Slicer objects" },
  { name: "Timelines", supported: false, partialSupport: true, severity: "MEDIUM", description: "Timeline objects" },
  { name: "EmbeddedObjects", supported: false, partialSupport: true, severity: "HIGH", description: "OLE embedded objects" },
  { name: "Protection", supported: true, partialSupport: false, severity: "INFO", description: "Sheet/workbook protection" },
  { name: "CellStyles", supported: true, partialSupport: false, severity: "INFO", description: "Cell style formatting" },
  { name: "NumberFormats", supported: true, partialSupport: false, severity: "INFO", description: "Number format codes" },
  { name: "DateFormats", supported: true, partialSupport: false, severity: "INFO", description: "Date format codes" },
  { name: "CurrencyFormats", supported: true, partialSupport: false, severity: "INFO", description: "Currency format codes" },
  { name: "PercentageFormats", supported: true, partialSupport: false, severity: "INFO", description: "Percentage format codes" },
  { name: "CustomNumberFormats", supported: true, partialSupport: true, severity: "LOW", description: "Custom number formats" },
  { name: "AutoFilter", supported: true, partialSupport: false, severity: "INFO", description: "Auto filter support" },
  { name: "Sort", supported: true, partialSupport: false, severity: "INFO", description: "Sort operations" },
  { name: "Subtotals", supported: true, partialSupport: true, severity: "LOW", description: "Subtotal calculations" },
  { name: "Grouping", supported: true, partialSupport: true, severity: "LOW", description: "Row/column grouping" },
  { name: "Outlines", supported: true, partialSupport: true, severity: "LOW", description: "Outline levels" },
  { name: "Sparklines", supported: false, partialSupport: true, severity: "MEDIUM", description: "Sparkline charts" },
  { name: "DataBars", supported: true, partialSupport: true, severity: "LOW", description: "Data bar conditional formatting" },
  { name: "ColorScales", supported: true, partialSupport: true, severity: "LOW", description: "Color scale formatting" },
  { name: "IconSets", supported: true, partialSupport: true, severity: "LOW", description: "Icon set formatting" },
  { name: "Top10", supported: true, partialSupport: false, severity: "INFO", description: "Top 10 rule" },
  { name: "AboveAverage", supported: true, partialSupport: false, severity: "INFO", description: "Above average rule" },
  { name: "Unique", supported: true, partialSupport: false, severity: "INFO", description: "Unique values rule" },
  { name: "Duplicate", supported: true, partialSupport: false, severity: "INFO", description: "Duplicate values rule" },
  { name: "ContainsText", supported: true, partialSupport: false, severity: "INFO", description: "Contains text rule" },
  { name: "CellSize", supported: true, partialSupport: false, severity: "INFO", description: "Cell size settings" },
  { name: "RowHeight", supported: true, partialSupport: false, severity: "INFO", description: "Row height settings" },
  { name: "ColumnWidth", supported: true, partialSupport: false, severity: "INFO", description: "Column width settings" },
  { name: "PrintTitles", supported: true, partialSupport: false, severity: "INFO", description: "Print titles" },
  { name: "PrintGridlines", supported: true, partialSupport: false, severity: "INFO", description: "Print gridlines" },
  { name: "PrintHeadings", supported: true, partialSupport: false, severity: "INFO", description: "Print headings" },
  { name: "HeaderFooter", supported: true, partialSupport: true, severity: "LOW", description: "Header/footer content" },
  { name: "PageSetup", supported: true, partialSupport: false, severity: "INFO", description: "Page layout settings" },
  { name: "CustomViews", supported: true, partialSupport: true, severity: "LOW", description: "Custom view definitions" },
  { name: "Scenarios", supported: true, partialSupport: true, severity: "LOW", description: "Scenario analysis" },
  { name: "GoalSeek", supported: true, partialSupport: true, severity: "LOW", description: "Goal seek analysis" },
  { name: "Solver", supported: true, partialSupport: true, severity: "LOW", description: "Solver optimization" },
  { name: "WhatIfAnalysis", supported: true, partialSupport: true, severity: "LOW", description: "What-if analysis tools" },
  { name: "DataTables", supported: true, partialSupport: true, severity: "LOW", description: "Data table analysis" },
  { name: "Consolidation", supported: true, partialSupport: true, severity: "LOW", description: "Data consolidation" },
  { name: "LinkSources", supported: true, partialSupport: true, severity: "LOW", description: "External link sources" },
  { name: "ODS", supported: true, partialSupport: true, severity: "LOW", description: "OpenDocument Spreadsheet" },
  { name: "CSV", supported: true, partialSupport: false, severity: "INFO", description: "CSV export" },
  { name: "RTF", supported: true, partialSupport: true, severity: "LOW", description: "Rich Text Format" },
  { name: "WebQuery", supported: true, partialSupport: true, severity: "LOW", description: "Web query support" },
  { name: "DatabaseQuery", supported: true, partialSupport: true, severity: "LOW", description: "Database query support" },
  { name: "PivotCache", supported: true, partialSupport: true, severity: "MEDIUM", description: "Pivot cache data" },
  { name: "CubeFunctions", supported: false, partialSupport: true, severity: "MEDIUM", description: "Cube formula functions" },
  { name: "XLookup", supported: true, partialSupport: false, severity: "INFO", description: "XLOOKUP function" },
  { name: "XMatch", supported: true, partialSupport: false, severity: "INFO", description: "XMATCH function" },
  { name: "FilterFunctions", supported: true, partialSupport: true, severity: "LOW", description: "FILTER function" },
  { name: "DynamicArrays", supported: true, partialSupport: true, severity: "MEDIUM", description: "Dynamic array formulas" },
  { name: "Lambda", supported: false, partialSupport: true, severity: "MEDIUM", description: "LAMBDA function" },
  { name: "Let", supported: true, partialSupport: true, severity: "LOW", description: "LET function" },
  { name: "Reduce", supported: true, partialSupport: true, severity: "LOW", description: "REDUCE function" },
  { name: "Map", supported: true, partialSupport: true, severity: "LOW", description: "MAP function" },
  { name: "ChooseCols", supported: true, partialSupport: false, severity: "INFO", description: "CHOOSECOLS function" },
  { name: "Vstack", supported: true, partialSupport: false, severity: "INFO", description: "VSTACK function" },
  { name: "Hstack", supported: true, partialSupport: false, severity: "INFO", description: "HSTACK function" },
  { name: "ToCol", supported: true, partialSupport: false, severity: "INFO", description: "TOCOL function" },
]

const POWERPOINT_FEATURE_DEFINITIONS: readonly FeatureDefinition[] = [
  { name: "Slides", supported: true, partialSupport: false, severity: "INFO", description: "Slide rendering" },
  { name: "Layouts", supported: true, partialSupport: true, severity: "LOW", description: "Slide layout support" },
  { name: "Masters", supported: true, partialSupport: true, severity: "LOW", description: "Master slide support" },
  { name: "Themes", supported: true, partialSupport: false, severity: "INFO", description: "Theme support" },
  { name: "Images", supported: true, partialSupport: false, severity: "INFO", description: "Image rendering" },
  { name: "Tables", supported: true, partialSupport: true, severity: "INFO", description: "Table rendering" },
  { name: "Charts", supported: false, partialSupport: true, severity: "HIGH", description: "Chart rendering" },
  { name: "SmartArt", supported: false, partialSupport: false, severity: "HIGH", description: "SmartArt graphics" },
  { name: "WordArt", supported: false, partialSupport: true, severity: "MEDIUM", description: "WordArt effects" },
  { name: "Text", supported: true, partialSupport: false, severity: "INFO", description: "Text rendering" },
  { name: "Animations", supported: false, partialSupport: false, severity: "HIGH", description: "Slide animations" },
  { name: "Transitions", supported: false, partialSupport: false, severity: "MEDIUM", description: "Slide transitions" },
  { name: "EmbeddedVideo", supported: false, partialSupport: false, severity: "HIGH", description: "Video embedding" },
  { name: "EmbeddedAudio", supported: false, partialSupport: false, severity: "HIGH", description: "Audio embedding" },
  { name: "EmbeddedFonts", supported: true, partialSupport: true, severity: "MEDIUM", description: "Embedded font support" },
  { name: "SpeakerNotes", supported: true, partialSupport: true, severity: "LOW", description: "Speaker notes" },
  { name: "Comments", supported: true, partialSupport: false, severity: "INFO", description: "Slide comments" },
  { name: "Hyperlinks", supported: true, partialSupport: false, severity: "INFO", description: "Slide hyperlinks" },
  { name: "ThreeDModels", supported: false, partialSupport: false, severity: "HIGH", description: "3D model rendering" },
  { name: "Morph", supported: false, partialSupport: false, severity: "HIGH", description: "Morph transition" },
  { name: "Icons", supported: true, partialSupport: true, severity: "MEDIUM", description: "Icon rendering" },
  { name: "SVG", supported: true, partialSupport: true, severity: "MEDIUM", description: "SVG image support" },
  { name: "OLEObjects", supported: false, partialSupport: true, severity: "HIGH", description: "OLE embedded objects" },
  { name: "VBA", supported: false, partialSupport: false, severity: "CRITICAL", description: "VBA macro code" },
  { name: "EmbeddedFiles", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded file objects" },
  { name: "SlideBackgrounds", supported: true, partialSupport: true, severity: "INFO", description: "Slide background rendering" },
  { name: "GradientFills", supported: true, partialSupport: true, severity: "LOW", description: "Gradient fill support" },
  { name: "PatternFills", supported: true, partialSupport: true, severity: "LOW", description: "Pattern fill support" },
  { name: "PictureFills", supported: true, partialSupport: true, severity: "LOW", description: "Picture fill support" },
  { name: "ShapeEffects", supported: true, partialSupport: true, severity: "LOW", description: "Shape effect rendering" },
  { name: "TextEffects", supported: true, partialSupport: true, severity: "LOW", description: "Text effect rendering" },
  { name: "ShadowEffects", supported: true, partialSupport: true, severity: "LOW", description: "Shadow effect rendering" },
  { name: "ReflectionEffects", supported: true, partialSupport: true, severity: "LOW", description: "Reflection effect rendering" },
  { name: "GlowEffects", supported: true, partialSupport: true, severity: "LOW", description: "Glow effect rendering" },
  { name: "SoftEdgeEffects", supported: true, partialSupport: true, severity: "LOW", description: "Soft edge effect rendering" },
  { name: "BevelEffects", supported: true, partialSupport: true, severity: "LOW", description: "Bevel effect rendering" },
  { name: "ThreeDEffects", supported: false, partialSupport: true, severity: "MEDIUM", description: "3D effect rendering" },
  { name: "ConnectorLines", supported: true, partialSupport: true, severity: "LOW", description: "Connector line rendering" },
  { name: "FreeformShapes", supported: true, partialSupport: true, severity: "LOW", description: "Freeform shape rendering" },
  { name: "GroupObjects", supported: true, partialSupport: true, severity: "LOW", description: "Grouped object rendering" },
  { name: "Placeholders", supported: true, partialSupport: false, severity: "INFO", description: "Placeholder rendering" },
  { name: "SlideSizes", supported: true, partialSupport: false, severity: "INFO", description: "Custom slide sizes" },
  { name: "CustomSlideSizes", supported: true, partialSupport: false, severity: "INFO", description: "Custom slide size support" },
  { name: "HandoutMasters", supported: true, partialSupport: true, severity: "LOW", description: "Handout master support" },
  { name: "NotesMasters", supported: true, partialSupport: true, severity: "LOW", description: "Notes master support" },
  { name: "Sections", supported: true, partialSupport: false, severity: "INFO", description: "Slide sections" },
  { name: "SlideNumbers", supported: true, partialSupport: false, severity: "INFO", description: "Slide number display" },
  { name: "DateAndTime", supported: true, partialSupport: false, severity: "INFO", description: "Date/time display" },
  { name: "HeaderFooter", supported: true, partialSupport: false, severity: "INFO", description: "Header/footer content" },
  { name: "OLEObjects", supported: false, partialSupport: true, severity: "HIGH", description: "OLE object embedding" },
  { name: "EmbeddedExcel", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded Excel objects" },
  { name: "EmbeddedWord", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded Word objects" },
  { name: "EmbeddedVisio", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded Visio objects" },
  { name: "EmbeddedProject", supported: false, partialSupport: true, severity: "HIGH", description: "Embedded Project objects" },
  { name: "MediaControls", supported: false, partialSupport: false, severity: "HIGH", description: "Media playback controls" },
  { name: "LiveWeb", supported: false, partialSupport: false, severity: "MEDIUM", description: "Live web content" },
  { name: "OnlineVideo", supported: false, partialSupport: false, severity: "HIGH", description: "Online video embedding" },
  { name: "QRCode", supported: true, partialSupport: true, severity: "LOW", description: "QR code rendering" },
  { name: "ScreenClipping", supported: true, partialSupport: true, severity: "LOW", description: "Screen clipping images" },
  { name: "ScreenRecording", supported: false, partialSupport: false, severity: "MEDIUM", description: "Screen recording" },
  { name: "CamRecorder", supported: false, partialSupport: false, severity: "MEDIUM", description: "Camera recording" },
  { name: "DigitalInk", supported: false, partialSupport: true, severity: "MEDIUM", description: "Digital ink annotations" },
  { name: "PenInputs", supported: false, partialSupport: true, severity: "MEDIUM", description: "Pen input support" },
  { name: "TouchInputs", supported: false, partialSupport: true, severity: "MEDIUM", description: "Touch input support" },
  { name: "Inking", supported: false, partialSupport: true, severity: "MEDIUM", description: "Inking support" },
  { name: "Markup", supported: true, partialSupport: false, severity: "INFO", description: "Markup annotations" },
  { name: "Annotations", supported: true, partialSupport: false, severity: "INFO", description: "Annotation objects" },
  { name: "ReviewComments", supported: true, partialSupport: false, severity: "INFO", description: "Review comments" },
  { name: "CoAuthoring", supported: true, partialSupport: true, severity: "LOW", description: "Co-authoring support" },
  { name: "DocumentInspector", supported: true, partialSupport: false, severity: "INFO", description: "Document inspector" },
  { name: "AccessibilityChecker", supported: true, partialSupport: false, severity: "INFO", description: "Accessibility checker" },
  { name: "SpellCheck", supported: true, partialSupport: false, severity: "INFO", description: "Spell checking" },
  { name: "GrammarCheck", supported: true, partialSupport: false, severity: "INFO", description: "Grammar checking" },
  { name: "Thesaurus", supported: true, partialSupport: false, severity: "INFO", description: "Thesaurus lookup" },
  { name: "Translate", supported: true, partialSupport: true, severity: "LOW", description: "Translation support" },
  { name: "Dictation", supported: true, partialSupport: true, severity: "LOW", description: "Dictation support" },
  { name: "Designer", supported: true, partialSupport: true, severity: "LOW", description: "Designer suggestions" },
  { name: "QuickStyles", supported: true, partialSupport: true, severity: "LOW", description: "Quick style gallery" },
  { name: "WordArtStyles", supported: true, partialSupport: true, severity: "LOW", description: "WordArt style gallery" },
  { name: "ShapeStyles", supported: true, partialSupport: true, severity: "LOW", description: "Shape style gallery" },
  { name: "ThemeVariants", supported: true, partialSupport: false, severity: "INFO", description: "Theme variant support" },
  { name: "ColorVariants", supported: true, partialSupport: false, severity: "INFO", description: "Color variant support" },
  { name: "FontVariants", supported: true, partialSupport: false, severity: "INFO", description: "Font variant support" },
  { name: "EffectVariants", supported: true, partialSupport: false, severity: "INFO", description: "Effect variant support" },
]

export class FeatureClassifier {
  private readonly wordFeatures: Map<string, FeatureDefinition> = new Map()
  private readonly excelFeatures: Map<string, FeatureDefinition> = new Map()
  private readonly powerpointFeatures: Map<string, FeatureDefinition> = new Map()

  constructor() {
    for (const f of WORD_FEATURE_DEFINITIONS) this.wordFeatures.set(f.name, f)
    for (const f of EXCEL_FEATURE_DEFINITIONS) this.excelFeatures.set(f.name, f)
    for (const f of POWERPOINT_FEATURE_DEFINITIONS) this.excelFeatures.set(f.name, f)
    for (const f of POWERPOINT_FEATURE_DEFINITIONS) this.powerpointFeatures.set(f.name, f)
  }

  /**
   * Classify a list of detected features
   */
  classifyFeatures(
    featureNames: readonly string[],
    documentType: "docx" | "xlsx" | "pptx"
  ): FeatureDetectionResult {
    const featureMap = documentType === "docx"
      ? this.wordFeatures
      : documentType === "xlsx"
        ? this.excelFeatures
        : this.powerpointFeatures

    const features: DetectedFeature[] = []
    let supportedCount = 0
    let partiallySupportedCount = 0
    let unsupportedCount = 0
    let unknownCount = 0

    for (const name of featureNames) {
      const def = featureMap.get(name)
      if (def) {
        let classification: FeatureClassification
        if (def.supported && !def.partialSupport) {
          classification = "SUPPORTED"
          supportedCount++
        } else if (def.supported && def.partialSupport) {
          classification = "PARTIALLY_SUPPORTED"
          partiallySupportedCount++
        } else if (!def.supported && !def.partialSupport) {
          classification = "UNSUPPORTED"
          unsupportedCount++
        } else {
          classification = "PARTIALLY_SUPPORTED"
          partiallySupportedCount++
        }

        features.push({
          name: def.name,
          classification,
          severity: def.severity,
          description: def.description,
          count: 1,
        })
      } else {
        features.push({
          name,
          classification: "UNKNOWN",
          severity: "INFO",
          description: "Unknown feature",
          count: 1,
        })
        unknownCount++
      }
    }

    return {
      features,
      supportedCount,
      partiallySupportedCount,
      unsupportedCount,
      unknownCount,
    }
  }

  /**
   * Get all known feature definitions for a document type
   */
  getFeatureDefinitions(documentType: "docx" | "xlsx" | "pptx"): readonly FeatureDefinition[] {
    switch (documentType) {
      case "docx": return WORD_FEATURE_DEFINITIONS
      case "xlsx": return EXCEL_FEATURE_DEFINITIONS
      case "pptx": return POWERPOINT_FEATURE_DEFINITIONS
    }
  }

  /**
   * Get supported features for a document type
   */
  getSupportedFeatures(documentType: "docx" | "xlsx" | "pptx"): readonly string[] {
    const defs = this.getFeatureDefinitions(documentType)
    return defs.filter((d) => d.supported && !d.partialSupport).map((d) => d.name)
  }

  /**
   * Get unsupported features for a document type
   */
  getUnsupportedFeatures(documentType: "docx" | "xlsx" | "pptx"): readonly string[] {
    const defs = this.getFeatureDefinitions(documentType)
    return defs.filter((d) => !d.supported).map((d) => d.name)
  }

  /**
   * Get partially supported features for a document type
   */
  getPartiallySupportedFeatures(documentType: "docx" | "xlsx" | "pptx"): readonly string[] {
    const defs = this.getFeatureDefinitions(documentType)
    return defs.filter((d) => d.supported && d.partialSupport).map((d) => d.name)
  }
}
