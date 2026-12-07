// Fixed quote stencils (שטנץ) — one fixed wording per test type. Prices are defaults and can be changed per quote.
export const STENCILS = [
  {
    sku: 'LAF-01', title: 'בדיקה והסמכה למנדף למינרי – לפי ISO 14644-1 ו-ISO 14644-3', unit: 'יח׳', price: 500,
    details: [
      'בדיקת חדירות למסנן HEPA (Filter Integrity Test) באמצעות מחולל אירוסול ופוטומטר, לרבות סריקת פני המסנן והמסגרת.',
      'מדידת מהירות זרימת האוויר באזור העבודה ובדיקת אחידות הזרימה (Airflow Velocity and Uniformity).',
      'ספירת חלקיקים באזור העבודה (Particle Count) וסיווג ניקיון האוויר לפי ISO 14644-1, לרמת ISO Class 5.',
      'בדיקת כיווני זרימת האוויר באמצעות עשן (Smoke Pattern Test), לאימות זרימה חד-כיוונית באזור העבודה.',
      'בדיקה חזותית ותפעולית של המנדף ורכיביו.',
      'הדבקת תג שמישות והפקת דוח בדיקה.',
    ],
  },
  {
    sku: 'BSC-01', title: 'בדיקה שנתית למנדף ביולוגי – לפי EN 12469', unit: 'יח׳', price: 400, serial: true,
    details: [
      'בדיקת חדירות למסנני HEPA (Filter Integrity Test) באמצעות מחולל אירוסול ופוטומטר, לרבות סריקת פני המסנן והמסגרת.',
      'מדידת מהירות האוויר באזור העבודה (Downflow Velocity).',
      'מדידת מהירות זרימת האוויר בפתח המנדף (Inflow Velocity).',
      'בדיקת דפוסי זרימת האוויר באמצעות עשן (Smoke Pattern Test).',
      'בדיקה חזותית ותפעולית של המנדף ומצבו הכללי.',
      'הדבקת תג שמישות והפקת דוח בדיקה.',
    ],
  },
  {
    sku: 'FH-01', title: 'בדיקה שנתית למנדף כימי – לפי ת"י 1839', unit: 'יח׳', price: 280,
    details: [
      'מדידת מהירות האוויר בפתח המנדף (Face Velocity) בפתיחה מלאה ובפתיחה של 30 ס"מ. דרישת התקן: 0.50 מ\'/ש\' לפחות.',
      'בדיקת כיווני זרימת האוויר באמצעות עשן (Smoke Test), לאימות יניקה פנימה ומניעת פליטה לחלל החדר.',
      'בדיקה חזותית ותפעולית של המנדף, החלון הקדמי ורכיבי ההפעלה.',
      'הדבקת תג שמישות והפקת דוח בדיקה לכל מנדף.',
    ],
  },
  {
    sku: 'HEPA-01', title: 'בדיקת חדירות למסנני HEPA (Filter Integrity Test)', unit: 'מסנן', price: 500,
    details: [
      'תקן: ISO 14644-3 – Installed Filter System Leakage Test.',
      'אתגר אירוסול (Aerosol Challenge) PAO ופוטומטר (Aerosol Photometer).',
      'בדיקת סריקה (Scan Test) בכל מקום שיש אליו גישה.',
      'בדיקת חדירות כוללת (Overall Leak Test) בבתי מסנן BIBO ובמסננים ללא גישה, דרך פתחי הבדיקה וללא פתיחת בית המסנן.',
      'קריטריון קבלה (Acceptance Criterion) עד 0.01% או לפי מפרט המתקן.',
      'תג שמישות ודוח לכל נקודת בדיקה.',
    ],
  },
  { sku: 'TRV-01', title: 'נסיעות', unit: 'קומפלט', price: 300, details: [] },
];

export const VAT = 0.18;

export const QUOTE_STATUSES = ['טיוטה', 'נשלחה', 'אושרה', 'הזמנה התקבלה', 'בביצוע', 'הושלמה', 'חשבונית הופקה', 'נדחתה'];

export function totals(lines = [], discountPct = 0) {
  const d = 1 - (Number(discountPct) || 0) / 100;
  const rows = lines.map(l => {
    const price = Math.round((Number(l.price) || 0) * d * 100) / 100; // discount folded into each line
    return { ...l, unitPrice: price, sum: Math.round(price * (Number(l.qty) || 0) * 100) / 100, costSum: (Number(l.cost) || 0) * (Number(l.qty) || 0) };
  });
  const net = rows.reduce((a, r) => a + r.sum, 0);
  const cost = rows.reduce((a, r) => a + r.costSum, 0);
  const vat = Math.round(net * VAT * 100) / 100;
  return { rows, net, vat, gross: Math.round((net + vat) * 100) / 100, cost, profit: net - cost, margin: net ? (net - cost) / net : 0 };
}

export const ils = n => { const v = Number(n) || 0; const frac = Math.round(v * 100) % 100 !== 0; return '₪ ' + v.toLocaleString('he-IL', { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 }); };
