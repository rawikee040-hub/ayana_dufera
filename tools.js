'use strict';
// Free tools page: date converter, GPA calculator, VAT calculator. Runs entirely in the visitor's browser; nothing is sent or stored.
import './i18n.js';                       // language selector handling (sets <html lang> and fires "langchange")
import { countVisit } from './stats.js';
import { openShare } from './share.js';
import { db, fs } from './fb.js';
const $ = (s) => document.querySelector(s), root = document.documentElement;
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); }
  kids.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
  return e;
}

// ---------- text in 3 languages ----------
const EN = {
  back: '← Back to home', title: 'Free tools', intro: 'Small tools for everyday use. Free, no sign-up, and nothing you type is stored or sent anywhere.',
  d_title: 'Ethiopian ↔ Gregorian date converter', d_intro: 'Convert any date between the Ethiopian and the Gregorian (European) calendar.',
  d_mode: 'Convert from', d_g2e: 'Gregorian → Ethiopian', d_e2g: 'Ethiopian → Gregorian', d_year: 'Year', d_month: 'Month', d_day: 'Day', d_today: 'Today', d_bad: 'This date does not exist. Please check the day, month and year.',
  d_gres: 'Gregorian date', d_eres: 'Ethiopian date',
  g_title: 'GPA / CGPA calculator', g_intro: 'Add your courses to get your semester GPA, and your new cumulative GPA if you enter your previous result.',
  g_course: 'Course (optional)', g_credit: 'Credit hours', g_grade: 'Grade', g_add: '+ Add course', g_prev_c: 'Previous CGPA (optional)', g_prev_h: 'Previous credit hours (optional)', g_sem: 'Semester GPA', g_cum: 'New cumulative GPA', g_none: 'Enter credit hours to see your GPA.',
  g_note: 'Uses a common 4.0 scale (A = 4, A- = 3.75, B+ = 3.5, B = 3 …). Your university may use a different scale, so check your grade report.',
  v_title: 'VAT calculator', v_intro: 'Add VAT to a price, or find the VAT inside a price that already includes it.', v_amount: 'Amount (birr)', v_rate: 'VAT rate (%)', v_mode: 'What do you want to do?', v_add: 'Add VAT to this price', v_rem: 'This price already includes VAT',
  v_net: 'Price without VAT', v_vat: 'VAT', v_total: 'Total price', v_birr: 'birr', v_note: 'The standard VAT rate in Ethiopia is 15%. Change it if the rate changes or for another country.',
  remove: 'Remove', share: 'Share',
  gm: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  em: ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'],
  wd: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
const OM = { ...EN,
  back: '← Gara fuulaatti deebi\'i', title: 'Meeshaalee bilisaa', intro: 'Meeshaalee xixiqqaa fayyadama guyyaa guyyaatiif. Bilisaa dha, galmee hin barbaachisu, waan barreessitan kamiyyuu hin kuufamu.',
  d_title: 'Jijjiirraa guyyaa Itoophiyaa ↔ Gregorian', d_intro: 'Guyyaa kamiyyuu kaalaandarii Itoophiyaa fi Gregorian gidduutti jijjiiri.',
  d_mode: 'Irraa jijjiiri', d_g2e: 'Gregorian → Itoophiyaa', d_e2g: 'Itoophiyaa → Gregorian', d_year: 'Waggaa', d_month: 'Ji\'a', d_day: 'Guyyaa', d_today: 'Har\'a', d_bad: 'Guyyaan kun hin jiru. Maaloo guyyaa, ji\'aa fi waggaa mirkaneessaa.',
  d_gres: 'Guyyaa Gregorian', d_eres: 'Guyyaa Itoophiyaa',
  g_title: 'Herrega GPA / CGPA', g_intro: 'Koorsiiwwan keessan itti dabaluun GPA kutaa barnootaa argadhaa; bu\'aa duraanii yoo galchitan CGPA haaraa argattu.',
  g_course: 'Koorsii (barbaachisaa yoo ta\'e)', g_credit: 'Sa\'aatii kireediitii', g_grade: 'Qabxii (Grade)', g_add: '+ Koorsii dabali', g_prev_c: 'CGPA duraanii (barbaachisaa yoo ta\'e)', g_prev_h: 'Sa\'aatii kireediitii duraanii (barbaachisaa yoo ta\'e)', g_sem: 'GPA kutaa barnootaa', g_cum: 'CGPA haaraa', g_none: 'GPA ilaaluuf sa\'aatii kireediitii galchaa.',
  g_note: 'Sadarkaa 4.0 beekamaa fayyadama (A = 4, A- = 3.75, B+ = 3.5, B = 3 …). Yuunivarsiitiin keessan sadarkaa biraa fayyadamuu danda\'a; waraqaa qabxii keessan ilaalaa.',
  v_title: 'Herrega VAT', v_intro: 'Gatii tokkotti VAT dabaluu, ykn gatii VAT of keessaa qabu keessaa VAT baasuu.', v_amount: 'Hanga (birrii)', v_rate: 'Dachaa VAT (%)', v_mode: 'Maal gochuu barbaaddu?', v_add: 'Gatii kanatti VAT dabali', v_rem: 'Gatiin kun VAT of keessaa qaba',
  v_net: 'Gatii VAT malee', v_vat: 'VAT', v_total: 'Gatii waliigalaa', v_birr: 'birrii', v_note: 'Dachaan VAT idilee Itoophiyaa 15% dha. Yoo jijjiirame ykn biyya biraaf jijjiiraa.',
  remove: 'Haqi', share: 'Qoodi',
};
const AM = { ...EN,
  back: '← ወደ መነሻ ተመለስ', title: 'ነፃ መሣሪያዎች', intro: 'ለዕለት ተዕለት አገልግሎት የሚውሉ ትናንሽ መሣሪያዎች። ነፃ ናቸው፣ ምዝገባ አያስፈልግም፣ የሚጽፉትም ምንም አይቀመጥም ወይም አይላክም።',
  d_title: 'የኢትዮጵያ ↔ የግሪጎሪያን ቀን መቀየሪያ', d_intro: 'ማንኛውንም ቀን በኢትዮጵያ እና በግሪጎሪያን (አውሮፓ) ዘመን አቆጣጠር መካከል ይቀይሩ።',
  d_mode: 'የሚቀየረው ከ', d_g2e: 'ግሪጎሪያን → ኢትዮጵያ', d_e2g: 'ኢትዮጵያ → ግሪጎሪያን', d_year: 'ዓመት', d_month: 'ወር', d_day: 'ቀን', d_today: 'ዛሬ', d_bad: 'ይህ ቀን የለም። እባክዎ ቀኑን፣ ወሩንና ዓመቱን ያረጋግጡ።',
  d_gres: 'የግሪጎሪያን ቀን', d_eres: 'የኢትዮጵያ ቀን',
  g_title: 'የGPA / CGPA ማስሊያ', g_intro: 'ኮርሶችዎን ያክሉና የሴሚስተር GPA ያግኙ፤ የቀድሞ ውጤትዎን ካስገቡ አዲሱን ድምር GPA ያያሉ።',
  g_course: 'ኮርስ (አማራጭ)', g_credit: 'ክሬዲት ሰዓት', g_grade: 'ውጤት (ግሬድ)', g_add: '+ ኮርስ ጨምር', g_prev_c: 'የቀድሞ CGPA (አማራጭ)', g_prev_h: 'የቀድሞ ክሬዲት ሰዓት (አማራጭ)', g_sem: 'የሴሚስተር GPA', g_cum: 'አዲስ ድምር GPA', g_none: 'GPA ለማየት ክሬዲት ሰዓት ያስገቡ።',
  g_note: 'የተለመደውን የ4.0 ስሌት ይጠቀማል (A = 4፣ A- = 3.75፣ B+ = 3.5፣ B = 3 …)። ዩኒቨርሲቲዎ የተለየ ስሌት ሊጠቀም ስለሚችል የውጤት ወረቀትዎን ያረጋግጡ።',
  v_title: 'የVAT ማስሊያ', v_intro: 'በዋጋ ላይ VAT ይጨምሩ፣ ወይም VAT የያዘ ዋጋ ውስጥ ያለውን VAT ያውጡ።', v_amount: 'መጠን (ብር)', v_rate: 'የVAT መጠን (%)', v_mode: 'ምን ማድረግ ይፈልጋሉ?', v_add: 'በዚህ ዋጋ ላይ VAT ጨምር', v_rem: 'ይህ ዋጋ VAT አካቷል',
  v_net: 'ያለ VAT ዋጋ', v_vat: 'VAT', v_total: 'ጠቅላላ ዋጋ', v_birr: 'ብር', v_note: 'በኢትዮጵያ መደበኛው የVAT መጠን 15% ነው። ከተቀየረ ወይም ለሌላ አገር ይቀይሩት።',
  remove: 'አስወግድ', share: 'አጋራ',
  gm: ['ጃንዋሪ', 'ፌብሩዋሪ', 'ማርች', 'ኤፕሪል', 'ሜይ', 'ጁን', 'ጁላይ', 'ኦገስት', 'ሴፕቴምበር', 'ኦክቶበር', 'ኖቬምበር', 'ዲሴምበር'],
  em: ['መስከረም', 'ጥቅምት', 'ኅዳር', 'ታኅሣሥ', 'ጥር', 'የካቲት', 'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'],
  wd: ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ'],
};
OM.wd = ['Dilbata', 'Wiixata', 'Kibxata', 'Roobii', 'Kamisa', 'Jimaata', 'Sanbata'];
// ---------- text for the new tools (3 languages) ----------
Object.assign(EN, {
  nv_date: 'Date', nv_gpa: 'GPA', nv_vat: 'VAT', nv_tax: 'Income tax', nv_words: 'Birr in words', nv_qr: 'QR code', nv_hol: 'Holidays', nv_label: 'Tools',
  x_title: 'Ethiopian income tax and pension calculator', x_intro: 'Work out your monthly income tax (PAYE), pension and take-home pay from your gross salary.',
  x_upto: 'up to', x_above: 'above', x_rates: 'Tax rates used', x_pensions: 'Pension',
  x_gross: 'Gross monthly salary (birr)', x_basic: 'Basic salary for pension (optional, empty = same as gross)', x_tax: 'Income tax', x_pen: 'Your pension', x_net: 'Take-home pay', x_er: 'Employer pension (paid by the employer)', x_marg: 'Highest tax rate applied',
  x_note: 'This is an estimate for ordinary monthly salary: allowances, overtime and benefits can be taxed differently, so confirm with your employer or the Ministry of Revenues.',
  w_title: 'Birr in words', w_intro: 'Write an amount in words for cheques, invoices and receipts, in English, Amharic or Afaan Oromoo.', w_amount: 'Amount (birr)', w_lang: 'Write in', w_copy: 'Copy', w_copied: 'Copied ✓',
  w_big: 'This amount is too large (maximum 999,999,999,999.99).', w_note: 'Always read the result carefully before you use it on a cheque or a legal document.',
  q_title: 'QR code maker', q_intro: 'Make a QR code for a link, phone number, WhatsApp chat or Wi-Fi, and download it as a picture for posters and cards.', q_type: 'What is it for?',
  q_text: 'Link or text', q_tel: 'Phone number', q_wa: 'WhatsApp chat', q_wifi: 'Wi-Fi network', q_l_text: 'Link or text', q_l_tel: 'Phone number', q_l_wa: 'WhatsApp number (e.g. 0911223344)', q_l_wifi: 'Wi-Fi name',
  q_pass: 'Wi-Fi password', q_dl: 'Download PNG', q_empty: 'Type something to make the QR code.', q_err: 'This is too long for a QR code. Please shorten it.', q_note: 'Made in your browser. Nothing is sent anywhere.',
  h_title: 'Ethiopian public holidays', h_intro: 'Public holidays of any year with the Ethiopian and Gregorian dates.', h_year: 'Year (Gregorian)', h_bad: 'Enter a year between 1900 and 2100.',
  h_note: 'Dates marked ≈ are Islamic holidays. They depend on the sighting of the moon and can differ by a day or two, so check the official announcement.',
});
Object.assign(OM, {
  nv_date: 'Guyyaa', nv_gpa: 'GPA', nv_vat: 'VAT', nv_tax: 'Gibira galii', nv_words: 'Birrii dubbiin', nv_qr: 'Koodii QR', nv_hol: 'Ayyaanota', nv_label: 'Meeshaalee',
  x_title: 'Herrega gibira galii fi penshinii Itoophiyaa', x_intro: 'Gibira galii ji\'aa (PAYE), penshinii fi mindaa harkatti hafu mindaa waliigalaa keessan irraa herregaa.',
  x_upto: 'hanga', x_above: 'ol', x_rates: 'Dachaa gibiraa fayyadame', x_pensions: 'Penshinii',
  x_gross: 'Mindaa ji\'aa waliigalaa (birrii)', x_basic: 'Mindaa bu\'uuraa penshiniif (barbaachisaa yoo ta\'e, duwwaa = waliigalaa wajjin tokko)', x_tax: 'Gibira galii', x_pen: 'Penshinii keessan', x_net: 'Mindaa harkatti hafu', x_er: 'Penshinii hojjachiisaa (hojjachiisaan kaffala)', x_marg: 'Dachaa gibiraa olaanaa',
  x_note: 'Kun tilmaama mindaa ji\'aa idilee ti: aadaa, sa\'aatii dabalataa fi faayidaan gibira adda ta\'een kaffalamuu danda\'u; hojjachiisaa keessan ykn Ministirii Galiiwwan irraa mirkaneeffadhaa.',
  w_title: 'Birrii dubbiin', w_intro: 'Hanga maallaqaa cheekii, fakkeenyaa fi rasiidiif dubbiin barreessi: Afaan Ingiliffaa, Amaaraa ykn Afaan Oromoon.', w_amount: 'Hanga (birrii)', w_lang: 'Afaan', w_copy: 'Waraabi', w_copied: 'Waraabameera ✓',
  w_big: 'Hangi kun baay\'ee guddaa dha (olaanaa: 999,999,999,999.99).', w_note: 'Cheekii ykn sanada seeraa irratti fayyadamuu keessan dura bu\'aa kana sirriitti dubbisaa.',
  q_title: 'Kan koodii QR hojjetu', q_intro: 'Linkii, lakkoofsa bilbilaa, haasaa WhatsApp ykn Wi-Fi\'f koodii QR hojjetaa; suuraadhaan buusaa.', q_type: 'Maaliif?',
  q_text: 'Linkii ykn barreeffama', q_tel: 'Lakkoofsa bilbilaa', q_wa: 'Haasaa WhatsApp', q_wifi: 'Neetworkii Wi-Fi', q_l_text: 'Linkii ykn barreeffama', q_l_tel: 'Lakkoofsa bilbilaa', q_l_wa: 'Lakkoofsa WhatsApp (fkn 0911223344)', q_l_wifi: 'Maqaa Wi-Fi',
  q_pass: 'Jecha icciitii Wi-Fi', q_dl: 'PNG buusi', q_empty: 'Koodii QR hojjechuuf wanta tokko barreessaa.', q_err: 'Kun koodii QR\'f baay\'ee dheeraa dha. Maaloo gabaabsaa.', q_note: 'Biraawzara keessan keessatti hojjatama. Homtu hin ergamu.',
  h_title: 'Ayyaanota biyyaalessaa Itoophiyaa', h_intro: 'Ayyaanota waggaa kamiyyuu guyyaa Itoophiyaa fi Gregorian wajjin.', h_year: 'Waggaa (Gregorian)', h_bad: 'Waggaa 1900 fi 2100 gidduu galchaa.',
  h_note: 'Guyyaan ≈ mallattoo qabu ayyaanota Islaamaati. Bifa ji\'aa ilaaluu irratti kan hundaa\'u waan ta\'eef guyyaa tokko ykn lama garaagarummaa qabaachuu danda\'a; labsii ofiisaalaa ilaalaa.',
});
Object.assign(AM, {
  nv_date: 'ቀን', nv_gpa: 'GPA', nv_vat: 'VAT', nv_tax: 'የገቢ ግብር', nv_words: 'ብር በፊደል', nv_qr: 'QR ኮድ', nv_hol: 'በዓላት', nv_label: 'መሣሪያዎች',
  x_title: 'የኢትዮጵያ የገቢ ግብር እና የጡረታ ማስሊያ', x_intro: 'ከጠቅላላ ደመወዝዎ ወርሃዊ የገቢ ግብር (PAYE)፣ ጡረታ እና የተጣራ ደመወዝ ያስሉ።',
  x_upto: 'እስከ', x_above: 'በላይ', x_rates: 'ጥቅም ላይ የዋሉ የግብር ተመኖች', x_pensions: 'ጡረታ',
  x_gross: 'ወርሃዊ ጠቅላላ ደመወዝ (ብር)', x_basic: 'ለጡረታ የመነሻ ደመወዝ (አማራጭ፣ ባዶ = ከጠቅላላው ጋር እኩል)', x_tax: 'የገቢ ግብር', x_pen: 'የእርስዎ ጡረታ', x_net: 'የተጣራ ደመወዝ', x_er: 'የአሠሪ ጡረታ (አሠሪው የሚከፍለው)', x_marg: 'ጥቅም ላይ የዋለ ከፍተኛ የግብር መጠን',
  x_note: 'ይህ ለመደበኛ ወርሃዊ ደመወዝ ግምት ብቻ ነው፤ አበል፣ የትርፍ ሰዓት እና ጥቅማ ጥቅሞች በተለየ ሊታክሱ ስለሚችሉ ከአሠሪዎ ወይም ከገቢዎች ሚኒስቴር ያረጋግጡ።',
  w_title: 'ብር በፊደል', w_intro: 'ለቼክ፣ ደረሰኝ እና ሰነዶች መጠንን በእንግሊዝኛ፣ በአማርኛ ወይም በኦሮምኛ በፊደል ይጻፉ።', w_amount: 'መጠን (ብር)', w_lang: 'የሚጻፍበት ቋንቋ', w_copy: 'ቅዳ', w_copied: 'ተቀድቷል ✓',
  w_big: 'ይህ መጠን በጣም ትልቅ ነው (ከፍተኛው 999,999,999,999.99)።', w_note: 'በቼክ ወይም በሕጋዊ ሰነድ ላይ ከመጠቀምዎ በፊት ውጤቱን በጥንቃቄ ያንብቡ።',
  q_title: 'የQR ኮድ መሥሪያ', q_intro: 'ለአገናኝ፣ ለስልክ ቁጥር፣ ለWhatsApp ወይም ለWi-Fi QR ኮድ ይሥሩና ለፖስተር እና ለካርድ እንደ ምስል ያውርዱ።', q_type: 'ለምን?',
  q_text: 'አገናኝ ወይም ጽሑፍ', q_tel: 'የስልክ ቁጥር', q_wa: 'የWhatsApp ውይይት', q_wifi: 'የWi-Fi መረብ', q_l_text: 'አገናኝ ወይም ጽሑፍ', q_l_tel: 'የስልክ ቁጥር', q_l_wa: 'የWhatsApp ቁጥር (ለምሳሌ 0911223344)', q_l_wifi: 'የWi-Fi ስም',
  q_pass: 'የWi-Fi የይለፍ ቃል', q_dl: 'PNG አውርድ', q_empty: 'QR ኮድ ለመሥራት አንድ ነገር ይጻፉ።', q_err: 'ይህ ለQR ኮድ በጣም ረጅም ነው። እባክዎ ያሳጥሩት።', q_note: 'በአሳሽዎ ውስጥ ይሠራል። ምንም ወደ ሌላ አይላክም።',
  h_title: 'የኢትዮጵያ ብሔራዊ በዓላት', h_intro: 'የማንኛውም ዓመት ብሔራዊ በዓላት በኢትዮጵያ እና በግሪጎሪያን ቀን።', h_year: 'ዓመት (ግሪጎሪያን)', h_bad: 'ከ1900 እስከ 2100 ያለ ዓመት ያስገቡ።',
  h_note: '≈ ምልክት ያላቸው የእስልምና በዓላት ናቸው። በጨረቃ መታየት ላይ ስለሚመሠረቱ በአንድ ወይም በሁለት ቀን ሊለያዩ ይችላሉ፤ ይፋዊውን ማስታወቂያ ያረጋግጡ።',
});
// holiday names: [Ethiopian month, day] for the fixed ones (the Ethiopian calendar fixes them), or a computed rule
const HOL = [
  { k: 'enk', e: [1, 1], n: { en: 'Enkutatash (Ethiopian New Year)', om: 'Bara Haaraa (Enkutatash)', am: 'እንቁጣጣሽ (አዲስ ዓመት)' } },
  { k: 'mes', e: [1, 17], n: { en: 'Meskel (Finding of the True Cross)', om: 'Ayyaana Masqala', am: 'መስቀል' } },
  { k: 'gen', e: [4, 29], n: { en: 'Genna (Ethiopian Christmas)', om: 'Ayyaana Ginna', am: 'ገና' } },
  { k: 'tim', e: [5, 11], n: { en: 'Timkat (Epiphany)', om: 'Ayyaana Timkata', am: 'ጥምቀት' } },
  { k: 'adw', e: [6, 23], n: { en: 'Victory of Adwa', om: 'Injifannoo Adawaa', am: 'የአድዋ ድል በዓል' } },
  { k: 'lab', e: [8, 23], n: { en: 'International Labour Day', om: 'Guyyaa Hojjettootaa', am: 'የሠራተኞች ቀን' } },
  { k: 'pat', e: [8, 27], n: { en: 'Patriots\' Victory Day', om: 'Guyyaa Injifannoo Qabsaa\'ootaa', am: 'የአርበኞች ድል በዓል' } },
  { k: 'drg', e: [9, 20], n: { en: 'Downfall of the Derg', om: 'Guyyaa Kufaatii Dargii', am: 'ደርግ የወደቀበት ቀን' } },
  { k: 'sik', rule: 'gf', n: { en: 'Good Friday (Siklet)', om: 'Jimaata Guddaa (Siqlet)', am: 'ስቅለት' } },
  { k: 'fas', rule: 'easter', n: { en: 'Easter (Fasika)', om: 'Ayyaana Fasiikaa', am: 'ፋሲካ' } },
  { k: 'fit', rule: 'islam', h: [10, 1], n: { en: 'Eid al-Fitr', om: 'Iid Al-Fixr', am: 'ኢድ አልፈጥር' } },
  { k: 'adh', rule: 'islam', h: [12, 10], n: { en: 'Eid al-Adha (Arefa/Hajj)', om: 'Iid Al-Adhaa', am: 'ኢድ አል አድሐ' } },
  { k: 'mwl', rule: 'islam', h: [3, 12], n: { en: 'Mawlid (Prophet\'s birthday)', om: 'Mawliida Nabiyyii', am: 'መውሊድ' } },
];
const L = () => ({ om: OM, am: AM }[root.lang] || EN);
const t = (k) => L()[k] ?? EN[k];
const live = [];                                   // [element, key] pairs refreshed when the language changes
const T = (tag, key, attrs = {}) => { const e = h(tag, attrs); e.textContent = t(key); live.push([e, key]); return e; };

// ---------- calendar maths (Julian Day Number) ----------
const EO = 1723856;
const gToJdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
const jdnToG = (j) => { const a = j + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4), d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153); return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 }; };
const eToJdn = (y, m, d) => EO + 365 + 365 * (y - 1) + Math.floor(y / 4) + 30 * m + d - 31;
const jdnToE = (j) => { const r = (j - EO) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460); return { y: 4 * Math.floor((j - EO) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460), m: Math.floor(n / 30) + 1, d: (n % 30) + 1 }; };
const gValid = (y, m, d) => { const dt = new Date(Date.UTC(2000, m - 1, d)); dt.setUTCFullYear(y); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; };
const eValid = (y, m, d) => m >= 1 && m <= 13 && d >= 1 && d <= (m < 13 ? 30 : (y % 4 === 3 ? 6 : 5));

