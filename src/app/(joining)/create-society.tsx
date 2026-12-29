import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { cleanPhone } from '@/features/member/code';
import { Joined, useEnter } from '@/features/member/joined';
import { CopyText } from '@/features/member/parts';
import { api } from '@/lib/api';
import { useSession } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, Card, ErrorNote, Field, Screen, Txt } from '@/ui';

export default function CreateSociety() {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { session, me } = useSession();
  const enter = useEnter();
  const { busy, error, run, clear } = useAction();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [myName, setMyName] = useState(String(session?.user.user_metadata?.full_name ?? ''));
  const [flat, setFlat] = useState('');
  const [phone, setPhone] = useState('');
  const [badPhone, setBadPhone] = useState(false);
  const [made, setMade] = useState<{ memberId: string; joinId: string } | null>(null);

  function create() {
    const p_phone = cleanPhone(phone);
    if (p_phone === null) { setBadPhone(true); return; }
    void run(async () => {
      const r = await api.createSociety({ p_name: name.trim(), p_address: address.trim() || null, p_city: city.trim() || null, p_my_name: myName.trim(), p_flat: flat.trim(), p_phone: p_phone || null });
      await enter(r.member_id);
      setMade({ memberId: r.member_id, joinId: r.join_id });
    });
  }
  if (made) return (
    <Joined memberId={made.memberId} title={t('create.done')} openTitle={t('create.openSociety')}>
      <Card testID="join-id"><Txt bold>{t('create.id')}</Txt><CopyText>{made.joinId}</CopyText><Txt size="small" muted>{t('create.idNote')}</Txt></Card>
      <Txt>{t('create.next')}</Txt>
      {me?.member_id === made.memberId && <Button testID="add-members" kind="soft" icon="account-plus" title={t('create.addMembers')} onPress={() => router.replace('/manage/people')} />}
    </Joined>
  );
  const edit = (set: (v: string) => void) => (v: string) => { set(v); clear(); setBadPhone(false); };
  const spare = (label: string) => `${label} (${c('optional')})`;
  return (
    <Screen title={t('create.title')}>
      <Card><Txt>{t('create.record')}</Txt></Card>
      <Txt size="title" bold>{t('create.society')}</Txt>
      <Field testID="society-name" label={t('create.name')} value={name} onChangeText={edit(setName)} maxLength={100} />
      <Field testID="society-address" label={spare(t('create.address'))} value={address} onChangeText={edit(setAddress)} maxLength={200} />
      <Field testID="society-city" label={spare(t('create.city'))} value={city} onChangeText={edit(setCity)} maxLength={60} />
      <Txt size="title" bold>{t('create.you')}</Txt>
      <Field testID="my-name" label={t('ask.name')} value={myName} onChangeText={edit(setMyName)} autoComplete="name" maxLength={80} />
      <Field testID="my-flat" label={t('ask.flat')} value={flat} onChangeText={edit(setFlat)} autoCorrect={false} maxLength={20} />
      <Field testID="my-phone" label={spare(t('ask.phone'))} value={phone} onChangeText={edit(setPhone)} keyboardType="phone-pad" autoComplete="tel" maxLength={16} />
      {badPhone && <Card tone="warn" testID="phone-bad"><Txt>{t('ask.badPhone')}</Txt></Card>}
      <ErrorNote error={error} />
      <Button testID="create-go" icon="home-plus" title={t('create.go')} busy={busy} disabled={!name.trim() || !myName.trim() || !flat.trim()} onPress={create} />
    </Screen>
  );
}
