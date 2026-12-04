export const KBZ_LOGO = require('../../assets/images/kbz-logo.png');

export const PRODUCT_IMAGES: Record<string, any> = {
  'aloo-bhujia': require('../../assets/images/products/aloo-bhujia.jpg'),
  'ratlami-sev': require('../../assets/images/products/ratlami-sev.jpg'),
  'khatta-meetha': require('../../assets/images/products/khatta-meetha.jpg'),
  'moong-dal': require('../../assets/images/products/moong-dal.jpg'),
  'masala-boondi': require('../../assets/images/products/masala-boondi.jpg'),
  'shahi-mixture': require('../../assets/images/products/shahi-mixture.jpg'),
};

export function getProductImage(key: string) {
  return PRODUCT_IMAGES[key] || PRODUCT_IMAGES['aloo-bhujia'];
}
