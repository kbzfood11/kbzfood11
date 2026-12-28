/**
 * Find the best matching distributor assigned to a city (picks fewest assigned retailers if multiple).
 */
function findDistributorForCity(cityName, users) {
  if (!cityName) return null;
  const target = String(cityName).trim().toLowerCase();
  const distributors = users.filter((u) => {
    if (u.role !== 'distributor') return false;
    const distCity = (u.assignedCity || u.city || u.addresses?.[0]?.city || '').trim().toLowerCase();
    return distCity === target;
  });
  if (distributors.length === 0) return null;
  if (distributors.length === 1) return distributors[0];

  const retailers = users.filter((u) => u.role === 'retailer');
  distributors.sort((a, b) => {
    const countA = retailers.filter((r) => r.assignedDistributorId === a.id).length;
    const countB = retailers.filter((r) => r.assignedDistributorId === b.id).length;
    return countA - countB;
  });
  return distributors[0];
}

function getDistributorCity(dist) {
  return (dist.assignedCity || dist.city || dist.addresses?.[0]?.city || '').trim();
}

function getRetailerCity(ret) {
  return (ret.city || ret.addresses?.[0]?.city || '').trim();
}

module.exports = { findDistributorForCity, getDistributorCity, getRetailerCity };
