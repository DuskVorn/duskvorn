"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";

const DEPARTMENT_COPY: Record<string, [string, string, string, string, string]> = {
  en: ["Department contacts","Business enquiries","Legal enquiries","Press and media","General information"],
  fr: ["Contacts des services","Demandes commerciales","Demandes juridiques","Presse et médias","Informations générales"],
  de: ["Abteilungskontakte","Geschäftliche Anfragen","Rechtliche Anfragen","Presse und Medien","Allgemeine Informationen"],
  it: ["Contatti dei reparti","Richieste commerciali","Richieste legali","Stampa e media","Informazioni generali"],
  sq: ["Kontaktet e departamenteve","Kërkesa biznesi","Kërkesa ligjore","Shtypi dhe media","Informacione të përgjithshme"],
  es: ["Contactos de los departamentos","Consultas comerciales","Consultas legales","Prensa y medios","Información general"],
  ru: ["Контакты отделов","Деловые запросы","Юридические запросы","Пресса и СМИ","Общая информация"],
  ar: ["جهات الاتصال بالأقسام","استفسارات الأعمال","الاستفسارات القانونية","الصحافة والإعلام","معلومات عامة"],
  zh: ["部门联系方式","商务咨询","法律咨询","新闻与媒体","一般信息"],
  tr: ["Departman iletişim bilgileri","İş talepleri","Hukuki talepler","Basın ve medya","Genel bilgiler"],
  id: ["Kontak departemen","Pertanyaan bisnis","Pertanyaan hukum","Pers dan media","Informasi umum"],
  pt: ["Contactos dos departamentos","Consultas comerciais","Consultas jurídicas","Imprensa e media","Informações gerais"],
  ja: ["各部門の連絡先","ビジネスに関するお問い合わせ","法務に関するお問い合わせ","報道・メディア","一般情報"],
  ko: ["부서 연락처","비즈니스 문의","법률 문의","언론 및 미디어","일반 정보"],
  hi: ["विभागीय संपर्क","व्यावसायिक पूछताछ","कानूनी पूछताछ","प्रेस और मीडिया","सामान्य जानकारी"],
  nl: ["Afdelingscontacten","Zakelijke vragen","Juridische vragen","Pers en media","Algemene informatie"],
  pl: ["Kontakty działów","Zapytania biznesowe","Zapytania prawne","Prasa i media","Informacje ogólne"],
  ro: ["Contacte departamente","Solicitări comerciale","Solicitări juridice","Presă și media","Informații generale"],
  cs: ["Kontakty oddělení","Obchodní dotazy","Právní dotazy","Tisk a média","Obecné informace"],
  hu: ["Részlegek elérhetőségei","Üzleti megkeresések","Jogi megkeresések","Sajtó és média","Általános információk"],
  sv: ["Avdelningskontakter","Affärsförfrågningar","Juridiska förfrågningar","Press och media","Allmän information"],
  da: ["Afdelingskontakter","Forretningshenvendelser","Juridiske henvendelser","Presse og medier","Generel information"],
  hr: ["Kontakti odjela","Poslovni upiti","Pravni upiti","Tisak i mediji","Opće informacije"],
  bg: ["Контакти на отделите","Бизнес запитвания","Правни запитвания","Преса и медии","Обща информация"],
  el: ["Επικοινωνία τμημάτων","Επιχειρηματικά ερωτήματα","Νομικά ερωτήματα","Τύπος και μέσα ενημέρωσης","Γενικές πληροφορίες"],
  no: ["Avdelingskontakter","Forretningshenvendelser","Juridiske henvendelser","Presse og medier","Generell informasjon"],
  sr: ["Kontakti odeljenja","Poslovni upiti","Pravni upiti","Štampa i mediji","Opšte informacije"],
  bs: ["Kontakti odjela","Poslovni upiti","Pravni upiti","Štampa i mediji","Opće informacije"],
  mk: ["Контакти на одделите","Деловни прашања","Правни прашања","Печат и медиуми","Општи информации"],
  uk: ["Контакти відділів","Ділові запити","Юридичні запити","Преса та медіа","Загальна інформація"],
  fi: ["Osastojen yhteystiedot","Yritystiedustelut","Oikeudelliset tiedustelut","Lehdistö ja media","Yleiset tiedot"],
  sk: ["Kontakty oddelení","Obchodné otázky","Právne otázky","Tlač a médiá","Všeobecné informácie"],
  sl: ["Stiki oddelkov","Poslovna vprašanja","Pravna vprašanja","Tisk in mediji","Splošne informacije"],
  lt: ["Padalinių kontaktai","Verslo užklausos","Teisinės užklausos","Spauda ir žiniasklaida","Bendroji informacija"],
  et: ["Osakondade kontaktid","Äripäringud","Õigusalased päringud","Press ja meedia","Üldteave"],
  ga: ["Teagmhálacha na ranna","Fiosrúcháin ghnó","Fiosrúcháin dlí","Preas agus na meáin","Eolas ginearálta"],
  lv: ["Nodaļu kontaktinformācija","Biznesa jautājumi","Juridiskie jautājumi","Prese un mediji","Vispārīga informācija"],
  mt: ["Kuntatti tad-dipartimenti","Mistoqsijiet kummerċjali","Mistoqsijiet legali","Stampa u midja","Informazzjoni ġenerali"],
  rm: ["Contact dals departaments","Dumondas commerzialas","Dumondas giuridicas","Pressa e medias","Infurmaziuns generalas"],
  bn: ["বিভাগীয় যোগাযোগ","ব্যবসায়িক অনুসন্ধান","আইনি অনুসন্ধান","প্রেস ও গণমাধ্যম","সাধারণ তথ্য"],
  ur: ["شعبہ جاتی رابطے","کاروباری استفسارات","قانونی استفسارات","پریس اور میڈیا","عمومی معلومات"],
  vi: ["Liên hệ các bộ phận","Yêu cầu kinh doanh","Yêu cầu pháp lý","Báo chí và truyền thông","Thông tin chung"],
  mr: ["विभागीय संपर्क","व्यावसायिक चौकशी","कायदेशीर चौकशी","प्रेस आणि माध्यमे","सामान्य माहिती"],
  te: ["విభాగాల సంప్రదింపు వివరాలు","వ్యాపార విచారణలు","న్యాయపరమైన విచారణలు","పత్రికలు మరియు మీడియా","సాధారణ సమాచారం"],
  fa: ["راه‌های تماس با بخش‌ها","درخواست‌های تجاری","درخواست‌های حقوقی","مطبوعات و رسانه","اطلاعات عمومی"],
  sw: ["Mawasiliano ya idara","Maswali ya biashara","Maswali ya kisheria","Vyombo vya habari","Taarifa za jumla"],
  th: ["ช่องทางติดต่อแต่ละฝ่าย","สอบถามเรื่องธุรกิจ","สอบถามเรื่องกฎหมาย","สื่อมวลชนและสื่อ","ข้อมูลทั่วไป"],
  tl: ["Mga contact ng mga departamento","Mga katanungang pangnegosyo","Mga katanungang legal","Pahayagan at media","Pangkalahatang impormasyon"],
  am: ["የክፍሎች የመገኛ መረጃ","የንግድ ጥያቄዎች","የሕግ ጥያቄዎች","ፕሬስ እና ሚዲያ","አጠቃላይ መረጃ"],
};