// ---------- tool 1: date converter ----------
function dateTool() {
  const mode = h('select', { id: 'dMode' }), yr = h('input', { type: 'number', inputmode: 'numeric', id: 'dY' }), mo = h('select', { id: 'dM' }), dy = h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 31, id: 'dD' });
  const out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const fillMode = () => { const v = mode.value || 'g2e'; mode.replaceChildren(h('option', { value: 'g2e' }, t('d_g2e')), h('option', { value: 'e2g' }, t('d_e2g'))); mode.value = v; };
  const fillMonths = () => { const v = mo.value, names = mode.value === 'g2e' ? t('gm') : t('em'); mo.replaceChildren(...names.map((n, i) => h('option', { value: i + 1 }, n))); mo.value = v && +v <= names.length ? v : 1; };
  const setToday = () => { const n = new Date(), y = n.getFullYear(), m = n.getMonth() + 1, d = n.getDate(); if (mode.value === 'g2e') { yr.value = y; fillMonths(); mo.value = m; dy.value = d; } else { const e = jdnToE(gToJdn(y, m, d)); yr.value = e.y; fillMonths(); mo.value = e.m; dy.value = e.d; } calc(); };
  const calc = () => {
    const y = +yr.value, m = +mo.value, d = +dy.value, g2e = mode.value === 'g2e';
    if (!yr.value || !dy.value || !Number.isInteger(y) || !Number.isInteger(d) || (g2e ? !gValid(y, m, d) : !eValid(y, m, d)) || y < 1 || y > 9999) { out.className = 'out bad'; out.textContent = t('d_bad'); return; }
    const j = g2e ? gToJdn(y, m, d) : eToJdn(y, m, d), g = jdnToG(j), e = jdnToE(j), wd = t('wd')[(j + 1) % 7];
    out.className = 'out';
    const ge = (lab, txt) => [h('span', { class: 'muted' }, t(lab) + ': '), h('b', {}, txt), h('br')];
    out.replaceChildren(...ge('d_gres', `${t('gm')[g.m - 1]} ${g.d}, ${g.y}`), ...ge('d_eres', `${t('em')[e.m - 1]} ${e.d}, ${e.y}`), h('span', { class: 'muted' }, wd));
  };
  mode.onchange = () => { const g2e = mode.value === 'g2e'; const was = { y: +yr.value, m: +mo.value, d: +dy.value }; fillMonths(); /* convert the shown date to the other calendar */
    const prev = g2e ? 'e2g' : 'g2e'; if (was.y && was.d && (prev === 'g2e' ? gValid(was.y, was.m, was.d) : eValid(was.y, was.m, was.d))) { const j = prev === 'g2e' ? gToJdn(was.y, was.m, was.d) : eToJdn(was.y, was.m, was.d), c = g2e ? jdnToG(j) : jdnToE(j); yr.value = c.y; mo.value = c.m; dy.value = c.d; } calc(); };
  [yr, mo, dy].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool' }, T('h2', 'd_title'), T('p', 'd_intro', { class: 'muted' }),
    h('label', {}, T('span', 'd_mode'), mode),
    h('div', { class: 'row' }, h('label', {}, T('span', 'd_day'), dy), h('label', {}, T('span', 'd_month'), mo), h('label', {}, T('span', 'd_year'), yr)),
    h('div', { class: 'btns' }, (() => { const b = T('button', 'd_today', { class: 'btn', type: 'button' }); b.onclick = setToday; return b; })()), out);
  const refresh = () => { fillMode(); fillMonths(); calc(); };
  fillMode(); setToday(); return { card, refresh };
}

