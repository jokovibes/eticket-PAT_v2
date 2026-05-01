# Panduan Sinkronisasi Otomatis ke Google Drive

Untuk memindahkan bukti transfer yang diunggah di aplikasi secara otomatis ke folder Google Drive Anda:
`https://drive.google.com/drive/folders/1HerlZ1iylyzOPoPCZNciea5b2PJ0SzNe`

Ikuti langkah-langkah mudah berikut:

## Metode: Menggunakan Google Apps Script

1. Buka [Google Apps Script](https://script.google.com/home).
2. Klik **"New Project"**.
3. Hapus semua kode di editor dan tempelkan kode berikut:

```javascript
/**
 * Lazuardi Bridge - Unified script for File Upload & Email Delivery
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var action = data.action;

    // --- AKSI: UPLOAD FILE KE DRIVE ---
    if (action === "upload") {
      var folderId = "1HerlZ1iylyzOPoPCZNciea5b2PJ0SzNe"; // ID Folder Drive Anda
      var folder = DriveApp.getFolderById(folderId);
      
      var contentType = data.contentType;
      var filename = data.filename;
      var base64Data = data.base64Data;
      
      var decodedData = Utilities.base64Decode(base64Data);
      var blob = Utilities.newBlob(decodedData, contentType, filename);
      var file = folder.createFile(blob);
      
      return returnJson({ 
        status: "success", 
        fileUrl: file.getUrl() 
      });
    } 
    
    // --- AKSI: KIRIM EMAIL (Gmail Service) ---
    if (action === "sendEmail") {
      var email = data.email;
      var subject = data.subject;
      var htmlBody = data.body;
      var attachments = [];
      
      // Jika ada QR Code (dalam base64)
      if (data.qrCode) {
        var qrBlob = Utilities.newBlob(Utilities.base64Decode(data.qrCode), "image/png", "qrcode.png");
        attachments.push(qrBlob);
      }

      // Mengirim via Gmail akun yang melakukan deployment
      GmailApp.sendEmail(email, subject, "", {
        htmlBody: htmlBody,
        attachments: attachments,
        name: "SD Lazuardi GCS"
      });
      
      return returnJson({ status: "success", message: "Email sent via GAS" });
    }

    return returnJson({ status: "error", message: "Unknown action: " + action });
    
  } catch (err) {
    return returnJson({ status: "error", message: err.toString() });
  }
}

function returnJson(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
```

4. Klik ikon **Save** (beri nama: "Lazuardi Drive Bridge").
5. Klik tombol **"Deploy"** > **"New Deployment"**.
6. Pilih type: **"Web App"**.
7. Konfigurasi:
   - Description: "Upload Bridge"
   - Execute as: **"Me" (Email Anda)**
   - Who has access: **"Anyone"** (Sangat penting agar aplikasi bisa mengirim data).
8. Klik **Deploy**. Anda akan diminta memberikan izin (Authorize).
9. Salin **Web App URL** yang muncul (ujungnya `/exec`).
10. Berikan URL tersebut kepada saya (AI Coding Agent).

### Penting: Otorisasi Izin Email
Jika pengiriman email gagal dengan pesan "Required permissions", lakukan hal berikut:
1. Di editor Apps Script, tambahkan fungsi tes di paling bawah:
   ```javascript
   function authorize() {
     GmailApp.sendEmail(Session.getActiveUser().getEmail(), "Otorisasi", "Izin berhasil.");
   }
   ```
2. Pilih fungsi `authorize` di toolbar dan klik **Run**.
3. Klik **Review Permissions**, pilih akun Anda, klik **Advanced** -> **Go to Lazuardi... (unsafe)**, lalu **Allow**.
4. **Deploy Ulang**: Klik **Deploy** -> **Manage Deployments** -> Klik ikon pensil (**Edit**) -> **Version: New Version** -> **Deploy**.

---

Saat ini, aplikasi telah saya buat agar bisa mengirim email dan mengunggah bukti transfer **langsung dari browser** Anda (melalui Google Apps Script sebagai jembatan). Ini membuat aplikasi sangat ringan, cepat, dan **bisa dihosting di GitHub Pages** atau layanan statis lainnya tanpa perlu Node.js server. 

Admin tetap dapat mengelola pesanan (konfirmasi pembayaran) dan mengirim ulang e-ticket langsung dari Admin Dashboard yang akan memicu Google Apps Script secara otomatis.
