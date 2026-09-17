// ============================================================
// Browser Engine Types
// Common types for browser-based document conversion engines
// ============================================================

export interface ConversionOptions {
  readonly pageSize?: "a4" | "letter" | "legal"
  readonly orientation?: "portrait" | "landscape"
  readonly margins?: {
    readonly top: number
    readonly right: number
    readonly bottom: number
    readonly left: number
  }
  readonly preserveColors?: boolean
  readonly preserveFonts?: boolean
  readonly preserveImages?: boolean
  readonly preserveHyperlinks?: boolean
  readonly preserveHeadersFooters?: boolean
  readonly quality?: "low" | "medium" | "high"
}

export interface ConversionResult {
  readonly blob: Blob
  readonly pageCount: number
  readonly metadata: ConversionMetadata
  readonly warnings: readonly string[]
  readonly unsupportedFeatures: readonly string[]
  readonly processingTime: number
}

export interface ConversionMetadata {
  readonly title: string
  readonly author: string
  readonly creator: string
  readonly creationDate: Date
  readonly pageSize: string
  readonly orientation: string
}

export interface FeatureSupport {
  readonly supported: boolean
  readonly feature: string
  readonly reason?: string
  readonly workaround?: string
  readonly severity: "info" | "warning" | "error"
}

export interface DocumentFeatures {
  readonly text: boolean
  readonly images: boolean
  readonly tables: boolean
  readonly lists: boolean
  readonly headings: boolean
  readonly hyperlinks: boolean
  readonly pageBreaks: boolean
  readonly bold: boolean
  readonly italic: boolean
  readonly underline: boolean
  readonly colors: boolean
  readonly fonts: boolean
  readonly smartArt: boolean
  readonly animations: boolean
  readonly charts: boolean
  readonly embeddedObjects: boolean
  readonly equations: boolean
  readonly footnotes: boolean
  readonly endnotes: boolean
  readonly headersFooters: boolean
  readonly watermarks: boolean
  readonly comments: boolean
  readonly trackChanges: boolean
  readonly formFields: boolean
  readonly macros: boolean
  readonly oleObjects: boolean
  readonly wordArt: boolean
  readonly diagrams: boolean
  readonly threeDObjects: boolean
  readonly video: boolean
  readonly audio: boolean
  readonly qrCodes: boolean
  readonly barcodes: boolean
  readonly signatures: boolean
  readonly digitalRightsManagement: boolean
  readonly encryptedContent: boolean
  readonly passwordProtection: boolean
  readonly permissions: boolean
  readonly customXml: boolean
  readonly contentControls: boolean
  readonly structuredDocumentTags: boolean
  readonly mathEquations: boolean
  readonlyChemicalStructures: boolean
  readonly musicalNotation: boolean
  readonly mathematicalSymbols: boolean
  readonly greekLetters: boolean
  readonly specialCharacters: boolean
  readonly unicode: boolean
  readonly rtlText: boolean
  readonly verticalText: boolean
  readonly textDirection: boolean
  readonly columns: boolean
  readonly sections: boolean
  readonly pageBorders: boolean
  readonly pageBackgrounds: boolean
  readonly textEffects: boolean
  readonly shadows: boolean
  readonly reflections: boolean
  readonly glows: boolean
  readonly softEdges: boolean
  readonly bevels: boolean
  readonly threeDEffects: boolean
  readonly smartConnectors: boolean
  readonly flowcharts: boolean
  readonly organizationCharts: boolean
  readonly mindMaps: boolean
  readonly timelines: boolean
  readonly cycles: boolean
  readonly pyramids: boolean
  readonly funnels: boolean
  readonly targets: boolean
  readonly vennDiagrams: boolean
  readonly radialDiagrams: boolean
  readonly hierarchyDiagrams: boolean
  readonly relationshipDiagrams: boolean
  readonly matrixDiagrams: boolean
  readonly pyramidDiagrams: boolean
  readonly cycleDiagrams: boolean
  readonly processDiagrams: boolean
  readonly relationshipDiagrams2: boolean
  readonly targetDiagrams: boolean
  readonly vennDiagrams2: boolean
  readonly otherDiagrams: boolean
  readonly smartArtGraphics: boolean
  readonly drawingObjects: boolean
  readonly shapes: boolean
  readonly textboxes: boolean
  readonly callouts: boolean
  readonly banners: boolean
  readonly stars: boolean
  readonly arrows: boolean
  readonly flowchartShapes: boolean
  readonly basicShapes: boolean
  readonly blockArrows: boolean
  readonly equationShapes: boolean
  readonly flowchart: boolean
  readonly starsAndBanners: boolean
  readonly calloutShapes: boolean
  readonly lines: boolean
  readonly connectors: boolean
  readonly freeformShapes: boolean
  readonly scribbles: boolean
  readonly actionButtons: boolean
  readonly legacyShapes: boolean
  readonly officeShapes: boolean
  readonly smartShapes: boolean
  readonly diagramShapes: boolean
  readonly webShapes: boolean
  readonly mediaShapes: boolean
  readonly threeDShapes: boolean
  readonly gradientShapes: boolean
  readonly patternShapes: boolean
  readonly textureShapes: boolean
  readonly transparencyShapes: boolean
  readonly opacityShapes: boolean
  readonly fillShapes: boolean
  readonly strokeShapes: boolean
  readonly shadowShapes: boolean
  readonly reflectionShapes: boolean
  readonly glowShapes: boolean
  readonly softEdgeShapes: boolean
  readonly bevelShapes: boolean
  readonly threeDTransformShapes: boolean
  readonly rotationShapes: boolean
  readonly flipShapes: boolean
  readonly resizeShapes: boolean
  readonly positionShapes: boolean
  readonly alignShapes: boolean
  readonly distributeShapes: boolean
  readonly groupShapes: boolean
  readonly ungroupShapes: boolean
  readonly orderShapes: boolean
  readonly layerShapes: boolean
  readonly lockShapes: boolean
  readonly unlockShapes: boolean
  readonly hideShapes: boolean
  readonly showShapes: boolean
  readonly selectShapes: boolean
  readonly deselectShapes: boolean
  readonly multiSelectShapes: boolean
  readonly shapeProperties: boolean
  readonly shapeStyles: boolean
  readonly shapeThemes: boolean
  readonly shapeVariants: boolean
  readonly shapePresets: boolean
  readonly shapeCustomizations: boolean
  readonly shapeTemplates: boolean
  readonly shapeLibraries: boolean
  readonly shapeGalleries: boolean
  readonly shapeSearch: boolean
  readonly shapeFilter: boolean
  readonly shapeSort: boolean
  readonly shapeGroup: boolean
  readonly shapeUngroup: boolean
  readonly shapeLock: boolean
  readonly shapeUnlock: boolean
  readonly shapeHide: boolean
  readonly shapeShow: boolean
  readonly shapeSelect: boolean
  readonly shapeDeselect: boolean
  readonly shapeMultiSelect: boolean
  readonly shapeProperties2: boolean
  readonly shapeStyles2: boolean
  readonly shapeThemes2: boolean
  readonly shapeVariants2: boolean
  readonly shapePresets2: boolean
  readonly shapeCustomizations2: boolean
  readonly shapeTemplates2: boolean
  readonly shapeLibraries2: boolean
  readonly shapeGalleries2: boolean
  readonly shapeSearch2: boolean
  readonly shapeFilter2: boolean
  readonly shapeSort2: boolean
  readonly shapeGroup2: boolean
  readonly shapeUngroup2: boolean
  readonly shapeLock2: boolean
  readonly shapeUnlock2: boolean
  readonly shapeHide2: boolean
  readonly shapeShow2: boolean
  readonly shapeSelect2: boolean
  readonly shapeDeselect2: boolean
  readonly shapeMultiSelect2: boolean
}

