import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addBusinessDays, businessDaysBetween, easter, holidays, isBusinessDay } from './days.js';
import { deliveriesOf, initials, moneyOf, planOfContract } from './plan.js';
import { PRESETS } from '../contracts/schedule.js';
import { kindOf } from '../intake/kickoff.js';
import { cleanUrl, isPublicAddress } from '../intake/safeFetch.js';
import { companyOf, platformOf, rootDomain } from '../intake/siteProbe.js';
import { colorsOf, fontsOf, logoOf, manualFacts } from '../intake/readBrand.js';

test('Colombian holidays and business days', () => {
  assert.equal(easter(2027), '2027-03-28'); assert.equal(easter(2026), '2026-04-05');
  for (const d of ['2027-01-01', '2027-01-11', '2027-03-22', '2027-03-25', '2027-03-26', '2027-05-10', '2027-05-31', '2027-06-07', '2027-12-08']) assert.ok(holidays(2027).has(d), d);
  assert.equal(isBusinessDay('2027-01-04'), true); assert.equal(isBusinessDay('2027-01-02'), false);
  assert.equal(addBusinessDays('2027-01-08', 1), '2027-01-12'); assert.equal(addBusinessDays('2027-01-01', 0), '2027-01-04');
  assert.equal(businessDaysBetween('2027-01-08', '2027-01-12'), 1); assert.equal(businessDaysBetween('2027-01-12', '2027-01-12'), 0);
});

const base = { 'valor.monto': '12.000.000', 'valor.moneda': 'COP', 'pago.cuota': '4.000.000', 'pago.frecuencia': 'mensualmente', 'plazo.meses': '3', 'plazo.inicio': '2027-02-01', objeto: 'estrategia e identidad' };
test('contract money: only when it adds up', () => {
  const m = moneyOf(base, null); assert.ok(!('problem' in m)); assert.deepEqual([m.totalAmount, m.installments, m.startMonth, m.issueDay], [12_000_000, 3, '2027-02', 1]);
  const usd = moneyOf({ ...base, 'valor.moneda': 'USD', 'valor.monto': '900', 'pago.cuota': '300' }, null); assert.ok(!('problem' in usd)); assert.equal(usd.totalAmount, 90_000); assert.equal(usd.issuerId, 'nicolas-us');
  assert.deepEqual(moneyOf({ ...base, 'pago.cuota': '5.000.000' }, null), { problem: 'installments' });
  assert.deepEqual(moneyOf({ ...base, 'pago.cuota': '50 % al iniciar y 50 % al entregar' }, null), { problem: 'installments' });
  assert.deepEqual(moneyOf({ ...base, 'valor.monto': '' }, null), { problem: 'amount' });
  assert.deepEqual(moneyOf({ ...base, 'pago.frecuencia': 'quincenalmente' }, null), { problem: 'installments' });
  const r = moneyOf({ ...base, 'valor.monto': '6.500.000', 'pago.cuota': '1.083.333', 'plazo.meses': '6' }, null); assert.ok(!('problem' in r)); assert.equal(r.installments, 6);
});
test('deliveries and plan from the schedule', () => {
  const s = PRESETS.brand3m('2027-02-01'); const d = deliveriesOf(s);
  assert.equal(d.length, 3); assert.equal(d[0]!.dueDate, '2027-02-26'); assert.equal(d[0]!.category, 'branding'); assert.equal(d[2]!.category, 'ai');
  const p = planOfContract(base, s); assert.equal(p.packs.length, 2); assert.equal(p.total!.amount, 12_000_000); assert.equal(p.title, 'Estrategia e identidad');
  assert.equal(initials('Blacky Meals'), 'BM'); assert.equal(initials('Quimiolab'), 'QUI'); assert.equal(initials('La Casa en el Aire'), 'CEA');
});
test('checklist items know what they ask for', () => {
  assert.deepEqual(['Datos de facturación y RUT', 'Lista de personas que aprueban', 'Logos y archivos de marca actuales', 'Productos, precios, clientes ideales y competidores', 'Accesos a redes sociales', 'Accesos al sitio web, dominio y hosting', 'Accesos a cuentas de pauta y Business Manager', 'Fotos, videos y material de producto'].map(kindOf),
    ['billing', 'approvers', 'logos', null, 'social', 'site', 'ads', null]);
});
test('the site reader never leaves the public web', () => {
  for (const bad of ['http://127.0.0.1', 'localhost', 'http://[::1]/', 'file:///etc/passwd', 'http://a.internal', 'https://x.co:8080', 'https://u:p@x.co', 'hola', '', 'http://2130706433/']) assert.equal(cleanUrl(bad), null, bad);
  assert.equal(cleanUrl('midominio.com')!.href, 'https://midominio.com/');
  for (const ip of ['10.1.2.3', '169.254.169.254', '192.168.1.1', '127.0.0.1', '::1', '::ffff:10.0.0.1', 'fe80::1', '64:ff9b::a00:1']) assert.equal(isPublicAddress(ip), false, ip);
  assert.equal(isPublicAddress('8.8.8.8'), true);
});
test('platform, company and domain', () => {
  const page = (body: string) => ({ headers: {}, body: Buffer.from(body) });
  assert.equal(platformOf(page('<link href="/wp-content/x.css"><img src="https://img1.wsimg.com/a">')), 'wordpress');
  assert.equal(platformOf(page('<script src="https://cdn.shopify.com/s/a.js">')), 'shopify'); assert.equal(platformOf(page('<html data-wf-site="1">')), 'webflow'); assert.equal(platformOf(page('<p>x')), 'unknown');
  assert.equal(companyOf('ns77.domaincontrol.com.'), 'godaddy'); assert.equal(rootDomain('www.shop.example.com.co'), 'example.com.co'); assert.equal(rootDomain('www.braindy.co'), 'braindy.co');
});
test('brand from a page and from a manual', () => {
  const css = ':root{--brand-primary:#2F4DE0;--wp--preset--color--x:#FF00AA}a{color:#333;background:#25d366}b{color:#f26b1d}c{color:#F26B1D}h1{font-family:"Red Hat Display",sans-serif}';
  assert.deepEqual(colorsOf(css), ['#2F4DE0', '#F26B1D']); assert.deepEqual(fontsOf('', css), ['Red Hat Display']);
  assert.equal(logoOf('<header><img class="logo" src="/a.svg?x=1&amp;y=2"></header><main>', 'https://x.co/es/').logo, 'https://x.co/a.svg?x=1&y=2');
  assert.deepEqual(manualFacts('Azul HEX #1A2B3C RGB 255 102 0. Tipografía principal: Red Hat Display').colors, ['#1A2B3C', '#FF6600']);
  assert.deepEqual(manualFacts('Tipografía principal: Montserrat para títulos').fonts, ['Montserrat']);
});
