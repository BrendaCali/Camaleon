// What real XLM is worth in dollars, only as a reference: the game's money is
// test money. Without a price, the page just doesn't show it.
const URL = 'https://api.coinbase.com/v2/prices/XLM-USD/spot';
const FRESH_MS = 60_000;
let last = null;

/** Dollars for one XLM, or `null` if the price can't be read. */
export async function xlmPrice() {
  if (last && Date.now() - last.at < FRESH_MS) return last.price;
  try {
    const res = await fetch(URL, { signal: AbortSignal.timeout(8000), referrerPolicy: 'no-referrer' });
    const price = Number((await res.json()).data.amount);
    if (!res.ok || !(price > 0)) throw new Error('no price');
    last = { price, at: Date.now() };
    return price;
  } catch (e) { console.warn(e); return null; }
}

/** An amount in stroops as dollars, like "1,07". */
export function dollars(stroops, price, lang) {
  const usd = (Number(stroops) / 1e7) * price;
  if (usd < 0.01) return `< ${(0.01).toLocaleString(lang)}`;
  return usd.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
