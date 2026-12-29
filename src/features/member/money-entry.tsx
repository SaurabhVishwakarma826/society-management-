import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/lib/api';
import { day, rupees } from '@/lib/format';
import type { MoneyRow } from '@/lib/types';
import { useSociety } from '@/state/session';
import { useAction } from '@/state/use-load';
import { Button, Card, colors, ErrorNote, Field, Icon, Pill, Row, Txt } from '@/ui';
import { PhotoButton } from './parts';

export function MoneyEntry({ row: r, onChanged }: { row: MoneyRow; onChanged: () => Promise<unknown> }) {
  const { t } = useTranslation('member');
  const { t: c } = useTranslation();
  const { t: o } = useTranslation('officer');
  const { lang } = useSociety();
  const { busy, error, run, clear } = useAction();
  const [fixing, setFixing] = useState(false);
  const [reason, setReason] = useState('');
  const isIn = r.kind === 'income';
  const isFix = r.reverses_no !== null;
  const [icon, color] = isFix ? ['undo-variant', colors.warn] as const : isIn ? ['arrow-down-circle', colors.good] as const : ['arrow-up-circle', colors.bad] as const;
  const kind = isFix ? t('money.correction') : t(isIn ? 'money.cameIn' : 'money.spent');
  // The title is a category key unless the money came from a collection.
  const title = r.category ? o(`category.${r.category}`, { defaultValue: r.category }) : r.title;
  const small = [
    r.entry_no !== null && t('money.number', { no: r.entry_no }), r.happened_on && day(r.happened_on, lang), r.method && c(`method.${r.method}`), r.flat_label && t('flat', { flat: r.flat_label }),
  ].filter(Boolean).join(' · ');
  return (
    <Card testID={`money-${r.id}`}>
      <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name={icon} color={color} />
        <Txt bold style={{ flex: 1 }}>{title}</Txt>
        <Txt bold>{rupees(r.amount_paise)}</Txt>
      </Row>
      <Row><Txt size="small" bold>{kind}</Txt>{r.is_group && r.homes_count !== null && <Pill icon="home-group" title={t('money.homes', { count: r.homes_count })} />}</Row>
      {r.note && <Txt>{r.note}</Txt>}
      {!!small && <Txt size="small" muted>{small}</Txt>}
      {r.recorded_by && <Txt size="small" muted>{t('money.by', { name: r.recorded_by })}</Txt>}
      {r.approved_by && <Txt size="small" muted>{t('money.approvedBy', { name: r.approved_by })}</Txt>}
      {r.is_group && <Txt size="small" muted>{t('money.groupNote')}</Txt>}
      {isFix && <Card tone="warn" testID={`fixes-${r.id}`}><Txt size="small">{t('money.fixes', { no: r.reverses_no })}</Txt></Card>}
      {r.reversed && <Card tone="warn" testID={`reversed-${r.id}`}><Txt size="small">{t('money.reversed')}</Txt></Card>}
      {r.photo_path && <PhotoButton testID={`photo-${r.id}`} path={r.photo_path} />}
      {r.can_reverse && !r.reversed && !isFix && !fixing && <Button testID={`fix-${r.id}`} kind="soft" icon="undo-variant" title={t('money.correct')} onPress={() => { clear(); setFixing(true); }} />}
      {fixing && (
        <>
          <Txt>{t('money.correctBody')}</Txt>
          <Field testID="fix-reason" label={t('money.reason')} value={reason} onChangeText={setReason} multiline maxLength={200} />
          <ErrorNote error={error} />
          <Button testID="fix-send" kind="danger" icon="undo-variant" title={t('money.correctYes')} busy={busy} disabled={reason.trim().length < 3}
            onPress={() => run(async () => { await api.reverseEntry(r.id, reason.trim()); setFixing(false); await onChanged(); })} />
          <Button testID="fix-back" kind="soft" title={c('goBack')} disabled={busy} onPress={() => setFixing(false)} />
        </>
      )}
    </Card>
  );
}
