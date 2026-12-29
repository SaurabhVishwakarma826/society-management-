import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/lib/api';
import { useSession } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, Card, Check, Confirm, ErrorNote, Txt } from '@/ui';

/** Three steps on purpose: open, tick, then answer one last question. */
export function DeleteAccount() {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { signOut } = useSession();
  const { busy, error, run, clear } = useAction();
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const [asking, setAsking] = useState(false);
  if (!open) return <Button testID="delete-open" kind="danger" icon="delete" title={t('settings.delete')} onPress={() => setOpen(true)} />;
  return (
    <Card testID="delete-card">
      <Txt bold tone="bad">{t('settings.delete')}</Txt>
      <Txt>{t('settings.deleteWhat')}</Txt>
      <Txt>{t('settings.deleteKeep')}</Txt>
      <Check testID="delete-sure" title={t('settings.deleteCheck')} value={sure} onChange={setSure} />
      <ErrorNote error={error} />
      <Button testID="delete-go" kind="danger" icon="delete" title={t('settings.deleteGo')} disabled={!sure} onPress={() => { clear(); setAsking(true); }} />
      <Button testID="delete-back" kind="soft" title={c('goBack')} onPress={() => { setOpen(false); setSure(false); clear(); }} />
      <Confirm visible={asking} danger busy={busy} title={t('settings.deleteTitle')} body={t('settings.deleteBody')} yes={t('settings.deleteYes')} onNo={() => setAsking(false)}
        onYes={async () => { const ok = await run(api.deleteMyAccount); setAsking(false); if (ok) await signOut(); }} />
    </Card>
  );
}