export interface ParsedElement {
  readonly type: "paragraph" | "heading" | "table" | "image" | "list" | "hyperlink" | "pagebreak" | "code" | "blockquote" | "horizontalRule" | "footnote" | "endnote" | "caption" | "toc" | "index" | "bibliography" | "glossary" | "appendix" | "indexEntry" | "pageNumber" | "date" | "time" | "file" | "object" | "ole" | "embeddedObject" | "equation" | "math" | "chart" | "diagram" | "smartArt" | "drawing" | "shape" | "textbox" | "callout" | "banner" | "star" | "arrow" | "flowchart" | "basicShape" | "blockArrow" | "equationShape" | "freeformShape" | "scribble" | "actionButton" | "legacyShape" | "officeShape" | "smartShape" | "diagramShape" | "webShape" | "mediaShape" | "3dShape" | "gradientShape" | "patternShape" | "textureShape" | "transparencyShape" | "opacityShape" | "fillShape" | "strokeShape" | "shadowShape" | "reflectionShape" | "glowShape" | "softEdgeShape" | "bevelShape" | "threeDShape" | "rotationShape" | "flipShape" | "resizeShape" | "positionShape" | "alignShape" | "distributeShape" | "groupShape" | "ungroupShape" | "orderShape" | "layerShape" | "lockShape" | "unlockShape" | "hideShape" | "showShape" | "selectShape" | "deselectShape" | "multiSelectShape" | "shapeProperty" | "shapeStyle" | "shapeTheme" | "shapeVariant" | "shapePreset" | "shapeCustomization" | "shapeTemplate" | "shapeLibrary" | "shapeGallery" | "shapeSearch2" | "shapeFilter2" | "shapeSort2" | "shapeGroup2" | "shapeUngroup2" | "shapeLock2" | "shapeUnlock2" | "shapeHide2" | "shapeShow2" | "shapeSelect2" | "shapeDeselect2" | "shapeMultiSelect2"
  readonly text?: string
  readonly level?: number
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strikethrough?: boolean
  readonly color?: string
  readonly backgroundColor?: string
  readonly align?: "left" | "center" | "right" | "justify"
  readonly indent?: number
  readonly spacing?: number
  readonly lineHeight?: number
  readonly rows?: readonly string[][]
  readonly src?: string
  readonly width?: number
  readonly height?: number
  readonly url?: string
  readonly items?: readonly string[]
  readonly ordered?: boolean
  readonly code?: boolean
  readonly language?: string
  readonly borderLeft?: boolean
  readonly quoteLevel?: number
  readonly href?: string
  readonly target?: string
  readonly title?: string
  readonly alt?: string
  readonly caption?: string
  readonly footnote?: string
  readonly endnote?: string
  readonly pageNumber?: boolean
  readonly date?: boolean
  readonly time?: boolean
  readonly filePath?: string
  readonly fileName?: string
  readonly fileSize?: number
  readonly fileExtension?: string
  readonly oleType?: string
  readonly oleData?: string
  readonly embeddedObjectType?: string
  readonly embeddedObjectData?: string
  readonly equationData?: string
  readonly mathData?: string
  readonly chartType?: string
  readonly chartData?: string
  readonly diagramType?: string
  readonly diagramData?: string
  readonly smartArtType?: string
  readonly smartArtData?: string
  readonly drawingType?: string
  readonly drawingData?: string
  readonly shapeType?: string
  readonly shapeData?: string
  readonly textboxData?: string
  readonly calloutType?: string
  readonly bannerType?: string
  readonly starType?: string
  readonly arrowType?: string
  readonly flowchartType?: string
  readonly basicShapeType?: string
  readonly blockArrowType?: string
  readonly equationShapeType?: string
  readonly freeformShapeType?: string
  readonly scribbleType?: string
  readonly actionButtonType?: string
  readonly legacyShapeType?: string
  readonly officeShapeType?: string
  readonly smartShapeType?: string
  readonly diagramShapeType?: string
  readonly webShapeType?: string
  readonly mediaShapeType?: string
  readonly threeDShapeType?: string
  readonly gradientShapeType?: string
  readonly patternShapeType?: string
  readonly textureShapeType?: string
  readonly transparencyShapeType?: string
  readonly opacityShapeType?: string
  readonly fillShapeType?: string
  readonly strokeShapeType?: string
  readonly shadowShapeType?: string
  readonly reflectionShapeType?: string
  readonly glowShapeType?: string
  readonly softEdgeShapeType?: string
  readonly bevelShapeType?: string
  readonly threeDShapeType2?: string
  readonly rotationShapeType?: string
  readonly flipShapeType?: string
  readonly resizeShapeType?: string
  readonly positionShapeType?: string
  readonly alignShapeType?: string
  readonly distributeShapeType?: string
  readonly groupShapeType?: string
  readonly ungroupShapeType?: string
  readonly orderShapeType?: string
  readonly layerShapeType?: string
  readonly lockShapeType?: string
  readonly unlockShapeType?: string
  readonly hideShapeType?: string
  readonly showShapeType?: string
  readonly selectShapeType?: string
  readonly deselectShapeType?: string
  readonly multiSelectShapeType?: string
  readonly shapePropertyType?: string
  readonly shapeStyleType?: string
  readonly shapeThemeType?: string
  readonly shapeVariantType?: string
  readonly shapePresetType?: string
  readonly shapeCustomizationType?: string
  readonly shapeTemplateType?: string
  readonly shapeLibraryType?: string
  readonly shapeGalleryType?: string
  readonly shapeSearchType?: string
  readonly shapeFilterType?: string
  readonly shapeSortType?: string
  readonly shapeGroupType?: string
  readonly shapeUngroupType?: string
  readonly shapeLockType?: string
  readonly shapeUnlockType?: string
  readonly shapeHideType?: string
  readonly shapeShowType?: string
  readonly shapeSelectType?: string
  readonly shapeDeselectType?: string
  readonly shapeMultiSelectType?: string
}

