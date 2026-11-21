import { createHash, createHmac, randomUUID } from 'node:crypto';

const IMAGE_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};

const encodeRfc3986 = (value) => encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
  `%${char.charCodeAt(0).toString(16).toUpperCase()}`
);

const hmac = (key, value, encoding) => createHmac('sha256', key).update(value).digest(encoding);
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

function createPresignedPutUrl({ accountId, accessKeyId, secretAccessKey, bucket, key, contentType }) {
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const canonicalUri = `/${[bucket, ...key.split('/')].map(encodeRfc3986).join('/')}`;
  const signedHeaders = 'content-type;host';
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': '300',
    'X-Amz-SignedHeaders': signedHeaders
  };
  const canonicalQuery = Object.keys(query).sort()
    .map(name => `${encodeRfc3986(name)}=${encodeRfc3986(query[name])}`)
    .join('&');
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\n`;
  const canonicalRequest = [
    'PUT', canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, 'UNSIGNED-PAYLOAD'
  ].join('\n');
  const stringToSign = [
    'AWS4-HMAC-SHA256', amzDate, scope,
    sha256(canonicalRequest)
  ].join('\n');
  const dateKey = hmac(Buffer.from(`AWS4${secretAccessKey}`), dateStamp);
  const regionKey = hmac(dateKey, 'auto');
  const serviceKey = hmac(regionKey, 's3');
  const signingKey = hmac(serviceKey, 'aws4_request');
  const signature = hmac(signingKey, stringToSign, 'hex');

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: '요청 방식이 허용되지 않습니다.' });
  }

  const requestOrigin = req.headers.origin;
  const requestHost = req.headers.host;
  try {
    if (!requestOrigin || new URL(requestOrigin).host !== requestHost) {
      return res.status(403).json({ error: '허용되지 않은 요청입니다.' });
    }
  } catch {
    return res.status(403).json({ error: '허용되지 않은 요청입니다.' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const extension = IMAGE_TYPES[body?.contentType];
  if (!extension) {
    return res.status(400).json({ error: 'JPG, PNG, WebP 이미지 파일만 업로드할 수 있습니다.' });
  }

  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_URL) {
    console.error('R2 server environment variables are incomplete.');
    return res.status(500).json({ error: '이미지 저장 설정이 완료되지 않았습니다.' });
  }

  const key = `products/${randomUUID()}.${extension}`;
  const uploadUrl = createPresignedPutUrl({
    accountId: R2_ACCOUNT_ID,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    bucket: R2_BUCKET,
    key,
    contentType: body.contentType
  });

  return res.status(200).json({
    uploadUrl,
    contentType: body.contentType,
    url: `${R2_PUBLIC_URL.replace(/\/$/, '')}/${key}`
  });
}
