'use strict';

/**
 * Baut den Wert für die HomeKit-Eigenschaft „DisplayOrder“ (Reihenfolge der Eingänge).
 * Format: TLV8, pro Eingang Typ 0x01, Länge 4, Identifier als uint32 (little endian),
 * einzelne Einträge getrennt durch 0x00 0x00. Ergebnis als Base64.
 */
function displayOrder(ids) {
  const bytes = [];
  ids.forEach((id, i) => {
    if (i > 0) bytes.push(0x00, 0x00);
    bytes.push(0x01, 0x04, id & 0xff, (id >>> 8) & 0xff, (id >>> 16) & 0xff, (id >>> 24) & 0xff);
  });
  return Buffer.from(bytes).toString('base64');
}

module.exports = { displayOrder };