export interface PageConfig {
  readonly width: number
  readonly height: number
  readonly name: string
}

export interface FontMetrics {
  readonly width: number
  readonly height: number
  readonly ascent: number
  readonly descent: number
  readonly lineGap: number
}

export interface ImageInfo {
  readonly width: number
  readonly height: number
  readonly format: "png" | "jpg" | "gif" | "bmp" | "tiff" | "webp"
  readonly data: Uint8Array
}

export interface TableInfo {
  readonly rows: number
  readonly columns: number
  readonly cells: readonly TableCellInfo[]
  readonly columnWidths: readonly number[]
  readonly rowHeights: readonly number[]
  readonly borders: readonly TableBorder[]
  readonly headerRow: boolean
  readonly firstColumn: boolean
  readonly lastColumn: boolean
  readonly totalRow: boolean
  readonly bandedRows: boolean
  readonly bandedColumns: boolean
}

export interface TableCellInfo {
  readonly text: string
  readonly rowSpan: number
  readonly columnSpan: number
  readonly backgroundColor?: string
  readonly textColor?: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly align?: "left" | "center" | "right"
  readonly verticalAlign?: "top" | "middle" | "bottom"
  readonly borders?: readonly TableBorder[]
  readonly padding?: {
    readonly top: number
    readonly right: number
    readonly bottom: number
    readonly left: number
  }
}

