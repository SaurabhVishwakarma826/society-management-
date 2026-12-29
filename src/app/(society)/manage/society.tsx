import { useState } from 'react';
import { Text } from 'react-native';

import { guard, Missing, MoneyField, need, Note, useOffice } from '@/features/officer/parts';
import { shareText } from '@/features/officer/share';
import { StatementCard } from '@/features/officer/statement-card';
import { api } from '@/lib/api';
import { toPaise } from '@/lib/format';
import { useAction } from '@/state/use-load';
import { Button, Card, Check, colors, Confirm, ErrorNote, Field, font, Screen, Txt } from '@/ui';

export default guard((c) => c.admin || c.money, SocietyPage);

const UPI = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/;

function SocietyPage() {
  const { t, society, can, refresh } = useOffice();
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState(false);
  return (
    <Screen title={t('society.title')} onRefresh={refresh}>
      <Card tone="good" testID="society-id">
        <Txt bold>{society.name}</Txt>
        <Txt>{t('society.id')}</Txt>
        <Text selectable testID="join-id" style={{ fontSize: font.big, lineHeight: font.big * 1.5, fontWeight: '700', letterSpacing: 4, color: colors.text }}>{society.join_id}</Text>
        <Txt size="small">{t('society.idNote')}</Txt>
        <Button testID="share-id" icon="share-variant" title={t('society.shareId')} onPress={async () => setFailed(!(await shareText(t('society.shareText', { society: society.name, id: society.join_id }))))} />
        {failed && <Txt bold tone="bad">{t('society.shareFail')}</Txt>}
      </Card>
      {can.money && <StatementCard />}
      {can.admin && (edit ? <Settings onDone={() => setEdit(false)} /> : <Button testID="edit-society" kind="soft" icon="pencil" title={t('society.edit')} onPress={() => setEdit(true)} />)}
    </Screen>
  );
}

function Settings({ onDone }: { onDone: () => void }) {
  const { t, id, society, refresh } = useOffice();
  const act = useAction();
  const [name, setName] = useState(society.name);
  const [address, setAddress] = useState(society.address ?? '');
  const [city, setCity] = useState(society.city ?? '');
  const [upi, setUpi] = useState(society.upi_id ?? '');
  const [limit, setLimit] = useState(String(society.second_person_limit_paise / 100));
  const [names, setNames] = useState(society.show_unpaid_names);
  const [warn, setWarn] = useState(false);
  const [ask, setAsk] = useState(false);
  const [tried, setTried] = useState(false);
  const limitPaise = toPaise(limit, true);
  const upiText = upi.trim();
  const upiBad = !!upiText && !UPI.test(upiText);
  const upiChanged = upiText !== (society.upi_id ?? '');
  const missing = need(!name.trim() && t('society.name'), upiBad && t('society.upi'), limitPaise === null && t('society.limit'));
  async function save() {
    if (limitPaise === null) return;
    const ok = await act.run(() => api.updateSociety({ p_society: id, p_name: name.trim(), p_address: address.trim() || null, p_city: city.trim() || null, p_upi_id: upiText || null, p_show_unpaid_names: names, p_second_person_limit_paise: limitPaise }));
    if (ok) { setAsk(false); await refresh(); onDone(); }
  }
  return (
    <>
      <Field testID="society-name" label={t('society.name')} value={name} onChangeText={setName} maxLength={100} />
      <Field testID="address" label={`${t('society.address')} (${t('common:optional')})`} value={address} onChangeText={setAddress} multiline maxLength={300} />
      <Field testID="city" label={`${t('society.city')} (${t('common:optional')})`} value={city} onChangeText={setCity} maxLength={80} />
      <Note icon="alert" tone="warn">{t('society.upiNote')}</Note>
      <Field testID="upi" label={`${t('society.upi')} (${t('common:optional')})`} value={upi} onChangeText={setUpi} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" maxLength={100} />
      {upiBad && <Txt bold tone="bad">{t('society.upiBad')}</Txt>}
      <MoneyField testID="limit" label={t('society.limit')} hint={t('society.limitHint')} value={limit} onChange={setLimit} zero />
      <Check testID="show-names" title={t('society.names')} hint={t(names ? 'society.namesOnHint' : 'society.namesHint')} value={names} onChange={(on) => (on ? setWarn(true) : setNames(false))} />
      {tried && <Missing list={missing} />}
      <Button testID="save-society" icon="check" title={t('common:save')} onPress={() => { setTried(true); if (!missing.length) setAsk(true); }} />
      <Button testID="cancel-society" kind="soft" title={t('common:goBack')} onPress={onDone} />
      <Confirm visible={warn} danger title={t('society.namesTitle')} body={t('society.namesBody')} yes={t('society.namesYes')} onYes={() => { setNames(true); setWarn(false); }} onNo={() => setWarn(false)} />
      <Confirm visible={ask} title={t('society.saveTitle')} body={t('society.saveBody')} yes={t('common:save')} busy={act.busy} onYes={save} onNo={() => { setAsk(false); act.clear(); }}>
        {upiChanged && <Note icon="alert" tone="warn">{upiText ? t('society.upiChange', { upi: upiText }) : t('society.upiGone')}</Note>}
        {names && !society.show_unpaid_names && <Note icon="eye" tone="warn">{t('society.namesOnHint')}</Note>}
        <ErrorNote error={act.error} />
      </Confirm>
    </>
  );
}
