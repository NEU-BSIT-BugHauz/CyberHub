'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const customerPortalPages = require('../routes/customerPortalPages');

const publicDirectory = path.join(__dirname, '..', 'public');
const app = express();
app.use((req, _res, next) => {
  req.session = {};
  next();
});
app.use(customerPortalPages);
app.use(express.static(publicDirectory));

test('browser default favicon request returns a valid icon without authentication', async () => {
  const response = await request(app).get('/favicon.ico').expect(200);
  expect(response.headers['content-type']).toMatch(/^image\/(?:x-icon|vnd\.microsoft\.icon)/);
  expect(Buffer.isBuffer(response.body)).toBe(true);
  expect(response.body.subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
  expect(response.body.readUInt16LE(4)).toBeGreaterThan(0);
});

test.each(fs.readdirSync(publicDirectory).filter(name => name.endsWith('.html')))(
  '%s declares the same root-relative favicon',
  name => {
    const html = fs.readFileSync(path.join(publicDirectory, name), 'utf8');
    expect(html).toMatch(/<link\s+rel="icon"\s+href="\/favicon\.ico"\s+type="image\/x-icon"\s*\/>/);
  }
);

test('the welcome route advertises the shared favicon', async () => {
  const response = await request(app).get('/').expect(200);
  expect(response.text).toContain('href="/favicon.ico"');
});