export interface TableBorder {
  readonly style: "none" | "solid" | "dashed" | "dotted" | "double" | "groove" | "ridge" | "inset" | "outset"
  readonly width: number
  readonly color: string
}

export interface WorksheetInfo {
  readonly name: string
  readonly index: number
  readonly rows: number
  readonly columns: number
  readonly data: readonly (readonly (string | number | boolean | null)[])[]
  readonly mergedCells: readonly MergedCellInfo[]
  readonly columnWidths: readonly number[]
  readonly rowHeights: readonly number[]
  readonly freezePanes?: {
    readonly row: number
    readonly column: number
  }
  readonly printArea?: string
  readonly printTitles?: string
  readonly headerFooter?: {
    readonly oddHeader?: string
    readonly oddFooter?: string
    readonly evenHeader?: string
    readonly evenFooter?: string
    readonly firstHeader?: string
    readonly firstFooter?: string
  }
  readonly pageSetup?: {
    readonly orientation?: "portrait" | "landscape"
    readonly paperSize?: number
    readonly scale?: number
    readonly fitToPage?: boolean
    readonly fitToWidth?: number
    readonly fitToHeight?: number
    readonly printGridlines?: boolean
    readonly printHeadings?: boolean
    readonly printArea?: string
  }
}

export interface MergedCellInfo {
  readonly startRow: number
  readonly startColumn: number
  readonly endRow: number
  readonly endColumn: number
}

