import { MetaWebhookTransformer } from './meta-webhook-transformer';

describe('MetaWebhookTransformer echo aplikasi WhatsApp', () => {
  const inbound = MetaWebhookTransformer.transform('tenant-x', 'message.received', {
    id: 'false_123@lid_AAA',
    from: '123@lid',
    senderPhone: '6281234',
    type: 'text',
    body: 'halo',
  });
  const inboundFrom = inbound.entry[0].changes[0].value.messages![0].from;

  it('message.sent asal device → smb_message_echoes dengan kunci lawan bicara sama dengan pesan masuk', () => {
    const p = MetaWebhookTransformer.transform('tenant-x', 'message.sent', {
      id: 'true_123@lid_BBB',
      from: '628999@c.us',
      to: '123@lid',
      recipientPhone: '6281234',
      sendOrigin: 'device',
      type: 'text',
      body: 'dibalas dari HP',
    });
    const change = p.entry[0].changes[0];
    expect(change.field).toBe('smb_message_echoes');
    expect(change.value.statuses).toBeUndefined();
    const echo = change.value.message_echoes![0];
    expect(echo.to).toBe(inboundFrom);
    expect(echo.id).toBe('wamid.true_123@lid_BBB');
    expect(echo.text).toEqual({ body: 'dibalas dari HP' });
  });

  it.each(['api', 'unknown', undefined])('message.sent asal %s → hanya status sent', origin => {
    const p = MetaWebhookTransformer.transform('tenant-x', 'message.sent', {
      id: 'true_123@lid_CCC',
      to: '123@lid',
      sendOrigin: origin,
      type: 'text',
      body: 'kiriman API',
    });
    const change = p.entry[0].changes[0];
    expect(change.field).toBe('messages');
    expect(change.value.message_echoes).toBeUndefined();
    expect(change.value.statuses![0].status).toBe('sent');
  });

  it('kutipan pesan masuk dan echo diteruskan sebagai context.id', () => {
    const inboundQuote = MetaWebhookTransformer.transform('tenant-x', 'message.received', {
      id: 'false_123@lid_D', from: '123@lid', type: 'text', body: 'iya',
      quotedMessage: { id: 'true_123@lid_ABC', body: 'jadwal?' },
    });
    expect(inboundQuote.entry[0].changes[0].value.messages![0].context).toEqual({ id: 'wamid.true_123@lid_ABC' });
    const echo = MetaWebhookTransformer.transform('tenant-x', 'message.sent', {
      id: 'true_123@lid_E', to: '123@lid', sendOrigin: 'device', type: 'text', body: 'Sama-sama',
      quotedMessage: { id: 'false_123@lid_F', body: 'Terima kasih' },
    });
    expect(echo.entry[0].changes[0].value.message_echoes![0].context).toEqual({ id: 'wamid.false_123@lid_F' });
  });
});
