import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { attachmentList } from './letter-persistence.mjs';

const require = createRequire(import.meta.url);
const { transformSync } = require('next/dist/build/swc');
const page = readFileSync(new URL('../page.js', import.meta.url), 'utf8');
const start = page.indexOf('function AjuanMasukDetail(');
const end = page.indexOf('function OperatorFinalNumberPanel(', start);
const helpers = page.slice(page.indexOf('function getAjuanApprovalAttachments('), page.indexOf('function getAjuanArchiveDate('));
const { code } = transformSync(page.slice(start, end) + helpers, {
  jsc: { parser: { syntax: 'ecmascript', jsx: true }, transform: { react: { runtime: 'classic' } } },
  module: { type: 'commonjs' }
});
const context = vm.createContext({
  React, useState: React.useState, attachmentList, profileDirectory: {},
  getAjuanNomorSurat: () => '-', localRecordNumber: () => 1,
  LineIcon: () => null, Status: ({ text }) => React.createElement('span', null, text),
  DetailItem: ({ label, value }) => React.createElement('p', null, label, ': ', value)
});
vm.runInContext(code, context);

for (const lampiran of [undefined, null, {}, 'invalid', [], [null, {}, ['valid.pdf', '1 KB', 'Dokumen']]]) {
  test(`operator detail renders attachment collection ${JSON.stringify(lampiran)}`, () => {
    const html = renderToStaticMarkup(React.createElement(context.AjuanMasukDetail, {
      ajuan: ['AJ-1', 'Surat Undangan', 'Pemohon', 'Unit', '30 November 2026', 'Menunggu Approval'],
      detail: { judul: 'Surat rapat', lampiran }, onBack() {}
    }));
    assert.match(html, /Detail Pengajuan/);
    assert.match(html, /Surat rapat/);
    if (attachmentList(lampiran).length) assert.match(html, /valid.pdf/);
    else assert.match(html, /Tidak ada lampiran dokumen/);
  });
}

test('approval and final attachments reject malformed entries and keep valid documents', () => {
  assert.equal(context.getAjuanApprovalAttachments({ lampiranApproval: 'invalid' }).length, 0);
  const document = ['approved.pdf'];
  assert.deepEqual(context.getAjuanFinalAttachments({ lampiranFinal: [null, document] }), [document]);
});
