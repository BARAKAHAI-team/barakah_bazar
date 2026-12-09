import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

/**
 * Server-side Cloudinary upload fallback for admin product/banner media.
 * Used automatically when browser direct upload to api.cloudinary.com is blocked
 * (e.g., Brave Shields, extensions, or strict corporate proxies).
 */
export async function POST(req: NextRequest) {
  try {
    const incoming = await req.formData();
    const file = incoming.get('file');
    const folder = String(incoming.get('folder') || 'barakah_products').trim() || 'barakah_products';

    if (!file || typeof file === 'string' || typeof (file as Blob).arrayBuffer !== 'function') {
      return NextResponse.json(
        { ok: false, error: { message: 'Missing image file in form data.' } },
        { status: 400 }
      );
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET;

    if (!cloudName || (!uploadPreset && (!apiKey || !apiSecret))) {
      return NextResponse.json(
        { ok: false, error: { message: 'Cloudinary is not configured on the server.' } },
        { status: 500 }
      );
    }

    const outbound = new FormData();
    const filename = typeof (file as File).name === 'string' && (file as File).name ? (file as File).name : 'product.jpg';
    outbound.append('file', file as Blob, filename);

    if (apiKey && apiSecret) {
      const timestamp = Math.round(Date.now() / 1000);
      const signature = crypto
        .createHash('sha1')
        .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
        .digest('hex');

      outbound.append('api_key', apiKey);
      outbound.append('timestamp', String(timestamp));
      outbound.append('signature', signature);
      outbound.append('folder', folder);
    } else if (uploadPreset) {
      outbound.append('upload_preset', uploadPreset);
      outbound.append('folder', folder);
    }

    const cloudinaryRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      { method: 'POST', body: outbound }
    );
    const data = await cloudinaryRes.json();

    if (!cloudinaryRes.ok || data?.error) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            message: data?.error?.message || `Cloudinary rejected upload (${cloudinaryRes.status})`,
          },
        },
        { status: cloudinaryRes.status || 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      secure_url: data.secure_url,
      public_id: data.public_id,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: { message: err?.message || 'Server upload fallback failed.' } },
      { status: 500 }
    );
  }
}
