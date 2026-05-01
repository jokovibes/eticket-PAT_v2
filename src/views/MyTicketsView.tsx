import React, { useState, useEffect } from 'react';
import { db, auth, storage } from '../firebase';
import { collection, query, where, onSnapshot, orderBy, doc, updateDoc } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../services/firestoreService';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Order } from '../types';
import { uploadPaymentProof } from '../services/gasService';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Ticket, Calendar, MapPin, Clock, Download, ExternalLink, QrCode, Upload, CheckCircle2, Loader2, Image as ImageIcon } from 'lucide-react';
import { Button } from '../components/ui/button';
import { toast } from 'sonner';
import { EVENT_INFO } from '../constants';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';

import { displayWIB } from '../lib/timezone';

export default function MyTicketsView() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'orders'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      setOrders(ordersData);
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'orders');
    });

    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Tiket Saya</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map(i => (
            <div key={i} className="h-64 bg-stone-100 animate-pulse rounded-3xl"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-lazuardi">Tiket Saya</h1>
          <p className="text-stone-500">Daftar pesanan dan e-ticket Anda.</p>
        </div>
      </div>

      {orders.length === 0 ? (
        <Card className="border-dashed border-stone-300 bg-stone-50 py-20 text-center">
          <div className="w-16 h-16 bg-stone-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Ticket className="w-8 h-8 text-stone-300" />
          </div>
          <CardTitle className="text-xl mb-2">Belum ada tiket</CardTitle>
          <CardDescription className="mb-6">Anda belum melakukan pembelian tiket.</CardDescription>
          <Button asChild variant="outline" className="rounded-full">
            <a href="/">Cari Tiket</a>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {orders.map((order) => (
            <ETicket key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}

const ETicket: React.FC<{ order: Order }> = ({ order }) => {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (order.status === 'paid' && order.id) {
      QRCode.toDataURL(order.id, { margin: 2, width: 200 })
        .then(url => setQrCodeUrl(url))
        .catch(err => console.error(err));
    }
  }, [order.id, order.status]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !order.id) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error("Hanya file gambar yang diperbolehkan");
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran file maksimal 5MB");
      return;
    }

    setUploading(true);
    const toastId = toast.loading("Sedang mengunggah bukti transfer...");

    try {
      // 1. Upload to Google Drive via Apps Script Bridge service
      const driveUrl = await uploadPaymentProof(order.id, order.parentName, file);

      // 2. Update Firestore with the Drive URL
      await updateDoc(doc(db, 'orders', order.id), {
        paymentProof: driveUrl || EVENT_INFO.paymentProofDrive,
        paymentProofType: 'google_drive'
      });

      toast.success("Bukti transfer berhasil diunggah ke Google Drive!", { id: toastId });
    } catch (error: any) {
      handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}/paymentProof`);
      console.error("Upload error:", error);
      toast.error(`Gagal mengunggah: ${error.message}`, { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  const downloadPDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFillColor(249, 115, 22); // Orange theme color
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text("E-TICKET RESMI", 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.text("SD Lazuardi Year-end Performance 2026", 105, 30, { align: 'center' });

    // Content
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.text(`Order ID: ${order.id?.toUpperCase()}`, 20, 55);
    doc.text(`Nama Orang Tua: ${order.parentName}`, 20, 65);
    doc.text(`Nama Ananda 1: ${order.studentName} (${order.studentClass})`, 20, 75);
    if (order.studentName2) {
      doc.text(`Nama Ananda 2: ${order.studentName2} (${order.studentClass2})`, 20, 85);
      doc.text(`Status: ${order.status.toUpperCase()}`, 20, 95);
    } else {
      doc.text(`Status: ${order.status.toUpperCase()}`, 20, 85);
    }

    autoTable(doc, {
      startY: order.studentName2 ? 105 : 95,
      head: [['Detail Tiket', 'Keterangan']],
      body: [
        ['Kategori', order.ticketType],
        ['Sesi', order.sessions.join(', ')],
        ['Nomor Kursi', order.seats.map(s => s.split('-').pop()).join(', ')],
        ['Total Bayar', `Rp ${order.totalAmount.toLocaleString('id-ID')}`],
      ],
      theme: 'striped',
      headStyles: { fillColor: [249, 115, 22] }
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 150;

    // Add QR Code to PDF
    if (qrCodeUrl) {
      doc.addImage(qrCodeUrl, 'PNG', 140, 50, 50, 50);
      doc.setFontSize(8);
      doc.text(order.id?.toUpperCase() || '', 165, 102, { align: 'center' });
    }

    doc.setFontSize(10);
    doc.text("Informasi Acara:", 20, finalY + 20);
    doc.text(`Tanggal: ${EVENT_INFO.date}`, 20, finalY + 30);
    doc.text(`Lokasi: ${EVENT_INFO.location}`, 20, finalY + 40);
    
    doc.setFontSize(8);
    doc.setTextColor(150, 150, 150);
    doc.text("Harap tunjukkan e-ticket ini saat registrasi di lokasi acara.", 105, 280, { align: 'center' });

    doc.save(`Ticket_Lazuardi_${order.id?.slice(-8)}.pdf`);
  };

  return (
    <Card className="overflow-hidden border-stone-200 shadow-lg rounded-3xl flex flex-col sm:flex-row">
      {/* Left side - Info */}
      <div className="flex-grow p-6 space-y-6">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <Badge className={order.status === 'paid' ? 'bg-green-100 text-green-700 border-none' : order.status === 'cancelled' ? 'bg-red-100 text-red-700 border-none' : 'bg-amber-100 text-amber-700 border-none'}>
              {order.status === 'paid' ? 'Lunas' : order.status === 'cancelled' ? 'Dibatalkan' : 'Menunggu Pembayaran'}
            </Badge>
            <h3 className="text-xl font-bold tracking-tight">{order.ticketType}</h3>
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-lazuardi">Ananda 1: {order.studentName} ({order.studentClass})</p>
              {order.studentName2 && (
                <p className="text-xs font-bold text-lazuardi">Ananda 2: {order.studentName2} ({order.studentClass2})</p>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Order ID</p>
            <p className="text-xs font-mono">{order.id?.slice(-8).toUpperCase()}</p>
            <p className="text-[9px] text-stone-400 mt-0.5">{displayWIB(order.createdAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Sesi</p>
            <p className="font-medium">{order.sessions.join(', ')}</p>
          </div>
          <div className="text-right space-y-1">
            <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">Kursi</p>
            <p className="font-medium">{order.seats.map(s => s.split('-').pop()).join(', ')}</p>
          </div>
        </div>

        <div className="pt-4 border-t border-stone-100 space-y-3">
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <Calendar className="w-3 h-3" />
            <span>{EVENT_INFO.date}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <MapPin className="w-3 h-3" />
            <span>{EVENT_INFO.location}</span>
          </div>
        </div>

        {order.status === 'pending' && (
          <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 space-y-4">
            <div>
              <p className="text-xs text-amber-800 font-medium mb-1">Instruksi Pembayaran:</p>
              <p className="text-[10px] text-amber-700 leading-relaxed mb-2">
                Silakan transfer Rp {order.totalAmount.toLocaleString('id-ID')} ke BCA 2673005551 a.n Yayasan Lazuardi Hayati.
              </p>
              {order.expiresAt && (
                <div className="flex items-center gap-1.5 text-[9px] text-red-600 font-black px-2 py-1 bg-white/50 rounded-lg inline-block">
                  <Clock className="w-2.5 h-2.5" />
                  <span>BATAS BAYAR: {displayWIB(order.expiresAt)}</span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-amber-200">
              <p className="text-xs text-amber-800 font-medium mb-3">Konfirmasi Pembayaran:</p>
              
              {order.paymentProof ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-green-700 bg-green-50 p-3 rounded-2xl border border-green-100">
                    <div className="bg-green-100 p-2 rounded-full">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div className="flex-grow">
                      <p className="text-[11px] font-bold">Bukti transfer sudah terkirim!</p>
                      <p className="text-[10px] opacity-80">Menunggu verifikasi dari admin SD Lazuardi.</p>
                    </div>
                    <a 
                      href={order.paymentProof} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-[10px] font-bold text-green-800 bg-white px-3 py-1.5 rounded-lg border border-green-200 flex items-center gap-1.5 hover:bg-green-100 transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5" /> Lihat
                    </a>
                  </div>
                  
                  <p className="text-[9px] text-stone-400 text-center italic">
                    Ganti bukti transfer? <label htmlFor={`upload-${order.id}`} className="text-lazuardi underline cursor-pointer">Klik di sini</label>
                  </p>
                  <input
                    type="file"
                    id={`upload-${order.id}`}
                    className="hidden"
                    accept="image/*"
                    onChange={handleFileUpload}
                    disabled={uploading}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-white/60 p-3 rounded-2xl border border-amber-200 text-center">
                    <p className="text-[11px] text-amber-900 font-medium leading-relaxed mb-3">
                      Silakan upload foto bukti transfer Anda di sini untuk diproses oleh panitia.
                    </p>
                    
                    <div className="relative">
                      <input
                        type="file"
                        id={`upload-${order.id}`}
                        className="hidden"
                        accept="image/*"
                        onChange={handleFileUpload}
                        disabled={uploading}
                      />
                      <label
                        htmlFor={`upload-${order.id}`}
                        className={`flex flex-col items-center justify-center gap-3 w-full py-6 px-4 rounded-2xl border-2 border-dashed border-amber-300 bg-white/50 text-amber-700 hover:bg-amber-100 hover:border-amber-400 transition-all cursor-pointer ${uploading ? 'opacity-50 cursor-not-allowed border-amber-200' : ''}`}
                      >
                        {uploading ? (
                          <div className="flex flex-col items-center gap-2">
                            <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
                            <span className="text-xs font-bold animate-pulse">Sedang mengunggah...</span>
                          </div>
                        ) : (
                          <>
                            <div className="bg-amber-100 p-3 rounded-full">
                              <Upload className="w-6 h-6" />
                            </div>
                            <div className="space-y-1">
                              <span className="text-sm font-bold block">Klik untuk Pilih Foto</span>
                              <span className="text-[10px] text-amber-600">Maksimal 5MB (JPG/PNG)</span>
                            </div>
                          </>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 px-1">
                    <ExternalLink className="w-3 h-3 text-amber-600 mt-0.5 shrink-0" />
                    <p className="text-[9px] text-amber-800 leading-tight">
                      Alternatif: Jika bermasalah, Anda dapat upload manual ke <a href={EVENT_INFO.paymentProofDrive} target="_blank" rel="noopener noreferrer" className="underline font-bold">Google Drive Panitia</a>.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-amber-200">
              <p className="text-[10px] text-amber-800 font-bold">Bantuan & Pertanyaan:</p>
              <p className="text-[9px] text-amber-700">Fase A: T. Titi | Fase B: T. Mira | Fase C: T. Novi</p>
            </div>
          </div>
        )}
      </div>

      {/* Right side - QR / Action */}
      <div className="bg-lazuardi sm:w-32 flex flex-col items-center justify-center p-6 gap-4 border-t sm:border-t-0 sm:border-l border-white/10">
        {order.status === 'paid' ? (
          <>
            <div className="bg-white p-1 rounded-xl shadow-lg shadow-black/10 overflow-hidden">
              {qrCodeUrl ? (
                <img src={qrCodeUrl} alt="QR Code" className="w-20 h-20" />
              ) : (
                <QrCode className="w-20 h-20 text-lazuardi p-2" />
              )}
            </div>
            <p className="text-[10px] text-orange-100 font-bold uppercase tracking-widest text-center">Scan at Entry</p>
          </>
        ) : (
          <div className="text-center">
            <p className="text-[10px] text-orange-200 font-bold uppercase tracking-widest mb-2">Total</p>
            <p className="text-white font-bold">Rp {order.totalAmount.toLocaleString('id-ID')}</p>
          </div>
        )}
        <Button 
          variant="ghost" 
          size="sm" 
          className="text-orange-100 hover:text-white hover:bg-white/10 w-full rounded-full text-[10px] h-8"
          onClick={downloadPDF}
          disabled={order.status === 'cancelled'}
        >
          <Download className="w-3 h-3 mr-1" /> PDF
        </Button>
      </div>
    </Card>
  );
};
