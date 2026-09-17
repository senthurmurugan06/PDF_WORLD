// ============================================================
// PowerPoint Feature Analyzer
// Parses PowerPoint document XML to detect features
// ============================================================

import type {
  DetectedFeature,
  FeatureDetectionResult,
} from "./FeatureTypes"

interface PowerPointDocumentData {
  readonly presentationXml: string
  readonly slideMastersXml?: string
  readonly slideLayoutsXml?: string
  readonly notesMasterXml?: string
  readonly themeXml?: string
  readonly slides: readonly { name: string; xml: string }[]
  readonly relsXml: string
  readonly contentTypesXml: string
  readonly mediaFiles: readonly string[]
}

const ALL_PPTX_FEATURES: readonly string[] = [
  "Slides", "Layouts", "Masters", "Themes", "Images", "Tables",
  "Charts", "SmartArt", "WordArt", "Text", "Animations", "Transitions",
  "EmbeddedVideo", "EmbeddedAudio", "EmbeddedFonts", "SpeakerNotes",
  "Comments", "Hyperlinks", "ThreeDModels", "Morph", "Icons", "SVG",
  "OLEObjects", "VBA", "EmbeddedFiles", "SlideBackgrounds",
  "GradientFills", "PatternFills", "PictureFills", "ShapeEffects",
  "TextEffects", "ShadowEffects", "ReflectionEffects", "GlowEffects",
  "SoftEdgeEffects", "BevelEffects", "ThreeDEffects", "ConnectorLines",
  "FreeformShapes", "GroupObjects", "Placeholders", "SlideSizes",
  "CustomSlideSizes", "HandoutMasters", "NotesMasters", "Sections",
  "SlideNumbers", "DateAndTime", "HeaderFooter", "OLE",
  "EmbeddedExcel", "EmbeddedWord", "EmbeddedVisio", "EmbeddedProject",
  "MediaControls", "LiveWeb", "OnlineVideo", "QRCode", "ScreenClipping",
  "ScreenRecording", "CamRecorder", "DigitalInk", "PenInputs",
  "TouchInputs", "Inking", "Markup", "Annotations", "ReviewComments",
  "CoAuthoring", "DocumentInspector", "AccessibilityChecker", "SpellCheck",
  "GrammarCheck", "Thesaurus", "Translate", "Dictation", "Designer",
  "QuickStyles", "WordArtStyles", "ShapeStyles", "ThemeVariants",
  "ColorVariants", "FontVariants", "EffectVariants",
]

export class PowerPointFeatureAnalyzer {
  /**
   * Analyze a PowerPoint document
   */
  async analyzeDocument(
    documentData: PowerPointDocumentData
  ): Promise<FeatureDetectionResult> {
    const features = new Map<string, DetectedFeature>()

    // Detect presentation-level features
    this.detectPresentationFeatures(documentData, features)

    // Detect slide-level features
    for (const slide of documentData.slides) {
      const slideDoc = this.parseXml(slide.xml)
      this.detectSlideFeatures(slideDoc, features)
    }

    // Detect media
    this.detectMedia(documentData.mediaFiles, features)

    return this.buildResult(features)
  }

  /**
   * Parse XML
   */
  private parseXml(xml: string): Document {
    if (typeof DOMParser !== "undefined") {
      return new DOMParser().parseFromString(xml, "application/xml")
    }
    return { documentElement: null } as unknown as Document
  }

