// Kantinepot – Google Apps Script
// Plak dit in Extensies > Apps Script (bestand Code.gs) van een lege Google Sheet.

const SPELERS = ['Jannes', 'Alex', 'Jesper', 'Jonas', 'Jelle', 'Nick', 'Pieter', 'Lander', 'Emma', 'Ward', 'Sander', 'Bas'];
const PRIJZEN = [2, 2.5, 3, 4];
const TYPES = { d: 'Drankje', pay: 'Betaling', adj: 'Beginsaldo', kan: 'Afdracht' };
const REV = { Drankje: 'd', Betaling: 'pay', Beginsaldo: 'adj', Afdracht: 'kan', Ploegpot: 'pot' };
const OV_VERSIE = 'v2'; // verhoog om het tabblad Overzicht opnieuw op te bouwen
const EUR = '€ #,##0.00';

// Zonder parameters: de web-app zelf (blijft werken op de /exec-link).
// Met ?api=getData&code=... of via POST: JSON voor de app op GitHub Pages.
function doGet(e) {
  setup_();
  const p = (e && e.parameter) || {};
  if (p.api === 'getData') return json_(call_(p.code, 'getData', []));
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Kantinepot')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// POST-body (text/plain): {"code": "...", "fn": "addEntry", "args": [...]}
function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Ongeldig verzoek' }); }
  return json_(call_(req && req.code, req && req.fn, req && req.args));
}

// Aangeroepen door de /exec-versie via google.script.run.
// Dit is de enige publieke functie: alle andere eindigen op _ en zijn niet rechtstreeks aan te roepen.
function rpc(code, fn, args) {
  return call_(code, fn, args);
}

const API_ = { getData: getData_, addEntry: addEntry_, deleteEntry: deleteEntry_, addPlayer: addPlayer_, renamePlayer: renamePlayer_, setHidden: setHidden_ };

function call_(code, fn, args) {
  if (!codeOk_(code)) {
    Utilities.sleep(1000); // remt het raden van de code af
    return { ok: false, codeError: true, error: 'Verkeerde teamcode' };
  }
  const f = API_[fn];
  if (!f) return { ok: false, error: 'Onbekende actie' };
  if (fn === 'getData') setup_();
  try { return { ok: true, data: f.apply(null, Array.isArray(args) ? args : []) }; }
  catch (err) { return { ok: false, error: String(err && err.message || err).replace(/^Error:\s*/, '') }; }
}

// ---------- teamcode ----------
// Bewaard in Projectinstellingen > Scripteigenschappen als TEAM_CODE.
// Zolang er geen code is ingesteld, werkt de app zonder code.

function codeOk_(code) {
  const want = PropertiesService.getScriptProperties().getProperty('TEAM_CODE');
  if (!want) return true;
  return norm_(code) === norm_(want);
}

function norm_(s) { return String(s || '').trim().toLowerCase(); }

function setTeamCode() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Teamcode instellen', 'Nieuwe teamcode (minstens 6 tekens). Laat leeg om de code uit te schakelen.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const code = r.getResponseText().trim();
  const props = PropertiesService.getScriptProperties();
  if (!code) { props.deleteProperty('TEAM_CODE'); ui.alert('Teamcode uitgeschakeld. Iedereen met de link kan de app gebruiken.'); return; }
  if (code.length < 6) { ui.alert('Kies een code van minstens 6 tekens.'); return; }
  props.setProperty('TEAM_CODE', code);
  ui.alert('Teamcode ingesteld. Iedereen moet ze één keer ingeven in de app.');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Kantinepot')
    .addItem('Bladen klaarzetten', 'setup')
    .addItem('Teamcode instellen', 'setTeamCode')
    .addToUi();
}

// Eén keer uitvoeren vanuit de editor (of via het menu Kantinepot).
function setup() { setup_(); }

