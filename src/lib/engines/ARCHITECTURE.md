# PDFWorld Conversion Engine Architecture

## Overview

PDFWorld uses a **pluggable conversion engine architecture** that supports multiple backend engines for document conversion. This allows switching between different conversion implementations without changing the UI or workflows.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         UI Components                           │
│  (Word-to-PDF, Excel-to-PDF, PDF-to-Word, etc.)                │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Engine Factory                             │
│  (getEngineFactory, getBestEngine, registerEngine)              │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Engine Registry                            │
│  (Manages engine instances, health checks, selection)           │
└─────────────────────────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
        ▼                       ▼                       ▼
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│  Client       │      │  Local        │      │  Cloud        │
│  Engine       │      │  Office       │      │  Office       │
│               │      │  Engine       │      │  Engine       │
│  - mammoth    │      │               │      │               │
│  - SheetJS    │      │  - LibreOffice│      │  - CloudConvert│
│  - pdf-lib    │      │  - UNO Bridge │      │  - Zamzar     │
│  - jsPDF      │      │               │      │  - ConvertAPI │
└───────────────┘      └───────────────┘      └───────────────┘
        │                       │                       │
        └───────────────────────┼───────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Supporting Engines                            │
├─────────────────────────────────────────────────────────────────┤
│  Font Engine        │  Layout Engine       │  Validation Engine │
│  - Font metrics     │  - Page dimensions   │  - Quality check   │
│  - Substitution     │  - Object positioning│  - Similarity score│
│  - Fallback         │  - Text flow         │  - Recommendations │
└─────────────────────────────────────────────────────────────────┘
```

## Engine Types

### 1. Client Engine (Browser-based)
**File**: `conversion/clientEngine.ts`

- **Technology**: mammoth, SheetJS, pdf-lib, jsPDF, pdf.js, pptxgenjs
- **Pros**: No server required, works offline, instant conversion
- **Cons**: Limited fidelity, no font embedding, basic layout
- **Use Case**: Quick conversions, offline mode, fallback

### 2. Local Office Engine (LibreOffice)
**File**: `conversion/localOfficeEngine.ts`

- **Technology**: LibreOffice headless, UNO API bridge
- **Pros**: High fidelity, real Office rendering, font embedding
- **Cons**: Requires local server, LibreOffice installation
- **Use Case**: Professional documents, high-quality output

### 3. Cloud Office Engine
**File**: `conversion/cloudOfficeEngine.ts`

- **Technology**: CloudConvert, Zamzar, ConvertAPI
- **Pros**: High fidelity, no local installation, scalable
- **Cons**: Requires API key, internet dependency, costs
- **Use Case**: Enterprise, high-volume, maximum quality

## Engine Interface

All engines implement the `DocumentConversionEngine` interface:

```typescript
interface DocumentConversionEngine {
  readonly type: EngineType;
  readonly name: string;
  readonly version: string;
  readonly capabilities: EngineCapabilities;

  isAvailable(): Promise<boolean>;
  
  convertWordToPdf(file: File, options?: WordToPdfOptions): Promise<ConversionResult>;
  convertExcelToPdf(file: File, options?: ExcelToPdfOptions): Promise<ConversionResult>;
  convertPowerPointToPdf(file: File, options?: PowerPointToPdfOptions): Promise<ConversionResult>;
  
  convertPdfToWord(file: File, options?: PdfToWordOptions): Promise<ConversionResult>;
  convertPdfToPowerPoint(file: File, options?: PdfToPowerPointOptions): Promise<ConversionResult>;
  convertPdfToExcel(file: File, options?: PdfToExcelOptions): Promise<ConversionResult>;
  
  validate(sourceFile: File, targetFormat: string): Promise<ConversionValidationResult>;
  preview(sourceFile: File, targetFormat: string): Promise<ConversionPreview>;
  