// ---------- tool 2: GPA ----------
const GRADES = [['A', 4], ['A-', 3.75], ['B+', 3.5], ['B', 3], ['B-', 2.75], ['C+', 2.5], ['C', 2], ['C-', 1.75], ['D', 1], ['F', 0]];
function gpaTool() {
  const rows = h('div'), out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const pc = h('input', { type: 'number', inputmode: 'decimal', min: 0, max: 4, step: '0.01' }), ph = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.5' });
  const calc = () => {
    let pts = 0, cr = 0;
    rows.querySelectorAll('.crs').forEach((r) => { const c = parseFloat(r.querySelector('.cr').value), g = parseFloat(r.querySelector('.gr').value); if (c > 0 && c <= 40 && !isNaN(g)) { cr += c; pts += c * g; } });
    if (!cr) { out.className = 'out'; out.textContent = t('g_none'); return; }
    const sem = pts / cr, p = parseFloat(pc.value), hr = parseFloat(ph.value), parts = [h('span', { class: 'muted' }, t('g_sem') + ': '), h('b', {}, sem.toFixed(2))];
    if (p >= 0 && p <= 4 && hr > 0) parts.push(h('br'), h('span', { class: 'muted' }, t('g_cum') + ': '), h('b', {}, ((p * hr + pts) / (hr + cr)).toFixed(2)));
    out.className = 'out'; out.replaceChildren(...parts);
  };
  const addRow = () => {
    const gr = h('select', { class: 'gr' }, GRADES.map(([g, p]) => h('option', { value: p }, g + ' (' + p + ')'))), cr = h('input', { class: 'cr', type: 'number', inputmode: 'decimal', min: 0.5, max: 40, step: '0.5' });
    const rm = T('button', 'remove', { class: 'btn ghost', type: 'button' }); const row = h('div', { class: 'crs' }, h('label', {}, T('span', 'g_course'), h('input', { type: 'text', maxlength: 60 })), h('label', {}, T('span', 'g_credit'), cr), h('label', {}, T('span', 'g_grade'), gr), rm);
    rm.onclick = () => { if (rows.children.length > 1) { row.remove(); calc(); } }; row.addEventListener('input', calc); rows.append(row);
  };
  for (let i = 0; i < 3; i++) addRow();
  [pc, ph].forEach((x) => x.addEventListener('input', calc));
  const add = T('button', 'g_add', { class: 'btn', type: 'button' }); add.onclick = () => { addRow(); };
  const card = h('section', { class: 'card tool' }, T('h2', 'g_title'), T('p', 'g_intro', { class: 'muted' }), rows, h('div', { class: 'btns' }, add),
    h('div', { class: 'row' }, h('label', {}, T('span', 'g_prev_c'), pc), h('label', {}, T('span', 'g_prev_h'), ph)), out, T('small', 'g_note'));
  return { card, refresh: calc };
}

