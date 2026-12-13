import { MetaWebhookTransformer } from './meta-webhook-transformer';

describe('MetaWebhookTransformer revoke/edit', () => {
  it('pelanggan menarik pesan → messages[] type revoke dengan ID pesan asli', () => {
    const p = MetaWebhookTransformer.transform('tenant-x', 'message.revoked', {
      messageId: 'false_62811@c.us_NOTIF',
      revokedId: 'false_62811@c.us_ORIG',
      chatId: '62811@c.us',
      fromMe: false,
      from: '62811@c.us',
      to: '62899@c.us',
      timestamp: 1765600000,
    });
    const change = p.entry[0].changes[0];
    expect(change.field).toBe('messages');
    expect(change.value.contacts).toBeUndefined();
    const msg = change.value.messages![0];
    expect(msg.type).toBe('revoke');
    expect(msg.revoke).toEqual({ original_message_id: 'wamid.false_62811@c.us_ORIG' });
    expect(msg.from).toBe('62811');
  });

  it('akun ini menarik pesan → message_echoes[] (smb_message_echoes)', () => {
    const p = MetaWebhookTransformer.transform('tenant-x', 'message.revoked', {
      messageId: 'true_62811@c.us_NOTIF',
      revokedId: 'true_62811@c.us_ORIG',
      chatId: '62811@c.us',
      fromMe: true,
      from: '62899@c.us',
      to: '62811@c.us',
      timestamp: 1765600000,
    });
    const change = p.entry[0].changes[0];
    expect(change.field).toBe('smb_message_echoes');
    const echo = change.value.message_echoes![0];
    expect(echo.type).toBe('revoke');
    expect(echo.to).toBe('62811');
    expect(echo.revoke).toEqual({ original_message_id: 'wamid.true_62811@c.us_ORIG' });
  });

  it('tanpa ID pesan asli → tidak ada pesan diteruskan', () => {
    const p = MetaWebhookTransformer.transform('tenant-x', 'message.revoked', {
      messageId: 'false_62811@c.us_NOTIF',
      chatId: '62811@c.us',
      fromMe: false,
      from: '62811@c.us',
      timestamp: 1765600000,
    });
    const value = p.entry[0].changes[0].value;
    expect(value.messages).toBeUndefined();
    expect(value.message_echoes).toBeUndefined();
    expect(value.session_event).toBeUndefined();
  });

  it('edit teks & caption, grup diabaikan', () => {
    const text = MetaWebhookTransformer.transform('tenant-x', 'message.edited', {
      messageId: 'false_62811@lid_A', chatId: '62811@lid', body: 'baru', fromMe: false, from: '62811@lid',
      type: 'chat', hasMedia: false, isGroup: false, timestamp: 1765600000,
    }).entry[0].changes[0].value.messages![0];
    expect(text.type).toBe('edit');
    expect(text.edit).toEqual({ original_message_id: 'wamid.false_62811@lid_A', message: { type: 'text', text: { body: 'baru' } } });

    const caption = MetaWebhookTransformer.transform('tenant-x', 'message.edited', {
      messageId: 'true_62811@c.us_B', chatId: '62811@c.us', body: 'cap', fromMe: true, from: '62899@c.us',
      type: 'image', hasMedia: true, isGroup: false, timestamp: 1765600000,
    }).entry[0].changes[0];
    expect(caption.field).toBe('smb_message_echoes');
    expect(caption.value.message_echoes![0].edit!.message).toEqual({ type: 'image', image: { caption: 'cap' } });

    const group = MetaWebhookTransformer.transform('tenant-x', 'message.edited', {
      messageId: 'x', chatId: '123@g.us', body: 'b', fromMe: false, isGroup: true, timestamp: 1765600000,
    }).entry[0].changes[0].value;
    expect(group.messages).toBeUndefined();
  });
});