function setup_() {
  const ss = SpreadsheetApp.getActive();

  let sp = ss.getSheetByName('Spelers');
  if (!sp) {
    sp = ss.insertSheet('Spelers');
    sp.getRange(1, 1, 1, 2).setValues([['Naam', 'Verborgen']]).setFontWeight('bold');
    sp.getRange(2, 1, SPELERS.length, 2).setValues(SPELERS.map(n => [n, false]));
    sp.setFrozenRows(1);
    sp.setColumnWidth(1, 160);
  }

  let lg = ss.getSheetByName('Log');
  if (!lg) {
    lg = ss.insertSheet('Log');
    lg.getRange(1, 1, 1, 7).setValues([['ID', 'Tijdstip', 'Type', 'Speler', 'Bedrag', 'Methode', 'Notitie']]).setFontWeight('bold');
    lg.setFrozenRows(1);
    lg.getRange('A:A').setNumberFormat('@');
    lg.getRange('B:B').setNumberFormat('dd/mm/yyyy hh:mm');
    lg.getRange('E:E').setNumberFormat(EUR);
    lg.setColumnWidth(2, 140);
  }

  let ov = ss.getSheetByName('Overzicht');
  if (ov && ov.getRange('A1').getNote() !== OV_VERSIE) { ss.deleteSheet(ov); ov = null; }
  if (!ov) {
    ov = ss.insertSheet('Overzicht', 0);
    const arr = f => '=ARRAYFORMULA(IF($A2:$A="","",' + f + '))';
    ov.getRange('A1:I1').setValues([['Speler', PRIJZEN[0], PRIJZEN[1], PRIJZEN[2], PRIJZEN[3], 'Verbruikt', 'Beginsaldo', 'Betaald', 'Open']]);
    ov.getRange('B1:E1').setNumberFormat('"Drankjes €"0.00');
    ov.getRange('A2').setFormula('=SORT(FILTER(Spelers!A2:A,Spelers!A2:A<>""))');
    ['B', 'C', 'D', 'E'].forEach(c =>
      ov.getRange(c + '2').setFormula(arr('COUNTIFS(Log!$D$2:$D,$A2:$A,Log!$C$2:$C,"Drankje",Log!$E$2:$E,' + c + '$1)')));
    ov.getRange('F2').setFormula(arr('SUMIFS(Log!$E$2:$E,Log!$D$2:$D,$A2:$A,Log!$C$2:$C,"Drankje")'));
    ov.getRange('G2').setFormula(arr('SUMIFS(Log!$E$2:$E,Log!$D$2:$D,$A2:$A,Log!$C$2:$C,"Beginsaldo")'));
    ov.getRange('H2').setFormula(arr('SUMIFS(Log!$E$2:$E,Log!$D$2:$D,$A2:$A,Log!$C$2:$C,"Betaling")'));
    ov.getRange('I2').setFormula(arr('IF(F2:F+G2:G-H2:H>0,F2:F+G2:G-H2:H,0)'));
    ov.getRange('A1').setNote(OV_VERSIE);
    ov.getRange('K1:L1').setValues([['Kas', 'Bedrag']]);
    ov.getRange('K2:K8').setValues([['Totaal verbruikt (incl. beginsaldo)'], ['Betaald door spelers'], ['Overschot naar ploegpot'], ['Afgedragen aan kantine'], ['In kas (incl. ploegpot)'], ['Open bij spelers'], ['Nog te betalen aan kantine']]);
    ov.getRange('L2:L8').setFormulas([
      ['=SUM(F2:F)+SUM(G2:G)'], ['=SUM(H2:H)'], ['=SUMIFS(Log!E2:E,Log!C2:C,"Ploegpot")'],
      ['=SUMIFS(Log!E2:E,Log!C2:C,"Afdracht")'], ['=L3+L4-L5'], ['=SUM(I2:I)'], ['=L2-L5']]);
    ov.getRange('F:I').setNumberFormat(EUR);
    ov.getRange('L:L').setNumberFormat(EUR);
    ov.getRange('A1:L1').setFontWeight('bold');
    ov.setFrozenRows(1);
    ov.setColumnWidth(1, 140);
    ov.setColumnWidth(11, 250);
  }

  const leeg = ss.getSheets().find(s => ['Sheet1', 'Blad1'].includes(s.getName()) && s.getLastRow() === 0);
  if (leeg && ss.getSheets().length > 1) ss.deleteSheet(leeg);
}

// ---------- acties (via call_) ----------

function getData_() {
  const ss = SpreadsheetApp.getActive();
  const sp = ss.getSheetByName('Spelers').getDataRange().getValues().slice(1).filter(r => r[0] !== '');
  const lg = ss.getSheetByName('Log').getDataRange().getValues().slice(1).filter(r => r[0] !== '');
  return {
    players: sp.map(r => ({ name: String(r[0]), hidden: r[1] === true })),
    entries: lg.map(r => ({
      id: String(r[0]),
      ts: r[1] instanceof Date ? r[1].getTime() : 0,
      t: REV[r[2]] || '?',
      p: String(r[3]),
      v: Number(r[4]) || 0,
      m: r[5] === 'Ploegrekening' ? 'rek' : 'cash',
      n: String(r[6] || '')
    }))
  };
}

