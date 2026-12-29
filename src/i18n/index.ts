import 'intl-pluralrules';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import common from './common';
import member from './member';
import officer from './officer';

// eslint-disable-next-line import/no-named-as-default-member
void i18n.use(initReactI18next).init({
  resources: { en: { common: common.en, member: member.en, officer: officer.en }, hi: { common: common.hi, member: member.hi, officer: officer.hi }, mr: { common: common.mr, member: member.mr, officer: officer.mr } },
  lng: 'en', fallbackLng: 'en', defaultNS: 'common', ns: ['common', 'member', 'officer'], interpolation: { escapeValue: false }, returnNull: false,
});
export default i18n;
