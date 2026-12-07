// Cleanroom construction catalog. q = quantity formula from room dimensions.
// Prices are SAMPLE values — the company updates them in "קטלוג ומחירון".
export const FFU_AREA = 1.22 * 0.61; // 1220×610 FFU
export const LIGHT_AREA = 0.6 * 0.6; // 600×600 cleanroom light

export function roomQty(room) {
  const L = +room.L || 0, W = +room.W || 0, H = +room.H || 0, ffu = +room.ffu || 0, lights = +room.lights || 0;
  const floor = L * W, perim = 2 * (L + W), walls = perim * H;
  return {
    floor, ceiling: floor, perim, walls,
    corners: perim * 2 + 4 * H, // floor-wall + wall-ceiling + vertical corners
    tiles: Math.max(0, floor - ffu * FFU_AREA - lights * LIGHT_AREA),
    ffu, lights, openings: ffu + lights, one: 1,
  };
}

export const CHAPTERS = ['קירות', 'תקרה', 'רצפה', 'מיזוג ויחידות טיפול באוויר', 'סינון', 'בקרה והתראות', 'דלתות, חלונות ותאי העברה', 'חשמל ותאורה', 'ניקיון, בדיקות והסמכה'];

export const CATALOG = [
  ['W1', 'קירות', 'קיר גבס ירוק כפול על שלד מתכת', 'מ״ר', 'walls', 260, 340],
  ['W2', 'קירות', 'הדבקת לוחות HPL בעובי 3 מ״מ על קיר הגבס', 'מ״ר', 'walls', 210, 280],
  ['W3', 'קירות', 'קיר פנל סנדוויץ׳ לחדר נקי (חלופה לגבס + HPL)', 'מ״ר', null, 420, 560],
  ['W4', 'קירות', 'פרופיל קיעור מעוגל לפינות (רצפה, תקרה ופינות אנכיות)', 'מ״א', 'corners', 45, 70],
  ['W5', 'קירות', 'איטום מפרקים בסיליקון נגד עובש', 'קומפלט', 'one', 1800, 2600],
  ['C1', 'תקרה', 'תקרת טי־בר מאלומיניום עם אטמים', 'מ״ר', 'ceiling', 190, 260],
  ['C2', 'תקרה', 'אריח HPL בעובי 6 מ״מ לכיסוי תקרה', 'מ״ר', 'tiles', 230, 310],
  ['C3', 'תקרה', 'תפסנים לאריחים ואיטום היקפי של התקרה', 'קומפלט', 'one', 1500, 2200],
  ['C4', 'תקרה', 'פתחים ליחידות FFU ולגופי תאורה', 'יח׳', 'openings', 120, 180],
  ['F1', 'רצפה', 'הכנת תשתית ופילוס', 'מ״ר', 'floor', 70, 100],
  ['F2', 'רצפה', 'ריצוף PVC הומוגני בריתוך תפרים', 'מ״ר', 'floor', 210, 290],
  ['F3', 'רצפה', 'קיעור PVC רצפה־קיר', 'מ״א', 'perim', 60, 90],
  ['A1', 'מיזוג ויחידות טיפול באוויר', 'יחידת טיפול באוויר (יט״א) לפי תכנון', 'יח׳', 'one', 38000, 48000],
  ['A2', 'מיזוג ויחידות טיפול באוויר', 'תעלות, בידוד ומפזרים', 'קומפלט', 'one', 9000, 12500],
  ['A3', 'מיזוג ויחידות טיפול באוויר', 'גריל החזר עם מסנן קדם', 'יח׳', null, 450, 650],
  ['A4', 'מיזוג ויחידות טיפול באוויר', 'וסתי ספיקה ומדפי ויסות', 'קומפלט', 'one', 2500, 3600],
  ['H1', 'סינון', 'יחידת FFU עם מסנן HEPA H14', 'יח׳', 'ffu', 3800, 4900],
  ['H2', 'סינון', 'מסנני קדם ומסננים ביניים ליט״א', 'קומפלט', 'one', 1200, 1700],
  ['K1', 'בקרה והתראות', 'בקר ליחידות FFU', 'יח׳', 'one', 2800, 3900],
  ['K2', 'בקרה והתראות', 'מד הפרש לחצים', 'יח׳', null, 650, 950],
  ['K3', 'בקרה והתראות', 'חיישן טמפרטורה ולחות', 'יח׳', 'one', 750, 1100],
  ['K4', 'בקרה והתראות', 'לוח התראות ותצוגה', 'יח׳', 'one', 3500, 4800],
  ['D1', 'דלתות, חלונות ותאי העברה', 'דלת לחדר נקי עם חלון ומחזיר', 'יח׳', 'one', 5200, 6900],
  ['D2', 'דלתות, חלונות ותאי העברה', 'חלון צפייה שטוח כפול', 'יח׳', null, 1900, 2600],
  ['D3', 'דלתות, חלונות ותאי העברה', 'תא העברה עם נעילה הדדית (Pass Box)', 'יח׳', null, 6500, 8500],
  ['D4', 'דלתות, חלונות ותאי העברה', 'מקלחת אוויר (Air Shower)', 'יח׳', null, 24000, 31000],
  ['D5', 'דלתות, חלונות ותאי העברה', 'נעילה הדדית לדלתות (Interlock)', 'יח׳', null, 1600, 2300],
  ['E1', 'חשמל ותאורה', 'גוף תאורה שטוח אטום לחדר נקי', 'יח׳', 'lights', 650, 900],
  ['E2', 'חשמל ותאורה', 'שקע שקוע אטום', 'יח׳', null, 180, 260],
  ['E3', 'חשמל ותאורה', 'לוח חשמל והזנות', 'קומפלט', 'one', 4200, 5800],
  ['M1', 'ניקיון, בדיקות והסמכה', 'ניקיון לפני מסירה', 'קומפלט', 'one', 1500, 2200],
  ['M2', 'ניקיון, בדיקות והסמכה', 'בדיקות והסמכה לפי ISO 14644-1 ו-ISO 14644-3', 'קומפלט', 'one', 3500, 5000],
  ['M3', 'ניקיון, בדיקות והסמכה', 'תיק מסירה, שרטוטים ודוחות', 'קומפלט', 'one', 900, 1500],
].map(([sku, chapter, title, unit, q, cost, price]) => ({ sku, chapter, title, unit, q, cost, price }));

export const DEFAULT_FIXED_QTY = { A3: 2, K2: 1, D2: 1, E2: 4 };

// Build project quote lines from the catalog and room dims. Items with q=null use their fixed default qty.
export function buildProjectLines(room, catalog = CATALOG, wallType = 'gypsum') {
  const Q = roomQty(room);
  return catalog
    .filter(c => !(wallType === 'panel' && (c.sku === 'W1' || c.sku === 'W2')))
    .map(c => {
      let qty = c.q ? Q[c.q] : (DEFAULT_FIXED_QTY[c.sku] ?? 0);
      if (wallType === 'panel' && c.sku === 'W3') qty = Q.walls;
      return { sku: c.sku, chapter: c.chapter, title: c.title, unit: c.unit, qty: Math.round(qty * 10) / 10, cost: c.cost, price: c.price, details: [] };
    })
    .filter(l => l.qty > 0);
}
