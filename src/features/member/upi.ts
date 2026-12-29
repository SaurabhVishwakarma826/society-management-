/** Opens any UPI app with the society's ID and amount filled in. The app never learns whether it was paid. */
export function upiLink(a: { upiId: string; name: string; paise: number; note: string }): string {
  // Array.from keeps emoji whole; half of one would make encodeURIComponent throw.
  const text = (s: string, max: number) => encodeURIComponent(Array.from(s).slice(0, max).join(''));
  const id = encodeURIComponent(a.upiId.trim()).replace(/%40/g, '@');
  return `upi://pay?pa=${id}&pn=${text(a.name, 50)}&am=${(a.paise / 100).toFixed(2)}&cu=INR&tn=${text(a.note, 50)}`;
}
