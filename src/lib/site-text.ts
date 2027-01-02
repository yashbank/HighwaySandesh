export type Lang = "hi" | "en";
export const isLang = (v: unknown): v is Lang => v === "hi" || v === "en";
/** Adds /en for the English site. */
export const to = (lang: Lang, path: string) => (lang === "hi" ? path : path === "/" ? "/en" : path.startsWith("/#") ? `/en${path.slice(1)}` : `/en${path}`);

export const siteText = (lang: Lang) => {
  const x = (hi: string, en: string) => (lang === "hi" ? hi : en);
  return {
    name: x("हाईवे संदेश", "Highway Sandesh"), tag: x("ट्रांसपोर्टर की जान, हाईवे की शान", "The life of transporters, the pride of the highway"),
    description: x("जयपुर से राजस्थान की ताज़ा खबरें, बाज़ार, हेल्थ और ई-पेपर।", "Fresh news from Rajasthan, markets, health and the e-paper, from Jaipur."),
    sections: x("विभाग", "Sections"), language: x("भाषा", "Language"), soundOn: x("आवाज बंद करें", "Turn sound off"), soundOff: x("आवाज चालू करें", "Turn sound on"), dark: x("लाइट या डार्क मोड", "Light or dark mode"),
    skip: x("सीधे खबरों पर जाएं", "Skip to the news"), home: x("होम", "Home"), news: x("खबरें", "News"), all: x("सभी", "All"),
    lead: x("मुख्य खबरें", "Top stories"), prev: x("पिछला", "Previous"), next: x("अगला", "Next"), breaking: x("ब्रेकिंग", "Breaking"), latest: x("ताज़ा", "Latest"),
    rajasthan: x("राजस्थान", "Rajasthan"), market: x("बाज़ार", "Market"), health: x("हेल्थ", "Health"), healthFull: x("हेल्थ, ब्यूटी, फिटनेस", "Health, Beauty, Fitness"), editorial: x("सम्पादकीय", "Editorial"), editor: x("गौतम सुखीजा, सम्पादक", "Gautam Sukhija, Editor"),
    video: x("वीडियो", "Videos"), play: x("वीडियो चलाएं", "Play video"), fresh: x("नया", "New"),
    epaper: x("ई-पेपर", "E-paper"), paperHead: x("पूरा अखबार, आपके हाथ में", "The full newspaper, in your hands"), paperText: x("असली अखबार की तरह पन्ना मोड़ें, आवाज सुनें और पढ़ते जाएं।", "Fold the page like a real newspaper, hear it turn, and keep reading."),
    paperLatest: x("ताज़ा अंक", "Latest issue"), paperOld: x("पिछला अंक", "A past issue"), paperLead: (n: number) => x(`${n} पन्ने। असली अखबार की तरह खोलें, मोड़ें और पढ़ें।`, `${n} pages. Open it, fold it and read it like the real paper.`),
    startReading: x("पढ़ना शुरू करें", "Start reading"), pastIssues: x("पिछले अंक", "Past issues"), allIssues: x("सभी अंक", "All issues"), closePaper: x("अखबार बंद करें", "Close the paper"), prevPage: x("पिछला पन्ना", "Previous page"), nextPage: x("अगला पन्ना", "Next page"),
    zoomIn: x("बड़ा करें", "Zoom in"), zoomOut: x("छोटा करें", "Zoom out"), fullScreen: x("पूरी स्क्रीन", "Full screen"), pageNo: (n: number) => x(`पन्ना ${n}`, `Page ${n}`), volume: (n: number) => x(`वर्ष ${n}`, `Year ${n}`), issueNo: (n: string) => x(`अंक ${n}`, `Issue ${n === "विशेषांक" ? "(special)" : n}`),
    noIssues: x("ई-पेपर जल्द यहां आएगा।", "The e-paper will be here soon."),
    notice: x("शोक समाचार या बधाई संदेश", "Condolence or greeting notices"), noticeText: x("अखबार और वेबसाइट पर प्रकाशित कराने के लिए संपर्क करें।", "Contact us to publish in the paper and on the website."), ad: x("विज्ञापन के लिए स्थान", "Advertising space"),
    contact: x("संपर्क", "Contact"), office: x("कार्यालय", "Office"), address: x("प्लाट नं. एच-21, एफ 2 ए, फर्स्ट फ्लोर, कुबेर, भगत सिंह मार्ग, सी-स्कीम, जयपुर-302001", "Plot No. H-21, F 2 A, First Floor, Kuber, Bhagat Singh Marg, C-Scheme, Jaipur 302001"),
    by: x("हाईवे संदेश ब्यूरो", "Highway Sandesh Bureau"), smaller: x("अक्षर छोटे करें", "Smaller text"), bigger: x("अक्षर बड़े करें", "Larger text"), letter: x("अ", "A"),
    listen: x("खबर सुनें", "Listen"), stop: x("आवाज रोकें", "Stop"), whatsapp: x("WhatsApp पर भेजें", "Share on WhatsApp"), save: x("सहेजें", "Save"), saved: x("सहेजा गया", "Saved"), savedPage: x("सहेजी हुई खबरें", "Saved stories"), savedNone: x("आपने अभी कोई खबर नहीं सहेजी है। खबर खोलकर “सहेजें” दबाएं।", "You have not saved any stories yet. Open a story and press Save."),
    more: x("और खबरें", "More stories"), loading: x("खबरें आ रही हैं…", "Loading stories…"), failed: x("खबरें नहीं खुलीं। फिर कोशिश करें।", "Stories did not load. Try again."), none: x("यहां खबरें जल्द आएंगी", "Stories are on their way"), noneText: x("इस विषय की खबरें तैयार हो रही हैं। तब तक आज की बड़ी खबरें पढ़ें।", "We are working on stories for this page. Until then, read today's top stories."),
    noVideos: x("वीडियो जल्द आ रहे हैं", "Videos are coming soon"), noVideosText: x("हमारी टीम आपके लिए वीडियो खबरें तैयार कर रही है। तब तक ताजा खबरें पढ़ें या आज का ई-पेपर देखें।", "Our team is preparing video stories for you. Until then, read the latest stories or open the e-paper."), readNews: x("ताजा खबरें पढ़ें", "Read the latest stories"), soon: x("खबरें जल्द आएंगी।", "Stories are coming soon."),
    onlyHindi: x("", "This story is available in Hindi only for now."),
    info: x("जानकारी", "Information"), sample: x("यह नमूना लेख है। अंतिम लेख की पुष्टि अभी बाकी है।", "This is sample text. The final text is not confirmed yet."), photos: x("और तस्वीरें", "More photos"),
    search: x("खोजें", "Search"), searchHint: x("खबर, शहर या विषय लिखें", "Type a story, city or topic"), searchStart: x("ऊपर लिखें और खोजें।", "Type above to search."), notFound: x("इस नाम से कोई खबर नहीं मिली। कम शब्दों में खोजकर देखें।", "No story matches. Try fewer words."),
    found: (n: number) => x(n === 1 ? "1 खबर मिली" : `${n} खबरें मिलीं`, n === 1 ? "1 story found" : `${n} stories found`),
    missing: x("यह पेज नहीं मिला", "This page could not be found"), goHome: x("होम पर जाएं", "Go to the front page"),
  };
};

/** Hindi text on the English site keeps its own language mark for screen readers. */
export const langOf = (s: { translated: boolean }) => (s.translated ? undefined : ("hi" as const));