export default function ContactPage() {
  const { t, language } = useLanguage();
  const [departmentTitle, businessLabel, legalLabel, mediaLabel, infoLabel] = DEPARTMENT_COPY[language] ?? DEPARTMENT_COPY.en;

  // Splits "Check our {faq} or {help} for quick answers." into text/link parts,
  // so each language's word order is preserved while the two links stay live.
  const renderMoreHelp = () => {
    const template = t("contact.moreHelpDesc");
    const parts = template.split(/(\{faq\}|\{help\})/g);
    return parts.map((part, i) => {
      if (part === "{faq}") {
        return (
          <Link key={i} href="/faq" className="text-duskvorn-red hover:underline">
            {t("contact.faqLabel")}
          </Link>
        );
      }
      if (part === "{help}") {
        return (
          <Link key={i} href="/help" className="text-duskvorn-red hover:underline">
            {t("contact.helpCenterLabel")}
          </Link>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12 md:py-20 text-gray-800 dark:text-gray-200">
      {/* ─── Header ─── */}
      <div className="text-center mb-10">
        <div className="flex justify-center mb-6">
          <Image
            src="/logo.png"
            alt="DuskVorn"
            width={80}
            height={80}
            className="w-20 h-20 object-contain"
          />
        </div>
        <h1 className="text-4xl md:text-5xl font-orbitron font-bold text-duskvorn-red">
          {t("contact.title")}
        </h1>
        <p className="text-lg text-gray-600 dark:text-gray-400 mt-3">
          {t("contact.subtitle")}
        </p>
      </div>

      {/* ─── Contact options ─── */}
      <div className="space-y-6">
        <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <h2 className="font-orbitron text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {t("contact.generalSupport")}
          </h2>
          <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">
            {t("contact.generalSupportDesc")}
          </p>
          <a
            href="mailto:contact@duskvorn.com"
            className="text-duskvorn-red hover:underline font-medium"
          >
            contact@duskvorn.com
          </a>
        </div>

        <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <h2 className="font-orbitron text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {t("contact.reportIssue")}
          </h2>
          <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">
            {t("contact.reportIssueDesc")}
          </p>
          <a
            href="mailto:security@duskvorn.com"
            className="text-duskvorn-red hover:underline font-medium"
          >
            security@duskvorn.com
          </a>
        </div>

        <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <h2 className="font-orbitron text-lg font-semibold text-gray-900 dark:text-white mb-4">
            {departmentTitle}
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{businessLabel}</p>
              <a href="mailto:business@duskvorn.com" className="text-duskvorn-red hover:underline font-medium">business@duskvorn.com</a>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{legalLabel}</p>
              <a href="mailto:legal@duskvorn.com" className="text-duskvorn-red hover:underline font-medium">legal@duskvorn.com</a>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{mediaLabel}</p>
              <a href="mailto:media@duskvorn.com" className="text-duskvorn-red hover:underline font-medium">media@duskvorn.com</a>
            </div>
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">{infoLabel}</p>
              <a href="mailto:info@duskvorn.com" className="text-duskvorn-red hover:underline font-medium">info@duskvorn.com</a>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <h2 className="font-orbitron text-lg font-semibold text-gray-900 dark:text-white mb-2">
            {t("contact.moreHelp")}
          </h2>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            {renderMoreHelp()}
          </p>
        </div>
      </div>
    </div>
  );
}
