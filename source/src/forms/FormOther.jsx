// Non-test forms: הוראת עבודה, 12-01 חיטוי במי חמצן, 14-01 אישור ביצוע עבודה (same sections as the paper forms, version 2.0)
import { Section, F, Choice, DetailsSection, SignBlock, Signature } from './common.jsx';
import { fmtDate } from '../lib/util.js';

// ---------- הוראת עבודה ----------
export function FormWO({ d, set, db, job }) {
  const quotes = db.quotes.filter(q => q.ClientId === job.ClientId);
  const rows = Math.max(4, +d.WoRows || 4);
  const fromQuote = id => {
    const q = db.quotes.find(x => x.id === id); if (!q) return;
    set('QuoteId', id); set('QuoteNo', q.Number || q.HypQuote || ''); if (q.PoNumber) set('PoNo', q.PoNumber);
    const L = (q.Lines || []).filter(l => l.title);
    L.forEach((l, i) => { set(`wo${i}Type`, l.title); set(`wo${i}Qty`, String(l.qty ?? '')); set(`wo${i}Desc`, [l.serial, ...(l.details || [])].filter(Boolean).join(' · ')); });
    set('WoRows', Math.max(4, L.length));
  };
  return (
    <>
      <Section n="" title="סוג ההוראה">
        <div className="row" style={{ gap: 14, flexWrap: 'wrap' }}><Choice options={['שירות', 'התקנה', 'אספקה']} value={d.WoType} onChange={v => set('WoType', v)} /><div style={{ maxWidth: 240 }}><F label="הוראת עבודה מספר" value={d.WoNo} onChange={v => set('WoNo', v)} /></div></div>
      </Section>
      <DetailsSection d={d} set={set} title="פרטי המזמין" fields={[['Client', 'שם החברה'], ['Contact', 'שם המזמין'], ['Phone', 'טלפון'], ['QuoteNo', 'מספר הצעת מחיר'], ['PoNo', 'מספר הזמנה'], ['Email', 'דוא״ל']]} />
      {quotes.length > 0 && <div className="card noprint" style={{ marginBottom: 12 }}><label className="ff-f"><span>מילוי אוטומטי מהצעת מחיר (ממלא מספרים ושורות עבודה)</span><select className="f" value={d.QuoteId || ''} onChange={e => fromQuote(e.target.value)}><option value="">בחירת הצעה…</option>{quotes.map(q => <option key={q.id} value={q.id}>{q.Number || 'טיוטה'} · {fmtDate(q.Date || q.Created)} · {q.Status || ''}</option>)}</select></label></div>}
      <Section n="2" title="פרטי אתר העבודה">
        <div className="noprint" style={{ marginBottom: 8 }}><button type="button" className="btn w" onClick={() => { set('SiteContact', d.Contact || ''); set('SitePhone', d.Phone || ''); set('SiteEmail', d.Email || ''); }}>כמו המזמין</button></div>
        <div className="ff-grid">{[['SiteContact', 'איש קשר'], ['SitePhone', 'טלפון'], ['SiteEmail', 'דוא״ל'], ['Address', 'כתובת'], ['Building', 'בניין'], ['Floor', 'קומה'], ['Dept', 'מחלקה']].map(([k, l]) => <F key={k} label={l} value={d[k]} onChange={v => set(k, v)} />)}</div>
      </Section>
      <Section n="3" title="הכנה וביצוע">
        <div className="ff-grid"><F label='הוכן ע"י' value={d.PreparedBy ?? d.TechName} onChange={v => set('PreparedBy', v)} /><F label="מולא בתאריך" type="date" value={d.TestDate} onChange={v => set('TestDate', v)} /><F label="תאריך ביצוע" type="date" value={d.ExecDate} onChange={v => set('ExecDate', v)} /></div>
      </Section>
      <Section n="4" title="פירוט העבודה">
        <table className="t ff-t"><thead><tr><th>#</th><th>סוג הבדיקה / העבודה</th><th>כמות</th><th>תיאור העבודה</th></tr></thead><tbody>
          {Array.from({ length: rows }, (_, i) => <tr key={i}><td>{i + 1}</td><td><input className="f" value={d[`wo${i}Type`] || ''} onChange={e => set(`wo${i}Type`, e.target.value)} /></td><td style={{ width: 90 }}><input className="f" inputMode="numeric" value={d[`wo${i}Qty`] || ''} onChange={e => set(`wo${i}Qty`, e.target.value)} /></td><td><input className="f" value={d[`wo${i}Desc`] || ''} onChange={e => set(`wo${i}Desc`, e.target.value)} /></td></tr>)}
        </tbody></table>
        <button type="button" className="btn w noprint" style={{ marginTop: 8 }} onClick={() => set('WoRows', rows + 1)}>+ שורה</button>
      </Section>
      <Section n="5" title="דרישות מיוחדות / ציוד בדיקה / חומרים נלווים"><textarea className="f" rows={3} style={{ width: '100%' }} value={d.Special || ''} onChange={e => set('Special', e.target.value)} /></Section>
      <Section n="6" title="אישור">
        <div className="ff-grid"><SignBlock d={d} set={set} nameKey="ClientSignName" sigKey="ClientSig" nameLabel="שם הלקוח" sigLabel="חתימת הלקוח" /><SignBlock d={d} set={set} nameKey="ApproverName" sigKey="ApproverSig" nameLabel="שם המאשר" sigLabel="חתימת המאשר" /></div>
      </Section>
    </>
  );
}

