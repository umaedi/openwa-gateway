import { OwnSendTracker } from './own-send-tracker';

const msg = (id: string) => ({ id: { _serialized: id } });
const readId = (r: { id: { _serialized: string } }) => r.id._serialized;

describe('OwnSendTracker', () => {
  it('echo kiriman API yang sudah selesai → api', async () => {
    const t = new OwnSendTracker();
    await t.track(() => Promise.resolve(msg('A')), readId);
    await expect(t.classify('A')).resolves.toBe('api');
  });

  it('echo yang datang SEBELUM kirim API selesai menunggu hasilnya → api', async () => {
    const t = new OwnSendTracker();
    let resolveSend!: (v: ReturnType<typeof msg>) => void;
    const sending = t.track(() => new Promise<ReturnType<typeof msg>>(r => (resolveSend = r)), readId);
    const verdict = t.classify('B');
    resolveSend(msg('B'));
    await sending;
    await expect(verdict).resolves.toBe('api');
  });

  it('tanpa kiriman API → device', async () => {
    const t = new OwnSendTracker();
    await t.track(() => Promise.resolve(msg('C')), readId);
    await expect(t.classify('HP-1')).resolves.toBe('device');
  });

  it('kirim API gagal menahan tepat satu echo sebagai unknown', async () => {
    const t = new OwnSendTracker();
    await expect(t.track(() => Promise.reject(new Error('x')), readId)).rejects.toThrow('x');
    await expect(t.classify('D1')).resolves.toBe('unknown');
    await expect(t.classify('D2')).resolves.toBe('device');
  });

  it('kirim tanpa ID (mis. forward) dihitung belum terkonfirmasi', async () => {
    const t = new OwnSendTracker();
    await t.track(() => Promise.resolve(undefined as unknown as ReturnType<typeof msg>), () => '');
    await expect(t.classify('E')).resolves.toBe('unknown');
  });

  it('ID kosong → unknown', async () => {
    await expect(new OwnSendTracker().classify('')).resolves.toBe('unknown');
  });
});
