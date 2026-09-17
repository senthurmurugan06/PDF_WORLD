import { createContext, useContext, useState } from "react"

export type Language = "en" | "es" | "fr" | "de" | "hi" | "ta"

export type TranslationDict = {
  home: string
  pricing: string
  api: string
  allTools: string
  login: string
  signup: string
  logout: string
  dashboard: string
  searchPlaceholder: string
  heroTitle: string
  heroSubtitle: string
  recentFiles: string
  noRecentFiles: string
  convertPdf: string
  optimizePdf: string
  editPdf: string
  securityPdf: string
  intelligencePdf: string
  organizePdf: string
  tryNow: string
  selectLang: string
  finishTasksSec1: string
  finishTasksSec2: string
  browseAllTools: string
  freeToUse: string
  secureProcessing: string
  noWatermarks: string
  mostPopularTools: string
  popularToolsDesc: string
  viewAllTools: string
  startSmarterTitle: string
  startSmarterDesc: string
  createFreeAccount: string
}

const translations: Record<Language, TranslationDict> = {
  en: {
    home: "Home",
    pricing: "Pricing",
    api: "API",
    allTools: "All PDF Tools",
    login: "Log in",
    signup: "Sign up",
    logout: "Log out",
    dashboard: "Dashboard",
    searchPlaceholder: "Search PDF tools...",
    heroTitle: "Every PDF Tool You Need, Instantly.",
    heroSubtitle: "Free, secure, and easy-to-use tools to edit, convert, merge, compress, and organize your PDF files directly in your browser.",
    recentFiles: "Recent Files",
    noRecentFiles: "No recent files processed yet. Try a tool to get started!",
    convertPdf: "Convert to PDF",
    optimizePdf: "Optimize PDF",
    editPdf: "Edit PDF",
    securityPdf: "PDF Security",
    intelligencePdf: "PDF Intelligence",
    organizePdf: "Organize PDF",
    tryNow: "Try Now",
    selectLang: "Select Language",
    finishTasksSec1: "Finish your PDF tasks",
    finishTasksSec2: "in seconds.",
    browseAllTools: "Browse all tools",
    freeToUse: "Free to use",
    secureProcessing: "Secure processing",
    noWatermarks: "No watermarks",
    mostPopularTools: "Most Popular Tools",
    popularToolsDesc: "Quickly find the tool you need for the job.",
    viewAllTools: "View all tools",
    startSmarterTitle: "Start working smarter today",
    startSmarterDesc: "Join thousands of professionals who trust PDFWorld for their daily document workflows.",
    createFreeAccount: "Create Free Account",
  },
  es: {
    home: "Inicio",
    pricing: "Precios",
    api: "API",
    allTools: "Todas las herramientas PDF",
    login: "Iniciar sesión",
    signup: "Registrarse",
    logout: "Cerrar sesión",
    dashboard: "Panel de control",
    searchPlaceholder: "Buscar herramientas PDF...",
    heroTitle: "Cada herramienta PDF que necesitas, al instante.",
    heroSubtitle: "Herramientas gratuitas, seguras y fáciles de usar para editar, convertir, combinar, comprimir y organizar sus archivos PDF directamente en su navegador.",
    recentFiles: "Archivos recientes",
    noRecentFiles: "Aún no se han procesado archivos recientes. ¡Prueba una herramienta para empezar!",
    convertPdf: "Convertir a PDF",
    optimizePdf: "Optimizar PDF",
    editPdf: "Editar PDF",
    securityPdf: "Seguridad de PDF",
    intelligencePdf: "Inteligencia de PDF",
    organizePdf: "Organizar PDF",
    tryNow: "Probar ahora",
    selectLang: "Seleccionar idioma",
    finishTasksSec1: "Termina tus tareas de PDF",
    finishTasksSec2: "en segundos.",
    browseAllTools: "Explorar todas las herramientas",
    freeToUse: "Gratis para usar",
    secureProcessing: "Procesamiento seguro",
    noWatermarks: "Sin marcas de agua",
    mostPopularTools: "Herramientas más populares",
    popularToolsDesc: "Encuentre rápidamente la herramienta que necesita para el trabajo.",
    viewAllTools: "Ver todas las herramientas",
    startSmarterTitle: "Comience a trabajar de manera más inteligente hoy",
    startSmarterDesc: "Únase a miles de profesionales que confían en PDFWorld para sus flujos de trabajo diarios de documentos.",
    createFreeAccount: "Crear una cuenta gratis",
  },
  fr: {
    home: "Accueil",
    pricing: "Tarification",
    api: "API",
    allTools: "Tous les outils PDF",
    login: "Se connecter",
    signup: "S'inscrire",
    logout: "Se déconnecter",
    dashboard: "Tableau de bord",
    searchPlaceholder: "Rechercher des outils PDF...",
    heroTitle: "Chaque outil PDF dont vous avez besoin, instantanément.",
    heroSubtitle: "Outils gratuits, sécurisés et faciles à utiliser pour éditer, modifier, fusionner, compresser et organiser vos fichiers PDF directement dans votre navigateur.",
    recentFiles: "Fichiers récents",
    noRecentFiles: "Aucun fichier récent traité pour le moment. Essayez un outil pour commencer !",
    convertPdf: "Convertir en PDF",
    optimizePdf: "Optimiser le PDF",
    editPdf: "Modifier le PDF",
    securityPdf: "Sécurité PDF",
    intelligencePdf: "Intelligence PDF",
    organizePdf: "Organiser le PDF",
    tryNow: "Essayer maintenant",
    selectLang: "Choisir la langue",
    finishTasksSec1: "Terminez vos tâches PDF",
    finishTasksSec2: "en quelques secondes.",
    browseAllTools: "Parcourir tous les outils",
    freeToUse: "Utilisation gratuite",
    secureProcessing: "Traitement sécurisé",
    noWatermarks: "Sans filigrane",
    mostPopularTools: "Outils les plus populaires",
    popularToolsDesc: "Trouvez rapidement l'outil dont vous avez besoin.",
    viewAllTools: "Voir tous les outils",
    startSmarterTitle: "Commencez à travailler plus intelligemment dès aujourd'hui",
    startSmarterDesc: "Rejoignez des milliers de professionnels qui font confiance à PDFWorld pour la gestion quotidienne de leurs documents.",
    createFreeAccount: "Créer un compte gratuit",
  },
  de: {
    home: "Startseite",
    pricing: "Preise",
    api: "API",
    allTools: "Alle PDF-Werkzeuge",
    login: "Einloggen",
    signup: "Registrieren",
    logout: "Ausloggen",
    dashboard: "Dashboard",
    searchPlaceholder: "PDF-Tools suchen...",
    heroTitle: "Jedes PDF-Tool, das Sie brauchen, sofort.",
    heroSubtitle: "Kostenlose, sichere und benutzerfreundliche Tools zum Bearbeiten, Konvertieren, Zusammenführen, Komprimieren und Organisieren Ihrer PDF-Dateien direkt in Ihrem Browser.",
    recentFiles: "Aktuelle Dateien",
    noRecentFiles: "Bisher wurden noch keine aktuellen Dateien verarbeitet. Probieren Sie ein Tool aus, um loszulegen!",
    convertPdf: "In PDF konvertieren",
    optimizePdf: "PDF optimieren",
    editPdf: "PDF bearbeiten",
    securityPdf: "PDF-Sicherheit",
    intelligencePdf: "PDF-Intelligenz",
    organizePdf: "PDF organisieren",
    tryNow: "Jetzt testen",
    selectLang: "Sprache auswählen",
    finishTasksSec1: "Erledigen Sie PDF-Aufgaben",
    finishTasksSec2: "in Sekundenschnelle.",
    browseAllTools: "Alle Tools durchsuchen",
    freeToUse: "Kostenlose Nutzung",
    secureProcessing: "Sichere Verarbeitung",
    noWatermarks: "Keine Wasserzeichen",
    mostPopularTools: "Beliebteste Tools",
    popularToolsDesc: "Finden Sie schnell das richtige Tool für Ihre Aufgabe.",
    viewAllTools: "Alle Tools anzeigen",
    startSmarterTitle: "Arbeiten Sie noch heute intelligenter",
    startSmarterDesc: "Schließen Sie sich Tausenden von Fachleuten an, die PDFWorld bei ihren täglichen Dokumenten-Workflows vertrauen.",
    createFreeAccount: "Kostenloses Konto erstellen",
  },
  hi: {
    home: "होम",
    pricing: "मूल्य निर्धारण",
    api: "एपीआई",
    allTools: "सभी पीडीएफ उपकरण",
    login: "लॉग इन करें",
    signup: "साइन अप करें",
    logout: "लॉग आउट करें",
    dashboard: "डैशबोर्ड",
    searchPlaceholder: "पीडीएफ टूल्स खोजें...",
    heroTitle: "हर पीडीएफ टूल जिसकी आपको जरूरत है, तुरंत।",
    heroSubtitle: "मुफ़्त, सुरक्षित और उपयोग में आसान उपकरण आपके पीडीएफ फाइलों को सीधे आपके ब्राउज़र में संपादित करने, बदलने, मर्ज करने, संपीड़ित करने और व्यवस्थित करने के लिए।",
    recentFiles: "हाल की फाइलें",
    noRecentFiles: "अभी तक कोई हालिया फ़ाइलें संसाधित नहीं की गई हैं। आरंभ करने के लिए एक टूल आज़माएं!",
    convertPdf: "पीडीएफ में बदलें",
    optimizePdf: "पीडीएफ अनुकूलित करें",
    editPdf: "पीडीएफ संपादित करें",
    securityPdf: "पीडीएफ सुरक्षा",
    intelligencePdf: "पीडीएफ इंटेलिजेंस",
    organizePdf: "पीडीएफ व्यवस्थित करें",
    tryNow: "अभी आज़माएं",
    selectLang: "भाषा चुनें",
    finishTasksSec1: "अपने पीडीएफ कार्यों को पूरा करें",
    finishTasksSec2: "कुछ ही सेकंड में।",
    browseAllTools: "सभी टूल्स देखें",
    freeToUse: "उपयोग करने के लिए निःशुल्क",
    secureProcessing: "सुरक्षित प्रसंस्करण",
    noWatermarks: "कोई वॉटरमार्क नहीं",
    mostPopularTools: "सबसे लोकप्रिय टूल्स",
    popularToolsDesc: "काम के लिए आवश्यक उपकरण तुरंत ढूंढें।",
    viewAllTools: "सभी टूल्स देखें",
    startSmarterTitle: "आज ही बेहतर काम करना शुरू करें",
    startSmarterDesc: "उन हज़ारों पेशेवरों में शामिल हों जो अपने दैनिक दस्तावेज़ वर्कफ़्लो के लिए PDFWorld पर भरोसा करते हैं।",
    createFreeAccount: "निःशुल्क खाता बनाएं",
  },
  ta: {
    home: "முகப்பு",
    pricing: "கட்டணங்கள்",
    api: "ஏபிஐ",
    allTools: "அனைத்து PDF கருவிகள்",
    login: "உள்நுழை",
    signup: "பதிவுசெய்",
    logout: "வெளியேறு",
    dashboard: "டாஷ்போர்டு",
    searchPlaceholder: "PDF கருவிகளைத் தேடுக...",
    heroTitle: "உங்களுக்குத் தேவையான அனைத்து PDF கருவிகளும், உடனடியாக.",
    heroSubtitle: "உங்கள் உலாவியிலேயே நேரடியாக PDF கோப்புகளைத் திருத்த, மாற்ற, ஒன்றிணைக்க, சுருக்க மற்றும் ஒழுங்கமைக்க இலவச, பாதுகாப்பான மற்றும் எளிதான கருவிகள்.",
    recentFiles: "சமீபத்திய கோப்புகள்",
    noRecentFiles: "சமீபத்தில் எந்த கோப்புகளும் செயலாக்கப்படவில்லை. தொடங்க ஒரு கருவியை முயற்சிக்கவும்!",
    convertPdf: "PDF ஆக மாற்றுக",
    optimizePdf: "PDF ஐ மேம்படுத்துக",
    editPdf: "PDF ஐ திருத்துக",
    securityPdf: "PDF பாதுகாப்பு",
    intelligencePdf: "PDF நுண்ணறிவு (AI)",
    organizePdf: "PDF ஐ ஒழுங்கமைக்க",
    tryNow: "இப்போது முயற்சி செய்க",
    selectLang: "மொழியைத் தேர்ந்தெடுக்கவும்",
    finishTasksSec1: "உங்கள் PDF பணிகளை முடிக்கவும்",
    finishTasksSec2: "நொடிகளில்.",
    browseAllTools: "அனைத்து கருவிகளையும் உலாவுக",
    freeToUse: "இலவசமாகப் பயன்படுத்தலாம்",
    secureProcessing: "பாதுகாப்பான செயலாக்கம்",
    noWatermarks: "வாட்டர்மார்க்ஸ் இல்லை",
    mostPopularTools: "மிகவும் பிரபலமான கருவிகள்",
    popularToolsDesc: "பணிக்குத் தேவையான கருவியை விரைவாகக் கண்டறியவும்.",
    viewAllTools: "அனைத்து கருவிகளையும் காண்க",
    startSmarterTitle: "இன்றே புத்திசாலித்தனமாக வேலை செய்யத் தொடங்குங்கள்",
    startSmarterDesc: "தங்கள் அன்றாட ஆவண பணிப்பாய்வுகளுக்கு PDFWorld-ஐ நம்பும் ஆயிரக்கணக்கான நிபுணர்களுடன் இணையுங்கள்.",
    createFreeAccount: "இலவச கணக்கை உருவாக்குங்கள்",
  }
}

