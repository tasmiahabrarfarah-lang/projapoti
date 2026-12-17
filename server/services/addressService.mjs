import crypto from 'node:crypto';
import { normalizeBangladeshPhone } from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';

export const BANGLADESH_DIVISIONS = [
  'Dhaka',
  'Chattogram',
  'Rajshahi',
  'Khulna',
  'Sylhet',
  'Rangpur',
  'Barishal',
  'Mymensingh',
];

export function listDeliveryZones(db) {
  const rows = db
    .prepare(
      `SELECT id, slug, name, zone_type, delivery_charge, estimated_range, conditions
       FROM delivery_zones
       WHERE is_active = 1
       ORDER BY sort_order ASC, delivery_charge ASC`
    )
    .all();

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    zoneType: r.zone_type,
    deliveryCharge: r.delivery_charge,
    estimatedRange: r.estimated_range || null,
    conditions: r.conditions || null,
  }));
}

export function getDeliveryZoneById(db, zoneId) {
  const row = db
    .prepare(
      `SELECT id, slug, name, zone_type, delivery_charge, estimated_range, conditions
       FROM delivery_zones
       WHERE id = ? AND is_active = 1`
    )
    .get(zoneId);

  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    zoneType: row.zone_type,
    deliveryCharge: row.delivery_charge,
    estimatedRange: row.estimated_range || null,
    conditions: row.conditions || null,
  };
}