// ---------- tool 3: VAT ----------
function vatTool() {
  const amt = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01' }), rate = h('input', { type: 'number', inputmode: 'decimal', min: 0, max: 100, step: '0.1', value: '15' }), mode = h('select');
  const out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const fillMode = () => { const v = mode.value || 'add'; mode.replaceChildren(h('option', { value: 'add' }, t('v_add')), h('option', { value: 'rem' }, t('v_rem'))); mode.value = v; };
  const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + t('v_birr');
  const calc = () => {
    const a = parseFloat(amt.value), r = parseFloat(rate.value);
    if (!(a >= 0) || !(r >= 0)) { out.className = 'out'; out.textContent = ''; return; }
    const net = mode.value === 'add' ? a : a / (1 + r / 100), vat = mode.value === 'add' ? a * r / 100 : a - net, total = net + vat;
    out.className = 'out';
    out.replaceChildren(h('span', { class: 'muted' }, t('v_net') + ': '), h('b', {}, money(net)), h('br'), h('span', { class: 'muted' }, t('v_vat') + ` (${r}%): `), h('b', {}, money(vat)), h('br'), h('span', { class: 'muted' }, t('v_total') + ': '), h('b', {}, money(total)));
  };
  [amt, rate, mode].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool' }, T('h2', 'v_title'), T('p', 'v_intro', { class: 'muted' }),
    h('label', {}, T('span', 'v_mode'), mode), h('div', { class: 'row' }, h('label', {}, T('span', 'v_amount'), amt), h('label', {}, T('span', 'v_rate'), rate)), out, T('small', 'v_note'));
  fillMode(); return { card, refresh: () => { fillMode(); calc(); } };
}