  /**
   * Detect presentation-level features
   */
  private detectPresentationFeatures(
    documentData: PowerPointDocumentData,
    features: Map<string, DetectedFeature>
  ): void {
    const presDoc = this.parseXml(documentData.presentationXml)

    // Slides
    const slides = presDoc.querySelectorAll("p\\:sldId, sldId")
    features.set("Slides", {
      name: "Slides",
      classification: "SUPPORTED",
      severity: "INFO",
      description: "Presentation contains slides",
      count: slides.length,
    })

    // Sections
    const sections = presDoc.querySelectorAll("p\\:sldMasterId, sldMasterId")
    if (sections.length > 0) {
      features.set("Sections", {
        name: "Sections",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains sections",
        count: sections.length,
      })
    }

    // Slide masters
    const slideMasters = presDoc.querySelectorAll("p\\:sldMasterId, sldMasterId")
    if (slideMasters.length > 0) {
      features.set("Masters", {
        name: "Masters",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains slide masters",
        count: slideMasters.length,
      })
    }

    // Layouts
    const layouts = presDoc.querySelectorAll("p\\:sldLayoutId, sldLayoutId")
    if (layouts.length > 0) {
      features.set("Layouts", {
        name: "Layouts",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains slide layouts",
        count: layouts.length,
      })
    }

    // Themes
    if (documentData.themeXml) {
      features.set("Themes", {
        name: "Themes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains theme definitions",
        count: 1,
      })
    }

    // Notes master
    if (documentData.notesMasterXml) {
      features.set("NotesMasters", {
        name: "NotesMasters",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains notes master",
        count: 1,
      })
    }

    // Handout masters
    if (documentData.slideMastersXml?.includes("handoutMaster")) {
      features.set("HandoutMasters", {
        name: "HandoutMasters",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains handout masters",
        count: 1,
      })
    }

    // Slide sizes
    const slideSizes = presDoc.querySelectorAll("p\\:sldSz, sldSz")
    if (slideSizes.length > 0) {
      features.set("SlideSizes", {
        name: "SlideSizes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains slide size definitions",
        count: slideSizes.length,
      })
    }

    // Custom slide sizes
    const customSizes = presDoc.querySelectorAll("p\\:sldSz[custom], sldSz[custom]")
    if (customSizes.length > 0) {
      features.set("CustomSlideSizes", {
        name: "CustomSlideSizes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains custom slide sizes",
        count: customSizes.length,
      })
    }

    // Speaker notes
    const noteSlides = presDoc.querySelectorAll("p\\:notes, notes")
    if (noteSlides.length > 0) {
      features.set("SpeakerNotes", {
        name: "SpeakerNotes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains speaker notes",
        count: noteSlides.length,
      })
    }

    // Macros
    if (documentData.relsXml.includes("vbaProject") || documentData.presentationXml.includes("vbaProject")) {
      features.set("VBA", {
        name: "VBA",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Presentation contains VBA macros which are not supported",
        count: 1,
      })
    }

    // Embedded files
    if (documentData.relsXml.includes("oleObject")) {
      features.set("OLEObjects", {
        name: "OLEObjects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "HIGH",
        description: "Presentation contains OLE objects which may have limited support",
        count: 1,
      })
    }
  }