function mapAddressRow(r) {
  return {
    id: r.id,
    label: r.label,
    recipientName: r.recipient_name,
    phone: r.phone,
    alternativePhone: r.alternative_phone || '',
    division: r.division,
    district: r.district,
    area: r.area,
    streetAddress: r.street_address,
    postalCode: r.postal_code || '',
    deliveryInstructions: r.delivery_instructions || '',
    countryCode: r.country_code || 'BD',
    isDefault: Boolean(r.is_default),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function validateAddressPayload(raw) {
  const recipientName = typeof raw.recipientName === 'string' ? raw.recipientName.trim() : '';
  const phone = normalizeBangladeshPhone(typeof raw.phone === 'string' ? raw.phone : '');
  const rawAltPhone =
    typeof raw.alternativePhone === 'string' ? raw.alternativePhone.trim() : '';
  const division = typeof raw.division === 'string' ? raw.division.trim() : '';
  const district = typeof raw.district === 'string' ? raw.district.trim() : '';
  const area = typeof raw.area === 'string' ? raw.area.trim() : '';
  const streetAddress = typeof raw.streetAddress === 'string' ? raw.streetAddress.trim() : '';
  const postalCode = typeof raw.postalCode === 'string' ? raw.postalCode.trim() : '';
  const deliveryInstructions =
    typeof raw.deliveryInstructions === 'string' ? raw.deliveryInstructions.trim() : '';
  const label = typeof raw.label === 'string' && raw.label.trim() ? raw.label.trim() : 'Home';

  if (recipientName.length < 2 || recipientName.length > 100) {
    throw new HttpError(400, 'Please enter a valid recipient full name.');
  }
  if (!phone) {
    throw new HttpError(
      400,
      'Please enter a valid Bangladesh mobile number (e.g., 017XXXXXXXX or +88017XXXXXXXX).'
    );
  }

  let alternativePhone = '';
  if (rawAltPhone) {
    const normalizedAlt = normalizeBangladeshPhone(rawAltPhone);
    if (!normalizedAlt) {
      throw new HttpError(400, 'Alternative phone number must be a valid Bangladesh mobile number.');
    }
    alternativePhone = normalizedAlt;
  }

  if (!division) {
    throw new HttpError(400, 'Please select a division.');
  }
  if (district.length < 2 || district.length > 60) {
    throw new HttpError(400, 'Please enter your district.');
  }
  if (area.length < 2 || area.length > 80) {
    throw new HttpError(400, 'Please enter your area or thana.');
  }
  if (streetAddress.length < 5 || streetAddress.length > 300) {
    throw new HttpError(400, 'Please provide a detailed street / house / road address.');
  }
  if (postalCode && !/^\d{4}$/.test(postalCode)) {
    throw new HttpError(400, 'Bangladesh postal codes must be 4 digits.');
  }

  return {
    label: label.slice(0, 40),
    recipientName,
    phone,
    alternativePhone,
    division: division.slice(0, 50),
    district,
    area,
    streetAddress,
    postalCode,
    deliveryInstructions: deliveryInstructions.slice(0, 300),
    countryCode: 'BD',
  };
}

export function listCustomerAddresses(db, customerId) {
  const rows = db
    .prepare(
      `SELECT * FROM customer_addresses
       WHERE customer_id = ?
       ORDER BY is_default DESC, updated_at DESC`
    )
    .all(customerId);
  return rows.map(mapAddressRow);
}

export function createCustomerAddress(db, customerId, payload) {
  const clean = validateAddressPayload(payload);
  const existing = listCustomerAddresses(db, customerId);
  const shouldBeDefault = Boolean(payload.isDefault) || existing.length === 0;
  const id = `addr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.exec('BEGIN;');
  try {
    if (shouldBeDefault) {
      db.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').run(
        customerId
      );
    }

    db.prepare(
      `INSERT INTO customer_addresses (
        id, customer_id, label, recipient_name, phone, alternative_phone,
        division, district, area, street_address, postal_code, delivery_instructions,
        country_code, is_default, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      customerId,
      clean.label,
      clean.recipientName,
      clean.phone,
      clean.alternativePhone || null,
      clean.division,
      clean.district,
      clean.area,
      clean.streetAddress,
      clean.postalCode || null,
      clean.deliveryInstructions || null,
      clean.countryCode,
      shouldBeDefault ? 1 : 0,
      now,
      now
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return listCustomerAddresses(db, customerId);
}

export function updateCustomerAddress(db, customerId, addressId, payload) {
  const own = db
    .prepare('SELECT id, is_default FROM customer_addresses WHERE id = ? AND customer_id = ?')
    .get(addressId, customerId);
  if (!own) {
    throw new HttpError(404, 'Saved address not found.');
  }

  const clean = validateAddressPayload(payload);
  const shouldBeDefault = payload.isDefault === undefined ? Boolean(own.is_default) : Boolean(payload.isDefault);
  const now = new Date().toISOString();

  db.exec('BEGIN;');
  try {
    if (shouldBeDefault) {
      db.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').run(
        customerId
      );
    }

    db.prepare(
      `UPDATE customer_addresses
       SET label = ?, recipient_name = ?, phone = ?, alternative_phone = ?,
           division = ?, district = ?, area = ?, street_address = ?,
           postal_code = ?, delivery_instructions = ?, is_default = ?, updated_at = ?
       WHERE id = ? AND customer_id = ?`
    ).run(
      clean.label,
      clean.recipientName,
      clean.phone,
      clean.alternativePhone || null,
      clean.division,
      clean.district,
      clean.area,
      clean.streetAddress,
      clean.postalCode || null,
      clean.deliveryInstructions || null,
      shouldBeDefault ? 1 : 0,
      now,
      addressId,
      customerId
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return listCustomerAddresses(db, customerId);
}

export function setDefaultCustomerAddress(db, customerId, addressId) {
  const own = db
    .prepare('SELECT id FROM customer_addresses WHERE id = ? AND customer_id = ?')
    .get(addressId, customerId);
  if (!own) {
    throw new HttpError(404, 'Saved address not found.');
  }

  const now = new Date().toISOString();
  db.exec('BEGIN;');
  try {
    db.prepare('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?').run(customerId);
    db.prepare(
      'UPDATE customer_addresses SET is_default = 1, updated_at = ? WHERE id = ? AND customer_id = ?'
    ).run(now, addressId, customerId);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return listCustomerAddresses(db, customerId);
}

export function deleteCustomerAddress(db, customerId, addressId) {
  const own = db
    .prepare('SELECT id, is_default FROM customer_addresses WHERE id = ? AND customer_id = ?')
    .get(addressId, customerId);
  if (!own) {
    throw new HttpError(404, 'Saved address not found.');
  }

  db.prepare('DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?').run(
    addressId,
    customerId
  );

  if (own.is_default) {
    const nextRow = db
      .prepare(
        'SELECT id FROM customer_addresses WHERE customer_id = ? ORDER BY updated_at DESC LIMIT 1'
      )
      .get(customerId);
    if (nextRow) {
      db.prepare('UPDATE customer_addresses SET is_default = 1 WHERE id = ?').run(nextRow.id);
    }
  }

  return listCustomerAddresses(db, customerId);
}
