const assert = require('node:assert/strict');
const test = require('node:test');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

test('invoice uses checkout HSN tax and total for HSN-only order lines', function () {
  const items = [
    { id: 1, name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 1000, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, '');
  const order = {
    id: 1,
    customer: 'Walk-in',
    items: items,
    coupon: '',
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  };
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, checkout.tax);
  assert.equal(printed.total, checkout.total);
  assert.equal(printed.cgst, checkout.cgst);
  assert.equal(printed.sgst, checkout.sgst);
});

test('invoice handles decimal gstRate using the tax module rate convention', function () {
  const items = [
    { id: 2, name: 'Rice', hsn: '1006', gstRate: 0.05, price: 100, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, '');
  const printed = invoice.computeInvoiceFigures({ items: items, coupon: '' });

  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, checkout.tax);
});

test('invoice applies the validated SAVE10 discount and post-discount GST as checkout does', function () {
  const items = [
    { id: 3, name: 'Rice', hsn: '1006', price: 2000, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const printed = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.deepEqual(
    { discount: printed.discount, tax: printed.tax, total: printed.total },
    { discount: checkout.discount, tax: checkout.tax, total: checkout.total }
  );
});

test('GST reconciliation matches checkout for an HSN-only order', function () {
  const items = [
    { id: 4, name: 'Rice', hsn: '1006', price: 1000, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, '');
  const db = {
    orders: [{
      id: 42,
      date: '29/11/2026',
      customer: 'Walk-in',
      items: items,
      coupon: '',
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }]
  };

  const reconciliation = reports.getGstReconciliation(db);

  assert.equal(reconciliation.totalChecked, 1);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].invoiceTax, checkout.tax);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});