  /**
   * Detect slide-level features
   */
  private detectSlideFeatures(
    slideDoc: Document,
    features: Map<string, DetectedFeature>
  ): void {
    // Text
    const textFrames = slideDoc.querySelectorAll("p\\:txBody, txBody")
    if (textFrames.length > 0) {
      features.set("Text", {
        name: "Text",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain text content",
        count: textFrames.length,
      })
    }

    // Tables
    const tables = slideDoc.querySelectorAll("a\\:tbl, tbl")
    if (tables.length > 0) {
      features.set("Tables", {
        name: "Tables",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain tables",
        count: tables.length,
      })
    }

    // Charts
    const charts = slideDoc.querySelectorAll("c\\:chart, chart")
    if (charts.length > 0) {
      features.set("Charts", {
        name: "Charts",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Slides contain charts which may have limited support",
        count: charts.length,
      })
    }

    // SmartArt
    const smartArt = slideDoc.querySelectorAll("dgm\\:relIds, relIds")
    if (smartArt.length > 0) {
      features.set("SmartArt", {
        name: "SmartArt",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Slides contain SmartArt which may have limited support",
        count: smartArt.length,
      })
    }

    // WordArt
    const wordArt = slideDoc.querySelectorAll("wsp\\:wsp, wsp")
    if (wordArt.length > 0) {
      features.set("WordArt", {
        name: "WordArt",
        classification: "PARTIALLY_SUPPORTED",
        severity: "LOW",
        description: "Slides contain WordArt which may have limited support",
        count: wordArt.length,
      })
    }

    // Images
    const images = slideDoc.querySelectorAll("a\\:blip, blip")
    if (images.length > 0) {
      features.set("Images", {
        name: "Images",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain images",
        count: images.length,
      })
    }

    // Animations
    const animations = slideDoc.querySelectorAll("p\\:anim, p\\:animEffect")
    if (animations.length > 0) {
      features.set("Animations", {
        name: "Animations",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Slides contain animations which are not supported in PDF conversion",
        count: animations.length,
      })
    }

    // Transitions
    const transitions = slideDoc.querySelectorAll("p\\:transition, transition")
    if (transitions.length > 0) {
      features.set("Transitions", {
        name: "Transitions",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Slides contain transitions which are not supported in PDF conversion",
        count: transitions.length,
      })
    }

    // Hyperlinks
    const hyperlinks = slideDoc.querySelectorAll("a\\:hlinkClick, hlinkClick")
    if (hyperlinks.length > 0) {
      features.set("Hyperlinks", {
        name: "Hyperlinks",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain hyperlinks",
        count: hyperlinks.length,
      })
    }

    // Comments
    const comments = slideDoc.querySelectorAll("w\\:comment, comment")
    if (comments.length > 0) {
      features.set("Comments", {
        name: "Comments",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain comments",
        count: comments.length,
      })
    }

    // Shape effects
    const shapeEffects = slideDoc.querySelectorAll("a\\:effectLst, effectLst")
    if (shapeEffects.length > 0) {
      features.set("ShapeEffects", {
        name: "ShapeEffects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Slides contain shape effects which may have limited support",
        count: shapeEffects.length,
      })
    }

    // Gradient fills
    const gradientFills = slideDoc.querySelectorAll("a\\:gradFill, gradFill")
    if (gradientFills.length > 0) {
      features.set("GradientFills", {
        name: "GradientFills",
        classification: "PARTIALLY_SUPPORTED",
        severity: "LOW",
        description: "Slides contain gradient fills which may have limited support",
        count: gradientFills.length,
      })
    }

    // Pattern fills
    const patternFills = slideDoc.querySelectorAll("a\\:pattFill, pattFill")
    if (patternFills.length > 0) {
      features.set("PatternFills", {
        name: "PatternFills",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain pattern fills",
        count: patternFills.length,
      })
    }

    // Picture fills
    const pictureFills = slideDoc.querySelectorAll("a\\:blipFill, blipFill")
    if (pictureFills.length > 0) {
      features.set("PictureFills", {
        name: "PictureFills",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain picture fills",
        count: pictureFills.length,
      })
    }

    // Shadow effects
    const shadows = slideDoc.querySelectorAll("a\\:outerShdw, outerShdw")
    if (shadows.length > 0) {
      features.set("ShadowEffects", {
        name: "ShadowEffects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Slides contain shadow effects which may have limited support",
        count: shadows.length,
      })
    }

    // Reflection effects
    const reflections = slideDoc.querySelectorAll("a\\:reflection, reflection")
    if (reflections.length > 0) {
      features.set("ReflectionEffects", {
        name: "ReflectionEffects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Slides contain reflection effects which may have limited support",
        count: reflections.length,
      })
    }

    // Glow effects
    const glows = slideDoc.querySelectorAll("a\\:glow, glow")
    if (glows.length > 0) {
      features.set("GlowEffects", {
        name: "GlowEffects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "MEDIUM",
        description: "Slides contain glow effects which may have limited support",
        count: glows.length,
      })
    }

    // 3D effects
    const threeDEffects = slideDoc.querySelectorAll("a\\:sp3d, sp3d, a\\:scene3d, scene3d")
    if (threeDEffects.length > 0) {
      features.set("ThreeDEffects", {
        name: "ThreeDEffects",
        classification: "PARTIALLY_SUPPORTED",
        severity: "HIGH",
        description: "Slides contain 3D effects which may have limited support",
        count: threeDEffects.length,
      })
    }

    // Group objects
    const groups = slideDoc.querySelectorAll("p\\:grpSp, grpSp")
    if (groups.length > 0) {
      features.set("GroupObjects", {
        name: "GroupObjects",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain group objects",
        count: groups.length,
      })
    }

    // Placeholders
    const placeholders = slideDoc.querySelectorAll("p\\:sp, sp")
    if (placeholders.length > 0) {
      features.set("Placeholders", {
        name: "Placeholders",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain placeholders",
        count: placeholders.length,
      })
    }

    // Connector lines
    const connectors = slideDoc.querySelectorAll("p\\:cxnSp, cxnSp")
    if (connectors.length > 0) {
      features.set("ConnectorLines", {
        name: "ConnectorLines",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain connector lines",
        count: connectors.length,
      })
    }

    // Freeform shapes
    const freeforms = slideDoc.querySelectorAll("p\\:custGeo, custGeo")
    if (freeforms.length > 0) {
      features.set("FreeformShapes", {
        name: "FreeformShapes",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain freeform shapes",
        count: freeforms.length,
      })
    }

    // SVG
    const svg = slideDoc.querySelectorAll("a\\:svg, svg")
    if (svg.length > 0) {
      features.set("SVG", {
        name: "SVG",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain SVG images",
        count: svg.length,
      })
    }

    // Embedded video
    const video = slideDoc.querySelectorAll("p\\:video, video")
    if (video.length > 0) {
      features.set("EmbeddedVideo", {
        name: "EmbeddedVideo",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Slides contain embedded video which is not supported in PDF conversion",
        count: video.length,
      })
    }

    // Embedded audio
    const audio = slideDoc.querySelectorAll("p\\:audio, audio")
    if (audio.length > 0) {
      features.set("EmbeddedAudio", {
        name: "EmbeddedAudio",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Slides contain embedded audio which is not supported in PDF conversion",
        count: audio.length,
      })
    }

    // Online video
    const onlineVideo = slideDoc.querySelectorAll("p\\:webVideo, webVideo")
    if (onlineVideo.length > 0) {
      features.set("OnlineVideo", {
        name: "OnlineVideo",
        classification: "UNSUPPORTED",
        severity: "HIGH",
        description: "Slides contain online video which is not supported in PDF conversion",
        count: onlineVideo.length,
      })
    }

    // Slide backgrounds
    const backgrounds = slideDoc.querySelectorAll("p\\:bg, bg")
    if (backgrounds.length > 0) {
      features.set("SlideBackgrounds", {
        name: "SlideBackgrounds",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Slides contain backgrounds",
        count: backgrounds.length,
      })
    }
  }

