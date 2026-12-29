import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { CallButton } from '@/features/member/parts';
import { api } from '@/lib/api';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Card, Icon, Listen, Loaded, Row, Screen, TAP, Txt } from '@/ui';

const QUESTIONS = [1, 2, 3, 4, 5, 6] as const;

export default function Help() {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { societyId } = useSociety();
  const load = useLoad(societyId && `members:${societyId}`, () => api.listMembers(societyId!));
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Screen title={t('help.title')} onRefresh={load.reload}>
      <Txt size="title" bold>{t('help.callTitle')}</Txt>
      <Loaded load={load}>
        {(all) => {
          const people = all.filter((m) => m.role !== 'member' && m.phone && !m.is_me);
          return people.length ? <>{people.map((m) => (
            <Card key={m.id} testID={`officer-${m.id}`}>
              <Row style={{ flexWrap: 'nowrap' }}><Icon name="account-circle" size={40} /><View style={{ flex: 1 }}><Txt bold>{m.full_name}</Txt><Txt muted>{m.post_name || c(`role.${m.role}`)}</Txt></View></Row>
              <CallButton testID={`call-${m.id}`} phone={m.phone!} />
            </Card>
          ))}</> : <Card testID="no-phone"><Txt>{t('help.noPhone')}</Txt></Card>;
        }}
      </Loaded>
      <Txt size="title" bold>{t('help.howTitle')}</Txt>
      {QUESTIONS.map((n) => (
        <Card key={n}>
          <Pressable testID={`question-${n}`} accessibilityRole="button" accessibilityState={{ expanded: open === n }} onPress={() => setOpen(open === n ? null : n)} style={{ minHeight: TAP, justifyContent: 'center' }}>
            <Row style={{ flexWrap: 'nowrap' }}><Icon name="help-circle" /><Txt bold style={{ flex: 1 }}>{t(`help.q${n}`)}</Txt><Icon name={open === n ? 'chevron-up' : 'chevron-down'} /></Row>
          </Pressable>
          {open === n && <><Txt>{t(`help.a${n}`)}</Txt><Listen text={`${t(`help.q${n}`)} ${t(`help.a${n}`)}`} /></>}
        </Card>
      ))}
    </Screen>
  );
}