  cancel(): void;
  dispose(): void;
}
```

## Supporting Engines

### Font Engine
**File**: `font/fontEngine.ts`

Handles font operations:
- Font loading and embedding
- Font metrics calculation
- Font substitution detection
- Fallback font selection
- Glyph width and kerning

### Layout Engine
**File**: `layout/layoutEngine.ts`

Handles layout operations:
- Page dimensions and margins
- Object positioning and bounds
- Paragraph flow and text layout
- Table layout and cell positioning
- Image placement and wrapping
- Page break calculation

### Validation Engine
**File**: `validation/renderValidation.ts`

Validates conversion quality:
- Compares output against source
- Measures layout similarity
- Generates similarity score
- Provides recommendations

## Usage Examples

### Basic Usage
```typescript
import { getEngineFactory } from './engines';

const factory = getEngineFactory();
const engine = factory.getBestEngine();

const result = await engine.convertWordToPdf(file);
```

### With Configuration
```typescript
import { initializeEngineFactory } from './engines';

const factory = initializeEngineFactory({
  enableClient: true,
  localOffice: {
    serverUrl: 'http://localhost:8080',
    apiKey: 'your-api-key',
  },
  cloudOffice: {
    provider: 'cloudconvert',
    endpoint: 'https://api.cloudconvert.com',
    apiKey: 'your-api-key',
  },
});

// Get best available engine
const engine = factory.getBestEngine({
  requiredCapabilities: {
    fontEmbedding: true,
    layoutPreservation: true,
  },
  preferredType: 'local',
});
```

### Registering Custom Engine
```typescript
import { getEngineFactory, DocumentConversionEngine } from './engines';

class CustomEngine implements DocumentConversionEngine {
  // Implement interface...
}

const factory = getEngineFactory();
factory.registerEngine('enterprise', () => new CustomEngine(), 20);
```

## Engine Selection Logic

1. **Check configured engines**: Local, Cloud, Client
2. **Filter by capabilities**: Required features must be available
3. **Check health status**: Engine must be healthy
4. **Apply priority**: Higher priority engines preferred
5. **Fallback**: Client engine as last resort

## File Structure

```
src/lib/engines/
├── index.ts                          # Main exports
├── ARCHITECTURE.md                   # This file
├── conversion/
│   ├── conversionEngine.ts           # Core interface
│   ├── clientEngine.ts               # Browser-based implementation
│   ├── localOfficeEngine.ts          # LibreOffice integration
│   ├── cloudOfficeEngine.ts          # Cloud services integration
│   ├── engineRegistry.ts             # Engine management
│   └── engineFactory.ts              # Engine creation
├── font/
│   ├── fontEngine.ts                 # Font engine interface
│   └── clientFontEngine.ts           # Browser-based implementation
├── layout/
│   ├── layoutEngine.ts               # Layout engine interface
│   └── clientLayoutEngine.ts         # Browser-based implementation
└── validation/
    ├── renderValidation.ts           # Validation engine interface
    └── clientRenderValidation.ts     # Browser-based implementation
```

## Migration Guide

### From Old Architecture
The old architecture used direct library calls:
```typescript
// Old way
import mammoth from 'mammoth';
const result = await mammoth.convertToHtml({ arrayBuffer });
```

### To New Architecture
The new architecture uses engine abstraction:
```typescript
// New way
import { getEngineFactory } from './engines';
const engine = getEngineFactory().getBestEngine();
const result = await engine.convertWordToPdf(file);
```

### Benefits
- **Pluggability**: Swap engines without UI changes
- **Consistency**: Unified API across all conversions
- **Quality**: Engine selection based on capabilities
- **Maintainability**: Clear separation of concerns
- **Testability**: Mock engines for unit tests

## Future Enhancements

1. **Enterprise Engine**: Microsoft Graph API integration
2. **WebAssembly Engine**: Native Office rendering in browser
3. **Hybrid Engine**: Combine client and server rendering
4. **Caching Engine**: Cache conversion results
5. **Parallel Engine**: Multi-engine parallel execution

## Performance Considerations

- **Client Engine**: Fastest, no network latency
- **Local Office Engine**: Medium, depends on server
- **Cloud Engine**: Slowest, network dependent
- **Font Engine**: Cache fonts after first load
- **Layout Engine**: Cache calculations for repeated layouts
