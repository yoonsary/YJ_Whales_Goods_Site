const MAX_IMAGE_SIZE = 20 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function uploadToR2(file) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('JPG, PNG, WebP 이미지 파일만 업로드할 수 있습니다.');
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error('이미지는 20MB 이하로 업로드해 주세요.');
  }

  const signResponse = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contentType: file.type })
  });
  const signedUpload = await signResponse.json().catch(() => ({}));
  if (!signResponse.ok) {
    throw new Error(signedUpload.error || '업로드 주소를 발급하지 못했습니다.');
  }

  const uploadResponse = await fetch(signedUpload.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': signedUpload.contentType },
    body: file
  });
  if (!uploadResponse.ok) {
    throw new Error(`이미지 저장에 실패했습니다. (HTTP ${uploadResponse.status})`);
  }

  return signedUpload.url;
}