// ---------- tool 4: income tax + pension ----------
// Built-in rates (monthly, in force since July 2025). Admin > Settings can replace them without touching the code (see loadTaxRates).
const PAYE_DEFAULT = [[2000, 0], [4000, 0.15], [7000, 0.20], [10000, 0.25], [14000, 0.30], [Infinity, 0.35]];
let PAYE = PAYE_DEFAULT, PEN = { ee: 0.07, er: 0.11 }, TAX_FROM = 'since July 2025, Proclamation 1395/2025';
const pct = (x) => +(x * 100).toFixed(2);
export function parseBrackets(text) {   // "2000 | 0" per line, last line "above | 35"; returns null if anything looks wrong (then the built-in rates stay)
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean); if (!lines.length) return null;
  let prev = -1; const out = [];
  for (const l of lines) {
    const [a, r] = l.split('|').map((x) => x.trim()), hi = /^(above|max|inf|∞|\*)$/i.test(a) ? Infinity : Number(String(a).replace(/[,\s]/g, '')), rate = Number(String(r).replace('%', '')) / 100;
    if (Number.isNaN(hi) || !(hi > prev) || !(rate >= 0 && rate <= 1) || r === undefined || r === '') return null; prev = hi; out.push([hi, rate]);
  }
  return out[out.length - 1][0] === Infinity ? out : null;
}
export async function loadTaxRates() {
  try {
    const s = await fs.getDoc(fs.doc(db, 'settings', 'main')); if (!s.exists()) return;
    const d = s.data(), br = parseBrackets(d.tax_brackets), pe = parseFloat(d.tax_pension_employee), pr = parseFloat(d.tax_pension_employer);
    if (br) { PAYE = br; TAX_FROM = String(d.tax_effective || '').trim().slice(0, 100); }
    if (pe >= 0 && pe <= 50) PEN.ee = pe / 100; if (pr >= 0 && pr <= 50) PEN.er = pr / 100;
  } catch {}
}
const payeTax = (x) => { let tax = 0, lo = 0; for (const [hi, r] of PAYE) { if (x > lo) tax += (Math.min(x, hi) - lo) * r; lo = hi; } return tax; };
function taxTool() {
  const gross = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01' }), basic = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01' });
  const out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' });
  const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + t('v_birr');
  const rates = h('small', { class: 'rates' });
  const calc = () => {
    const f = (n) => n.toLocaleString('en-US'); let lo = 0;
    rates.textContent = t('x_rates') + (TAX_FROM ? ' (' + TAX_FROM + ')' : '') + ': ' + PAYE.map(([hi, r]) => { const s = hi === Infinity ? `${t('x_above')} ${f(lo)}` : `${t('x_upto')} ${f(hi)}`; lo = hi; return `${s}: ${pct(r)}%`; }).join(' · ') + '. ' + t('x_pensions') + ': ' + pct(PEN.ee) + '% + ' + pct(PEN.er) + '%.';
    const g = parseFloat(gross.value); if (!(g >= 0)) { out.className = 'out'; out.textContent = ''; return; }
    const b = parseFloat(basic.value) >= 0 ? parseFloat(basic.value) : g, tax = payeTax(g), pen = b * PEN.ee, er = b * PEN.er, rate = (PAYE.find(([hi]) => g <= hi) || PAYE[PAYE.length - 1])[1];
    const row = (k, v, sfx = '') => [h('span', { class: 'muted' }, t(k) + sfx + ': '), h('b', {}, v), h('br')];
    out.className = 'out';
    out.replaceChildren(...row('x_tax', money(tax)), ...row('x_pen', money(pen), ` (${pct(PEN.ee)}%)`), ...row('x_net', money(g - tax - pen)), ...row('x_marg', Math.round(rate * 100) + '%'), h('span', { class: 'muted' }, t('x_er') + ` (${pct(PEN.er)}%): ` + money(er)));
  };
  [gross, basic].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool', id: 'tool-tax' }, T('h2', 'x_title'), T('p', 'x_intro', { class: 'muted' }),
    h('div', { class: 'row' }, h('label', {}, T('span', 'x_gross'), gross), h('label', {}, T('span', 'x_basic'), basic)), out, rates, T('small', 'x_note'));
  return { card, refresh: calc, id: 'tax', nav: 'nv_tax' };
}

