import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const platform = vi.hoisted(() => ({ OS: 'android' as string }));
const manipulateAsync = vi.hoisted(() => vi.fn(async (uri: string) => ({ uri: `${uri}.jpg` })));

vi.mock('react-native', () => ({ Platform: platform }));
vi.mock('expo-image-manipulator', () => ({ manipulateAsync, SaveFormat: { JPEG: 'jpeg' } }));
vi.mock('expo-file-system', () => ({
  File: class {
    constructor(readonly uri: string) {}
    async bytes() { return new Uint8Array([0xff, 0xd8]); }
  },
}));

import { imageUploadForm } from '@/src/lib/image-upload-form';

class FormDataStub {
  readonly fields: unknown[][] = [];
  append(...values: unknown[]) { this.fields.push(values); }
}

beforeEach(() => {
  platform.OS = 'android';
  manipulateAsync.mockClear();
  vi.stubGlobal('FormData', FormDataStub);
});

afterEach(() => vi.unstubAllGlobals());

describe('picture upload', () => {
  it('shrinks a phone photo to 1600 px wide JPEG and sends it as "file" with a .jpg name', async () => {
    const form = (await imageUploadForm({ uri: 'file:///photo.heic', name: 'IMG_0001.HEIC', type: 'image/heic' })) as unknown as FormDataStub;

    expect(manipulateAsync).toHaveBeenCalledWith('file:///photo.heic', [{ resize: { width: 1600 } }], { compress: 0.76, format: 'jpeg' });
    const [field, part] = form.fields[0] as [string, { name: string; type: string; bytes: () => Promise<Uint8Array> }];
    expect(field).toBe('file');
    expect(part).toMatchObject({ name: 'IMG_0001.jpg', type: 'image/jpeg' });
    expect(await part.bytes()).toEqual(new Uint8Array([0xff, 0xd8]));
  });

  it('names a picture without a name "image.jpg"', async () => {
    const form = (await imageUploadForm({ uri: 'file:///x', name: '.png', type: 'image/png' })) as unknown as FormDataStub;
    expect((form.fields[0][1] as { name: string }).name).toBe('image.jpg');
  });

  it('sends the original file on the web, and says so in Vietnamese when it cannot be read', async () => {
    platform.OS = 'web';
    const blob = new Blob(['png']);
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, blob: async () => blob })));

    const form = (await imageUploadForm({ uri: 'blob:1', name: 'avatar.png', type: 'image/png' })) as unknown as FormDataStub;
    expect(form.fields[0]).toEqual(['file', blob, 'avatar.png']);
    expect(manipulateAsync).not.toHaveBeenCalled();

    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
    await expect(imageUploadForm({ uri: 'blob:2', name: 'avatar.png', type: 'image/png' }))
      .rejects.toThrow('Không đọc được ảnh đã chọn. Hãy chọn lại ảnh rồi thử lại.');
  });
});
