// Every key must exist in all three languages; tests/i18n.test.mjs checks this.
const en = {
  appName: 'My Society', back: 'Back', goBack: 'Go back', tryAgain: 'Try again', loading: 'Please wait', save: 'Save', next: 'Next', yes: 'Yes', no: 'No', done: 'Done',
  listen: 'Listen', stop: 'Stop', language: 'Language', chooseLanguage: 'Choose your language', optional: 'not required',
  login: { title: 'Welcome', body: 'See your dues, events and society money in one place.', google: 'Continue with Google', why: 'We use Google only to know it is you.', failed: 'Sign-in did not finish. Please try again.', testTitle: 'Test sign-in (developers only)', email: 'Test email', password: 'Test password', testGo: 'Test sign-in' },
  role: { chairman: 'Chairman', co_chairman: 'Co-chairman', secretary: 'Secretary', low_secretary: 'Joint secretary', treasurer: 'Treasurer', member: 'Member' },
  method: { cash: 'Cash', upi: 'UPI', bank: 'Bank transfer', cheque: 'Cheque' },
  money: { collected: 'Collected', spent: 'Spent', left: 'Left' },
  state: { due: 'To pay', waiting: 'Waiting for check', paid: 'Received', not_included: 'Not included' },
  error: {
    NOT_ALLOWED: 'You do not have permission for this.', BAD_CODE: 'This code is wrong or old. Ask your chairman for a new code.', TOO_MANY_TRIES: 'Too many tries. Please wait one hour.',
    ALREADY_JOINED: 'This person has already joined.', LAST_ADMIN: 'First make another person chairman or co-chairman.', OWN_PAYMENT: 'Another officer must check the payment of your own home.',
    OWN_EXPENSE: 'Another person must approve spending that you entered.', NOT_FOUND: 'We could not find this.', BAD_INPUT: 'Please check what you filled in.', ALREADY_DONE: 'This is already done.',
    DUPLICATE_FLAT: 'This flat is already on the list.', TOO_FEW_MEMBERS: 'At least 3 people must join your society before you can open an event to others.',
    HAS_PAYMENT: 'This home has paid, or says it has paid. First check or correct that payment.', OFFLINE: 'No internet. Check your connection and try again.', UNKNOWN: 'Something went wrong. Please try again.',
  },
};
const hi: typeof en = {
  appName: 'मेरी सोसाइटी', back: 'पीछे', goBack: 'वापस जाएँ', tryAgain: 'फिर कोशिश करें', loading: 'कृपया रुकें', save: 'सेव करें', next: 'आगे', yes: 'हाँ', no: 'नहीं', done: 'हो गया',
  listen: 'सुनें', stop: 'रोकें', language: 'भाषा', chooseLanguage: 'अपनी भाषा चुनें', optional: 'ज़रूरी नहीं',
  login: { title: 'नमस्ते', body: 'अपना बकाया, कार्यक्रम और सोसाइटी का पैसा एक ही जगह देखें।', google: 'Google से आगे बढ़ें', why: 'Google सिर्फ़ यह पहचानने के लिए है कि यह आप ही हैं।', failed: 'साइन-इन पूरा नहीं हुआ। फिर कोशिश करें।', testTitle: 'टेस्ट साइन-इन (सिर्फ़ डेवलपर)', email: 'टेस्ट ईमेल', password: 'टेस्ट पासवर्ड', testGo: 'टेस्ट साइन-इन' },
  role: { chairman: 'अध्यक्ष', co_chairman: 'सह-अध्यक्ष', secretary: 'सचिव', low_secretary: 'सह-सचिव', treasurer: 'कोषाध्यक्ष', member: 'सदस्य' },
  method: { cash: 'नकद', upi: 'UPI', bank: 'बैंक ट्रांसफर', cheque: 'चेक' },
  money: { collected: 'जमा हुआ', spent: 'खर्च हुआ', left: 'बाकी बचा' },
  state: { due: 'देना है', waiting: 'जाँच बाकी है', paid: 'मिल गया', not_included: 'शामिल नहीं' },
  error: {
    NOT_ALLOWED: 'आपको इसकी अनुमति नहीं है।', BAD_CODE: 'यह कोड गलत या पुराना है। अध्यक्ष से नया कोड माँगें।', TOO_MANY_TRIES: 'बहुत बार कोशिश हुई। एक घंटा रुकें।',
    ALREADY_JOINED: 'यह व्यक्ति पहले ही जुड़ चुका है।', LAST_ADMIN: 'पहले किसी और को अध्यक्ष या सह-अध्यक्ष बनाएँ।', OWN_PAYMENT: 'आपके अपने घर का भुगतान कमेटी का कोई दूसरा व्यक्ति जाँचेगा।',
    OWN_EXPENSE: 'आपके डाले हुए खर्च को कोई दूसरा व्यक्ति मंज़ूर करेगा।', NOT_FOUND: 'यह नहीं मिला।', BAD_INPUT: 'भरी हुई जानकारी एक बार जाँच लें।', ALREADY_DONE: 'यह पहले ही हो चुका है।',
    DUPLICATE_FLAT: 'यह फ्लैट पहले से सूची में है।', TOO_FEW_MEMBERS: 'दूसरों के लिए कार्यक्रम खोलने से पहले आपकी सोसाइटी में कम से कम 3 लोग जुड़े होने चाहिए।',
    HAS_PAYMENT: 'इस घर ने पैसे दिए हैं या देने की बात कही है। पहले उस भुगतान को जाँचें या ठीक करें।', OFFLINE: 'इंटरनेट नहीं है। कनेक्शन देखकर फिर कोशिश करें।', UNKNOWN: 'कुछ गड़बड़ हुई। फिर कोशिश करें।',
  },
};
const mr: typeof en = {
  appName: 'माझी सोसायटी', back: 'मागे', goBack: 'परत जा', tryAgain: 'पुन्हा प्रयत्न करा', loading: 'कृपया थांबा', save: 'सेव्ह करा', next: 'पुढे', yes: 'हो', no: 'नाही', done: 'झाले',
  listen: 'ऐका', stop: 'थांबवा', language: 'भाषा', chooseLanguage: 'तुमची भाषा निवडा', optional: 'आवश्यक नाही',
  login: { title: 'नमस्कार', body: 'तुमची बाकी रक्कम, कार्यक्रम आणि सोसायटीचे पैसे एकाच ठिकाणी पाहा.', google: 'Google ने पुढे जा', why: 'हे तुम्हीच आहात हे ओळखण्यासाठीच Google वापरतो.', failed: 'साइन-इन पूर्ण झाले नाही. पुन्हा प्रयत्न करा.', testTitle: 'टेस्ट साइन-इन (फक्त डेव्हलपर)', email: 'टेस्ट ईमेल', password: 'टेस्ट पासवर्ड', testGo: 'टेस्ट साइन-इन' },
  role: { chairman: 'अध्यक्ष', co_chairman: 'सहअध्यक्ष', secretary: 'सचिव', low_secretary: 'सहसचिव', treasurer: 'खजिनदार', member: 'सभासद' },
  method: { cash: 'रोख', upi: 'UPI', bank: 'बँक ट्रान्सफर', cheque: 'चेक' },
  money: { collected: 'जमा झाले', spent: 'खर्च झाले', left: 'शिल्लक' },
  state: { due: 'द्यायचे आहेत', waiting: 'तपासणी बाकी', paid: 'मिळाले', not_included: 'समाविष्ट नाही' },
  error: {
    NOT_ALLOWED: 'तुम्हाला याची परवानगी नाही.', BAD_CODE: 'हा कोड चुकीचा किंवा जुना आहे. अध्यक्षांकडून नवीन कोड घ्या.', TOO_MANY_TRIES: 'खूप वेळा प्रयत्न झाला. एक तास थांबा.',
    ALREADY_JOINED: 'ही व्यक्ती आधीच जोडली गेली आहे.', LAST_ADMIN: 'आधी दुसऱ्या कोणाला अध्यक्ष किंवा सहअध्यक्ष करा.', OWN_PAYMENT: 'तुमच्या स्वतःच्या घराचे पैसे कमिटीतील दुसरी व्यक्ती तपासेल.',
    OWN_EXPENSE: 'तुम्ही नोंदवलेला खर्च दुसऱ्या व्यक्तीने मंजूर करायला हवा.', NOT_FOUND: 'हे सापडले नाही.', BAD_INPUT: 'भरलेली माहिती एकदा तपासा.', ALREADY_DONE: 'हे आधीच झाले आहे.',
    DUPLICATE_FLAT: 'हा फ्लॅट आधीच यादीत आहे.', TOO_FEW_MEMBERS: 'इतरांसाठी कार्यक्रम खुला करण्याआधी तुमच्या सोसायटीत किमान 3 जण जोडलेले हवेत.',
    HAS_PAYMENT: 'या घराने पैसे दिले आहेत किंवा दिल्याचे कळवले आहे. आधी ती नोंद तपासा किंवा दुरुस्त करा.', OFFLINE: 'इंटरनेट नाही. कनेक्शन तपासून पुन्हा प्रयत्न करा.', UNKNOWN: 'काहीतरी चूक झाली. पुन्हा प्रयत्न करा.',
  },
};
export default { en, hi, mr };
