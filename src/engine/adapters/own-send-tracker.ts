/**
 * Asal sebuah pesan milik akun sendiri (`fromMe`):
 * - `api`     : dikirim lewat API gateway ini (dashboard, AI agent, broadcast). ID-nya tercatat.
 * - `device`  : tidak ada pengiriman API yang bisa menjadi sumbernya, jadi pesan diketik di
 *               perangkat tertaut (aplikasi WhatsApp di HP / WhatsApp Web lain).
 * - `unknown` : ada pengiriman API yang gagal atau tidak mengembalikan ID, sehingga asal pesan
 *               tidak bisa dipastikan. Pemanggil TIDAK boleh menebak.
 */
export type OwnSendOrigin = 'api' | 'device' | 'unknown';

/**
 * Mencatat setiap pengiriman API satu sesi agar echo `message_create` bisa diklasifikasikan dari
 * fakta (ID yang benar-benar dikembalikan engine), bukan dari jeda waktu.
 *
 * - `track()` dipanggil tepat sebelum pesan diserahkan ke engine, sehingga echo yang muncul selama
 *   pengiriman berjalan selalu menemukan pengiriman itu.
 * - `classify()` menunggu SEMUA pengiriman sesi yang sedang berjalan (tidak per chat: alamat yang
 *   diserahkan ke engine bisa berbeda bentuk dengan chat pada echo), lalu memutuskan asal pesan.
 * - Pengiriman yang gagal/tanpa ID mungkin tetap sampai ke WhatsApp (wwebjs bisa melempar error
 *   setelah pesan terkirim). Setiap kegagalan seperti itu menahan tepat satu echo berikutnya
 *   sebagai `unknown`, lalu dihapus.
 */
export class OwnSendTracker {
  private readonly inFlight = new Set<Promise<void>>();
  private readonly sentIds = new Set<string>();
  private unconfirmedSends = 0;

  constructor(private readonly maxRememberedIds = 5000) {}

  /** Bungkus satu percobaan kirim. `readId` mengambil ID pesan dari hasil engine ('' = tidak diketahui). */
  track<T>(send: () => Promise<T>, readId: (result: T) => string): Promise<T> {
    let done!: () => void;
    const settled = new Promise<void>(resolve => {
      done = resolve;
    });
    this.inFlight.add(settled);

    const release = (id: string) => {
      if (id) this.remember(id);
      else this.unconfirmedSends += 1;
      this.inFlight.delete(settled);
      done();
    };

    let promise: Promise<T>;
    try {
      promise = send();
    } catch (error) {
      release('');
      throw error;
    }
    return promise.then(
      result => {
        let id = '';
        try {
          id = readId(result) || '';
        } catch {
          id = '';
        }
        release(id);
        return result;
      },
      (error: unknown) => {
        release('');
        throw error;
      },
    );
  }

  /** Tentukan asal echo `messageId`. */
  async classify(messageId: string): Promise<OwnSendOrigin> {
    if (!messageId) return 'unknown';
    // Pengiriman baru bisa dimulai selagi menunggu; tunggu sampai tidak ada yang tersisa dari
    // snapshot awal maupun yang menyusul, agar echo tidak pernah mendahului hasil kirimnya.
    while (this.inFlight.size > 0 && !this.sentIds.has(messageId)) {
      await Promise.race([...this.inFlight]);
    }
    if (this.sentIds.has(messageId)) return 'api';
    if (this.unconfirmedSends > 0) {
      this.unconfirmedSends -= 1;
      return 'unknown';
    }
    return 'device';
  }

  private remember(id: string): void {
    this.sentIds.add(id);
    if (this.sentIds.size > this.maxRememberedIds) {
      const oldest = this.sentIds.values().next().value;
      if (oldest !== undefined) this.sentIds.delete(oldest);
    }
  }
}