// ---------- tool 5: birr in words ----------
function below1000(n, l) {
  const hu = Math.floor(n / 100), r = n % 100, o = [], t10 = Math.floor(r / 10), u = r % 10;
  if (l === 'en') {
    const ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
    if (hu) o.push(ones[hu] + ' hundred');
    if (r) { if (hu) o.push('and'); o.push(r < 20 ? ones[r] : tens[t10] + (u ? '-' + ones[u] : '')); }
  } else if (l === 'am') {
    const ones = ['', 'አንድ', 'ሁለት', 'ሦስት', 'አራት', 'አምስት', 'ስድስት', 'ሰባት', 'ስምንት', 'ዘጠኝ'], tens = ['', 'አሥር', 'ሃያ', 'ሠላሳ', 'አርባ', 'ሃምሳ', 'ስድሳ', 'ሰባ', 'ሰማንያ', 'ዘጠና'];
    if (hu) o.push(ones[hu] + ' መቶ');
    if (r) { if (t10 === 1 && u) o.push('አሥራ ' + ones[u]); else { if (t10) o.push(tens[t10]); if (u) o.push(ones[u]); } }
  } else {
    const ones = ['', 'tokko', 'lama', 'sadii', 'afur', 'shan', 'jaha', 'torba', 'saddeet', 'sagal'], tens = ['', 'kudhan', 'digdama', 'soddoma', 'afurtama', 'shantama', 'jaatama', 'torbaatama', 'saddeettama', 'sagaltama'];
    if (hu) o.push('dhibba ' + ones[hu]);
    if (r) o.push((hu ? 'fi ' : '') + (t10 === 1 && u ? 'kudha ' + ones[u] : [tens[t10], ones[u]].filter(Boolean).join(' ')));
  }
  return o.join(' ');
}
function intWords(n, l) {
  if (n === 0) return { en: 'zero', am: 'ዜሮ', om: 'duwwaa' }[l];
  const sc = { en: ['', 'thousand', 'million', 'billion'], am: ['', 'ሺህ', 'ሚሊዮን', 'ቢሊዮን'], om: ['', 'kuma', 'miliyoona', 'biiliyoona'] }[l], parts = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) { const g = n % 1000; if (g) { const w = below1000(g, l); parts.unshift(!sc[i] ? w : l === 'om' ? sc[i] + ' ' + w : w + ' ' + sc[i]); } }
  return l === 'om' && parts.length > 1 ? parts.slice(0, -1).join(' ') + ' fi ' + parts[parts.length - 1] : parts.join(' ');
}
export const birrInWords = (amount, l) => {   // amount in birr with up to 2 decimals
  const c = Math.round(amount * 100), b = Math.floor(c / 100), ct = c % 100;
  if (l === 'am') return intWords(b, l) + ' ብር' + (ct ? ' ከ' + intWords(ct, l) + ' ሳንቲም' : ' ብቻ');
  if (l === 'om') return intWords(b, l) + ' birrii' + (ct ? ' fi santiima ' + intWords(ct, l) : ' qofa');
  const s = intWords(b, l) + ' birr' + (ct ? ' and ' + intWords(ct, l) + ' cents' : ' only'); return s[0].toUpperCase() + s.slice(1);
};
function wordsTool() {
  const amt = h('input', { type: 'number', inputmode: 'decimal', min: 0, step: '0.01' }), lang = h('select');
  const out = h('p', { class: 'out', role: 'status', 'aria-live': 'polite' }), copy = T('button', 'w_copy', { class: 'btn sm ghost', type: 'button' });
  const calc = () => {
    const a = parseFloat(amt.value); copy.hidden = true;
    if (!(a >= 0)) { out.className = 'out'; out.textContent = ''; return; }
    if (a > 999999999999.99) { out.className = 'out bad'; out.textContent = t('w_big'); return; }
    out.className = 'out'; out.replaceChildren(h('b', { lang: lang.value }, birrInWords(a, lang.value)), h('br'), h('span', { class: 'muted' }, a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + t('v_birr'))); copy.hidden = false;
  };
  copy.onclick = async () => { const txt = out.querySelector('b')?.textContent || ''; try { await navigator.clipboard.writeText(txt); } catch {} copy.textContent = t('w_copied'); setTimeout(() => { copy.textContent = t('w_copy'); }, 1800); };
  const fillLang = () => { const v = lang.value || 'en'; lang.replaceChildren(h('option', { value: 'en' }, 'English'), h('option', { value: 'am' }, 'አማርኛ'), h('option', { value: 'om' }, 'Afaan Oromoo')); lang.value = v; };
  [amt, lang].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool', id: 'tool-words' }, T('h2', 'w_title'), T('p', 'w_intro', { class: 'muted' }),
    h('div', { class: 'row' }, h('label', {}, T('span', 'w_amount'), amt), h('label', {}, T('span', 'w_lang'), lang)), out, h('div', { class: 'btns' }, copy), T('small', 'w_note'));
  fillLang(); copy.hidden = true; return { card, refresh: () => { fillLang(); calc(); }, id: 'words', nav: 'nv_words' };
}