// ---------- 12-01 חיטוי במי חמצן ----------
export function Form1201({ d, set }) {
  return (
    <>
      <DetailsSection d={d} set={set} title="פרטי הנמען" fields={[['TestDate', 'תאריך', null, 'date'], ['Client', 'לכבוד'], ['Contact', 'לידי'], ['Phone', 'טלפון נייד'], ['Fax', 'פקס'], ['Email', 'דוא״ל']]} />
      <DetailsSection n="2" d={d} set={set} title="פרטי החיטוי" fields={[['DisDate', 'החיטוי יבוצע בתאריך', null, 'date'], ['DisTime', 'בשעה', null, 'time'], ['UnitNo', 'מספר יחידה / חדר'], ['DisType', 'סוג'], ['Address', 'רחוב'], ['Building', 'בניין'], ['Floor', 'קומה'], ['Room', 'חדר']]} />
      <Section n="3" title="אחריות">
        <p style={{ marginTop: 0 }}>תהליך החיטוי יבוצע ע"י טכנאי מוסמך מטעם PURE-AIR PROJECTS, ובמקביל באחריות המזמין עפ"י ההנחיות הבאות:</p>
        <ol style={{ margin: '0 0 10px', paddingInlineStart: 22, lineHeight: 1.8 }}>
          <li>מינוי אחראי למהלך החיטוי.</li>
          <li>לוודא כי אין פעילות ו/או לא יהיו נוכחים בחדר / בקרבת היחידה בזמן החיטוי.</li>
          <li>לוודא כי כל הגורמים הקשורים לחיטוי מעודכנים בנושא.</li>
          <li>חתימה על הטפסים הנדרשים.</li>
        </ol>
        <p><b>החיטוי יתבצע רק לאחר חתימה על טופס זה, המהווה אישור לביצוע החיטוי.</b></p>
        <div className="ff-grid"><SignBlock d={d} set={set} nameKey="ApproverName" sigKey="ApproverSig" nameLabel="שם המאשר" sigLabel="חתימת המאשר" /></div>
      </Section>
      <Section n="4" title="אזהרות ואמצעי בטיחות">
        <ol style={{ margin: 0, paddingInlineStart: 22, lineHeight: 1.8 }}>
          <li>אין לשאוף את אדי המוצר.</li>
          <li>במידה ויש צורך להיכנס לחדר בזמן החיטוי, יש ללבוש ציוד מגן נשימתי כגון מסכת מגן בדרגת P1 או P2.</li>
          <li>יש ללבוש כפפות וציוד מגן רלוונטי לפני הטיפול בחומר.</li>
          <li>במקרה של מגע עם העיניים, יש לשטוף במים קרים עד להקלה, כ־10–15 דקות.</li>
          <li>במקרה של בליעת החומר, יש להתפנות למרפאה ולהביא צילום של תווית הבקבוק.</li>
        </ol>
        <p style={{ marginBottom: 0 }}>בכבוד רב,<br />מחלקת אבטחת איכות<br />PURE-AIR PROJECTS</p>
      </Section>
    </>
  );
}