function addEntry_(e) {
  const type = TYPES[e && e.t];
  const v = Math.round(Number(e.v) * 100) / 100;
  if (!type || !isFinite(v) || v === 0) throw new Error('Ongeldige invoer');
  if (e.t === 'd' && PRIJZEN.indexOf(v) < 0) throw new Error('Onbekende prijs');
  if (e.t !== 'adj' && v < 0) throw new Error('Bedrag moet positief zijn');
  if (e.t !== 'kan' && !playerRow_(e.p)) throw new Error('Onbekende speler');
  return withLock_(() => {
    const lg = sheet_('Log');
    if (findRow_(lg, 'A', e.id) || findRow_(lg, 'A', e.id + '-pot')) return; // al opgeslagen (dubbele verzending)
    if (e.t === 'pay') {
      // Wat boven het openstaande bedrag betaald wordt, gaat naar de ploegpot.
      const open = Math.max(0, openVan_(e.p));
      const deel = Math.min(v, open), rest = Math.round((v - deel) * 100) / 100;
      const meth = e.m === 'rek' ? 'Ploegrekening' : 'Cash';
      if (deel > 0) lg.appendRow([safe_(e.id), new Date(), 'Betaling', safe_(e.p), deel, meth, '']);
      if (rest > 0) lg.appendRow([safe_(e.id + '-pot'), new Date(), 'Ploegpot', safe_(e.p), rest, meth, 'Overschot']);
      return;
    }
    lg.appendRow([
      safe_(e.id), new Date(), type, e.t === 'kan' ? '' : safe_(e.p), v,
      e.t === 'pay' ? (e.m === 'rek' ? 'Ploegrekening' : 'Cash') : '',
      safe_(String(e.n || '').slice(0, 60))
    ]);
  });
}

function deleteEntry_(id) {
  return withLock_(() => {
    const lg = sheet_('Log');
    [String(id) + '-pot', String(id)].forEach(x => { const r = findRow_(lg, 'A', x); if (r) lg.deleteRow(r); });
  });
}

function addPlayer_(name) {
  name = String(name || '').trim().slice(0, 40);
  if (!name) throw new Error('Geen naam');
  return withLock_(() => {
    if (playerRow_(name)) throw new Error(name + ' bestaat al');
    sheet_('Spelers').appendRow([safe_(name), false]);
  });
}

function renamePlayer_(oud, nieuw) {
  nieuw = String(nieuw || '').trim().slice(0, 40);
  if (!nieuw) throw new Error('Geen naam');
  return withLock_(() => {
    const r = playerRow_(oud);
    if (!r) throw new Error('Speler niet gevonden');
    if (nieuw.toLowerCase() !== String(oud).toLowerCase() && playerRow_(nieuw)) throw new Error(nieuw + ' bestaat al');
    sheet_('Spelers').getRange(r, 1).setValue(safe_(nieuw));
    const lg = sheet_('Log');
    if (lg.getLastRow() > 1) lg.getRange(2, 4, lg.getLastRow() - 1, 1).createTextFinder(String(oud)).matchEntireCell(true).matchCase(true).replaceAllWith(nieuw);
  });
}

function setHidden_(name, hidden) {
  return withLock_(() => {
    const r = playerRow_(name);
    if (r) sheet_('Spelers').getRange(r, 2).setValue(hidden === true);
  });
}

// ---------- hulpfuncties ----------

function openVan_(name) {
  const rows = sheet_('Log').getDataRange().getValues().slice(1);
  let o = 0;
  rows.forEach(r => {
    if (String(r[3]).toLowerCase() !== String(name).toLowerCase()) return;
    const v = Number(r[4]) || 0;
    if (r[2] === 'Drankje' || r[2] === 'Beginsaldo') o += v;
    else if (r[2] === 'Betaling') o -= v;
  });
  return Math.round(o * 100) / 100;
}

function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { fn(); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  return getData_();
}

function findRow_(sh, col, value) {
  if (sh.getLastRow() < 2) return 0;
  const c = sh.getRange(col + '2:' + col + sh.getLastRow()).createTextFinder(String(value)).matchEntireCell(true).matchCase(true).findNext();
  return c ? c.getRow() : 0;
}

function playerRow_(name) {
  const sh = sheet_('Spelers');
  if (sh.getLastRow() < 2) return 0;
  const names = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  const i = names.findIndex(r => String(r[0]).toLowerCase() === String(name).toLowerCase());
  return i < 0 ? 0 : i + 2;
}

// Voorkomt dat tekst als formule wordt geïnterpreteerd.
function safe_(s) {
  s = String(s);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
