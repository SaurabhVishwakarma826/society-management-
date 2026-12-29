import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BlockButton } from '@/features/member/block-button';
import { CallButton, ShortList } from '@/features/member/parts';
import { api } from '@/lib/api';
import type { Member } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useLoad } from '@/state/use-load';
import { Card, Field, Icon, Loaded, Pill, Row, Screen, Txt } from '@/ui';

export default function Members() {
  const { t } = useTranslation('member');
  const { societyId } = useSociety();
  const load = useLoad(societyId && `members:${societyId}`, () => api.listMembers(societyId!));
  const [search, setSearch] = useState('');
  const word = search.trim().toLowerCase();
  const row = (m: Member) => <Person key={m.id} person={m} onBlocked={load.reload} />;
  return (
    <Screen title={t('members.title')} onRefresh={load.reload}>
      <Loaded load={load} empty={t('members.empty')}>
        {(all) => {
          const found = word ? all.filter((m) => m.full_name.toLowerCase().includes(word) || m.flat_label.toLowerCase().includes(word)) : all;
          const committee = word ? [] : all.filter((m) => m.role !== 'member');
          return (
            <>
              {all.length > 8 && <Field testID="member-search" label={t('members.search')} value={search} onChangeText={setSearch} autoCorrect={false} />}
              <Txt size="small" muted>{t('members.phoneNote')}</Txt>
              {!!committee.length && <><Txt size="title" bold>{t('members.committee')}</Txt>{committee.map(row)}<Txt size="title" bold>{t('members.all')}</Txt></>}
              {found.length ? <ShortList key={word} items={committee.length ? found.filter((m) => m.role === 'member') : found}>{row}</ShortList>
                : <Card testID="no-member"><Txt muted center>{t('members.none')}</Txt></Card>}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

function Person({ person: m, onBlocked }: { person: Member; onBlocked: () => unknown }) {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const post = m.post_name || (m.role !== 'member' ? c(`role.${m.role}`) : '');
  return (
    <Card testID={`member-${m.id}`}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <Icon name="account-circle" size={40} />
        <View style={{ flex: 1 }}><Txt bold>{m.full_name}</Txt><Txt muted>{[t('flat', { flat: m.flat_label }), post].filter(Boolean).join(' · ')}</Txt></View>
        {m.is_me && <Pill title={t('members.you')} />}
      </Row>
      {m.phone && !m.is_me && <CallButton testID={`call-${m.id}`} phone={m.phone} />}
      <BlockButton person={m} onBlocked={onBlocked} />
    </Card>
  );
}
