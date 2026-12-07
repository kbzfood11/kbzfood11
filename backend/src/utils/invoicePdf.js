const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const MAROON = '#6B0F1A';
const MAROON_DEEP = '#4A0810';
const GOLD = '#C9A227';
const CREAM = '#FAF7F2';
const INK = '#1E1513';
const MUTED = '#6E625D';
const BORDER = '#E5DDD0';

function inr(amount) {
  return `Rs. ${Math.round(Number(amount || 0)).toLocaleString('en-IN')}`;
}

/**
 * Stream a luxury KBZ Foods Tax Invoice PDF for an order.
 */
function generateOrderInvoicePdf(order, distributor, res) {
  const doc = new PDFDocument({ size: 'A4', margin: 42 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="KBZ-Invoice-${order.orderNumber}.pdf"`
  );

  doc.pipe(res);

  const pageWidth = doc.page.width - 84;
  const left = 42;

  // Header Banner
  doc.rect(left, 38, pageWidth, 84).fill(MAROON);
  doc.rect(left, 120, pageWidth, 3).fill(GOLD);

  // Optional KBZ Logo inside left side of banner
  const logoPath = path.resolve(__dirname, '../../../mobile/assets/images/kbz-logo.png');
  if (fs.existsSync(logoPath)) {
    try {
      doc.roundedRect(left + 14, 48, 86, 62, 6).fill('#FFFFFF');
      doc.image(logoPath, left + 18, 52, { fit: [78, 54], align: 'center', valign: 'center' });
    } catch {}
  }

  const textStart = fs.existsSync(logoPath) ? left + 116 : left + 18;
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(18).text('KBZ FOODS', textStart, 52);
  doc
    .fillColor('#F6E7B4')
    .font('Helvetica')
    .fontSize(9.5)
    .text('A Signature Bite...!  |  B2B Trade Tax Invoice', textStart, 75);
  doc
    .fillColor('#EFE2DF')
    .fontSize(8.5)
    .text(`Invoice No: INV-${order.orderNumber}`, textStart, 93);

  // Right side header metadata
  doc
    .fillColor('#F6E7B4')
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('TAX INVOICE', left, 52, { width: pageWidth - 16, align: 'right' });
  doc
    .fillColor('#FFFFFF')
    .font('Helvetica')
    .fontSize(8.5)
    .text(`Order: ${order.orderNumber}`, left, 70, { width: pageWidth - 16, align: 'right' })
    .text(
      `Date: ${new Date(order.createdAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })}`,
      left,
      83,
      { width: pageWidth - 16, align: 'right' }
    )
    .text(`Status: ${String(order.status || '').replace(/_/g, ' ').toUpperCase()}`, left, 96, {
      width: pageWidth - 16,
      align: 'right',
    });

  // Seller & Buyer Cards
  let y = 140;
  const colW = (pageWidth - 14) / 2;

  doc.roundedRect(left, y, colW, 102, 6).fillAndStroke(CREAM, BORDER);
  doc.roundedRect(left + colW + 14, y, colW, 102, 6).fillAndStroke(CREAM, BORDER);

  // Seller / Distributor
  doc.fillColor(MAROON).font('Helvetica-Bold').fontSize(8.5).text('DISPATCHED BY (DISTRIBUTOR)', left + 12, y + 10);
  doc
    .fillColor(INK)
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .text(distributor?.shopName || 'KBZ Authorized Distributor', left + 12, y + 25, { width: colW - 24 });
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8.5)
    .text(`Zone: ${distributor?.zone || 'Trade Zone'}`, left + 12, y + 42, { width: colW - 24 })
    .text(`GSTIN: ${distributor?.gstin || 'N/A'}`, left + 12, y + 55, { width: colW - 24 })
    .text(`Phone: ${distributor?.phone || 'N/A'}`, left + 12, y + 68, { width: colW - 24 })
    .text(`Payment: ${order.paymentMethod || 'Credit / Khata'}`, left + 12, y + 81, { width: colW - 24 });

  // Buyer / Retailer
  const rx = left + colW + 14;
  const addr = order.shippingAddress || {};
  const fullAddr = [addr.line1, addr.line2, addr.city, addr.pincode].filter(Boolean).join(', ');
  doc.fillColor(MAROON).font('Helvetica-Bold').fontSize(8.5).text('BILLED & SHIPPED TO (RETAILER)', rx + 12, y + 10);
  doc
    .fillColor(INK)
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .text(order.retailerName || 'Retail Partner', rx + 12, y + 25, { width: colW - 24 });
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8.5)
    .text(`GSTIN: ${order.retailerGstin || 'Unregistered'}  •  ${order.retailerPhone || ''}`, rx + 12, y + 42, {
      width: colW - 24,
    })
    .text(`Address: ${addr.label || 'Shipping Address'}`, rx + 12, y + 55, { width: colW - 24 })
    .text(fullAddr || '-', rx + 12, y + 68, { width: colW - 24, height: 28 });

  // Items Table Header
  y += 120;
  doc.rect(left, y, pageWidth, 24).fill(MAROON_DEEP);
  doc.fillColor('#F6E7B4').font('Helvetica-Bold').fontSize(8.5);
  doc.text('SKU', left + 8, y + 7, { width: 65 });
  doc.text('PRODUCT & MRP', left + 75, y + 7, { width: 175 });
  doc.text('STRIPS', left + 255, y + 7, { width: 48, align: 'right' });
  doc.text('CARTONS', left + 308, y + 7, { width: 52, align: 'right' });
  doc.text('PACKETS', left + 365, y + 7, { width: 55, align: 'right' });
  doc.text('AMOUNT', left + 425, y + 7, { width: pageWidth - 433, align: 'right' });

  y += 24;
  (order.items || []).forEach((item, idx) => {
    if (y > 700) {
      doc.addPage();
      y = 48;
    }
    const rowBg = idx % 2 === 0 ? '#FFFFFF' : CREAM;
    doc.rect(left, y, pageWidth, 26).fill(rowBg);
    doc.moveTo(left, y + 26).lineTo(left + pageWidth, y + 26).strokeColor(BORDER).lineWidth(0.5).stroke();

    doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(item.skuCode || '-', left + 8, y + 8, { width: 65 });
    doc
      .fillColor(INK)
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text(`${item.name} (MRP Rs.${item.mrpPerPacket})`, left + 75, y + 8, { width: 175 });
    doc.fillColor(INK).font('Helvetica').fontSize(8.5).text(String(item.stripQty || 0), left + 255, y + 8, {
      width: 48,
      align: 'right',
    });
    doc.text(String(item.cartonQty || 0), left + 308, y + 8, { width: 52, align: 'right' });
    doc.text(String(item.totalPackets || 0), left + 365, y + 8, { width: 55, align: 'right' });
    doc.font('Helvetica-Bold').text(inr(item.lineSubtotal), left + 425, y + 8, {
      width: pageWidth - 433,
      align: 'right',
    });
    y += 26;
  });

  // Totals Summary Box
  y += 16;
  const sumW = 240;
  const sumX = left + pageWidth - sumW;
  const cgst = Math.round((order.gstAmount || 0) / 2);
  const sgst = (order.gstAmount || 0) - cgst;

  doc.roundedRect(sumX, y, sumW, 108, 6).fillAndStroke(CREAM, GOLD);
  doc.fillColor(MUTED).font('Helvetica').fontSize(9);
  doc.text('Taxable Subtotal', sumX + 14, y + 12);
  doc.fillColor(INK).font('Helvetica-Bold').text(inr(order.subtotal), sumX + 14, y + 12, {
    width: sumW - 28,
    align: 'right',
  });

  doc.fillColor(MUTED).font('Helvetica').text('CGST (6%)', sumX + 14, y + 30);
  doc.fillColor(INK).text(inr(cgst), sumX + 14, y + 30, { width: sumW - 28, align: 'right' });

  doc.fillColor(MUTED).text('SGST (6%)', sumX + 14, y + 46);
  doc.fillColor(INK).text(inr(sgst), sumX + 14, y + 46, { width: sumW - 28, align: 'right' });

  doc.moveTo(sumX + 14, y + 66).lineTo(sumX + sumW - 14, y + 66).strokeColor(BORDER).lineWidth(1).stroke();

  doc.fillColor(MAROON).font('Helvetica-Bold').fontSize(11).text('GRAND TOTAL', sumX + 14, y + 76);
  doc.fontSize(12).text(inr(order.grandTotal), sumX + 14, y + 75, {
    width: sumW - 28,
    align: 'right',
  });

  // Left side notes / margin summary
  const retailMargin = Math.max(0, (order.totalMrpValue || 0) - (order.grandTotal || 0));
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(9).text('Order Volume & Margin Summary', left, y + 8);
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8.5)
    .text(`Total Strips: ${order.totalStrips}   |   Total Cartons: ${order.totalCartons}`, left, y + 24)
    .text(`Total Retail Packets: ${order.totalPackets}`, left, y + 38)
    .text(`Total MRP Value: ${inr(order.totalMrpValue)}`, left, y + 52)
    .text(`Est. Retailer Margin: ${inr(retailMargin)}`, left, y + 66);

  if (order.deliveryVehicle) {
    doc.text(`Dispatch Vehicle: ${order.deliveryVehicle}`, left, y + 80, { width: 245 });
  }

  // Footer
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8)
    .text(
      'Thank you for partnering with KBZ Foods — A Signature Bite...!  This is a computer-generated B2B trade invoice.',
      left,
      760,
      { width: pageWidth, align: 'center' }
    );

  doc.end();
}

module.exports = { generateOrderInvoicePdf };
