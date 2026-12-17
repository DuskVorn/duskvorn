import type { Language } from "@/lib/translations";

/** Canonical Swiss-only institutional identity copy for every supported locale. */
const SWISS_IDENTITY: Record<Language, { title: string; subtitle: string; platform: string }> = {
  "en": { title: "Swiss Identity", subtitle: "A Swiss social platform built around people, freedom of expression, privacy and security.", platform: "Swiss Social Platform" },
  "fr": { title: "Identité suisse", subtitle: "Une plateforme sociale suisse fondée sur les personnes, la liberté d’expression, la vie privée et la sécurité.", platform: "Plateforme sociale suisse" },
  "de": { title: "Schweizer Identität", subtitle: "Eine Schweizer soziale Plattform, die Menschen, Meinungsfreiheit, Privatsphäre und Sicherheit in den Mittelpunkt stellt.", platform: "Schweizer soziale Plattform" },
  "it": { title: "Identità svizzera", subtitle: "Una piattaforma sociale svizzera incentrata sulle persone, sulla libertà di espressione, sulla privacy e sulla sicurezza.", platform: "Piattaforma sociale svizzera" },
  "sq": { title: "Identiteti zviceran", subtitle: "Një platformë sociale zvicerane e ndërtuar rreth njerëzve, lirisë së shprehjes, privatësisë dhe sigurisë.", platform: "Platformë sociale zvicerane" },
  "es": { title: "Identidad suiza", subtitle: "Una plataforma social suiza centrada en las personas, la libertad de expresión, la privacidad y la seguridad.", platform: "Plataforma social suiza" },
  "ru": { title: "Швейцарская идентичность", subtitle: "Швейцарская социальная платформа, созданная вокруг людей, свободы слова, конфиденциальности и безопасности.", platform: "Швейцарская социальная платформа" },
  "ar": { title: "الهوية السويسرية", subtitle: "منصة اجتماعية سويسرية تتمحور حول الناس وحرية التعبير والخصوصية والأمان.", platform: "منصة اجتماعية سويسرية" },
  "zh": { title: "瑞士身份", subtitle: "一个以人为本、崇尚言论自由、隐私与安全的瑞士社交平台。", platform: "瑞士社交平台" },
  "tr": { title: "İsviçre Kimliği", subtitle: "İnsanları, ifade özgürlüğünü, gizliliği ve güvenliği merkeze alan İsviçre merkezli sosyal platform.", platform: "İsviçre Sosyal Platformu" },
  "id": { title: "Identitas Swiss", subtitle: "Platform sosial Swiss yang berpusat pada manusia, kebebasan berekspresi, privasi, dan keamanan.", platform: "Platform Sosial Swiss" },
  "pt": { title: "Identidade suíça", subtitle: "Uma plataforma social suíça centrada nas pessoas, na liberdade de expressão, na privacidade e na segurança.", platform: "Plataforma social suíça" },
  "ja": { title: "スイスのアイデンティティ", subtitle: "人々、表現の自由、プライバシー、セキュリティを大切にするスイス発のソーシャルプラットフォーム。", platform: "スイスのソーシャルプラットフォーム" },
  "ko": { title: "스위스 정체성", subtitle: "사람, 표현의 자유, 프라이버시와 보안을 중심으로 하는 스위스 소셜 플랫폼입니다.", platform: "스위스 소셜 플랫폼" },
  "hi": { title: "स्विस पहचान", subtitle: "लोगों, अभिव्यक्ति की स्वतंत्रता, गोपनीयता और सुरक्षा पर आधारित स्विस सोशल प्लेटफ़ॉर्म।", platform: "स्विस सोशल प्लेटफ़ॉर्म" },
  "nl": { title: "Zwitserse identiteit", subtitle: "Een Zwitsers sociaal platform waarin mensen, vrijheid van meningsuiting, privacy en veiligheid centraal staan.", platform: "Zwitsers sociaal platform" },
  "pl": { title: "Szwajcarska tożsamość", subtitle: "Szwajcarska platforma społecznościowa stawiająca na ludzi, wolność wypowiedzi, prywatność i bezpieczeństwo.", platform: "Szwajcarska platforma społecznościowa" },
  "ro": { title: "Identitate elvețiană", subtitle: "O platformă socială elvețiană construită în jurul oamenilor, libertății de exprimare, confidențialității și securității.", platform: "Platformă socială elvețiană" },
  "cs": { title: "Švýcarská identita", subtitle: "Švýcarská sociální platforma zaměřená na lidi, svobodu projevu, soukromí a bezpečnost.", platform: "Švýcarská sociální platforma" },
  "hu": { title: "Svájci identitás", subtitle: "Svájci közösségi platform, amelynek középpontjában az emberek, a szólásszabadság, a magánélet és a biztonság áll.", platform: "Svájci közösségi platform" },
  "sv": { title: "Schweizisk identitet", subtitle: "En schweizisk social plattform med fokus på människor, yttrandefrihet, integritet och säkerhet.", platform: "Schweizisk social plattform" },
  "da": { title: "Schweizisk identitet", subtitle: "En schweizisk social platform med fokus på mennesker, ytringsfrihed, privatliv og sikkerhed.", platform: "Schweizisk social platform" },
  "hr": { title: "Švicarski identitet", subtitle: "Švicarska društvena platforma usmjerena na ljude, slobodu izražavanja, privatnost i sigurnost.", platform: "Švicarska društvena platforma" },
  "bg": { title: "Швейцарска идентичност", subtitle: "Швейцарска социална платформа, изградена около хората, свободата на изразяване, поверителността и сигурността.", platform: "Швейцарска социална платформа" },
  "el": { title: "Ελβετική ταυτότητα", subtitle: "Μια ελβετική κοινωνική πλατφόρμα με επίκεντρο τους ανθρώπους, την ελευθερία έκφρασης, την ιδιωτικότητα και την ασφάλεια.", platform: "Ελβετική κοινωνική πλατφόρμα" },
  "no": { title: "Sveitsisk identitet", subtitle: "En sveitsisk sosial plattform med fokus på mennesker, ytringsfrihet, personvern og sikkerhet.", platform: "Sveitsisk sosial plattform" },
  "sr": { title: "Švajcarski identitet", subtitle: "Švajcarska društvena platforma usmerena na ljude, slobodu izražavanja, privatnost i bezbednost.", platform: "Švajcarska društvena platforma" },
  "bs": { title: "Švicarski identitet", subtitle: "Švicarska društvena platforma usmjerena na ljude, slobodu izražavanja, privatnost i sigurnost.", platform: "Švicarska društvena platforma" },
  "mk": { title: "Швајцарски идентитет", subtitle: "Швајцарска социјална платформа изградена околу луѓето, слободата на изразување, приватноста и безбедноста.", platform: "Швајцарска социјална платформа" },
  "uk": { title: "Швейцарська ідентичність", subtitle: "Швейцарська соціальна платформа, побудована навколо людей, свободи слова, приватності та безпеки.", platform: "Швейцарська соціальна платформа" },
  "fi": { title: "Sveitsiläinen identiteetti", subtitle: "Yksityisyyttä, sananvapautta ja turvallisuutta arvostava sveitsiläinen sosiaalinen alusta ihmisille.", platform: "Sveitsiläinen sosiaalinen alusta" },
  "sk": { title: "Švajčiarska identita", subtitle: "Švajčiarska sociálna platforma zameraná na ľudí, slobodu prejavu, súkromie a bezpečnosť.", platform: "Švajčiarska sociálna platforma" },
  "sl": { title: "Švicarska identiteta", subtitle: "Švicarska družbena platforma, osredotočena na ljudi, svobodo izražanja, zasebnost in varnost.", platform: "Švicarska družbena platforma" },
  "lt": { title: "Šveicariška tapatybė", subtitle: "Šveicariška socialinė platforma, kurioje svarbiausia žmonės, žodžio laisvė, privatumas ir saugumas.", platform: "Šveicariška socialinė platforma" },
  "et": { title: "Šveitsi identiteet", subtitle: "Šveitsi sotsiaalmeedia platvorm, mille keskmes on inimesed, sõnavabadus, privaatsus ja turvalisus.", platform: "Šveitsi sotsiaalmeedia platvorm" },
  "ga": { title: "Féiniúlacht na hEilvéise", subtitle: "Ardán sóisialta Eilvéiseach atá dírithe ar dhaoine, ar shaoirse cainte, ar phríobháideachas agus ar shlándáil.", platform: "Ardán sóisialta Eilvéiseach" },
  "lv": { title: "Šveices identitāte", subtitle: "Šveices sociālā platforma, kuras centrā ir cilvēki, vārda brīvība, privātums un drošība.", platform: "Šveices sociālā platforma" },
  "mt": { title: "Identità Żvizzera", subtitle: "Pjattaforma soċjali Żvizzera li tpoġġi lin-nies, il-libertà tal-espressjoni, il-privatezza u s-sigurtà fiċ-ċentru.", platform: "Pjattaforma soċjali Żvizzera" },
  "rm": { title: "Identitad svizra", subtitle: "Ina plattaforma sociala svizra che metta al center la glieud, la libertad d'expressiun, la protecziun da datas e la segirezza.", platform: "Plattaforma sociala svizra" },
  "bn": { title: "সুইস পরিচয়", subtitle: "মানুষ, মত প্রকাশের স্বাধীনতা, গোপনীয়তা ও নিরাপত্তাকে কেন্দ্র করে গড়ে ওঠা একটি সুইস সামাজিক প্ল্যাটফর্ম।", platform: "সুইস সামাজিক প্ল্যাটফর্ম" },
  "ur": { title: "سوئس شناخت", subtitle: "لوگوں، آزادیِ اظہار، رازداری اور سیکیورٹی کو مرکز میں رکھنے والا ایک سوئس سماجی پلیٹ فارم۔", platform: "سوئس سماجی پلیٹ فارم" },
  "vi": { title: "Bản sắc Thụy Sĩ", subtitle: "Một nền tảng xã hội Thụy Sĩ đặt con người, quyền tự do ngôn luận, quyền riêng tư và an toàn làm trọng tâm.", platform: "Nền tảng xã hội Thụy Sĩ" },
  "mr": { title: "स्विस ओळख", subtitle: "लोक, अभिव्यक्ती स्वातंत्र्य, गोपनीयता आणि सुरक्षितता यांना केंद्रस्थानी ठेवणारा स्विस सोशल प्लॅटफॉर्म.", platform: "स्विस सोशल प्लॅटफॉर्म" },
  "te": { title: "స్విస్ గుర్తింపు", subtitle: "ప్రజలు, భావప్రకటనా స్వేచ్ఛ, గోప్యత మరియు భద్రతకు ప్రాధాన్యతనిచ్చే స్విస్ సామాజిక వేదిక.", platform: "స్విస్ సామాజిక వేదిక" },
  "fa": { title: "هویت سوئیسی", subtitle: "یک پلتفرم اجتماعی سوئیسی با محوریت مردم، آزادی بیان، حریم خصوصی و امنیت.", platform: "پلتفرم اجتماعی سوئیسی" },
  "sw": { title: "Utambulisho wa Uswisi", subtitle: "Jukwaa la kijamii la Uswisi linaloweka watu, uhuru wa kujieleza, faragha na usalama mbele.", platform: "Jukwaa la kijamii la Uswisi" },
  "th": { title: "อัตลักษณ์สวิส", subtitle: "แพลตฟอร์มสังคมออนไลน์สัญชาติสวิสที่ให้ความสำคัญกับผู้คน เสรีภาพในการแสดงออก ความเป็นส่วนตัว และความปลอดภัย", platform: "แพลตฟอร์มสังคมสวิส" },
  "tl": { title: "Pagkakakilanlang Swiss", subtitle: "Isang Swiss na social platform na nakasentro sa tao, kalayaan sa pagpapahayag, privacy, at seguridad.", platform: "Swiss na Social Platform" },
  "am": { title: "የስዊስ ማንነት", subtitle: "የስዊስ ማህበራዊ መድረክ፤ ሰዎችን፣ የመናገር ነጻነትን፣ ግላዊነትን እና ደህንነትን ያስቀድማል።", platform: "የስዊስ ማህበራዊ መድረክ" },
};

export function getSwissIdentityCopy(language: Language) {
  return SWISS_IDENTITY[language] ?? SWISS_IDENTITY.en;
}

export function normalizeDuskVornBrand(value: string) {
  const legacyBrand = ["Z", "R", "P"].join("");
  return value
    .replace(new RegExp(`${legacyBrand}\\\\s+Social`, "gi"), "DuskVorn")
    .replace(new RegExp(`\\\\b${legacyBrand}\\\\b`, "gi"), "DuskVorn");
}
