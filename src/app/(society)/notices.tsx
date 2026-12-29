import { useTranslation } from 'react-i18next';

import { ShortList } from '@/features/member/parts';
import { api } from '@/lib/api';
import { day } from '@/lib/format';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Card, Listen, Loaded, Screen, Txt } from '@/ui';

export default function Notices() {
  const { t } = useTranslation('member');
  const { societyId, lang } = useSociety();
  const load = useLoad(societyId && `notices:${societyId}`, () => api.listNotices(societyId!));
  return (
    <Screen title={t('notices.title')} onRefresh={load.reload}>
      <Loaded load={load} empty={t('notices.empty')}>
        {(list) => (
          <ShortList step={10} items={list}>
            {(n) => (
              <Card key={n.id} testID={`notice-${n.id}`}>
                <Txt size="title" bold>{n.title}</Txt>
                <Txt size="small" muted>{t('notices.by', { name: n.author, date: day(n.created_at, lang) })}</Txt>
                <Txt>{n.body}</Txt>
                <Listen text={`${n.title}. ${n.body}`} />
              </Card>
            )}
          </ShortList>
        )}
      </Loaded>
    </Screen>
  );
}