  /**
   * Detect media files
   */
  private detectMedia(
    mediaFiles: readonly string[],
    features: Map<string, DetectedFeature>
  ): void {
    if (mediaFiles.length > 0) {
      features.set("Images", {
        name: "Images",
        classification: "SUPPORTED",
        severity: "INFO",
        description: "Presentation contains media files",
        count: mediaFiles.length,
      })
    }
  }

  /**
   * Build the feature detection result
   */
  private buildResult(features: Map<string, DetectedFeature>): FeatureDetectionResult {
    // Add unknown features
    for (const featureName of ALL_PPTX_FEATURES) {
      if (!features.has(featureName)) {
        features.set(featureName, {
          name: featureName,
          classification: "UNKNOWN",
          severity: "INFO",
          description: `${featureName} not detected in presentation`,
          count: 0,
        })
      }
    }

    const allFeatures = Array.from(features.values())

    return {
      features: allFeatures,
      supportedCount: allFeatures.filter((f) => f.classification === "SUPPORTED").length,
      partiallySupportedCount: allFeatures.filter((f) => f.classification === "PARTIALLY_SUPPORTED").length,
      unsupportedCount: allFeatures.filter((f) => f.classification === "UNSUPPORTED").length,
      unknownCount: allFeatures.filter((f) => f.classification === "UNKNOWN").length,
    }
  }
}
