# คู่มือและโค้ด Google Apps Script (Google Drive Bridge)

ไฟล์นี้อ้างอิงโค้ด `Code.gs` สำหรับเชื่อมต่อระหว่างแพลตฟอร์มคณิตศาสตร์ ม.6 กับ Google Drive ของโรงเรียน โดยรองรับทั้งรูปภาพคำตอบอัตนัย (`image/jpeg`, `image/png`, `image/webp`) และไฟล์เอกสารคลังเอกสาร (`application/pdf`)

## ข้อควรระวังสำคัญเวลาอัปเดต `Code.gs`

หากแก้ไข `Code.gs` แล้วต้องการให้ใช้ URL เดิมใน `.env.local` / Vercel (`GOOGLE_DRIVE_BRIDGE_URL`) **ห้ามกด "New deployment"** (เพราะจะได้ URL ใหม่ ทำให้เว็บยังยิงไปที่เวอร์ชันเก่าที่ยังไม่รองรับ PDF):

1. ในหน้า Google Apps Script กด **Deploy > Manage deployments**
2. กดไอคอนดินสอ (**Edit**) ที่ Deployment ปัจจุบัน
3. เปลี่ยนช่อง **Version** เป็น **New version**
4. กด **Deploy** (URL จะยังคงเดิม 100%)

> หากเผลอกด **New deployment** ไปแล้ว ให้นำ Web App URL ใหม่ไปอัปเดตในตัวแปร `GOOGLE_DRIVE_BRIDGE_URL` ใน `.env.local` และ Environment Variables บน Vercel แล้วรีสตาร์ทเซิร์ฟเวอร์

---

## ตัวอย่าง `Code.gs` ที่รองรับ PDF และรูปภาพ

```javascript
const SHARED_SECRET = PropertiesService.getScriptProperties().getProperty('BRIDGE_SECRET');
const ROOT_FOLDER_ID = PropertiesService.getScriptProperties().getProperty('ROOT_FOLDER_ID');

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg',
  'image/png',
  'image/webp',
];

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSubfolder(parentFolder, subfolderName) {
  if (!subfolderName) return parentFolder;
  const cleanName = String(subfolderName).trim();
  if (!cleanName) return parentFolder;

  const folders = parentFolder.getFoldersByName(cleanName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parentFolder.createFolder(cleanName);
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');

    if (!SHARED_SECRET || body.secret !== SHARED_SECRET) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    const action = body.action;

    if (action === 'upload') {
      const mimeType = String(body.mimeType || '').split(';')[0].trim().toLowerCase();
      if (ALLOWED_MIME_TYPES.indexOf(mimeType) === -1) {
        return jsonResponse({
          ok: false,
          error: 'Unsupported file type: ' + (mimeType || '(empty)'),
        });
      }

      const fileName = String(body.fileName || ('file-' + Date.now()));
      const base64Data = String(body.base64 || '');
      if (!base64Data) {
        return jsonResponse({ ok: false, error: 'Missing base64 data' });
      }

      const rootFolder = DriveApp.getFolderById(ROOT_FOLDER_ID);
      const targetFolder = getOrCreateSubfolder(rootFolder, body.subfolder);
      const bytes = Utilities.base64Decode(base64Data);
      const blob = Utilities.newBlob(bytes, mimeType, fileName);
      const file = targetFolder.createFile(blob);

      return jsonResponse({
        ok: true,
        fileId: file.getId(),
        fileName: file.getName(),
        mimeType: mimeType,
      });
    }

    if (action === 'download') {
      const fileId = String(body.fileId || '').trim();
      if (!fileId) {
        return jsonResponse({ ok: false, error: 'Missing fileId' });
      }
      const file = DriveApp.getFileById(fileId);
      const blob = file.getBlob();
      return jsonResponse({
        ok: true,
        base64: Utilities.base64Encode(blob.getBytes()),
        mimeType: blob.getContentType() || 'application/octet-stream',
        fileName: file.getName(),
      });
    }

    if (action === 'delete') {
      const fileId = String(body.fileId || '').trim();
      if (!fileId) {
        return jsonResponse({ ok: false, error: 'Missing fileId' });
      }
      const file = DriveApp.getFileById(fileId);
      file.setTrashed(true);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}
```
