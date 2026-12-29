import { MoneyForm } from '@/features/officer/money-form';
import { guard } from '@/features/officer/parts';

export default guard((c) => c.money || c.event, () => <MoneyForm kind="expense" />);
