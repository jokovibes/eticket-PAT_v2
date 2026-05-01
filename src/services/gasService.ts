import QRCode from 'qrcode';
import { EVENT_INFO, SESSIONS } from '../constants';

export interface EmailData {
  email: string;
  parentName: string;
  studentName: string;
  studentClass: string;
  studentName2?: string;
  studentClass2?: string;
  orderId: string;
  ticketName: string;
  seats: string[];
  sessions: string[];
  totalAmount: number;
  status: 'pending' | 'paid' | 'cancelled';
}

export const sendTicketEmail = async (data: EmailData) => {
  const bridgeUrl = import.meta.env.VITE_DRIVE_BRIDGE_URL || EVENT_INFO.driveBridgeUrl;
  
  if (!bridgeUrl) {
    throw new Error('Email service not configured. VITE_DRIVE_BRIDGE_URL is missing.');
  }

  const isPaid = data.status === 'paid';
  const isCancelled = data.status === 'cancelled';
  
  // Generate QR Code as base64
  let qrCodeBase64 = '';
  try {
    if (!isCancelled) {
      const qrDataUrl = await QRCode.toDataURL(data.orderId, { margin: 1, width: 300 });
      qrCodeBase64 = qrDataUrl.split('base64,')[1];
    }
  } catch (qrError) {
    console.error('QR Code Generation Error:', qrError);
  }

  const subject = isPaid 
    ? `E-Ticket: Elementary End-Year Performance 2026 (LUNAS) - ${data.orderId}` 
    : isCancelled
      ? `Pesanan Dibatalkan: Elementary End-Year Performance 2026 - ${data.orderId}`
      : `Konfirmasi Pesanan: Elementary End-Year Performance 2026 - ${data.orderId}`;

  const sessionStrings = data.sessions.map(sId => {
    const session = SESSIONS.find(s => s.id === sId);
    return session ? `${session.name} (${session.time})` : sId;
  });

  const headerColor = isPaid ? '#ea580c' : isCancelled ? '#ef4444' : '#f97316';
  const headerText = isPaid ? 'E-Ticket Resmi' : isCancelled ? 'Pesanan Dibatalkan' : 'Konfirmasi Pesanan';

  const htmlBody = `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #fed7aa; border-radius: 12px; overflow: hidden;">
        <div style="background-color: ${headerColor}; color: white; padding: 24px; text-align: center;">
          <h1 style="margin: 0; font-size: 24px;">${headerText}</h1>
          <p style="margin: 8px 0 0 0; opacity: 0.9;">Elementary End-Year Performance 2026</p>
        </div>
        <div style="padding: 24px; color: #374151;">
          ${(!isPaid && !isCancelled) ? `
          <div style="background-color: #fff7ed; border: 1px solid #ffedd5; padding: 16px; border-radius: 12px; margin-bottom: 24px; text-align: center;">
            <p style="margin: 0; font-size: 14px; color: #9a3412; font-weight: bold;">⚠️ BATAS WAKTU PEMBAYARAN: 15 MENIT</p>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #c2410c;">Mohon segera lakukan pembayaran dan konfirmasi dalam 15 menit agar kursi tidak otomatis terlepas.</p>
          </div>
          ` : ''}
          ${isCancelled ? `
          <div style="background-color: #fee2e2; border: 1px solid #fecaca; padding: 16px; border-radius: 12px; margin-bottom: 24px; text-align: center;">
            <p style="margin: 0; font-size: 14px; color: #991b1b; font-weight: bold;">PESANAN INI TELAH DIBATALKAN</p>
            <p style="margin: 4px 0 0 0; font-size: 12px; color: #b91c1c;">Pesanan Anda telah dibatalkan karena melewati batas waktu pembayaran atau permintaan pembatalan.</p>
          </div>
          ` : ''}
          <p>Halo <strong>${data.parentName}</strong>,</p>
          <p>${isPaid ? 'Pembayaran Anda telah kami terima. Berikut adalah e-ticket resmi Anda:' : isCancelled ? 'Kami mengonfirmasi bahwa pesanan berikut telah dibatalkan:' : 'Terima kasih telah melakukan pemesanan tiket. Berikut adalah rincian pesanan Anda:'}</p>
          
          <div style="background-color: #fffaf5; padding: 16px; border-radius: 8px; margin: 20px 0; border: 1px solid #fff1e2;">
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Order ID</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold;">${data.orderId}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Status</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold; color: ${isPaid ? '#10b981' : isCancelled ? '#ef4444' : '#f97316'};">${isPaid ? 'LUNAS' : isCancelled ? 'DIBATALKAN' : 'MENUNGGU PEMBAYARAN'}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Nama Ananda</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold;">${data.studentName || '-'} (${data.studentClass || '-'}) ${data.studentName2 ? `<br>+ ${data.studentName2} (${data.studentClass2})` : ''}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Kategori Tiket</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold;">${data.ticketName}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Jumlah Tiket</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold;">${data.seats.length} Tiket</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Sesi & Jam</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold;">${sessionStrings.join(', ')}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Nomor Kursi</td>
                <td style="padding: 8px 0; text-align: right; font-weight: bold;">${data.seats.join(', ')}</td>
              </tr>
              <tr>
                <td style="padding: 16px 0 8px 0; border-top: 1px solid #e5e7eb; color: #6b7280; font-size: 14px;">Total Pembayaran</td>
                <td style="padding: 16px 0 8px 0; border-top: 1px solid #e5e7eb; text-align: right; font-weight: bold; font-size: 18px; color: #ea580c;">Rp ${data.totalAmount.toLocaleString('id-ID')}</td>
              </tr>
            </table>
          </div>

          ${isPaid ? `
          <div style="text-align: center; margin: 24px 0; padding: 20px; background-color: white; border: 2px dashed #fed7aa; border-radius: 12px;">
            <p style="margin: 0 0 12px 0; font-size: 12px; color: #6b7280; font-weight: bold; text-transform: uppercase; tracking: 1px;">Scan QR Code saat Registrasi (Terlampir)</p>
            <p style="margin: 12px 0 0 0; font-family: monospace; font-size: 14px; color: #ea580c; font-weight: bold;">${data.orderId.toUpperCase()}</p>
          </div>
          ` : ''}

          ${!isPaid ? `
          <div style="background-color: #fff7ed; border: 1px solid #fed7aa; padding: 16px; border-radius: 8px; margin-bottom: 20px;">
            <p style="margin: 0; font-size: 14px; color: #ea580c; font-weight: bold;">Instruksi Pembayaran:</p>
            <p style="margin: 8px 0 0 0; font-size: 13px; color: #9a3412;">
              Silakan transfer ke <strong>BCA: 2673005551</strong> a.n Yayasan Lazuardi Hayati. 
              <strong>KHUSUS:</strong> Upload bukti transfer melalui menu "Tiket Saya" di website.
            </p>
          </div>
          ` : `
          <div style="background-color: #fff7ed; border: 1px solid #fed7aa; padding: 16px; border-radius: 8px; margin-bottom: 20px; text-align: center;">
            <p style="margin: 0; font-size: 14px; color: #ea580c; font-weight: bold;">Tiket Anda Siap Digunakan!</p>
            <p style="margin: 8px 0 0 0; font-size: 13px; color: #9a3412;">
              Silakan simpan/tunjukkan email ini atau Order ID Anda saat registrasi di lokasi acara.
            </p>
          </div>
          `}

          <p style="font-size: 14px; line-height: 1.5;">
            <strong>Lokasi:</strong> Makara Art Center, Universitas Indonesia, Kota Depok<br>
            <strong>Waktu:</strong> 14 Mei 2026, 07:30 - 12:00 WIB
          </p>
          <div style="font-size: 12px; color: #6b7280; border-top: 1px solid #eee; padding-top: 10px; margin-top: 10px;">
            <p style="margin: 5px 0;"><strong>Bantuan & Pertanyaan:</strong></p>
            <ul style="padding-left: 20px; margin: 5px 0;">
              <li>Fase A: Teacher Titi (0897 5137 612)</li>
              <li>Fase B: Teacher Mira (0856 9795 0679)</li>
              <li>Fase C: Teacher Novi (0819 0586 7335)</li>
            </ul>
            <p style="margin: 5px 0;">Email: <a href="mailto:elementary@lazuardi.sch.id">elementary@lazuardi.sch.id</a></p>
          </div>
        </div>
        <div style="background-color: #f3f4f6; padding: 16px; text-align: center; color: #9ca3af; font-size: 12px;">
          <p style="margin: 0;">&copy; 2026 SD Lazuardi. All rights reserved.</p>
        </div>
      </div>
    `;

  const payload = {
    action: 'sendEmail',
    email: data.email,
    subject: subject,
    body: htmlBody,
    qrCode: isPaid ? qrCodeBase64 : null
  };

  const response = await fetch(bridgeUrl, {
    method: 'POST',
    mode: 'no-cors', // Apps Script often requires no-cors for simple posts if not returning specific headers
    headers: {
      'Content-Type': 'text/plain',
    },
    body: JSON.stringify(payload)
  });

  // Since mode: 'no-cors' returns an opaque response, we can't reliably check response.ok or response.json()
  // But usually, if it doesn't throw, it's sent.
  // For better reliability, we can try with default mode if the script is configured correctly for CORS.
  
  return response;
};

export const uploadPaymentProof = async (orderId: string, parentName: string, file: File) => {
  const bridgeUrl = import.meta.env.VITE_DRIVE_BRIDGE_URL || EVENT_INFO.driveBridgeUrl;
  
  if (!bridgeUrl) {
    throw new Error('Upload service not configured. VITE_DRIVE_BRIDGE_URL is missing.');
  }

  const reader = new FileReader();
  const base64Promise = new Promise<string>((resolve, reject) => {
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  
  const base64Data = await base64Promise;

  const payload = {
    action: 'upload',
    filename: `BUKTI_${orderId}_${parentName.replace(/\s+/g, '_')}.jpg`,
    contentType: file.type,
    base64Data: base64Data
  };

  const response = await fetch(bridgeUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain',
    },
    body: JSON.stringify(payload)
  });

  const responseText = await response.text();
  try {
    const result = JSON.parse(responseText);
    if (result.status === "success" && result.fileUrl) {
      return result.fileUrl;
    } else if (result.status === "error") {
      throw new Error(result.message);
    }
    throw new Error("Invalid response from bridge");
  } catch (e: any) {
    console.error("Bridge response error:", responseText, e);
    throw new Error(e.message || "Gagal menghubungi server Apps Script");
  }
};
