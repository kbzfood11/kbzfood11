const PACK_TIERS = ['₹5 Pack', '₹10 Pack', 'Family Pack', 'Sweets'];

function resolvePackTier(item = {}) {
  if (item.packTier && PACK_TIERS.includes(item.packTier)) {
    return item.packTier;
  }
  const cat = String(item.category || '').toLowerCase();
  const name = String(item.name || '').toLowerCase();
  if (cat.includes('sweet') || name.includes('soan') || name.includes('kaju') || name.includes('mithai')) {
    return 'Sweets';
  }
  const mrp = Number(item.mrpPerPacket || 0);
  if (mrp === 5) return '₹5 Pack';
  if (mrp === 10) return '₹10 Pack';
  return 'Family Pack';
}

module.exports = { PACK_TIERS, resolvePackTier };
