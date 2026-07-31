import PDFDocument from 'pdfkit';
import fs from 'fs';

const regularFontPath = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const boldFontPath = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const hasUnicodeFont = fs.existsSync(regularFontPath) && fs.existsSync(boldFontPath);
const regularFont = hasUnicodeFont ? 'ReportRegular' : 'Helvetica';
const boldFont = hasUnicodeFont ? 'ReportBold' : 'Helvetica-Bold';

const COLORS = {
  ink: '#111827',
  muted: '#64748b',
  line: '#dbe3ef',
  panel: '#f8fafc',
  brand: '#2e266b',
  brandDark: '#20194f',
  blue: '#2563eb',
  green: '#059669',
  red: '#dc2626',
  amber: '#d97706',
  white: '#ffffff',
};

const plainText = (value = '') => String(value)
  .replace(/<br\s*\/?\s*>/gi, '\n')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;|&#160;/gi, ' ')
  .replace(/&amp;/gi, '&')
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"')
  .replace(/\s+/g, ' ')
  .trim();

const formatDate = (value) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
};

const formatDuration = (secondsValue = 0) => {
  const totalSeconds = Math.max(0, Number(secondsValue) || 0);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
};

const roundNumber = (value, digits = 2) => {
  const number = Number(value) || 0;
  return Number(number.toFixed(digits));
};

const getGrade = (percentage = 0) => {
  if (percentage >= 90) return 'A+';
  if (percentage >= 80) return 'A';
  if (percentage >= 70) return 'B+';
  if (percentage >= 60) return 'B';
  if (percentage >= 50) return 'C';
  if (percentage >= 35) return 'D';
  return 'Needs Improvement';
};

const testTypeLabel = (value = '') => ({
  test_series: 'Test Series',
  previous_paper: 'Previous Paper',
  quiz: 'Quiz',
  live_test: 'Live Test',
  infinite_practice: 'Practice Paper',
  loop: 'Loop Test',
  daily_target: 'Daily Target',
}[value] || 'Practice Test');

const difficultyLabel = (value = '') => ({
  basic: 'Easy',
  intermediate: 'Medium',
  advanced: 'Hard',
}[value] || 'Not Specified');

const fillRounded = (doc, x, y, w, h, r, fill, stroke = null) => {
  doc.save();
  doc.roundedRect(x, y, w, h, r).fill(fill);
  if (stroke) {
    doc.roundedRect(x, y, w, h, r).strokeColor(stroke).lineWidth(1).stroke();
  }
  doc.restore();
};

const drawLabelValue = (doc, label, value, x, y, width) => {
  doc.font(boldFont).fontSize(7.8).fillColor(COLORS.muted)
    .text(String(label).toUpperCase(), x, y, { width, characterSpacing: 0.25 });
  doc.font(regularFont).fontSize(9.8).fillColor(COLORS.ink)
    .text(value || 'N/A', x, y + 13, { width, lineGap: 1 });
};

const drawStat = (doc, label, value, x, y, width, accent = COLORS.brand) => {
  fillRounded(doc, x, y, width, 62, 8, COLORS.white, COLORS.line);
  doc.font(boldFont).fontSize(8).fillColor(COLORS.muted)
    .text(label.toUpperCase(), x + 12, y + 12, { width: width - 24 });
  doc.font(boldFont).fontSize(17).fillColor(accent)
    .text(String(value), x + 12, y + 30, { width: width - 24 });
};

const drawTableRow = (doc, y, label, value, options = {}) => {
  const { fill = COLORS.white, strong = false, valueColor = COLORS.ink, height = 25 } = options;
  const x = 52;
  const w = 491;
  doc.save();
  doc.rect(x, y, w, height).fill(fill);
  doc.moveTo(x, y + height).lineTo(x + w, y + height).strokeColor(COLORS.line).lineWidth(0.7).stroke();
  doc.font(strong ? boldFont : regularFont).fontSize(9).fillColor(strong ? COLORS.ink : COLORS.muted)
    .text(label, x + 14, y + 7, { width: 250, height: height - 10, ellipsis: true });
  doc.font(strong ? boldFont : regularFont).fontSize(9).fillColor(valueColor)
    .text(value || 'N/A', x + 300, y + 7, { width: 175, height: height - 10, align: 'right', ellipsis: true });
  doc.restore();
};