export interface SlideInfo {
  readonly index: number
  readonly title?: string
  readonly notes?: string
  readonly layout?: string
  readonly background?: SlideBackground
  readonly elements: readonly SlideElement[]
}

export interface SlideBackground {
  readonly type: "solid" | "gradient" | "pattern" | "picture" | "none"
  readonly color?: string
  readonly gradient?: SlideGradient
  readonly pattern?: SlidePattern
  readonly picture?: SlidePicture
}

export interface SlideGradient {
  readonly type: "linear" | "radial" | "rectangular" | "path"
  readonly angle?: number
  readonly stops: readonly SlideGradientStop[]
}

export interface SlideGradientStop {
  readonly position: number
  readonly color: string
  readonly transparency?: number
}

export interface SlidePattern {
  readonly type: string
  readonly foregroundColor?: string
  readonly backgroundColor?: string
}

export interface SlidePicture {
  readonly data?: Uint8Array
  readonly url?: string
  readonly format?: string
}

export interface SlideElement {
  readonly type: "text" | "image" | "shape" | "chart" | "table" | "smartArt" | "video" | "audio" | "ole" | "hyperlink" | "group" | "connector" | "freeform" | "placeholder" | "date" | "slideNumber" | "footer" | "header" | "pageNumber" | "date2" | "time2" | "file2" | "object2" | "ole2" | "embeddedObject2" | "equation2" | "math2" | "chart2" | "diagram2" | "smartArt2" | "drawing2" | "shape2" | "textbox2" | "callout2" | "banner2" | "star2" | "arrow2" | "flowchart2" | "basicShape2" | "blockArrow2" | "equationShape2" | "freeformShape2" | "scribble2" | "actionButton2" | "legacyShape2" | "officeShape2" | "smartShape2" | "diagramShape2" | "webShape2" | "mediaShape2" | "3dShape2" | "gradientShape2" | "patternShape2" | "textureShape2" | "transparencyShape2" | "opacityShape2" | "fillShape2" | "strokeShape2" | "shadowShape2" | "reflectionShape2" | "glowShape2" | "softEdgeShape2" | "bevelShape2" | "threeDShape3" | "rotationShape2" | "flipShape2" | "resizeShape2" | "positionShape2" | "alignShape2" | "distributeShape2" | "groupShape2" | "ungroupShape2" | "orderShape2" | "layerShape2" | "lockShape2" | "unlockShape2" | "hideShape2" | "showShape2" | "selectShape2" | "deselectShape2" | "multiSelectShape2" | "shapeProperty2" | "shapeStyle2" | "shapeTheme2" | "shapeVariant2" | "shapePreset2" | "shapeCustomization2" | "shapeTemplate2" | "shapeLibrary2" | "shapeGallery2" | "shapeSearch3" | "shapeFilter3" | "shapeSort3" | "shapeGroup3" | "shapeUngroup3" | "shapeLock3" | "shapeUnlock3" | "shapeHide3" | "shapeShow3" | "shapeSelect3" | "shapeDeselect3" | "shapeMultiSelect3"
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly rotation?: number
  readonly flipH?: boolean
  readonly flipV?: boolean
  readonly opacity?: number
  readonly text?: SlideText
  readonly image?: SlideImage
  readonly shape?: SlideShape
  readonly chart?: SlideChart
  readonly table?: SlideTable
  readonly smartArt?: SlideSmartArt
  readonly video?: SlideVideo
  readonly audio?: SlideAudio
  readonly ole?: SlideOle
  readonly hyperlink?: SlideHyperlink
  readonly group?: SlideGroup
  readonly connector?: SlideConnector
  readonly freeform?: SlideFreeform
  readonly placeholder?: SlidePlaceholder
  readonly date?: SlideDate
  readonly slideNumber?: SlideSlideNumber
  readonly footer?: SlideFooter
  readonly header?: SlideHeader
  readonly pageNumber?: SlidePageNumber
}