// ---------- tool 6: QR code maker ----------
const qrEsc = (s) => String(s).replace(/([\;,:"])/g, '\\$1');
function qrPayload(mode, v, pass) {
  v = v.trim(); if (!v) return '';
  if (mode === 'tel') return 'tel:' + v.replace(/[^\d+]/g, '');
  if (mode === 'wa') { let d = v.replace(/\D/g, ''); if (d.length === 10 && d[0] === '0') d = '251' + d.slice(1); else if (d.length === 9) d = '251' + d; return d ? 'https://wa.me/' + d : ''; }
  if (mode === 'wifi') return `WIFI:T:${pass ? 'WPA' : 'nopass'};S:${qrEsc(v)};${pass ? 'P:' + qrEsc(pass) + ';' : ''};`;
  return v;
}
function qrTool() {
  const mode = h('select'), val = h('input', { type: 'text', maxlength: 500 }), pass = h('input', { type: 'text', maxlength: 100, autocomplete: 'off' }), valLab = h('span');
  const passRow = h('label', {}, T('span', 'q_pass'), pass), out = h('div', { class: 'out qr-out', role: 'status', 'aria-live': 'polite' }), msg = h('p', { class: 'muted' });
  let canvas = null, run = 0;
  const calc = async () => {
    const my = ++run, data = qrPayload(mode.value, val.value, pass.value); passRow.hidden = mode.value !== 'wifi'; canvas = null;
    if (!data) { out.replaceChildren(h('span', { class: 'muted' }, t('q_empty'))); return; }
    try {
      const { default: qrcode } = await import('./qr-lib.js'); if (my !== run) return;
      qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s));   // the bundled library keeps only one byte per letter; this makes Amharic and other scripts work
      const qr = qrcode(0, 'M'); qr.addData(data); qr.make();
      const n = qr.getModuleCount(), quiet = 4, size = n + quiet * 2, scale = Math.max(4, Math.ceil(640 / size)), cv = h('canvas', { width: size * scale, height: size * scale, role: 'img', 'aria-label': 'QR code', class: 'sh-qr' });
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      canvas = cv; const dl = h('button', { class: 'btn primary', type: 'button' }, t('q_dl'));
      dl.onclick = () => cv.toBlob((b) => { const a = h('a', { href: URL.createObjectURL(b), download: 'qr-code.png' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
      out.replaceChildren(cv, h('div', { class: 'btns' }, dl));
    } catch { if (my === run) out.replaceChildren(h('span', { class: 'bad' }, t('q_err'))); }
  };
  const fill = () => { const v = mode.value || 'text'; mode.replaceChildren(...['text', 'tel', 'wa', 'wifi'].map((k) => h('option', { value: k }, t('q_' + k)))); mode.value = v; valLab.textContent = t('q_l_' + v); };
  mode.addEventListener('input', () => { valLab.textContent = t('q_l_' + mode.value); calc(); }); [val, pass].forEach((x) => x.addEventListener('input', calc));
  const card = h('section', { class: 'card tool', id: 'tool-qr' }, T('h2', 'q_title'), T('p', 'q_intro', { class: 'muted' }), h('label', {}, T('span', 'q_type'), mode),
    h('div', { class: 'row' }, h('label', {}, valLab, val), passRow), out, T('small', 'q_note'));
  fill(); calc(); return { card, refresh: () => { fill(); calc(); }, id: 'qr', nav: 'nv_qr' };
}

// ---------- tool 7: public holidays ----------
const julToJdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083; };
const orthodoxEaster = (y) => { const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, s = d + e + 114; return julToJdn(y, Math.floor(s / 31), (s % 31) + 1); };   // Easter in the Julian calendar, as a day number
export function holidaysOf(Y) {
  const list = [], add = (k, j, approx) => { if (jdnToG(j).y === Y && !list.some((x) => x.k === k && x.j === j)) list.push({ k, j, approx }); };
  for (const H of HOL) {
    if (H.e) for (let ey = Y - 9; ey <= Y - 6; ey++) add(H.k, eToJdn(ey, H.e[0], H.e[1]));
    else if (H.rule === 'easter') add(H.k, orthodoxEaster(Y));
    else if (H.rule === 'gf') add(H.k, orthodoxEaster(Y) - 2);
  }
  try {   // Islamic holidays: calendar calculation, can differ by a day or two from the moon sighting
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }), start = Date.UTC(Y, 0, 1, 12);
    for (let i = 0; i < 366; i++) {
      const dt = new Date(start + i * 864e5); if (dt.getUTCFullYear() !== Y) break;
      const p = Object.fromEntries(f.formatToParts(dt).map((x) => [x.type, x.value])), m = +p.month, d = +p.day;
      for (const H of HOL) if (H.h && H.h[0] === m && H.h[1] === d) add(H.k, gToJdn(Y, dt.getUTCMonth() + 1, dt.getUTCDate()), true);
    }
  } catch {}
  return list.sort((a, b) => a.j - b.j);
}
function holidayTool() {
  const yr = h('input', { type: 'number', inputmode: 'numeric', min: 1900, max: 2100, value: new Date().getFullYear() }), out = h('div', { class: 'out hol' });
  const calc = () => {
    const Y = +yr.value; if (!Number.isInteger(Y) || Y < 1900 || Y > 2100) { out.className = 'out bad'; out.textContent = t('h_bad'); return; }
    const lg = root.lang in { om: 1, am: 1 } ? root.lang : 'en'; out.className = 'out hol';
    out.replaceChildren(h('ul', {}, holidaysOf(Y).map(({ k, j, approx }) => { const g = jdnToG(j), e = jdnToE(j), H = HOL.find((x) => x.k === k);
      return h('li', {}, h('b', {}, `${t('gm')[g.m - 1].slice(0, lg === 'am' ? 99 : 3)} ${g.d}`), ' ' + t('wd')[(j + 1) % 7] + (approx ? ' ≈' : ''), h('span', { class: 'muted' }, ` · ${t('em')[e.m - 1]} ${e.d}, ${e.y}`), h('br'), H.n[lg]); })));
  };
  yr.addEventListener('input', calc);
  const card = h('section', { class: 'card tool', id: 'tool-hol' }, T('h2', 'h_title'), T('p', 'h_intro', { class: 'muted' }), h('label', {}, T('span', 'h_year'), yr), out, T('small', 'h_note'));
  return { card, refresh: calc, id: 'hol', nav: 'nv_hol' };
}

// ---------- page ----------
const tools = [dateTool(), gpaTool(), vatTool(), taxTool(), wordsTool(), qrTool(), holidayTool()];
[['date', 'nv_date'], ['gpa', 'nv_gpa'], ['vat', 'nv_vat']].forEach(([id, nav], i) => { Object.assign(tools[i], { id, nav }); tools[i].card.id = 'tool-' + id; });
const navEl = h('nav', { class: 'tl-nav' }, tools.map((x) => { const a = h('a', { href: '#tool-' + x.id, class: 'chip' }); live.push([a, x.nav]); return a; }));
$('#tools').before(navEl);
$('#tools').replaceChildren(...tools.map((x) => x.card));
const applyLang = () => {
  live.forEach(([e, k]) => { e.textContent = t(k); });
  navEl.setAttribute('aria-label', t('nv_label')); $('#tTitle').textContent = t('title'); $('#tIntro').textContent = t('intro'); $('#back').textContent = t('back');
  $('#shareBtn').textContent = (L().share || 'Share'); document.title = t('title') + ' | ' + ($('#brand').textContent || 'Portfolio'); tools.forEach((x) => x.refresh());
};
const applyTheme = (th, save) => { root.dataset.theme = th; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = th === 'light' ? '#f5f7fc' : '#0d1321'; $('#themeBtn').setAttribute('aria-pressed', th === 'dark'); if (save) { try { localStorage.setItem('theme', th); } catch {} } };
applyTheme(root.dataset.theme === 'light' ? 'light' : 'dark', false);
$('#themeBtn').onclick = () => applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true);
$('#shareBtn').onclick = () => openShare({ url: location.href, title: document.title });
$('#year').textContent = new Date().getFullYear();
document.addEventListener('langchange', applyLang);
try { const c = localStorage.getItem('siteName'); if (c) { $('#brand').textContent = c; if ($('#fCopy')) $('#fCopy').textContent = c; } } catch {}   // show the name instantly (saved from the last visit)
applyLang(); countVisit();
// Show the owner's name in the header, same as the home page: site name from Settings, otherwise the full name from Profile.
(async () => {
  let name = '';
  try { const s = await fs.getDoc(fs.doc(db, 'settings', 'main')); if (s.exists()) name = s.data().site_name || ''; } catch {}
  if (!name) { try { const p = await fs.getDoc(fs.doc(db, 'profile', 'main')); if (p.exists()) name = p.data().full_name || ''; } catch {} }
  if (name) { $('#brand').textContent = name; if ($('#fCopy')) $('#fCopy').textContent = name; try { localStorage.setItem('siteName', name); } catch {} applyLang(); }
})();
loadTaxRates().then(() => tools[3].refresh());   // rates edited in Admin > Settings