type LanguageProviderProps = {
  children: React.ReactNode
  defaultLanguage?: Language
  storageKey?: string
}

type LanguageProviderState = {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: keyof TranslationDict) => string
}

const initialState: LanguageProviderState = {
  language: "en",
  setLanguage: () => null,
  t: (key) => translations["en"][key],
}

const LanguageProviderContext = createContext<LanguageProviderState>(initialState)

export function LanguageProvider({
  children,
  defaultLanguage = "en",
  storageKey = "vite-ui-language",
  ...props
}: LanguageProviderProps) {
  const [language, setLanguageState] = useState<Language>(
    () => (localStorage.getItem(storageKey) as Language) || defaultLanguage
  )

  const setLanguage = (lang: Language) => {
    localStorage.setItem(storageKey, lang)
    setLanguageState(lang)
  }

  const t = (key: keyof TranslationDict): string => {
    return translations[language][key] || translations["en"][key]
  }

  const value = {
    language,
    setLanguage,
    t,
  }

  return (
    <LanguageProviderContext.Provider {...props} value={value}>
      {children}
    </LanguageProviderContext.Provider>
  )
}

export const useLanguage = () => {
  const context = useContext(LanguageProviderContext)

  if (context === undefined)
    throw new Error("useLanguage must be used within a LanguageProvider")

  return context
}
