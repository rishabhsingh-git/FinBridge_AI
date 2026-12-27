import PDFDocument from 'pdfkit';
import type { Agreement } from '@fin-bridge/db';
import { findPlanByCode } from '../billing/plans';
import { TENANT_PLAN_TO_PLAN_CODE } from '../billing/plans';

export async function renderAgreementPdf(agreement: Agreement): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 64, bottom: 64, left: 64, right: 64 },
      info: {
        Title: `FinBridge Subscription Agreement — ${agreement.firmName}`,
        Author: 'FinBridge Platform',
        Subject: 'SaaS Subscription Agreement',
      },
    });

    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const planCode = TENANT_PLAN_TO_PLAN_CODE[agreement.plan];
    const plan = findPlanByCode(planCode);

    doc.fillColor('#0f172a').fontSize(22).font('Helvetica-Bold').text('FinBridge', { continued: false });
    doc.moveDown(0.2);
    doc.fontSize(11).font('Helvetica').fillColor('#475569').text('SaaS Subscription Agreement');
    doc
      .strokeColor('#e2e8f0')
      .lineWidth(1)
      .moveTo(64, doc.y + 8)
      .lineTo(531, doc.y + 8)
      .stroke();
    doc.moveDown(1.6);

    doc.fillColor('#0f172a').fontSize(10).font('Helvetica').text(`Agreement ID: ${agreement.id}`);
    doc.text(`Issued: ${new Date(agreement.createdAt).toUTCString()}`);
    doc.moveDown(1.2);

    section(doc, 'Firm Information');
    keyValue(doc, 'Firm Name', agreement.firmName);
    if (agreement.businessAddress) keyValue(doc, 'Business Address', agreement.businessAddress);
    if (agreement.gstNumber) keyValue(doc, 'GST Number', agreement.gstNumber);
    doc.moveDown(0.8);

    section(doc, 'Selected Plan');
    keyValue(doc, 'Plan', `${plan?.name ?? planCode} — ${plan?.tagline ?? ''}`);
    keyValue(doc, 'Plan Code', planCode);
    if (plan) {
      keyValue(doc, 'Monthly Price', `₹ ${plan.monthlyPrice.toLocaleString('en-IN')}`);
      keyValue(doc, 'Yearly Price', `₹ ${plan.yearlyPrice.toLocaleString('en-IN')}`);
      doc.moveDown(0.4);
      doc.font('Helvetica').fillColor('#475569').fontSize(10).text('Plan Inclusions:');
      doc.moveDown(0.2);
      plan.features.forEach((f) => {
        doc.fillColor('#0f172a').fontSize(10).text(`  •  ${f}`);
      });
    }
    doc.moveDown(0.8);

    section(doc, 'Primary Administrator');
    keyValue(doc, 'Name', agreement.primaryAdminName);
    keyValue(doc, 'Email', agreement.primaryAdminEmail);
    doc.moveDown(0.8);

    section(doc, 'Declaration');
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#334155')
      .text(
        `I, ${agreement.signedBy ?? agreement.primaryAdminName}, on behalf of ${agreement.firmName}, ` +
          `agree to the terms of the FinBridge Platform Subscription Agreement and confirm that ` +
          `I am authorised to bind the firm to the ${plan?.name ?? planCode} plan. I consent to ` +
          `the creation of a tenant workspace, an administrator user account, and the activation ` +
          `of the subscription on the chosen plan. The information provided above is true, ` +
          `complete, and accurate to the best of my knowledge.`,
        { align: 'justify' },
      );
    doc.moveDown(1.2);

    section(doc, 'Signature');
    doc.font('Helvetica-Oblique').fontSize(18).fillColor('#1e293b').text(agreement.signedBy ?? agreement.primaryAdminName);
    doc
      .strokeColor('#94a3b8')
      .lineWidth(0.8)
      .moveTo(64, doc.y + 4)
      .lineTo(280, doc.y + 4)
      .stroke();
    doc.moveDown(0.4);
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#64748b')
      .text(`Signed on: ${(agreement.signedAt ?? new Date()).toUTCString()}`);

    doc.moveDown(2);
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#94a3b8')
      .text(
        'This agreement is electronically generated. The presence of a typed name above ' +
          'constitutes a digital signature per the IT Act, 2000.',
        { align: 'center' },
      );

    doc.end();
  });
}

function section(doc: PDFKit.PDFDocument, label: string): void {
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a').text(label);
  doc.moveDown(0.3);
  doc
    .strokeColor('#cbd5e1')
    .lineWidth(0.5)
    .moveTo(64, doc.y)
    .lineTo(531, doc.y)
    .stroke();
  doc.moveDown(0.4);
}

function keyValue(doc: PDFKit.PDFDocument, key: string, value: string): void {
  const y = doc.y;
  doc.font('Helvetica').fontSize(10).fillColor('#64748b').text(key, 64, y, { width: 140, continued: false });
  doc.font('Helvetica').fontSize(10).fillColor('#0f172a').text(value, 210, y, { width: 321 });
  doc.moveDown(0.4);
}