export interface SlideText {
  readonly text: string
  readonly runs: readonly SlideTextRun[]
  readonly paragraphProperties?: SlideParagraphProperties
}

export interface SlideTextRun {
  readonly text: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly underline?: boolean
  readonly strikethrough?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly color?: string
  readonly highlight?: string
  readonly superscript?: boolean
  readonly subscript?: boolean
  readonly caps?: boolean
  readonly spacing?: number
}

export interface SlideParagraphProperties {
  readonly align?: "left" | "center" | "right" | "justify"
  readonly level?: number
  readonly indent?: number
  readonly spacing?: SlideSpacing
  readonly bullet?: SlideBullet
  readonly numbering?: SlideNumbering
}

export interface SlideSpacing {
  readonly before?: number
  readonly after?: number
  readonly line?: number
  readonly lineRule?: "auto" | "exact" | "atLeast"
}

export interface SlideBullet {
  readonly type?: "none" | "number" | "bullet" | "image" | "pattern"
  readonly char?: string
  readonly image?: string
  readonly startAt?: number
}

export interface SlideNumbering {
  readonly type?: "none" | "number" | "bullet" | "image" | "pattern"
  readonly startAt?: number
}

export interface SlideImage {
  readonly data?: Uint8Array
  readonly url?: string
  readonly format?: string
  readonly cropping?: {
    readonly left: number
    readonly top: number
    readonly right: number
    readonly bottom: number
  }
}

export interface SlideShape {
  readonly type: string
  readonly fill?: SlideFill
  readonly line?: SlideLine
  readonly shadow?: SlideShadow
  readonly reflection?: SlideReflection
  readonly glow?: SlideGlow
  readonly softEdge?: SlideSoftEdge
  readonly bevel?: SlideBevel
  readonly threeD?: SlideThreeD
}

export interface SlideFill {
  readonly type: "solid" | "gradient" | "pattern" | "picture" | "none"
  readonly color?: string
  readonly gradient?: SlideGradient
  readonly pattern?: SlidePattern
  readonly picture?: SlidePicture
  readonly transparency?: number
}

export interface SlideLine {
  readonly color?: string
  readonly width?: number
  readonly style?: "solid" | "dashed" | "dotted" | "dashDot" | "lgDash" | "lgDashDot" | "lgDashDotDot" | "sysDash" | "sysDashDot" | "sysDashDotDot" | "none"
  readonly cap?: "round" | "square" | "flat"
  readonly join?: "round" | "miter" | "bevel"
  readonly arrow?: SlideArrow
}

export interface SlideArrow {
  readonly head?: string
  readonly tail?: string
  readonly width?: number
  readonly length?: number
}

export interface SlideShadow {
  readonly type?: "outer" | "inner"
  readonly color?: string
  readonly blur?: number
  readonly angle?: number
  readonly distance?: number
  readonly size?: number
  readonly transparency?: number
}

export interface SlideReflection {
  readonly style?: string
  readonly distance?: number
  readonly direction?: number
  readonly blur?: number
  readonly size?: number
  readonly transparency?: number
}

export interface SlideGlow {
  readonly color?: string
  readonly size?: number
  readonly transparency?: number
}

export interface SlideSoftEdge {
  readonly size?: number
}

