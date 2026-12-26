// Bağış miktarına göre overlay'e gidecek olayı hesaplar. Kademe yoksa null döner.
function buildDonationEvent(tiers, { name, coins, gift }, free = false) {
  const sorted = [...tiers].sort((a, b) => a.minCoins - b.minCoins);
  let tier = null;
  for (const x of sorted) if (coins >= x.minCoins) tier = x;
  if (!tier) return null; // en düşük kademenin altında

  let showName = !!tier.showName, durationMs = tier.durationMs, repeat = tier.repeat;
  if (!showName && free) { // ücretsiz modda her hediye isim yazdırır
    const first = sorted.find(x => x.showName);
    if (first) { showName = true; durationMs = first.durationMs; repeat = first.repeat; }
  }
  return { type: showName ? 'name' : 'confetti', name, coins, gift,
           durationMs: durationMs || 8000, repeat: repeat || 1, confetti: tier.confetti || 100 };
}

module.exports = { buildDonationEvent };
