// Sample data for demo mode only (?demo). Never written to the real database.
export function seed() {
  const today = new Date();
  const d = days => new Date(today.getTime() + days * 864e5).toISOString().slice(0, 10);
  return {
    clients: [
      { id: 'c1', Title: 'מכון ויצמן למדע', ClientType: 'מחקר', City: 'רחובות', Phone: '', Email: 'billing@example.com' },
      { id: 'c2', Title: 'מרכז רפואי מאיר', ClientType: 'בית חולים', City: 'כפר סבא', Phone: '', Email: 'billing@example.com' },
      { id: 'c3', Title: 'לקוח לדוגמה בע״מ', ClientType: 'תעשייה', City: 'חיפה', Phone: '', Email: '' },
    ],
    contacts: [
      { id: 'p1', ClientId: 'c1', Title: 'איש קשר לדוגמה', Role: 'מהנדס מתקנים', IsPrimary: true },
      { id: 'p2', ClientId: 'c2', Title: 'מחלקת הנדסה', Role: 'הנדסה', IsPrimary: true },
    ],
    units: [
      { id: 'u1', ClientId: 'c1', Title: 'מנדף ביולוגי', UnitType: 'מנדף ביולוגי', Building: 'זיסמן', Room: '104', Serial: 'BSC-7446', Standard: 'EN 12469', LastTest: d(-300), ValidUntil: d(65), Result: 'תקין' },
      { id: 'u2', ClientId: 'c1', Title: 'מנדף כימי', UnitType: 'מנדף כימי', Building: 'זיסמן', Room: '318', Serial: 'FH-60', Standard: 'ת"י 1839', LastTest: d(-380), ValidUntil: d(-15), Result: 'תקין' },
      { id: 'u3', ClientId: 'c2', Title: 'חדר ניתוח 3', UnitType: 'חדר נקי', Building: 'בניין ראשי', Room: 'ח.נ. 3', Serial: '', Standard: 'AC-01', LastTest: d(-200), ValidUntil: d(165), Result: 'תקין' },
    ],
    instruments: [
      { id: 'i1', Title: 'מונה חלקיקים TSI AeroTrak', Serial: '9350-03', CalibUntil: '2027-01-20' },
      { id: 'i2', Title: 'SUTO S600', Serial: '', CalibUntil: d(200) },
    ],
    quotes: [{ id: 'q1', Number: '50112', Kind: 'service', ClientId: 'c2', Title: 'בדיקות תקופתיות – חדרי ניתוח', QuoteDate: d(-20), Status: 'הזמנה התקבלה', PoNumber: '4500123', Lines: [], Notes: [], Amount: 4800 }],
    activities: [], leads: [], tasks: [], jobs: [{ id: 'w1', Type: 'work', Title: 'בדיקה שנתית – מנדפים', ClientId: 'c1', QuoteId: '', Date: d(0), Time: '09:00', Tech: 'ולרי אברמוב', Tech2: '', Status: 'משובצת', Notes: 'לתאם כניסה עם אחראי הבניין', UnitIds: ['u1', 'u2'] }], catalog: [], settings: [],
  };
}