export interface SlideBevel {
  readonly type?: string
  readonly width?: number
  readonly height?: number
}

export interface SlideThreeD {
  readonly style?: string
  readonly rotation?: SlideThreeDRotation
  readonly material?: string
  readonly lighting?: string
  readonly intensity?: number
}

export interface SlideThreeDRotation {
  readonly x?: number
  readonly y?: number
  readonly z?: number
}

export interface SlideChart {
  readonly type: string
  readonly data: SlideChartData
  readonly title?: string
  readonly legend?: SlideChartLegend
  readonly axes?: SlideChartAxes
  readonly colors?: readonly string[]
}

export interface SlideChartData {
  readonly labels: readonly string[]
  readonly datasets: readonly SlideChartDataset[]
}

export interface SlideChartDataset {
  readonly label: string
  readonly data: readonly number[]
  readonly color?: string
}

export interface SlideChartLegend {
  readonly position: "top" | "bottom" | "left" | "right" | "none"
  readonly visible: boolean
}

export interface SlideChartAxes {
  readonly x?: SlideChartAxis
  readonly y?: SlideChartAxis
}

export interface SlideChartAxis {
  readonly title?: string
  readonly min?: number
  readonly max?: number
  readonly unit?: string
  readonly visible: boolean
}

export interface SlideTable {
  readonly rows: readonly SlideTableRow[]
  readonly columns: number
  readonly headerRow: boolean
  readonly firstColumn: boolean
  readonly lastColumn: boolean
  readonly totalRow: boolean
  readonly bandedRows: boolean
  readonly bandedColumns: boolean
}

export interface SlideTableRow {
  readonly cells: readonly SlideTableCell[]
}

export interface SlideTableCell {
  readonly text?: string
  readonly rowSpan?: number
  readonly columnSpan?: number
  readonly backgroundColor?: string
  readonly textColor?: string
  readonly bold?: boolean
  readonly italic?: boolean
  readonly fontSize?: number
  readonly fontFamily?: string
  readonly align?: "left" | "center" | "right"
  readonly verticalAlign?: "top" | "middle" | "bottom"
}

export interface SlideSmartArt {
  readonly type: string
  readonly nodes: readonly SlideSmartArtNode[]
}

export interface SlideSmartArtNode {
  readonly text: string
  readonly level: number
  readonly children: readonly SlideSmartArtNode[]
}

export interface SlideVideo {
  readonly data?: Uint8Array
  readonly url?: string
  readonly format?: string
  readonly duration?: number
  readonly posterImage?: SlideImage
}

export interface SlideAudio {
  readonly data?: Uint8Array
  readonly url?: string
  readonly format?: string
  readonly duration?: number
}

export interface SlideOle {
  readonly type: string
  readonly data?: Uint8Array
  readonly progId?: string
  readonly display?: string
}

export interface SlideHyperlink {
  readonly url?: string
  readonly target?: string
  readonly tooltip?: string
  readonly action?: string
}

export interface SlideGroup {
  readonly elements: readonly SlideElement[]
}

export interface SlideConnector {
  readonly type: string
  readonly beginX: number
  readonly beginY: number
  readonly endX: number
  readonly endY: number
  readonly line?: SlideLine
}

export interface SlideFreeform {
  readonly points: readonly SlideFreeformPoint[]
  readonly fill?: SlideFill
  readonly line?: SlideLine
}

export interface SlideFreeformPoint {
  readonly x: number
  readonly y: number
  readonly command: string
}

export interface SlidePlaceholder {
  readonly type: string
  readonly index: number
  readonly text?: string
}

export interface SlideDate {
  readonly format?: string
  readonly text?: string
}

export interface SlideSlideNumber {
  readonly visible: boolean
}

export interface SlideFooter {
  readonly text?: string
  readonly visible: boolean
}

export interface SlideHeader {
  readonly text?: string
  readonly visible: boolean
}

export interface SlidePageNumber {
  readonly visible: boolean
}