export const generateReportCardPDF = (data = {}) => new Promise((resolve, reject) => {
  const { attempt = {}, test = {}, student = {} } = data;
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true });
  const chunks = [];

  if (hasUnicodeFont) {
    doc.registerFont(regularFont, regularFontPath);
    doc.registerFont(boldFont, boldFontPath);
  }

  doc.on('data', (chunk) => chunks.push(chunk));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.on('error', reject);

  const scored = roundNumber(attempt.scored ?? 0);
  const totalMarks = roundNumber(attempt.totalMarks || test.totalMarks || 0);
  const percentage = roundNumber(attempt.percentage || (totalMarks ? (scored / totalMarks) * 100 : 0));
  const passMarks = Number(test.passMarks || 0);
  const hasPassMarks = passMarks > 0;
  const passed = hasPassMarks ? scored >= passMarks : percentage >= 50;
  const statusLabel = passed ? 'QUALIFIED' : 'NOT QUALIFIED';
  const statusColor = passed ? COLORS.green : COLORS.red;
  const grade = getGrade(percentage);
  const attempted = Number(attempt.correct || 0) + Number(attempt.wrong || 0);
  const totalQuestions = attempted + Number(attempt.unattempted || 0);
  const accuracy = attempted > 0 ? roundNumber((Number(attempt.correct || 0) / attempted) * 100, 1) : 0;
  const issueDate = formatDate(new Date());
  const reportNo = `ACE-RC-${String(attempt._id || '').slice(-8).toUpperCase() || Date.now()}`;

  fillRounded(doc, 24, 24, 547, 793, 12, COLORS.white, COLORS.line);

  doc.rect(24, 24, 547, 112).fill(COLORS.brandDark);
  doc.polygon([24, 136], [571, 136], [571, 94], [24, 118]).fill(COLORS.brand);

  doc.font(boldFont).fontSize(24).fillColor(COLORS.white).text('Ace2Examz', 52, 48, { width: 240 });
  doc.font(regularFont).fontSize(9.5).fillColor('#dbeafe')
    .text('Official Examination Report Card', 52, 78, { width: 260 });
  doc.font(boldFont).fontSize(8).fillColor('#dbeafe')
    .text('REPORT NO.', 395, 45, { width: 130, align: 'right' });
  doc.font(boldFont).fontSize(10).fillColor(COLORS.white)
    .text(reportNo, 350, 60, { width: 175, align: 'right' });
  doc.font(regularFont).fontSize(8.5).fillColor('#bfdbfe')
    .text(`Issued: ${issueDate}`, 350, 79, { width: 175, align: 'right' });

  doc.font(boldFont).fontSize(18).fillColor(COLORS.ink)
    .text(plainText(test.title) || 'Test Result', 52, 160, { width: 491, lineGap: 2 });
  doc.font(regularFont).fontSize(9).fillColor(COLORS.muted)
    .text(`${plainText(test.subject) || 'Chemistry'} | ${testTypeLabel(test.testType)} | Attempt ${attempt.attemptNumber || 1}`, 52, 190, { width: 491 });

  fillRounded(doc, 52, 218, 491, 92, 8, COLORS.panel, COLORS.line);
  drawLabelValue(doc, 'Student Name', plainText(student.name) || 'Student', 70, 236, 205);
  drawLabelValue(doc, 'Student ID', plainText(student.studentId) || 'N/A', 295, 236, 110);
  drawLabelValue(doc, 'Email', plainText(student.email) || 'N/A', 70, 272, 250);
  drawLabelValue(doc, 'Submitted On', formatDate(attempt.submittedAt), 340, 272, 175);

  const scorePanelY = 334;
  fillRounded(doc, 52, scorePanelY, 491, 150, 10, COLORS.panel, COLORS.line);
  fillRounded(doc, 70, scorePanelY + 22, 150, 105, 10, COLORS.white, COLORS.line);
  doc.font(boldFont).fontSize(8.5).fillColor(COLORS.muted)
    .text('FINAL SCORE', 70, scorePanelY + 42, { width: 150, align: 'center' });
  doc.font(boldFont).fontSize(33).fillColor(COLORS.ink)
    .text(String(scored), 70, scorePanelY + 59, { width: 150, align: 'center' });
  doc.font(regularFont).fontSize(11).fillColor(COLORS.muted)
    .text(`out of ${totalMarks}`, 70, scorePanelY + 101, { width: 150, align: 'center' });

  fillRounded(doc, 244, scorePanelY + 22, 125, 105, 10, COLORS.white, COLORS.line);
  doc.font(boldFont).fontSize(8.5).fillColor(COLORS.muted)
    .text('PERCENTAGE', 244, scorePanelY + 42, { width: 125, align: 'center' });
  doc.font(boldFont).fontSize(28).fillColor(COLORS.brand)
    .text(`${percentage}%`, 244, scorePanelY + 68, { width: 125, align: 'center' });

  fillRounded(doc, 392, scorePanelY + 22, 124, 105, 10, COLORS.white, COLORS.line);
  doc.font(boldFont).fontSize(8.5).fillColor(COLORS.muted)
    .text('RESULT STATUS', 392, scorePanelY + 42, { width: 124, align: 'center' });
  doc.font(boldFont).fontSize(13).fillColor(statusColor)
    .text(statusLabel, 392, scorePanelY + 67, { width: 124, align: 'center' });
  doc.font(boldFont).fontSize(11).fillColor(COLORS.muted)
    .text(`Grade: ${grade}`, 392, scorePanelY + 91, { width: 124, align: 'center' });

  const barX = 70;
  const barY = scorePanelY + 134;
  const barW = 446;
  doc.roundedRect(barX, barY, barW, 8, 4).fill('#e5e7eb');
  doc.roundedRect(barX, barY, Math.max(3, Math.min(barW, (percentage / 100) * barW)), 8, 4)
    .fill(passed ? COLORS.green : COLORS.amber);

  const statY = 504;
  drawStat(doc, 'Correct', attempt.correct ?? 0, 52, statY, 112, COLORS.green);
  drawStat(doc, 'Wrong', attempt.wrong ?? 0, 178, statY, 112, COLORS.red);
  drawStat(doc, 'Unattempted', attempt.unattempted ?? 0, 304, statY, 112, COLORS.amber);
  drawStat(doc, 'Accuracy', `${accuracy}%`, 430, statY, 113, COLORS.blue);

  const summaryY = 584;
  const summaryX = 52;
  const summaryW = 491;
  const summaryH = 178;
  const rowHeight = 25;
  fillRounded(doc, summaryX, summaryY, summaryW, summaryH, 8, COLORS.white, COLORS.line);
  doc.font(boldFont).fontSize(11).fillColor(COLORS.ink)
    .text('Result Summary', 70, summaryY + 17, { width: 250 });
  doc.moveTo(70, summaryY + 37).lineTo(525, summaryY + 37).strokeColor(COLORS.line).lineWidth(0.8).stroke();

  let rowY = summaryY + 48;
  drawTableRow(doc, rowY, 'Exam Type', testTypeLabel(test.testType), { height: rowHeight }); rowY += rowHeight;
  drawTableRow(doc, rowY, 'Difficulty', difficultyLabel(test.difficulty), { fill: COLORS.panel, height: rowHeight }); rowY += rowHeight;
  drawTableRow(doc, rowY, 'Total Questions', totalQuestions ? String(totalQuestions) : 'N/A', { height: rowHeight }); rowY += rowHeight;
  drawTableRow(doc, rowY, 'Time Taken', formatDuration(attempt.timeTakenSecs), { fill: COLORS.panel, height: rowHeight }); rowY += rowHeight;
  drawTableRow(doc, rowY, 'Pass Marks', hasPassMarks ? `${passMarks} / ${totalMarks}` : 'Percentage based', {
    strong: true,
    valueColor: statusColor,
    height: rowHeight,
  });

  doc.moveTo(52, 782).lineTo(543, 782).strokeColor(COLORS.line).lineWidth(0.8).stroke();
  doc.font(regularFont).fontSize(8).fillColor(COLORS.muted)
    .text('This report card is system-generated and valid without a physical signature.', 52, 790, { width: 255, lineGap: 1 });
  doc.moveTo(384, 790).lineTo(525, 790).strokeColor('#94a3b8').lineWidth(0.8).stroke();
  doc.font(boldFont).fontSize(8).fillColor(COLORS.ink)
    .text('Controller of Examinations', 384, 798, { width: 141, align: 'center' });

  doc.end();
});