// ---------- 14-01 אישור ביצוע עבודה ----------
const KINDS = ['מנדף כימי', 'מנדף למינרי', 'מנדף ביולוגי', 'עמדת שאיבה', 'חדר נקי', 'איתור תקלה'];
const kindOf = j => {
  if (j.FormType === '10-01') return 'מנדף ביולוגי';
  if (j.FormType === '09-01') return 'מנדף למינרי';
  if (j.FormType === '08-01') return 'חדר נקי';
  if (j.FormType === '11-01') return /שאיבה|יניקה/.test(j.Data?.DevType || '') ? 'עמדת שאיבה' : 'מנדף כימי';
  return '';
};
export function Form1401({ d, set, db, job }) {
  let used = 0; for (let i = 0; i < 40; i++) if (d[`wc${i}Kind`] || d[`wc${i}Note`]) used = i + 1;
  const rows = Math.max(used + 1, 3, +d.WcRows || 0);
  const date = d.ExecDate || d.TestDate;
  const done = db.jobs.filter(j => j.Type === 'fieldform' && j.ClientId === job.ClientId && kindOf(j) && j.Data?.TestDate === date);
  const fill = () => {
    done.forEach((j, i) => { set(`wc${i}Kind`, kindOf(j)); set(`wc${i}Note`, [j.Data?.DevType && j.FormType === '11-01' ? j.Data.DevType : '', j.Data?.UnitNo && 'מס׳ ' + j.Data.UnitNo, j.Data?.Room && 'חדר ' + j.Data.Room, j.Data?.Conclusion].filter(Boolean).join(' · ')); });
    set('WcRows', done.length + 1);
  };
  return (
    <>
      <DetailsSection d={d} set={set} title="פרטי הלקוח" fields={[['Client', 'שם החברה'], ['Contact', 'איש קשר'], ['Phone', 'טלפון'], ['Address', 'כתובת האתר']]} />
      <Section n="2" title="פרטי העבודה">
        <div className="ff-grid">
          <F label="מספר הזמנת עבודה" value={d.WoNo} onChange={v => set('WoNo', v)} />
          <div className="ff-f"><span>מתוך הזמנת מסגרת</span><Choice small options={['כן', 'לא']} value={d.Framework} onChange={v => set('Framework', v)} /></div>
          <F label="תאריך ביצוע" type="date" value={date} onChange={v => set('ExecDate', v)} />
          <F label="טכנאי / בודק" value={d.TechName} onChange={v => set('TechName', v)} />
        </div>
      </Section>
      <Section n="3" title="העבודות שבוצעו">
        {job.ClientId && <div className="noprint" style={{ marginBottom: 8 }}><button type="button" className="btn" disabled={!done.length} onClick={fill}>{done.length ? `מילוי אוטומטי מ־${done.length} טפסי הבדיקה של היום` : 'אין טפסי בדיקה של הלקוח בתאריך הזה'}</button></div>}
        <div className="ff-list">{Array.from({ length: rows }, (_, i) => <div className="ff-li" key={i} style={{ gridTemplateColumns: '30px 1fr' }}><b>{i + 1}</b><Choice small options={KINDS} value={d[`wc${i}Kind`]} onChange={v => set(`wc${i}Kind`, v)} /><span /><input className="f" placeholder="הערות (מס׳ יחידה, חדר…)" value={d[`wc${i}Note`] || ''} onChange={e => set(`wc${i}Note`, e.target.value)} /></div>)}</div>
        <button type="button" className="btn w noprint" style={{ marginTop: 8 }} onClick={() => set('WcRows', rows + 1)}>+ שורה</button>
      </Section>
      <Section n="4" title="אישור ביצוע">
        <p style={{ marginTop: 0 }}>הננו מאשרים כי העבודה בוצעה באתר בהתאם להזמנת העבודה, וכי כל הפריטים המפורטים לעיל נבדקו / הוסמכו ונמסרו ללקוח.</p>
        <label className="ff-f"><span>הערות</span><textarea className="f" rows={2} value={d.Notes || ''} onChange={e => set('Notes', e.target.value)} /></label>
      </Section>
      <Section n="5" title="אישור הלקוח">
        <div className="ff-grid"><F label="שם המאשר" value={d.ClientSignName} onChange={v => set('ClientSignName', v)} /><F label="תפקיד" value={d.ClientRole} onChange={v => set('ClientRole', v)} /><F label="תאריך" type="date" value={d.SignDate ?? date} onChange={v => set('SignDate', v)} /></div>
        <Signature label="חתימה" value={d.ClientSig} onChange={v => set('ClientSig', v)} />
        <p><b>אני מאשר/ת כי העבודה בוצעה בהתאם להזמנה וכי ניתן להפיק חשבונית לתשלום.</b></p>
        <p className="muted" style={{ fontSize: 13, marginBottom: 0 }}>חתימת הלקוח על טופס זה מהווה אישור לקבלת העבודה ולביצועה לשביעות רצונו. עם קבלת הטופס החתום תונפק חשבונית לתשלום בהתאם להצעת המחיר ו/או להזמנת העבודה המאושרת.</p>
      </Section>
    </>
  );
}
