import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import QRCode from 'qrcode';

const regularFontPath = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const boldFontPath = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const serifFontPath = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf';
const serifBoldFontPath = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf';
const hasUnicodeFont = fs.existsSync(regularFontPath) && fs.existsSync(boldFontPath);
const regularFont = hasUnicodeFont ? 'CertificateRegular' : 'Helvetica';
const boldFont = hasUnicodeFont ? 'CertificateBold' : 'Helvetica-Bold';
const serifFont = fs.existsSync(serifFontPath) ? 'CertificateSerif' : 'Times-Roman';
const serifBoldFont = fs.existsSync(serifBoldFontPath) ? 'CertificateSerifBold' : 'Times-Bold';
const workspaceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const darkLogoPath = path.join(workspaceRoot, 'client/public/logo-dark.png');
const lightLogoPath = path.join(workspaceRoot, 'client/public/logo-light.png');
const hasDarkLogo = fs.existsSync(darkLogoPath);
const hasLightLogo = fs.existsSync(lightLogoPath);
const msmeLogoUrl = 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/MSME_Logo_India.svg/250px-MSME_Logo_India.svg.png';
const certificateCompanyName = 'Keystone Academy Connect (OPC) Private Limited';
let msmeLogoBufferCache;

const loadMsmeLogo = async () => {
  if (msmeLogoBufferCache !== undefined) return msmeLogoBufferCache;
  try {
    const response = await fetch(msmeLogoUrl, { signal: AbortSignal.timeout(5000) });
    msmeLogoBufferCache = response.ok ? Buffer.from(await response.arrayBuffer()) : null;
  } catch {
    msmeLogoBufferCache = null;
  }
  return msmeLogoBufferCache;
};

