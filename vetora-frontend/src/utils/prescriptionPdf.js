import { formatDoctorName } from './doctorName';
import { formatVisitDate } from './dateFormat';

// Doctor-typed text ends up inside an HTML document, so escape it first.
const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildPrescriptionHtml = (prescriptions, ownerName) => {
  const first = prescriptions[0];
  const generated = formatVisitDate(new Date().toISOString().split('T')[0]);

  const rows = prescriptions
    .map(
      (p, i) => `
      <div class="item">
        <div class="item-head">
          <span class="no">${i + 1}</span>
          <span class="med">${esc(p.medicationName)}</span>
        </div>
        <table>
          <tr><td class="k">Dosage</td><td>${esc(p.dosage)}</td></tr>
          <tr><td class="k">Frequency</td><td>${esc(p.frequency)}</td></tr>
          <tr><td class="k">Duration</td><td>${esc(p.duration)}</td></tr>
          ${p.instructions ? `<tr><td class="k">Instructions</td><td>${esc(p.instructions)}</td></tr>` : ''}
          <tr><td class="k">Prescribed by</td><td>${esc(formatDoctorName(p.doctorName))}</td></tr>
          <tr><td class="k">Date</td><td>${esc(formatVisitDate(p.prescribedDate?.split('T')[0]))}</td></tr>
        </table>
      </div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Prescription - ${esc(first.petName)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1f2937; margin: 0; padding: 32px; }
  .header { border-bottom: 3px solid #059669; padding-bottom: 12px; margin-bottom: 20px; }
  .brand { font-size: 26px; font-weight: bold; color: #059669; }
  .sub { font-size: 12px; color: #6b7280; }
  h2 { font-size: 18px; margin: 0 0 12px; }
  .meta { display: flex; gap: 40px; margin-bottom: 20px; font-size: 14px; }
  .meta div span { display: block; font-size: 11px; color: #6b7280; text-transform: uppercase; }
  .item { border: 1px solid #d1d5db; border-radius: 8px; padding: 14px 16px; margin-bottom: 14px; page-break-inside: avoid; }
  .item-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .no { background: #059669; color: #fff; width: 24px; height: 24px; border-radius: 50%; text-align: center; line-height: 24px; font-size: 13px; }
  .med { font-size: 16px; font-weight: bold; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  td { padding: 3px 0; vertical-align: top; }
  td.k { width: 130px; color: #6b7280; }
  .footer { margin-top: 28px; font-size: 11px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 8px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="header">
    <div class="brand">Vetora</div>
    <div class="sub">Veterinary Appointment &amp; Pet Healthcare Management</div>
  </div>
  <h2>Prescription</h2>
  <div class="meta">
    <div><span>Pet</span>${esc(first.petName)}${first.petSpecies ? ` (${esc(first.petSpecies)})` : ''}</div>
    ${ownerName ? `<div><span>Owner</span>${esc(ownerName)}</div>` : ''}
    <div><span>Generated</span>${esc(generated)}</div>
  </div>
  ${rows}
  <div class="footer">Generated from the Vetora system. Follow the veterinarian's instructions and contact your vet if you have any concerns.</div>
</body>
</html>`;
};

// Opens a print-ready page; choose "Save as PDF" in the print dialog.
export const downloadPrescriptionPdf = (prescriptions, ownerName) => {
  if (!prescriptions || prescriptions.length === 0) return false;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(buildPrescriptionHtml(prescriptions, ownerName));
  doc.close();

  const cleanup = () => setTimeout(() => iframe.remove(), 1000);
  iframe.contentWindow.onafterprint = cleanup;
  setTimeout(() => {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
    // fallback cleanup if onafterprint never fires
    setTimeout(() => iframe.isConnected && iframe.remove(), 60000);
  }, 300);
  return true;
};