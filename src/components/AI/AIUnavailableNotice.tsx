"use client";

import { useLanguage } from "@/contexts/LanguageContext";

export const unavailableCopy: Record<string, string> = {
  "en": "DuskVorn AI is temporarily unavailable.",
  "fr": "DuskVorn AI est temporairement indisponible.",
  "de": "DuskVorn AI ist vorübergehend nicht verfügbar.",
  "it": "DuskVorn AI non è temporaneamente disponibile.",
  "sq": "DuskVorn AI nuk është përkohësisht i disponueshëm.",
  "es": "DuskVorn AI no está disponible temporalmente.",
  "ru": "DuskVorn AI временно недоступен.",
  "ar": "خدمة DuskVorn AI غير متاحة مؤقتًا.",
  "zh": "DuskVorn AI 暂时不可用。",
  "tr": "DuskVorn AI geçici olarak kullanılamıyor.",
  "id": "DuskVorn AI untuk sementara tidak tersedia.",
  "pt": "DuskVorn AI está temporariamente indisponível.",
  "ja": "DuskVorn AIは一時的にご利用いただけません。",
  "ko": "DuskVorn AI를 일시적으로 사용할 수 없습니다.",
  "hi": "DuskVorn AI अस्थायी रूप से उपलब्ध नहीं है।",
  "nl": "DuskVorn AI is tijdelijk niet beschikbaar.",
  "pl": "DuskVorn AI jest tymczasowo niedostępne.",
  "ro": "DuskVorn AI este temporar indisponibil.",
  "cs": "DuskVorn AI je dočasně nedostupná.",
  "hu": "A DuskVorn AI átmenetileg nem érhető el.",
  "sv": "DuskVorn AI är tillfälligt otillgänglig.",
  "da": "DuskVorn AI er midlertidigt utilgængelig.",
  "hr": "DuskVorn AI privremeno nije dostupan.",
  "bg": "DuskVorn AI временно не е достъпен.",
  "el": "Το DuskVorn AI δεν είναι προσωρινά διαθέσιμο.",
  "no": "DuskVorn AI er midlertidig utilgjengelig.",
  "sr": "DuskVorn AI trenutno nije dostupan.",
  "bs": "DuskVorn AI trenutno nije dostupan.",
  "mk": "DuskVorn AI е привремено недостапен.",
  "uk": "DuskVorn AI тимчасово недоступний.",
  "fi": "DuskVorn AI ei ole tilapäisesti käytettävissä.",
  "sk": "DuskVorn AI je dočasne nedostupná.",
  "sl": "DuskVorn AI trenutno ni na voljo.",
  "lt": "DuskVorn AI laikinai nepasiekiamas.",
  "et": "DuskVorn AI pole ajutiselt saadaval.",
  "ga": "Níl DuskVorn AI ar fáil go sealadach.",
  "lv": "DuskVorn AI īslaicīgi nav pieejams.",
  "mt": "DuskVorn AI temporanjament mhuwiex disponibbli.",
  "rm": "DuskVorn AI n'è temporarmain betg disponibel.",
  "bn": "DuskVorn AI সাময়িকভাবে উপলব্ধ নয়।",
  "ur": "DuskVorn AI عارضی طور پر دستیاب نہیں ہے۔",
  "vi": "DuskVorn AI hiện tạm thời không khả dụng.",
  "mr": "DuskVorn AI तात्पुरते उपलब्ध नाही.",
  "te": "DuskVorn AI తాత్కాలికంగా అందుబాటులో లేదు.",
  "fa": "DuskVorn AI موقتاً در دسترس نیست.",
  "sw": "DuskVorn AI haipatikani kwa muda.",
  "th": "DuskVorn AI ไม่พร้อมใช้งานชั่วคราว",
  "tl": "Pansamantalang hindi available ang DuskVorn AI.",
  "am": "DuskVorn AI ለጊዜው አይገኝም።"
};

export default function AIUnavailableNotice() {
  const { language } = useLanguage();

  return (
    <p className="mx-auto mt-4 max-w-xl text-gray-600 dark:text-gray-300" role="status" aria-live="polite">
      {unavailableCopy[language] ?? unavailableCopy.en}
    </p>
  );
}