const clean = (value = '') => String(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const nameFontSize = (name) => Math.max(22, Math.min(34, 35 - Math.max(0, clean(name).length - 22) * 0.35));

const drawMsmeFallback = (doc, x, y, size, color) => {
  doc.save();
  doc.circle(x + size / 2, y + size / 2, size / 2).fill('#fff7ed').strokeColor('#d97706').lineWidth(0.6).stroke();
  doc.rect(x + 2, y + 2, size - 4, 3).fill('#f97316');
  doc.rect(x + 2, y + size - 5, size - 4, 3).fill('#16a34a');
  doc.font(boldFont).fontSize(Math.max(4, size * 0.2)).fillColor(color).text('MSME', x, y + size * 0.4, { width: size, align: 'center' });
  doc.restore();
};

const drawCertificateBrandFooter = (doc, data, { color = '#64748b', logo = 'dark' } = {}) => {
  const { width, height, msmeLogoBuffer } = data;
  const y = height - 45;
  const schoolLogo = logo === 'light' && hasLightLogo ? lightLogoPath : hasDarkLogo ? darkLogoPath : null;
  if (schoolLogo) doc.image(schoolLogo, width / 2 - 178, y - 1, { fit: [72, 20], align: 'right', valign: 'center' });
  else doc.font(boldFont).fontSize(6).fillColor(color).text('ACE2EXAMZ', width / 2 - 178, y + 5, { width: 72, align: 'right' });
  if (msmeLogoBuffer) doc.image(msmeLogoBuffer, width / 2 - 93, y - 3, { width: 23, height: 23 });
  else drawMsmeFallback(doc, width / 2 - 93, y - 3, 23, color);
  doc.font(boldFont).fontSize(6.1).fillColor(color).text(certificateCompanyName, width / 2 - 60, y + 5, { width: 245, align: 'left' });
};

const drawExecutive = (doc, data) => {
  const { width, height, studentName, courseTitle, subtitle, percentage, dateLabel, certificateNumber, signatory, role, verificationUrl } = data;
  const navy = '#111a42';
  const indigo = '#3730a3';
  const gold = '#d8b86c';
  const ink = '#172033';
  const muted = '#64748b';

  doc.rect(0, 0, width, height).fill('#f8fafc');
  doc.rect(0, 0, 165, height).fill(navy);
  doc.rect(165, 0, 6, height).fill(gold);
  doc.rect(187, 20, width - 207, height - 40).lineWidth(1).strokeColor('#dce3ef').stroke();
  if (hasLightLogo) doc.image(lightLogoPath, 16, 42, { fit: [133, 60], align: 'center', valign: 'center' });
  else doc.font(boldFont).fontSize(15).fillColor('#ffffff').text('ACE2EXAMZ', 18, 65, { width: 129, align: 'center' });
  doc.font(regularFont).fontSize(7.5).fillColor('#a5b4fc').text('LEARN • BUILD • ACHIEVE', 20, 118, { width: 125, align: 'center' });
  doc.moveTo(40, 147).lineTo(125, 147).lineWidth(0.7).strokeColor('#6b7280').stroke();
  if (data.qrBuffer) doc.image(data.qrBuffer, 51, 416, { width: 64, height: 64 });
  doc.font(boldFont).fontSize(7).fillColor(gold).text('SCAN TO VERIFY', 28, 490, { width: 110, align: 'center', characterSpacing: 0.7 });
  doc.font(regularFont).fontSize(6.5).fillColor('#cbd5e1').text('Public credential record', 27, 507, { width: 112, align: 'center' });

  const left = 205;
  const contentWidth = width - left - 48;
  doc.font(boldFont).fontSize(10).fillColor(indigo).text('CERTIFICATE OF COMPLETION', left, 66, { width: contentWidth, characterSpacing: 2.4 });
  doc.font(regularFont).fontSize(9).fillColor(muted).text('OFFICIAL ACE2EXAMZ LEARNING CREDENTIAL', left, 88, { width: contentWidth, characterSpacing: 1 });
  doc.moveTo(left, 112).lineTo(width - 48, 112).lineWidth(1.2).strokeColor(gold).stroke();
  doc.font(regularFont).fontSize(12).fillColor(muted).text('This credential is proudly awarded to', left, 147, { width: contentWidth });
  doc.font(boldFont).fontSize(nameFontSize(studentName)).fillColor(navy).text(studentName, left, 176, { width: contentWidth, height: 52 });
  doc.moveTo(left, 229).lineTo(width - 160, 229).lineWidth(1).strokeColor('#c7d2fe').stroke();
  doc.font(regularFont).fontSize(11).fillColor('#475569').text(subtitle, left, 251, { width: contentWidth - 20, height: 45, lineGap: 3 });
  doc.font(boldFont).fontSize(22).fillColor(ink).text(courseTitle, left, 312, { width: contentWidth, height: 34 });

  const cardY = 374;
  const cardWidth = 178;
  [[left, 'FINAL SCORE', `${percentage}%`], [left + 194, 'COMPLETED & ISSUED', dateLabel], [left + 388, 'CREDENTIAL ID', certificateNumber]].forEach(([x, label, value], index) => {
    doc.roundedRect(x, cardY, cardWidth, 66, 7).fill(index === 0 ? '#eef2ff' : '#ffffff').strokeColor(index === 0 ? '#c7d2fe' : '#e2e8f0').lineWidth(0.8).stroke();
    doc.font(boldFont).fontSize(7).fillColor(index === 0 ? indigo : muted).text(label, x + 12, cardY + 13, { width: cardWidth - 24, characterSpacing: 1 });
    doc.font(index === 0 ? boldFont : regularFont).fontSize(index === 2 ? 8.2 : 10.5).fillColor(ink).text(value, x + 12, cardY + 34, { width: cardWidth - 24, height: 20 });
  });

  doc.font(boldFont).fontSize(11).fillColor(ink).text(signatory, left, 476, { width: 215 });
  doc.moveTo(left, 494).lineTo(left + 190, 494).lineWidth(0.8).strokeColor(gold).stroke();
  doc.font(regularFont).fontSize(8).fillColor(muted).text(role, left, 502, { width: 215 });
  doc.font(regularFont).fontSize(6.5).fillColor(muted).text(`Verify authenticity: ${verificationUrl || certificateNumber}`, left, 537, { width: contentWidth, align: 'right' });
  drawCertificateBrandFooter(doc, data, { color: ink, logo: 'dark' });
};

const drawModern = (doc, data) => {
  const { width, height, studentName, courseTitle, subtitle, percentage, dateLabel, certificateNumber, signatory, role, verificationUrl } = data;
  const cyan = '#67e8f9';
  const violet = '#a78bfa';
  const white = '#f8fafc';
  const muted = '#94a3b8';

  doc.rect(0, 0, width, height).fill('#06101f');
  doc.rect(15, 15, width - 30, height - 30).lineWidth(1).strokeColor('#164e63').stroke();
  doc.rect(15, 15, width - 30, 5).fill(cyan);
  doc.polygon([0, 0], [330, 0], [235, 88], [0, 88]).fill('#0e7490');
  doc.polygon([width, height], [width - 350, height], [width - 220, height - 92], [width, height - 92]).fill('#4c1d95');
  doc.circle(width - 75, 122, 108).fill('#151a4f');
  doc.circle(74, height - 92, 112).fill('#083344');
  if (hasLightLogo) doc.image(lightLogoPath, 42, 30, { fit: [215, 62], align: 'left', valign: 'center' });
  else doc.font(boldFont).fontSize(16).fillColor(cyan).text('ACE2EXAMZ', 42, 48, { width: 210, characterSpacing: 1.8 });
  doc.roundedRect(width - 227, 39, 170, 31, 15).lineWidth(0.8).strokeColor('#22d3ee').stroke();
  doc.font(boldFont).fontSize(7.5).fillColor(cyan).text('✓  VERIFIED CREDENTIAL', width - 214, 50, { width: 144, align: 'center', characterSpacing: 0.8 });

  doc.font(boldFont).fontSize(11).fillColor(violet).text('CERTIFICATE OF ACHIEVEMENT', 70, 129, { width: width - 140, align: 'center', characterSpacing: 2.7 });
  doc.font(boldFont).fontSize(31).fillColor(white).text('MISSION ACCOMPLISHED', 70, 158, { width: width - 140, align: 'center', characterSpacing: 0.8 });
  doc.font(regularFont).fontSize(11).fillColor(muted).text('This verified digital credential is awarded to', 100, 215, { width: width - 200, align: 'center' });
  doc.font(boldFont).fontSize(nameFontSize(studentName)).fillColor(cyan).text(studentName, 90, 245, { width: width - 180, align: 'center', height: 48 });
  doc.moveTo(245, 297).lineTo(width - 245, 297).lineWidth(1.2).strokeColor('#155e75').stroke();
  doc.font(regularFont).fontSize(10.5).fillColor('#cbd5e1').text(subtitle, 125, 318, { width: width - 250, align: 'center', height: 36, lineGap: 2 });
  doc.font(boldFont).fontSize(21).fillColor(white).text(courseTitle, 100, 365, { width: width - 200, align: 'center', height: 30 });

  const cardY = 414;
  const cardWidth = 192;
  const cardX = [105, 325, 545];
  [['FINAL SCORE', `${percentage}%`, cyan], ['COMPLETED & ISSUED', dateLabel, violet], ['CREDENTIAL ID', certificateNumber, cyan]].forEach(([label, value, color], index) => {
    doc.roundedRect(cardX[index], cardY, cardWidth, 63, 8).fill('#0b1d35').strokeColor(index === 1 ? '#4c1d95' : '#155e75').lineWidth(0.8).stroke();
    doc.font(boldFont).fontSize(7).fillColor(color).text(label, cardX[index] + 12, cardY + 12, { width: cardWidth - 24, align: 'center', characterSpacing: 1 });
    doc.font(index === 0 ? boldFont : regularFont).fontSize(index === 2 ? 8 : 10).fillColor(white).text(value, cardX[index] + 9, cardY + 34, { width: cardWidth - 18, align: 'center' });
  });
  doc.font(boldFont).fontSize(10).fillColor(white).text(signatory, 100, 507, { width: 250 });
  doc.font(regularFont).fontSize(7.5).fillColor(muted).text(role, 100, 524, { width: 250 });
  if (data.qrBuffer) doc.image(data.qrBuffer, width - 104, 491, { width: 55, height: 55 });
  doc.font(regularFont).fontSize(6.5).fillColor(muted).text(`SECURE VERIFY // ${verificationUrl || certificateNumber}`, 300, 526, { width: width - 425, align: 'right' });
  drawCertificateBrandFooter(doc, data, { color: white, logo: 'light' });
};

const drawAcademic = (doc, data) => {
  const { width, height, studentName, courseTitle, subtitle, percentage, dateLabel, certificateNumber, signatory, role, verificationUrl } = data;
  const gold = '#a66d18';
  const paleGold = '#d6b46c';
  const ink = '#3b2913';
  const muted = '#756447';

  doc.rect(0, 0, width, height).fill('#fff9ec');
  doc.rect(13, 13, width - 26, height - 26).lineWidth(5).strokeColor(gold).stroke();
  doc.rect(24, 24, width - 48, height - 48).lineWidth(1).strokeColor(paleGold).stroke();
  doc.rect(31, 31, width - 62, height - 62).lineWidth(0.5).strokeColor('#ead7ab').stroke();
  [[13, 13, 110, 13, 13, 110], [width - 13, 13, width - 110, 13, width - 13, 110], [13, height - 13, 110, height - 13, 13, height - 110], [width - 13, height - 13, width - 110, height - 13, width - 13, height - 110]].forEach(([x1, y1, x2, y2, x3, y3]) => doc.polygon([x1, y1], [x2, y2], [x3, y3]).fill(gold));
  if (hasDarkLogo) doc.image(darkLogoPath, 331, 46, { fit: [180, 58], align: 'center', valign: 'center' });
  else doc.font(boldFont).fontSize(17).fillColor(gold).text('ACE2EXAMZ', 300, 68, { width: 242, align: 'center', characterSpacing: 1.8 });
  doc.font(boldFont).fontSize(9).fillColor(gold).text('ACADEMIC EXCELLENCE CREDENTIAL', 0, 126, { width, align: 'center', characterSpacing: 2.5 });
  doc.moveTo(246, 149).lineTo(382, 149).lineWidth(0.8).strokeColor(paleGold).stroke();
  doc.polygon([420, 143], [426, 149], [420, 155], [414, 149]).fill(gold);
  doc.moveTo(458, 149).lineTo(width - 246, 149).lineWidth(0.8).strokeColor(paleGold).stroke();
  doc.font(boldFont).fontSize(31).fillColor(ink).text('CERTIFICATE OF EXCELLENCE', 70, 173, { width: width - 140, align: 'center', characterSpacing: 0.8 });
  doc.font(regularFont).fontSize(11).fillColor(muted).text('Presented with distinction to', 100, 226, { width: width - 200, align: 'center' });
  doc.font(boldFont).fontSize(nameFontSize(studentName)).fillColor(gold).text(studentName, 90, 256, { width: width - 180, align: 'center', height: 48 });
  doc.moveTo(210, 307).lineTo(width - 210, 307).lineWidth(1).strokeColor(paleGold).stroke();
  doc.font(regularFont).fontSize(10.5).fillColor(muted).text(subtitle, 125, 328, { width: width - 250, align: 'center', height: 37, lineGap: 2 });
  doc.font(boldFont).fontSize(21).fillColor(ink).text(courseTitle, 100, 374, { width: width - 200, align: 'center', height: 30 });
  doc.roundedRect(327, 416, 188, 34, 17).fill('#f4e4b7').strokeColor(paleGold).lineWidth(0.7).stroke();
  doc.font(boldFont).fontSize(8).fillColor(gold).text(`WITH DISTINCTION  •  FINAL SCORE ${percentage}%`, 339, 428, { width: 164, align: 'center', characterSpacing: 0.4 });
  doc.font(boldFont).fontSize(10.5).fillColor(ink).text(dateLabel, 88, 485, { width: 190, align: 'center' });
  doc.moveTo(110, 503).lineTo(256, 503).lineWidth(0.8).strokeColor(paleGold).stroke();
  doc.font(regularFont).fontSize(7.5).fillColor(muted).text('COURSE COMPLETED & ISSUED', 78, 511, { width: 210, align: 'center', characterSpacing: 0.7 });
  doc.font(boldFont).fontSize(10.5).fillColor(ink).text(signatory, 326, 485, { width: 190, align: 'center' });
  doc.moveTo(348, 503).lineTo(494, 503).lineWidth(0.8).strokeColor(paleGold).stroke();
  doc.font(regularFont).fontSize(7.5).fillColor(muted).text(role, 326, 511, { width: 190, align: 'center' });
  doc.font(boldFont).fontSize(8.3).fillColor(ink).text(certificateNumber, width - 278, 486, { width: 190, align: 'center' });
  doc.moveTo(width - 256, 503).lineTo(width - 110, 503).lineWidth(0.8).strokeColor(paleGold).stroke();
  doc.font(regularFont).fontSize(7.5).fillColor(muted).text('CERTIFICATE NUMBER', width - 278, 511, { width: 190, align: 'center', characterSpacing: 0.8 });
  doc.font(regularFont).fontSize(6.3).fillColor(muted).text(`Official verification: ${verificationUrl || certificateNumber}`, 90, 539, { width: width - 180, align: 'center' });
  if (data.qrBuffer) {
    doc.image(data.qrBuffer, width - 104, 47, { width: 51, height: 51 });
    doc.font(boldFont).fontSize(5.8).fillColor(gold).text('SCAN TO VERIFY', width - 112, 103, { width: 67, align: 'center' });
  }
  drawCertificateBrandFooter(doc, data, { color: ink, logo: 'dark' });
};

const drawYantra = (doc, cx, cy, radius, color, opacity = 0.12) => {
  doc.save().opacity(opacity).lineWidth(0.8).strokeColor(color);
  [1, 0.72, 0.46].forEach((scale) => doc.circle(cx, cy, radius * scale).stroke());
  doc.polygon([cx, cy - radius * 0.82], [cx + radius * 0.72, cy + radius * 0.42], [cx - radius * 0.72, cy + radius * 0.42]).stroke();
  doc.polygon([cx, cy + radius * 0.82], [cx + radius * 0.72, cy - radius * 0.42], [cx - radius * 0.72, cy - radius * 0.42]).stroke();
  doc.rect(cx - radius * 0.53, cy - radius * 0.53, radius * 1.06, radius * 1.06).rotate(45, { origin: [cx, cy] }).stroke();
  doc.restore();
};

const drawVedicCertificate = (doc, data, template) => {
  const { width, height, studentName, courseTitle, subtitle, percentage, dateLabel, certificateNumber, signatory, role, verificationUrl } = data;
  const midnight = template === 'modern';
  const royal = template === 'academic';
  const background = midnight ? '#071426' : royal ? '#fff9ec' : '#fffaf2';
  const ink = midnight ? '#f8fafc' : royal ? '#401f22' : '#102a43';
  const accent = midnight ? '#61e6dc' : royal ? '#9b3038' : '#e56b24';
  const gold = midnight ? '#f6c453' : '#bd8a2c';
  const muted = midnight ? '#b4c6d8' : royal ? '#78615a' : '#627386';

  doc.rect(0, 0, width, height).fill(background);
  if (midnight) {
    doc.rect(13, 13, width - 26, height - 26).lineWidth(1.4).strokeColor('#17445a').stroke();
    doc.rect(21, 21, width - 42, height - 42).lineWidth(0.5).strokeColor('#2b7180').stroke();
    doc.polygon([0, 0], [295, 0], [214, 86], [0, 86]).fill('#0f5162');
    doc.polygon([width, height], [width - 286, height], [width - 205, height - 75], [width, height - 75]).fill('#182f57');
    drawYantra(doc, width - 86, 118, 104, '#61e6dc', 0.14);
    drawYantra(doc, 76, height - 76, 86, '#f6c453', 0.08);
  } else if (royal) {
    doc.rect(12, 12, width - 24, height - 24).lineWidth(5).strokeColor('#7d2430').stroke();
    doc.rect(23, 23, width - 46, height - 46).lineWidth(1.1).strokeColor(gold).stroke();
    doc.rect(30, 30, width - 60, height - 60).lineWidth(0.5).strokeColor('#d8bd80').stroke();
    doc.rect(30, 30, width - 60, 72).fill('#7d2430');
    drawYantra(doc, 86, height / 2, 70, gold, 0.08);
    drawYantra(doc, width - 86, height / 2, 70, gold, 0.08);
  } else {
    doc.rect(13, 13, width - 26, height - 26).lineWidth(5).strokeColor('#102a43').stroke();
    doc.rect(24, 24, width - 48, height - 48).lineWidth(1).strokeColor('#e56b24').stroke();
    doc.rect(31, 31, width - 62, height - 62).lineWidth(0.5).strokeColor('#edc78e').stroke();
    doc.rect(31, 31, 8, height - 62).fill('#e56b24');
    drawYantra(doc, width - 95, 130, 94, '#e56b24', 0.09);
    drawYantra(doc, 88, height - 92, 72, '#102a43', 0.06);
  }

  const logoX = royal ? 56 : 49;
  const logoY = royal ? 42 : 42;
  const logoWidth = royal ? 190 : 205;
  if (midnight || royal) {
    if (hasLightLogo) doc.image(lightLogoPath, logoX, logoY, { fit: [logoWidth, 50], align: 'left', valign: 'center' });
    else doc.font(boldFont).fontSize(17).fillColor('#ffffff').text('ACE2EXAMZ', logoX, logoY + 14, { width: logoWidth });
  } else if (hasDarkLogo) doc.image(darkLogoPath, logoX, logoY, { fit: [logoWidth, 55], align: 'left', valign: 'center' });
  else doc.font(boldFont).fontSize(17).fillColor(ink).text('ACE2EXAMZ', logoX, logoY + 14, { width: logoWidth });

  const badgeFill = midnight ? '#0c263c' : royal ? '#fff3d5' : '#fff0dc';
  doc.roundedRect(width - 237, 47, 177, 31, 15).fill(badgeFill).strokeColor(midnight ? '#2b7180' : gold).lineWidth(0.8).stroke();
  doc.font(boldFont).fontSize(7.5).fillColor(midnight ? '#61e6dc' : royal ? '#7d2430' : '#c44f16').text('✓  VERIFIED DIGITAL CREDENTIAL', width - 225, 58, { width: 153, align: 'center', characterSpacing: 0.65 });

  const headingY = royal ? 127 : 116;
  doc.font(serifBoldFont).fontSize(31).fillColor(ink).text(royal ? 'CERTIFICATE OF EXCELLENCE' : midnight ? 'CERTIFICATE OF ACHIEVEMENT' : 'CERTIFICATE OF MASTERY', 70, headingY + 7, { width: width - 140, align: 'center', characterSpacing: 0.55 });
  doc.moveTo(250, headingY + 56).lineTo(390, headingY + 56).lineWidth(0.9).strokeColor(gold).stroke();
  doc.polygon([421, headingY + 49], [428, headingY + 56], [421, headingY + 63], [414, headingY + 56]).fill(accent);
  doc.moveTo(452, headingY + 56).lineTo(width - 250, headingY + 56).lineWidth(0.9).strokeColor(gold).stroke();

  doc.font(regularFont).fontSize(10.5).fillColor(muted).text('This is to certify that', 120, headingY + 76, { width: width - 240, align: 'center' });
  doc.font(serifBoldFont).fontSize(nameFontSize(studentName) + 2).fillColor(accent).text(studentName, 80, headingY + 100, { width: width - 160, align: 'center', height: 48 });
  doc.moveTo(230, headingY + 149).lineTo(width - 230, headingY + 149).lineWidth(0.9).strokeColor(midnight ? '#2b7180' : '#dfc596').stroke();
  doc.font(regularFont).fontSize(9.5).fillColor(muted).text('has successfully completed the guided programme and final evaluation in', 120, headingY + 166, { width: width - 240, align: 'center' });
  doc.font(serifBoldFont).fontSize(21).fillColor(ink).text(courseTitle, 100, headingY + 191, { width: width - 200, align: 'center', height: 30 });
  doc.font(regularFont).fontSize(9).fillColor(muted).text(subtitle, 125, headingY + 226, { width: width - 250, align: 'center', height: 31, lineGap: 2 });

  const statsY = royal ? 433 : 419;
  const stats = [
    ['FINAL SCORE', `${percentage}%`],
    ['COMPLETED & ISSUED', dateLabel],
    ['CREDENTIAL ID', certificateNumber],
  ];
  stats.forEach(([label, value], index) => {
    const x = 93 + index * 219;
    const fill = midnight ? '#0c263c' : index === 0 ? (royal ? '#fbe7c0' : '#fff0dc') : '#ffffff';
    doc.roundedRect(x, statsY, 196, 55, 8).fill(fill).strokeColor(midnight ? '#24546a' : '#e7d3ad').lineWidth(0.75).stroke();
    doc.font(boldFont).fontSize(6.6).fillColor(index === 0 ? accent : muted).text(label, x + 10, statsY + 10, { width: 176, align: 'center', characterSpacing: 0.8 });
    doc.font(index === 0 ? serifBoldFont : regularFont).fontSize(index === 0 ? 15 : index === 2 ? 7.8 : 9.3).fillColor(ink).text(value, x + 8, statsY + 30, { width: 180, align: 'center', height: 17 });
  });

  const footerY = 505;
  doc.font(serifBoldFont).fontSize(10.5).fillColor(ink).text(signatory, 83, footerY, { width: 220, align: 'center' });
  doc.moveTo(112, footerY + 19).lineTo(274, footerY + 19).lineWidth(0.7).strokeColor(gold).stroke();
  doc.font(regularFont).fontSize(7.2).fillColor(muted).text(role, 83, footerY + 26, { width: 220, align: 'center' });
  doc.font(regularFont).fontSize(6.6).fillColor(muted).text('Authorized by Ace2Examz', 83, footerY + 39, { width: 220, align: 'center' });

  if (data.qrBuffer) {
    doc.roundedRect(width - 164, footerY - 9, 64, 64, 5).fill('#ffffff').strokeColor(midnight ? '#2b7180' : gold).lineWidth(0.8).stroke();
    doc.image(data.qrBuffer, width - 158, footerY - 3, { width: 52, height: 52 });
    doc.font(boldFont).fontSize(6.2).fillColor(accent).text('SCAN TO VERIFY', width - 180, footerY + 59, { width: 96, align: 'center', characterSpacing: 0.7 });
  }
  doc.font(regularFont).fontSize(5.8).fillColor(muted).text(`Public verification: ${verificationUrl || certificateNumber}`, 306, height - 57, { width: width - 520, align: 'center' });
  drawCertificateBrandFooter(doc, data, { color: ink, logo: midnight ? 'light' : 'dark' });
};

export const generateSkillCertificate = async ({ student, course, progress }) => {
  const width = 841.89;
  const height = 595.28;
  const issuedAt = progress.certificate?.issuedAt || new Date();
  const certificateNumber = clean(progress.certificate?.number) || 'N/A';
  const verificationUrl = `${String(process.env.CLIENT_URL || 'https://app.ace2examz.com').replace(/\/$/, '')}/verify-certificate?number=${encodeURIComponent(certificateNumber)}`;
  let qrBuffer = null;
  if (verificationUrl) {
    try { qrBuffer = await QRCode.toBuffer(verificationUrl, { type: 'png', errorCorrectionLevel: 'M', margin: 1, width: 220 }); } catch { qrBuffer = null; }
  }
  const msmeLogoBuffer = await loadMsmeLogo();
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0 });
    const chunks = [];
    if (hasUnicodeFont) {
      doc.registerFont(regularFont, regularFontPath);
      doc.registerFont(boldFont, boldFontPath);
    }
    if (fs.existsSync(serifFontPath)) doc.registerFont(serifFont, serifFontPath);
    if (fs.existsSync(serifBoldFontPath)) doc.registerFont(serifBoldFont, serifBoldFontPath);
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    const data = {
      width,
      height,
      studentName: clean(student.name) || 'Student',
      courseTitle: clean(course.certificateTitle || course.title) || 'Course Completion',
      subtitle: clean(course.certificateSubtitle) || 'For successfully completing the guided learning programme and final evaluation',
      signatory: clean(course.certificateSignatoryName || course.instructor) || 'Ace2Examz Faculty',
      role: clean(course.certificateSignatoryRole) || 'Course Director',
      percentage: Math.round(Number(progress.finalEvaluation?.percentage || 0) * 100) / 100,
      certificateNumber,
      verificationUrl,
      qrBuffer,
      msmeLogoBuffer,
      dateLabel: new Date(issuedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }),
    };
    const template = ['classic', 'modern', 'academic'].includes(course.certificateTemplate) ? course.certificateTemplate : 'classic';
    if (course.type === 'vedic_maths') drawVedicCertificate(doc, data, template);
    else if (template === 'modern') drawModern(doc, data);
    else if (template === 'academic') drawAcademic(doc, data);
    else drawExecutive(doc, data);
    doc.end();
  });
};
