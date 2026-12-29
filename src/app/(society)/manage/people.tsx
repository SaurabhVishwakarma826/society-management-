import { router } from 'expo-router';
import { useState } from 'react';

import { compareFlats } from '@/features/officer/helpers';
import { Chips, guard, Heading, useOffice } from '@/features/officer/parts';
import { api } from '@/lib/api';
import type { Member } from '@/lib/types';
import { useLoad } from '@/state/use-load';
import { Button, Card, Field, Icon, Loaded, Pill, Row, Screen, Txt } from '@/ui';

export default guard((c) => c.admin, People);

const open = (m: Member) => router.push(`/manage/person?id=${m.id}`);
const isAdmin = (m: Member) => m.role === 'chairman' || m.role === 'co_chairman';

function People() {
  const { t, id } = useOffice();
  const load = useLoad(`people:${id}`, () => api.listMembers(id));
  const [find, setFind] = useState('');
  const [show, setShow] = useState<'all' | 'joined' | 'notJoined' | 'noApp'>('all');
  return (
    <Screen title={t('people.title')} onRefresh={load.reload} footer={<Button testID="add-member" icon="account-plus" title={t('people.add')} onPress={() => router.push('/manage/person')} />}>
      <Loaded load={load} empty={t('people.empty')}>
        {(all) => {
          const kind = (m: Member) => (m.joined ? 'joined' : m.no_app ? 'noApp' : 'notJoined');
          const count = (k: string) => String(all.filter((m) => kind(m) === k).length);
          const q = find.trim().toLowerCase();
          const list = all.filter((m) => (show === 'all' || kind(m) === show) && (!q || `${m.flat_label} ${m.full_name}`.toLowerCase().includes(q))).sort((a, b) => compareFlats(a.flat_label, b.flat_label));
          const powers = all.filter((m) => m.joined && !m.powers_approved && m.role !== 'member' && !m.is_me);
          return (
            <>
              {powers.length > 0 && (
                <Card tone="warn" testID="powers">
                  <Txt bold>{t('people.powersTitle')}</Txt><Txt>{t('people.powersBody')}</Txt>
                  {powers.map((m) => <Button key={m.id} testID={`powers-${m.full_name}`} kind="soft" icon="shield-check" title={`${m.full_name} · ${m.post_name || t(`common:role.${m.role}`)}`} onPress={() => open(m)} />)}
                </Card>
              )}
              <SecondAdmin all={all} />
              <Chips testID="show" value={show} onChange={setShow} options={[
                { value: 'all', title: t('people.all'), hint: String(all.length) }, { value: 'joined', title: t('people.joined'), hint: count('joined') },
                { value: 'notJoined', title: t('people.notJoined'), hint: count('notJoined') }, { value: 'noApp', title: t('people.noApp'), hint: count('noApp') },
              ]} />
              <Field testID="find" label={t('people.search')} value={find} onChangeText={setFind} />
              {list.map((m) => (
                <Card key={m.id} testID={`member-${m.full_name}`} label={`${m.flat_label}, ${m.full_name}`} onPress={() => open(m)}>
                  <Row style={{ flexWrap: 'nowrap' }}>
                    <Txt bold style={{ flex: 1 }}>{m.flat_label} · {m.full_name}{m.is_me ? ` (${t('you')})` : ''}</Txt><Icon name="chevron-right" />
                  </Row>
                  <Row>
                    {m.role !== 'member' && <Pill icon="account-tie" title={m.post_name || t(`common:role.${m.role}`)} />}
                    {m.joined ? <Pill tone="good" icon="check-circle" title={t('people.joined')} /> : m.no_app ? <Pill icon="cellphone-off" title={t('people.noApp')} /> : <Pill tone="warn" icon="clock-outline" title={t('people.notJoined')} />}
                  </Row>
                </Card>
              ))}
              {list.length === 0 && <Txt muted center>{t('people.none')}</Txt>}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

/** One lost phone must not lock the whole society out. */
function SecondAdmin({ all }: { all: Member[] }) {
  const { t } = useOffice();
  const admins = all.filter(isAdmin);
  if (admins.filter((m) => m.joined && m.powers_approved).length > 1) return null;
  const waiting = admins.find((m) => !m.joined && !m.no_app);
  if (!waiting && admins.some((m) => m.joined && !m.powers_approved)) return null; // asked for above
  return (
    <Card tone="warn" testID="second-admin">
      <Heading>{t('people.secondTitle')}</Heading>
      <Txt>{waiting ? t('people.secondWait', { name: waiting.full_name, role: t(`common:role.${waiting.role}`) }) : t('people.secondBody')}</Txt>
      <Button testID="second-admin-go" kind="soft" icon={waiting ? 'whatsapp' : 'account-plus'} title={t(waiting ? 'people.secondSend' : 'people.secondAdd')}
        onPress={() => (waiting ? open(waiting) : router.push('/manage/person?role=co_chairman'))} />
    </Card>
  );
}
