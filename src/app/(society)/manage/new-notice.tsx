import { router } from 'expo-router';
import { useRef, useState } from 'react';

import { Chips, guard, Missing, need, Note, useOffice } from '@/features/officer/parts';
import i18n from '@/i18n';
import { api } from '@/lib/api';
import type { Lang } from '@/lib/types';
import { useAction } from '@/state/use-load';
import { Button, Confirm, ErrorNote, Field, type IconName, Screen, Txt } from '@/ui';

export default guard((c) => c.notice, NewNotice);

const TEMPLATES = ['water', 'meeting', 'lift', 'dues', 'festival', 'power'] as const;
type Template = (typeof TEMPLATES)[number];
const ICONS: Record<Template, IconName> = { water: 'water-off', meeting: 'account-group', lift: 'elevator', dues: 'cash-clock', festival: 'party-popper', power: 'flash-off' };
const LANGS: { value: Lang; title: string }[] = [{ value: 'mr', title: 'मराठी' }, { value: 'hi', title: 'हिन्दी' }, { value: 'en', title: 'English' }];
const words = (l: Lang, k: Template) => { const t = i18n.getFixedT(l, 'officer'); return { title: t(`notice.${k}Head`), body: t(`notice.${k}Body`) }; };

function NewNotice() {
  const { t, id, lang } = useOffice();
  const act = useAction();
  const unsure = useRef(false);
  const [template, setTemplate] = useState<Template | 'blank' | null>(null);
  const [language, setLanguage] = useState<Lang>(lang);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [tried, setTried] = useState(false);
  const [ask, setAsk] = useState(false);
  const blanks = /_{3,}/.test(title + body);
  const missing = need(!title.trim() && t('notice.head'), !body.trim() && t('notice.body'));
  function fill(k: Template | 'blank', l: Lang) {
    const w = k === 'blank' ? { title: '', body: '' } : words(l, k);
    setTemplate(k); setLanguage(l); setTitle(w.title); setBody(w.body); setTried(false);
  }
  // Changing the language replaces the text only while it is still the ready-made text.
  const untouched = !!template && template !== 'blank' && title === words(language, template).title && body === words(language, template).body;
  async function send() {
    const ok = await act.run(async () => {
      // After a lost connection it may already have gone out.
      const sent = unsure.current && (await api.listNotices(id)).some((n) => n.title === title.trim() && n.body === body.trim() && Date.now() - Date.parse(n.created_at) < 3600000);
      unsure.current = true;
      if (!sent) await api.postNotice(id, title.trim(), body.trim());
    });
    if (ok) { setAsk(false); router.replace('/notices'); }
  }
  return (
    <Screen title={t('notice.title')} footer={template ? <>{tried && <Missing list={missing} />}{tried && blanks && <Txt bold tone="warn">{t('notice.blanks')}</Txt>}<Button testID="send-notice" icon="bullhorn" title={t('notice.send')} onPress={() => { setTried(true); if (!missing.length && !blanks) setAsk(true); }} /></> : undefined}>
      <Chips<Template | 'blank'> testID="template" label={t('notice.pick')} columns={3} value={template} onChange={(k) => fill(k, language)} options={[...TEMPLATES.map((k) => ({ value: k, title: t(`notice.t.${k}`), icon: ICONS[k] })), { value: 'blank', title: t('notice.blank'), icon: 'pencil' }]} />
      {template && (
        <>
          {untouched && <Chips testID="notice-lang" label={t('notice.language')} value={language} onChange={(l) => fill(template, l)} options={LANGS} />}
          <Field testID="title" label={t('notice.head')} value={title} onChangeText={setTitle} maxLength={120} />
          <Field testID="body" label={t('notice.body')} value={body} onChangeText={setBody} multiline maxLength={2000} style={{ minHeight: 200 }} />
          {blanks && <Note icon="pencil" tone="warn">{t('notice.blanks')}</Note>}
        </>
      )}
      <Confirm visible={ask} title={t('notice.confirmTitle')} body={t('everyoneTold')} yes={t('notice.confirmYes')} busy={act.busy} onYes={send} onNo={() => { setAsk(false); act.clear(); }}>
        <Txt bold>{title}</Txt><Txt>{body}</Txt>
        <ErrorNote error={act.error} />
        {act.error?.code === 'OFFLINE' && <Txt>{t('notice.retry')}</Txt>}
      </Confirm>
    </Screen>
  );
}
