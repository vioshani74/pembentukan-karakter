/**
 * Backend Google Apps Script — Hab Karakter KP2027 (SMK Long Ghafar 2)
 * Simpan kod ini dalam Google Sheets sekolah (Extensions -> Apps Script).
 */

const SHEET_NAME = 'REKOD_KARAKTER_2027';
const ALLOWED_DOMAIN = '@moe-dl.edu.my';

// Senarai e-mel Penyelaras / Pentadbir yang boleh edit atau padam semua rekod
const ADMIN_EMAILS = [
  // Contoh: 'g-12345678@moe-dl.edu.my'
];

const HEADERS = [
  'ID_REKOD', 'TARIKH', 'HARI', 'KELAS', 'MASA',
  'ELEMEN_TERAS', 'NILAI_KEYS', 'KOD_AMALAN', 'CATATAN',
  'NAMA_GURU', 'EMEL_DELIMA', 'SEKOLAH', 'TANDATANGAN_BASE64', 'KEMASKINI_PADA'
];

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#1e3a8a').setFontColor('#ffffff');
  }
  return sh;
}

function isDelima_(email) {
  const e = String(email || '').trim().toLowerCase();
  return e.endsWith(ALLOWED_DOMAIN) && e.indexOf('@') > 0;
}

function isAdmin_(email) {
  const e = String(email || '').trim().toLowerCase();
  return ADMIN_EMAILS.map(a => a.trim().toLowerCase()).includes(e);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'list';
    if (action !== 'list') return jsonOut_({ ok: false, error: 'Tindakan GET tidak sah.' });

    const sh = getSheet_();
    const values = sh.getDataRange().getValues();
    if (values.length <= 1) return jsonOut_({ ok: true, records: [] });

    const records = values.slice(1)
      .filter(r => r[0])
      .map(r => ({
        id: String(r[0]),
        tarikh: String(r[1]),
        hari: String(r[2]),
        kelas: String(r[3]),
        masa: String(r[4]),
        elements: r[5] ? String(r[5]).split('; ').filter(Boolean) : [],
        nilaiKeys: r[6] ? String(r[6]).split(',').filter(Boolean) : [],
        code: String(r[7] || ''),
        catatan: String(r[8] || ''),
        guru: String(r[9] || ''),
        delimaEmail: String(r[10] || ''),
        sekolah: String(r[11] || ''),
        sigDataUrl: String(r[12] || ''),
        updatedAt: String(r[13] || '')
      }))
      .reverse();

    return jsonOut_({ ok: true, records: records });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;
    const activeEmail = String(Session.getActiveUser().getEmail() || body.email || '').trim().toLowerCase();

    if (!isDelima_(activeEmail)) {
      return jsonOut_({ ok: false, error: 'Akses ditolak. Hanya akaun DELIMa (@moe-dl.edu.my) dibenarkan.' });
    }

    const sh = getSheet_();
    const data = sh.getDataRange().getValues();

    if (action === 'upsert') {
      const rec = body.record || {};
      if (!rec.id) return jsonOut_({ ok: false, error: 'ID Rekod tiada.' });

      const rowValues = [
        rec.id,
        rec.tarikh || '',
        rec.hari || '',
        rec.kelas || '',
        '7.30 – 7.45 pagi',
        (rec.elements || []).join('; '),
        (rec.nilaiKeys || []).join(','),
        rec.code || '',
        rec.catatan || '',
        rec.guru || '',
        activeEmail,
        rec.sekolah || 'SMK LONG GHAFAR 2',
        rec.sigDataUrl || '',
        new Date().toISOString()
      ];

      // Semak jika ID sudah wujud -> KEMAS KINI (Edit)
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]) === String(rec.id)) {
          const owner = String(data[i][10] || '').trim().toLowerCase();
          if (owner && owner !== activeEmail && !isAdmin_(activeEmail)) {
            return jsonOut_({ ok: false, error: 'Hanya pemilik rekod atau pentadbir boleh menyunting laporan ini.' });
          }
          sh.getRange(i + 1, 1, 1, HEADERS.length).setValues([rowValues]);
          return jsonOut_({ ok: true, mode: 'updated', id: rec.id });
        }
      }

      // ID baharu -> TAMBAH
      sh.appendRow(rowValues);
      return jsonOut_({ ok: true, mode: 'created', id: rec.id });
    }

    if (action === 'delete') {
      const targetId = String(body.id || '');
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][0]) === targetId) {
          const owner = String(data[i][10] || '').trim().toLowerCase();
          if (owner && owner !== activeEmail && !isAdmin_(activeEmail)) {
            return jsonOut_({ ok: false, error: 'Hanya pemilik rekod atau pentadbir boleh memadam laporan ini.' });
          }
          sh.deleteRow(i + 1);
          return jsonOut_({ ok: true, mode: 'deleted', id: targetId });
        }
      }
      return jsonOut_({ ok: false, error: 'Rekod tidak ditemui.' });
    }

    return jsonOut_({ ok: false, error: 'Tindakan POST tidak sah.' });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}
