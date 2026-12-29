// Sample stories from the 20 December 2026 issue. Step 2 replaces them with
// stories from the database.
export type Lang = "hi" | "en";
type Both = [hi: string, en: string];
export type Story = { id: string; img?: string; pos?: string; city: string; cityId: string; title: string; sub: string; alt: string };

const CITY: Record<string, Both> = { jaipur: ["जयपुर", "Jaipur"], sikar: ["सीकर", "Sikar"], bhilwara: ["भीलवाड़ा", "Bhilwara"], sirohi: ["सिरोही", "Sirohi"] };
const ROWS: { id: string; img?: string; pos?: string; city: string; title: Both; sub: Both; alt: Both }[] = [
  { id: "jjs", img: "jjs", pos: "50% 30%", city: "jaipur", title: ["जेईसीसी में साकार हो रहा रत्नों और आभूषणों का भव्य संसार", "A grand world of gems and jewellery takes shape at JECC"], sub: ["1220 से अधिक बूथों पर दिखेगी रत्न-आभूषण उद्योग की विविधता", "More than 1,220 booths will show the full range of the trade"], alt: ["जेईसीसी में ज्वैलरी शो की तैयारियों का जायजा लेते आयोजन समिति के सदस्य", "Committee members inspecting jewellery show preparations at JECC"] },
  { id: "gau", img: "crowd", pos: "60% 50%", city: "sikar", title: ["गौमाता को राष्ट्रीय सम्मान दिलाने की मांग को लेकर जयपुर पहुंचे सीकर के गोभक्त", "Sikar devotees reach Jaipur, seeking national honour for the cow"], sub: ["विद्याधर नगर स्टेडियम में उमड़ा जनसैलाब", "Large crowds gather at Vidhyadhar Nagar Stadium"], alt: ["विद्याधर नगर स्टेडियम के पंडाल में बैठे श्रद्धालु और संत", "Devotees and saints seated under a marquee"] },
  { id: "sam", img: "sammelan", pos: "50% 30%", city: "jaipur", title: ["राष्ट्रपति करेंगी महिला विधायकों के राष्ट्रीय सम्मेलन का उद्घाटन", "President to open national conference of women legislators"], sub: ["विधानसभा में 8 जनवरी को जुटेंगी देशभर की महिला विधायक", "Women MLAs from across India will gather at the Assembly on 8 January"], alt: ["राष्ट्रपति को गुलदस्ता भेंट करते विधानसभा अध्यक्ष", "The Assembly Speaker presenting flowers to the President"] },
  { id: "expo", img: "expo", city: "bhilwara", title: ["‘बढ़ता राजस्थान-हमारा राजस्थान’ थीम पर जिला स्तरीय विकास प्रदर्शनी का आयोजन", "District development exhibition held on the ‘Badhta Rajasthan’ theme"], sub: ["भीलवाड़ा के नगर निगम टाउन हॉल में तीन वर्ष के कार्यों की झलक", "Three years of work on show at Bhilwara’s town hall"], alt: ["विकास पुस्तिका दिखाते अतिथि और अधिकारी", "Guests and officials holding up the development booklet"] },
  { id: "bank", img: "meeting", pos: "50% 60%", city: "jaipur", title: ["जिले का ऋण-जमा अनुपात 98.05 प्रतिशत", "District credit-deposit ratio stands at 98.05 per cent"], sub: ["", ""], alt: ["जिला कलेक्ट्रेट में ऋण योजना पुस्तिका का विमोचन करते अधिकारी", "Officials releasing the credit plan booklet"] },
  { id: "siro", img: "sirohi", pos: "50% 20%", city: "sirohi", title: ["सिरोही में कांग्रेस ने भाजपा को 43,687 मतों से पछाड़ा", "Congress finishes 43,687 votes ahead of BJP in Sirohi"], sub: ["", ""], alt: ["फूलों का गुलदस्ता लिए दो नेता", "Two leaders holding a bouquet of flowers"] },
  { id: "pen", city: "jaipur", title: ["सामाजिक सुरक्षा पेंशन के आय सत्यापन की तकनीकी बाधा हुई दूर", "Technical hurdle in pension income verification removed"], sub: ["", ""], alt: ["", ""] },
  { id: "job", city: "jaipur", title: ["22 दिसंबर को फागी में अटल रोजगार मेला, 1200 रिक्तियां", "Atal job fair at Phagi on 22 December with 1,200 vacancies"], sub: ["", ""], alt: ["", ""] },
  { id: "vet", city: "jaipur", title: ["1093 नवचयनित पशु चिकित्सा अधिकारियों के पदस्थापन आदेश जारी", "Posting orders issued for 1,093 new veterinary officers"], sub: ["", ""], alt: ["", ""] },
];

export const sampleStories = (lang: Lang): Story[] => {
  const n = lang === "hi" ? 0 : 1;
  return ROWS.map((r) => ({ id: r.id, img: r.img && `/sample/${r.img}.jpg`, pos: r.pos, cityId: r.city, city: CITY[r.city][n], title: r.title[n], sub: r.sub[n], alt: r.alt[n] }));
};

export const siteText = (lang: Lang) => {
  const x = (hi: string, en: string) => (lang === "hi" ? hi : en);
  return {
    name: x("हाईवे संदेश", "Highway Sandesh"), tag: x("ट्रांसपोर्टर की जान, हाईवे की शान", "The life of transporters, the pride of the highway"),
    description: x("जयपुर से राजस्थान की ताज़ा खबरें, बाज़ार, हेल्थ और रोज़ का ई-पेपर।", "Fresh news from Rajasthan, markets, health and the daily e-paper, from Jaipur."),
    sections: x("विभाग", "Sections"), language: x("भाषा", "Language"), soundOn: x("आवाज बंद करें", "Turn sound off"), soundOff: x("आवाज चालू करें", "Turn sound on"), dark: x("लाइट या डार्क मोड", "Light or dark mode"),
    lead: x("मुख्य खबरें", "Top stories"), prev: x("पिछला", "Previous"), next: x("अगला", "Next"), breaking: x("ब्रेकिंग", "Breaking"), raj: x("राजस्थान", "Rajasthan"), epaper: x("ई-पेपर", "E-paper"), contact: x("संपर्क", "Contact"), office: x("कार्यालय", "Office"),
    paperHead: x("पूरा अखबार, हर सुबह आपके हाथ में", "The full newspaper, in your hands every morning"), paperText: x("असली अखबार की तरह पन्ना मोड़ें, आवाज सुनें और पढ़ते जाएं।", "Fold the page like a real newspaper, hear it turn, and keep reading."), paperSoon: x("यहां ई-पेपर जल्द खुलेगा", "The e-paper opens here soon"),
    address: x("प्लाट नं. एच-21, एफ 2 ए, फर्स्ट फ्लोर, कुबेर, भगत सिंह मार्ग, सी-स्कीम, जयपुर-302001", "Plot No. H-21, F 2 A, First Floor, Kuber, Bhagat Singh Marg, C-Scheme, Jaipur 302001"),
    skip: x("सीधे खबरों पर जाएं", "Skip to the news"),
  };
};
