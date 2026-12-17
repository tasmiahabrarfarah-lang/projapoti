import crypto from 'node:crypto';
import { normalizeUsPhone } from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';

export const US_STATES = [
  'District of Columbia',
  'Washington',
  'Virginia',
  'Maryland',
  'New York',
  'California',
  'Texas',
  'Florida',
  'Illinois',
  'Massachusetts',
  'New Jersey',
  'Pennsylvania',
  'Georgia',
  'North Carolina',
  'Michigan',
  'Ohio',
  'Arizona',
  'Colorado',
  'Oregon',
  'Minnesota',
  'Alabama',
  'Alaska',
  'Arkansas',
  'Connecticut',
  'Delaware',
  'Hawaii',
  'Idaho',
  'Indiana',
  'Iowa',
  'Kansas',
  'Kentucky',
  'Louisiana',
  'Maine',
  'Mississippi',
  'Missouri',
  'Montana',
  'Nebraska',
  'Nevada',
  'New Hampshire',
  'New Mexico',
  'North Dakota',
  'Oklahoma',
  'Rhode Island',
  'South Carolina',
  'South Dakota',
  'Tennessee',
  'Utah',
  'Vermont',
  'West Virginia',
  'Wisconsin',
  'Wyoming',
];

export async function listDeliveryZones(db) {
  const rows = await db.all(
    `SELECT id, slug, name, zone_type, delivery_charge, estimated_range, conditions
     FROM delivery_zones
     WHERE is_active = 1
     ORDER BY sort_order ASC, delivery_charge ASC`
  );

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

export async function getDeliveryZoneById(db, zoneId) {
  const row = await db.get(
    `SELECT id, slug, name, zone_type, delivery_charge, estimated_range, conditions
     FROM delivery_zones
     WHERE id = ? AND is_active = 1`,
    zoneId
  );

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
    countryCode: r.country_code || 'US',
    isDefault: Boolean(r.is_default),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function validateAddressPayload(raw) {
  const recipientName = typeof raw.recipientName === 'string' ? raw.recipientName.trim() : '';
  const phone = normalizeUsPhone(typeof raw.phone === 'string' ? raw.phone : '');
  const rawAltPhone =
    typeof raw.alternativePhone === 'string' ? raw.alternativePhone.trim() : '';
  // Store State in `division`, City in `district`, and optional Neighborhood/Apt in `area`
  const division = typeof raw.division === 'string' ? raw.division.trim() : '';
  const district = typeof raw.district === 'string' ? raw.district.trim() : '';
  const rawArea = typeof raw.area === 'string' ? raw.area.trim() : '';
  const area = rawArea || district;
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
      'Please enter a valid US phone number (e.g., (202) 555-0148 or +12025550148).'
    );
  }

  let alternativePhone = '';
  if (rawAltPhone) {
    const normalizedAlt = normalizeUsPhone(rawAltPhone);
    if (!normalizedAlt) {
      throw new HttpError(400, 'Alternative phone number must be a valid US or E.164 phone number.');
    }
    alternativePhone = normalizedAlt;
  }

  if (!division) {
    throw new HttpError(400, 'Please select a state.');
  }
  if (district.length < 2 || district.length > 60) {
    throw new HttpError(400, 'Please enter your city.');
  }
  if (streetAddress.length < 5 || streetAddress.length > 300) {
    throw new HttpError(400, 'Please provide a detailed street address (house #, street, apt).');
  }
  if (postalCode && !/^\d{5}(-\d{4})?$/.test(postalCode)) {
    throw new HttpError(400, 'US ZIP codes must be 5 digits (or ZIP+4, e.g., 20001).');
  }

  return {
    label: label.slice(0, 40),
    recipientName,
    phone,
    alternativePhone,
    division: division.slice(0, 50),
    district,
    area: area.slice(0, 80),
    streetAddress,
    postalCode,
    deliveryInstructions: deliveryInstructions.slice(0, 300),
    countryCode: 'US',
  };
}

export async function listCustomerAddresses(db, customerId) {
  const rows = await db.all(
    `SELECT * FROM customer_addresses
     WHERE customer_id = ?
     ORDER BY is_default DESC, updated_at DESC`,
    customerId
  );
  return rows.map(mapAddressRow);
}

export async function createCustomerAddress(db, customerId, payload) {
  const clean = validateAddressPayload(payload);
  const existing = await listCustomerAddresses(db, customerId);
  const shouldBeDefault = Boolean(payload.isDefault) || existing.length === 0;
  const id = `addr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx.run('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', customerId);
    }

    await tx.run(
      `INSERT INTO customer_addresses (
        id, customer_id, label, recipient_name, phone, alternative_phone,
        division, district, area, street_address, postal_code, delivery_instructions,
        country_code, is_default, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
  });

  return listCustomerAddresses(db, customerId);
}

export async function updateCustomerAddress(db, customerId, addressId, payload) {
  const own = await db.get(
    'SELECT id, is_default FROM customer_addresses WHERE id = ? AND customer_id = ?',
    addressId,
    customerId
  );
  if (!own) {
    throw new HttpError(404, 'Saved address not found.');
  }

  const clean = validateAddressPayload(payload);
  const shouldBeDefault =
    payload.isDefault === undefined ? Boolean(own.is_default) : Boolean(payload.isDefault);
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx.run('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', customerId);
    }

    await tx.run(
      `UPDATE customer_addresses
       SET label = ?, recipient_name = ?, phone = ?, alternative_phone = ?,
           division = ?, district = ?, area = ?, street_address = ?,
           postal_code = ?, delivery_instructions = ?, is_default = ?, updated_at = ?
       WHERE id = ? AND customer_id = ?`,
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
  });

  return listCustomerAddresses(db, customerId);
}

export async function setDefaultCustomerAddress(db, customerId, addressId) {
  const own = await db.get(
    'SELECT id FROM customer_addresses WHERE id = ? AND customer_id = ?',
    addressId,
    customerId
  );
  if (!own) {
    throw new HttpError(404, 'Saved address not found.');
  }

  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.run('UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ?', customerId);
    await tx.run(
      'UPDATE customer_addresses SET is_default = 1, updated_at = ? WHERE id = ? AND customer_id = ?',
      now,
      addressId,
      customerId
    );
  });

  return listCustomerAddresses(db, customerId);
}

export async function deleteCustomerAddress(db, customerId, addressId) {
  const own = await db.get(
    'SELECT id, is_default FROM customer_addresses WHERE id = ? AND customer_id = ?',
    addressId,
    customerId
  );
  if (!own) {
    throw new HttpError(404, 'Saved address not found.');
  }

  await db.run(
    'DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?',
    addressId,
    customerId
  );

  if (own.is_default) {
    const nextRow = await db.get(
      'SELECT id FROM customer_addresses WHERE customer_id = ? ORDER BY updated_at DESC LIMIT 1',
      customerId
    );
    if (nextRow) {
      await db.run('UPDATE customer_addresses SET is_default = 1 WHERE id = ?', nextRow.id);
    }
  }

  return listCustomerAddresses(db, customerId);
}
